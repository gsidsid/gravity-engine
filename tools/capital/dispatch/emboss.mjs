import {library} from '../terrace/load.mjs'
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
const {trafficPaint}=await library('mobility/trafficPaint.ts')
const code=trafficPaint.slice(trafficPaint.indexOf('float roadRule('),trafficPaint.indexOf('// UV is the articulated axle'))
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
 const page=await browser.newPage()
 const result=await page.evaluate(code=>{
  const c=document.createElement('canvas');c.width=3*456;c.height=7*170
  const g=c.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true})
  const p=g.createProgram()
  for(let [mode,s] of [[g.VERTEX_SHADER,'void main(){vec2 q=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(q*2.-1.,0.,1.);}'],
                       [g.FRAGMENT_SHADER,code+`
     uniform float stepM;
     out vec4 rgba;
     void main(){
       vec2 cell=vec2(456.,170.);
       vec2 pt=(mod(gl_FragCoord.xy,cell)-.5*cell)*.001;
       vec2 k=floor(gl_FragCoord.xy/cell);
       float gloss;
       float id=k.x+3.*k.y;
       vec3 albedo=registrationInk(pt,stepM,int(k.x),int(mod(k.y,6.)),id,gloss);
       if(any(isnan(albedo))||any(isinf(albedo)))discard;
       rgba=vec4(pow(albedo,vec3(1./2.2)),1.);
     }`]]){
    let q=g.createShader(mode)
    g.shaderSource(q,'#version 300 es\nprecision highp float;precision highp int;\n'+s)
    g.compileShader(q)
    if(!g.getShaderParameter(q,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(q))
    g.attachShader(p,q)
  }
  g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p))
  g.useProgram(p);g.disable(g.DITHER)
  const rgb=new Uint8Array(c.width*c.height*4),stats=[]
  let image
  for(let mm of [1,4,10,13]){
    g.uniform1f(g.getUniformLocation(p,'stepM'),mm*.001)
    g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT)
    g.drawArrays(g.TRIANGLES,0,3)
    g.readPixels(0,0,c.width,c.height,g.RGBA,g.UNSIGNED_BYTE,rgb)
    if(g.getError()!==g.NO_ERROR)throw Error('GL')
    let low=1,high=0
    for(let k=0;k<21;k++){
      let a=456*(k%3)+228,b=170*Math.floor(k/3)+85
      for(let offset of [-150,-92,-30,30,92,150]){
        let count=0
        for(let x=-24;x<=24;x++)for(let y=-40;y<=40;y++){
          const at=4*(a+offset+x+c.width*(b+y))
          if(!rgb[at+3])throw Error('non-finite')
          if(rgb[at+1]<120)count++
        }
        const frac=count/(49*81)
        low=Math.min(low,frac);high=Math.max(high,frac)
      }
    }
    if(mm===1)image=c.toDataURL('image/jpeg',.98).split(',')[1]
    stats.push({mm,low,high})
  }
  return {stats,image}
 },code)
 writeFileSync('emboss.jpg',Buffer.from(result.image,'base64'))
 console.log('six character shoulder ink occupancy, all 21 registrations',result.stats)
 for(let q of result.stats){
   assert.ok(q.low>.077 && q.high<.86)
 }
}finally{await browser.close()}
