// Compile the original plug-in in a tiny floating surface on the hosted
// runner. Replace only the host colour packing and camera. Compare snow
// and vertical glazing, plus a control read outside the square.
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const t=readFileSync(new URL('../../../apps/web/src/sandbox/urban/media/spill.ts',import.meta.url),'utf8')
const start=t.indexOf('export const spillDefinitions')
const first=t.indexOf('`',start)+1
const code=t.slice(first,t.indexOf('`',first))
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
 const page=await browser.newPage()
 const table=await page.evaluate(code=>{
  const gl=document.createElement('canvas').getContext('webgl2',{preserveDrawingBuffer:true})
  if(!gl)throw new Error('WebGL 2 unavailable')
  const p=gl.createProgram()
  function compile(k,s){
   const shader=gl.createShader(k)
   gl.shaderSource(shader,s);gl.compileShader(shader)
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
   gl.attachShader(p,shader)
  }
  compile(gl.VERTEX_SHADER,`#version 300 es
  void main(){gl_Position=vec4(gl_VertexID==2?3.:-1.,gl_VertexID==1?3.:-1.,0.,1.);}`)
  compile(gl.FRAGMENT_SHADER,`#version 300 es
  #define CITY_COVER
  precision highp float;
  uniform vec4 projectionA,projectionB,projectionC;
  uniform float portTime,portClimate,glass;
  uniform vec3 site,normal;
  vec4 lumenBase,lumenMeta;
  vec3 pack(vec3 x){return x;}
  vec3 unpack(vec3 x){return x;}
  ${code}
  out vec4 frag;
  void main(){
   lumenBase=vec4(.91,.91,.91,mix(.84,.09,glass));lumenMeta=vec4(glass,0.,1.,0.);
   vec3 c=vec3(0.);
   projectionSpill(site,normal,normalize(vec3(.05,.8,.5)),c);
   frag=vec4(c,1.);
  }`)
  gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
  const u=name=>gl.getUniformLocation(p,name)
  const out=[]
  gl.useProgram(p);gl.viewport(0,0,1,1)
  gl.uniform1f(u('portTime'),.5)
  for(const k of ['A','B','C']){
   gl.uniform4f(u('projection'+k),0,155,122,.002)
   for(const kind of ['snow','wall','window','far']){
    const row=[]
    for(let i=0;i<3;i++){
     gl.uniform1f(u('portClimate'),i)
     gl.uniform1f(u('glass'),kind==='window'?1:0)
     gl.uniform3f(u('normal'),0,kind==='snow'?1:0,kind==='snow'?0:1)
     gl.uniform3f(u('site'),kind==='far'?540:12,18,32)
     gl.drawArrays(gl.TRIANGLES,0,3)
     const rgba=new Uint8Array(4)
     gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,rgba)
     row.push(Array.from(rgba).slice(0,3))
    }
    out.push({k,kind,row})
   }
   gl.uniform4f(u('projection'+k),0,0,0,0)
  }
  if(gl.getError())throw Error('GL error')
  return out
 },code)
 for(const {k,kind,row:[a,i,b]} of table){
  console.log(k,kind,a,i,b)
  assert.deepEqual(a,b)
  if(kind==='far'){assert.deepEqual(i,[0,0,0]);assert.deepEqual(a,i);continue}
  assert.ok(i[0]>1&&i[0]<a[0])
  if(kind==='snow')assert.ok(i[0]<a[0]*.34)
 }
}finally{await browser.close()}
