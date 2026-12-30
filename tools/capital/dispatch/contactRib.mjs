// Render only on the hosted GL runner. The depth buffer is an analytic
// masonry sample with a 32 mm vertical rib on it. No view dependencies.
import assert from 'node:assert/strict'
import {library} from '../terrace/load.mjs'
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'
const {streetRelief}=await library('roadlights/streetReturn.ts')
const {camera}=await library('../light/glsl.ts')
const fragment=streetRelief.slice(streetRelief.indexOf('float streetContact('))
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
  const page=await browser.newPage()
  const rows=await page.evaluate(({camera,fragment})=>{
    const canvas=document.createElement('canvas'),W=canvas.width=320,H=canvas.height=156
    const gl=canvas.getContext('webgl2',{antialias:false})
    const program=gl.createProgram()
    const header='#version 300 es\nprecision highp float;\nprecision highp sampler2D;\n'
    const vertex='void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}'
    const pixel='uniform vec2 full;uniform sampler2D depthMap;out vec4 C;\n'+camera.slice(0,camera.indexOf('vec3 worldAt('))+fragment+
      '\nvoid main(){ivec2 q=ivec2(gl_FragCoord.xy);float z=metres(texelFetch(depthMap,q,0).r);'+
      'float answer=streetContact(q,mat3(observer)*vec3(0,0,1),z);C=vec4(answer,isnan(answer)?1.:0.,isinf(answer)?1.:0.,1.);}'
    for(const [stage,text] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,pixel]]){
      const shader=gl.createShader(stage)
      gl.shaderSource(shader,header+text)
      gl.compileShader(shader)
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
      gl.attachShader(program,shader)
    }
    gl.linkProgram(program)
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
    gl.useProgram(program);gl.disable(gl.DITHER)
    const u=name=>gl.getUniformLocation(program,name)
    const t=gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D,t)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
    const near=.04,far=530000
    gl.uniform2f(u('clip'),near,far)
    gl.uniform2f(u('full'),W,H)
    gl.uniform1i(u('depthMap'),0)
    const rows=[],data=new Float32Array(W*H),out=new Uint8Array(W*H*4)
    for(const pitch of [.0018,.0035,.006,.009,.016])for(const yaw of [0,1.466]){
      const depth=.93*pitch*1000
      gl.uniform4f(u('lens'),pitch*W/(2*depth),pitch*H/(2*depth),0,0)
      const c=Math.cos(yaw),s=Math.sin(yaw)
      gl.uniformMatrix4fv(u('observer'),false,[c,0,s,0,0,1,0,0,-s,0,c,0,5000,402,-17900,1])
      for(const distance of [0,.039,.26,1.42]){
        const sample=z=>(1-near/z)/(1-near/far)
        const width=Math.round(.016/pitch)
        for(let i=0;i<W*H;i++)data[i]=sample(depth-(Math.abs(i%W-W/2+.5)<width?distance:0))
        gl.texImage2D(gl.TEXTURE_2D,0,gl.R32F,W,H,0,gl.RED,gl.FLOAT,data)
        gl.drawArrays(gl.TRIANGLES,0,3)
        gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,out)
        if(gl.getError())throw Error('draw')
        let minima=255,halo=255,faults=0
        const left=[],right=[]
        for(let i=0;i<W*H;i++){
          const x=i%W-W/2+.5
          minima=Math.min(minima,out[4*i])
          if((Math.abs(x)-width)*pitch>.13)halo=Math.min(halo,out[4*i])
          if(out[4*i+1]+out[4*i+2])faults++
          if(Math.floor(i/W)===H/2&&Math.abs(x)>width){
            if(x>0)right.push(out[4*i]);else left.unshift(out[4*i])
          }
        }
        rows.push({pitch,yaw,distance,minima,halo,faults,edge:[left[0],right[0]],margin:right.slice(0,11)})
      }
    }
    return rows
  },{camera,fragment})
  for(const row of rows){
    const {pitch,yaw,distance,minima,halo,faults,edge}=row
    if(yaw===0&&distance===.039)console.log(pitch,row.margin,halo)
    assert.equal(faults,0)
    assert(minima>=44&&halo>=183,JSON.stringify(row))
    if(!distance||distance>1)assert(minima===255,JSON.stringify(row))
    if(distance===.039)assert(Math.max(...edge)<226,JSON.stringify(row))
    if(yaw)assert.deepEqual(edge,rows.find(v=>!v.yaw&&v.pitch===pitch&&v.distance===distance).edge)
  }
  console.log(rows.length,'material, range and observer views')
}finally{await browser.close()}
