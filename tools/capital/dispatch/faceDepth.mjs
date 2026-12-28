// Compare the same actual opaque gantry at the origin and at distant
// placements using a Babylon camera and a 24-bit hardware depth attachment.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Works,library,root} from '../terrace/load.mjs'
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'
import {Matrix,Vector3} from '../../../apps/web/node_modules/@babylonjs/core/Maths/math.vector.js'
const {turnSign}=await library('orbits/turnSigns.ts')
const shader=readFileSync(new URL('light/port.ts',root),'utf8')
const before=shader.indexOf('// A gantry can')
const vertex=shader.slice(before,shader.indexOf('lumenP=positionUpdated',before))
assert.ok(before>0&&vertex.includes('gl_Position.z='))
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
 const page=await browser.newPage()
 const out=await page.evaluate(vertex=>{
   const canvas=document.createElement('canvas')
   const w=canvas.width=512,h=canvas.height=288
   const gl=canvas.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true,depth:true})
   if(!gl)throw Error('WebGL unavailable')
   const p=gl.createProgram()
   function add(type,s){
     const k=gl.createShader(type)
     gl.shaderSource(k,'#version 300 es\nprecision highp float;\n'+s)
     gl.compileShader(k)
     if(!gl.getShaderParameter(k,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(k))
     gl.attachShader(p,k)
   }
   add(gl.VERTEX_SHADER,`
     #define WEBGL2
     #define CITY_COVER
     layout(location=0) in vec4 part;
     uniform mat4 object,viewProjection,projection;uniform bool revised;
     flat out float lit;
     void main(){
       lit=part.w;
       vec4 worldPos=object*vec4(part.xyz,1.);
       gl_Position=viewProjection*worldPos;
       if(revised){
         ${vertex}
       }
     }`)
   add(gl.FRAGMENT_SHADER,'flat in float lit;out vec4 color;void main(){color=vec4(lit,lit,lit,1.);}')
   gl.linkProgram(p)
   if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
   gl.useProgram(p)
   gl.viewport(0,0,w,h);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL)
   gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
   gl.enableVertexAttribArray(0)
   gl.vertexAttribPointer(0,4,gl.FLOAT,false,0,0)
   const screen=new Uint8Array(w*h*4)
   globalThis.readCoverage=({vertices,idx,poses})=>{
     gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STREAM_DRAW)
     gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(idx),gl.STREAM_DRAW)
     return poses.map(pose=>{
       for(const key of ['viewProjection','object','projection'])gl.uniformMatrix4fv(gl.getUniformLocation(p,key),false,pose[key])
       return [false,true].map(mode=>{
         gl.uniform1i(gl.getUniformLocation(p,'revised'),+mode)
         gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
         gl.drawElements(gl.TRIANGLES,idx.length,gl.UNSIGNED_INT,0)
         gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,screen)
         if(gl.getError())throw Error('readback')
         let sum=0
         for(let i=0;i<w*h*4;i+=4)if(screen[i]>0)sum++
         return sum
       })
     })
   }
   return gl.getParameter(gl.DEPTH_BITS)
 },vertex)
 console.log('buffer',out)
 let n=0,rescued=0,pixels=0,lost=0,newLost=0,fail=0,oldMax=0,newMax=0
 for(const theme of ['alpine','ice','badlands'])for(const text of ['50','70','PORT','EXIT','marker']){
   const w=new Works(),g=w.g
   turnSign(w,theme,2,{text,arrow:-1,reverse:text==='50'})
   const vertices=[]
   for(let i=0;i<g.pos.length/3;i++)vertices.push(...g.pos.slice(3*i,3*i+3),g.finish[2*i+1]===70&&Math.max(...g.tint.slice(4*i,4*i+3))>.49?1:0)
   const mid=text==='marker'?0:(text==='PORT'||text==='EXIT'?3.129:-3.129)
   const height=mid===0?3.72:8.36
   const poses=[]
   for(const near of [.035,.071,.16])for(const d of [16,45]){
     for(const [a,x,z] of [[0,0,0],[.031,-462,12167],[-2.609,9379,7559],[1.84,-7632,8297],[3.73,18900,1204],[.784,15737,-16318]]){
       const object=Matrix.RotationY(a)
       object.setTranslationFromFloats(x,x===0?0:723,z)
       const point=(...v)=>Vector3.TransformCoordinates(new Vector3(...v),object)
       const projection=Matrix.PerspectiveFovRH(.577,16/9,near,52000)
       const view=Matrix.LookAtRH(point(-d,2.23,mid+2),point(0,height,mid),Vector3.Up())
       poses.push({object:Array.from(object.m),projection:Array.from(projection.m),viewProjection:Array.from(view.multiply(projection).m)})
     }
   }
   const rows=await page.evaluate(q=>globalThis.readCoverage(q),{vertices,idx:g.idx,poses})
   for(let i=0;i<rows.length;i++){
     if(i%6===0)continue
     const ref=rows[i-i%6][1]
     assert.ok(ref>10,'empty '+theme+'/'+text+' '+ref)
     const [a,b]=rows[i]
     const lo=Math.max(0,ref-a),now=Math.max(0,ref-b)
     if(lo>ref*.09&&now<lo*.22)rescued++
     if(now>Math.max(.045*ref,5)){fail++;console.log('FAIL',theme,text,i,ref,a,b)}
     oldMax=Math.max(oldMax,lo/ref);newMax=Math.max(newMax,now/ref)
     lost+=lo;newLost+=now;pixels+=ref;n++
   }
 }
 console.log({n,fail,rescued,pixels,lost,newLost,oldMax,newMax})
 assert.ok(!fail)
}finally{await browser.close()}
