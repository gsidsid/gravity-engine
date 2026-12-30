import {library,root} from '../terrace/load.mjs'
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'

const {cityWeatherShader,RainShadow}=await library('glazing/rainShadow.ts')
const {soakShader}=await library('../light/rain.ts')
const {shadeShader,traceShader,smoothShader}=await library('../light/passes.ts')
const stage=await library('../light/flakes.ts')
const type={spaceport:'alpine',snowport:'ice',dustport:'badlands'}[process.env.MISSION]
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
 const page=await browser.newPage()
 const out=[]
 for(const [i,a] of [0,.35,Math.PI*.5,-2.298].entries()){
  const s=Math.sin(a),c=Math.cos(a),X=1570-i*1734,Y=336+i*64,Z=-4371+i*1935
  const b=new RainShadow()
  b.begin({x:X,y:Y+1.5,z:Z})
  assert.equal(b.streets+b.roofs,0)
  for(let j=11;j>=0;j--) b.pavement(10*j,X+390*j,Y,Z,c,s,130,90)
  for(let j=13;j>0;j--) b.address(j*8,95*4,X-150*j,Y,Z,c,s,36,16)
  b.address(0,94*4,X,Y,Z,c,s,34,19)
  b.address(1,100*4+3,X+68*c,Y,Z-68*s,c,s,36,22)
  assert.equal(b.streets,3);assert.equal(b.roofs,8)
  const probes=[
   [0,1.4,0,0],[0,.005,18.43,0],[0,.321,19.1,1],[32,3,17,0],[32,9,17,1],[34,.7,10,1],
   // Ramp centre open to the weather, the three bays under the deck are dry.
   [53.74,1,15,1],[56.96,1,15,1],[57.7,1,15,0],[60,1,15,0],[68,1,15,0],[68,3.91,15,1],[83.089,.15,16.553,0],[83.089,1.43,16.553,0],[83.089,3.99,16.553,1],
   [70,.09,28,1],[0,-2.92,9,1],[20,2,-18.41,0],[20,.03,-19.4,1]
  ].map(([x,y,z,sky])=>[X+c*x+s*z,Y+y,Z+c*z-s*x,sky])
  const result=await page.evaluate(({inputs,rows,code,shaders,i})=>{
   const el=document.createElement('canvas')
   el.width=inputs.length;el.height=1
   const gl=el.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true})
   function build(vert,frag){
    const prog=gl.createProgram()
    for(const [kind,src] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]){
     const shader=gl.createShader(kind);gl.shaderSource(shader,src);gl.compileShader(shader)
     if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader).slice(0,370))
     gl.attachShader(prog,shader)
    }
    gl.linkProgram(prog)
    if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog))
    return prog
   }
   const v='#version 300 es\nprecision highp float;out vec2 vUV;void main(){vec2 q=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vUV=q;gl_Position=vec4(q*2.-1.,0.,1.);}'
   if(!i)for(const [name,part]of Object.entries(shaders)){
     if(!part)throw Error(name+' missing')
     let sh=gl.createShader(gl.FRAGMENT_SHADER);gl.shaderSource(sh,part.includes('#version')?part:'#version 300 es\n'+part);gl.compileShader(sh)
     if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(name+' '+gl.getShaderInfoLog(sh).slice(0,410))
   }
   const prog=build(v,'#version 300 es\nprecision highp float;\n'+code+'\nuniform vec3 checks[19];out vec4 result;void main(){vec3 q=checks[int(gl_FragCoord.x)];q.y-=dot(q.xz,q.xz)*localCeiling.z;vec2 hit=streetWeather(q);result=vec4(hit.x,float(hit.y> -1000.),0.,1.);}')
   gl.useProgram(prog)
   const at=n=>gl.getUniformLocation(prog,n)
   gl.uniform4fv(at('localSection'),rows)
   gl.uniformMatrix4fv(at('localMap'),false,[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1])
   gl.uniform3fv(at('checks'),inputs.flatMap(p=>p.slice(0,3)))
   const rgb=new Uint8Array(4*inputs.length)
   for(const on of [1,0]){
    gl.uniform4f(at('localCeiling'),8,3,.5/530000,on)
    gl.drawArrays(gl.TRIANGLES,0,3)
    gl.readPixels(0,0,inputs.length,1,gl.RGBA,gl.UNSIGNED_BYTE,rgb)
    for(const [j,p] of inputs.entries()){
     if(Math.abs(rgb[j*4]-(on?p[3]:1)*255)>1||rgb[j*4+1]!==on*255)throw Error('exposure '+[i,j,on,p,rgb[j*4],rgb[j*4+1]].join(','))
    }
   }
   return {samples:inputs.length*2,err:gl.getError()}
  },{i,inputs:probes,rows:Array.from(b.rows),code:cityWeatherShader,shaders:i?{}:{soakShader,traceShader,shadeShader,smoothShader}})
  assert.equal(result.err,0);out.push(result)
 }
 console.log(type, out, 'shelter and lighting GLSL checks passed')
 writeFileSync('canopy.json',JSON.stringify(out))
}finally{await browser.close()}
