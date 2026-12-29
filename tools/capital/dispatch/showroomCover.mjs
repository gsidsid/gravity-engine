// Hosted only. Read the production instance codes and evaluate both
// sides of the full-resolution weather pass's early return on the GPU.
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import assert from 'node:assert/strict'
import { library, root } from '../terrace/load.mjs'
import { chromium } from '../../../apps/web/node_modules/playwright/index.mjs'
const { surfaceOutputs,heatedFloorKind }=await library('../light/glsl.ts')
const { restless }=await library('../light/motion.ts')
const { soakShader }=await library('../light/rain.ts')
const { salesLayout,salesFloor }=await library('garages/salesPlan.ts')
const { forecourt }=await library('garages/parking.ts')
const { salesGlass,salesPanes }=await library('garages/salesGlass.ts')
const read=file=>readFileSync(new URL(file,root),'utf8')
const port=read('light/port.ts'),w=read('urban/capital.ts')
const start=port.indexOf('if(motorLights.x>3.5&&motorLights.y<0.)kindOut')
const hand=port.slice(start,port.indexOf(';',port.indexOf('lumenSurface(',start))+1)
 .replace('$'+'{heatedFloorKind}',heatedFloorKind).replace('$'+'{restless}',restless)
assert.ok(hand.includes('kindOut=')&&hand.includes('lumenSurface(')&&start>0)
assert.ok(soakShader.includes('if(code==255)return;'))
const at=soakShader.indexOf('int code=int(meta.a*255.+.5)')
const decisions=soakShader.slice(at,soakShader.indexOf('// Ice in the airstream',at))
assert.ok(at>0 && decisions.length<990)
const { PI,cos,sin }=Math
// Simulate a cold streaming cache with both walls pending, and the
// exchange from that resident shell to the medium and close rooms.
const near=w.slice(w.indexOf('const near=(i:number'),w.indexOf('  function roads(eye:'))
const fallback=w.slice(w.indexOf('if(dist<Math.min(954,'),w.indexOf('          stand(mass[type],j*16)'))
assert.ok(near.includes('stand(')&&fallback.includes('parking.offer'))
const code=stripTypeScriptTypes(near+'\nconst h=address(city,0)[4];for(let j=0;j<1;j++){if(true){'+fallback+'seen.push(0)}')
const run=new Function('address','asset','g','stand','salesFloor','salesGlass','parking','glazing',
    'templates','stakes','type','dist','streets','seen','city','ward','diningGlass','clearShops','theme',code)
const layouts=[],identity=()=>{const m=new Float32Array(16)
  m[0]=m[10]=cos(PI*.25);m[5]=m[15]=1;m[8]=sin(PI*.25);m[2]=-m[8];m[12]=-53;m[13]=420;m[14]=19;return m}
for(const family of [99,100,101]){
 const type=family*4+2, contracts=salesLayout(family),stakes=identity()
 const p=forecourt(),quiet=()=>{}
 for(const dist of [0,24,93.99,96.113,131.999,132,199,203,538])
 for(const phase of [0,1,2]){
   const seen=[],glass=[]
   p.begin()
   run(()=>[0,0,0,0,8,family],(_,__,level)=>level,null,l=>seen.push(l),salesFloor,salesGlass,
     p,{set:(...q)=>glass.push(q)},[type],stakes,type,dist,{request:l=>l<=phase},seen,{},[],quiet,quiet,'ice')
   const cars=p.visible({x:0,y:0,z:0})
   assert.deepEqual(seen,[phase===2&&dist<96?2:phase&&dist<415.2?1:0])
   assert.equal(cars.length,dist<203?contracts.positions.length:0)
   assert.equal(cars.filter(c=>c.showroom).length,dist<203?contracts.cars.length:0)
   assert.equal(new Set(cars.map(c=>c.number)).size,cars.length)
   assert.equal(glass.length,dist<132?2*salesPanes(family).length:0)
   layouts.push([type,phase,dist,cars.length,glass.length])
 }
}
console.log('Cold, warm and settled draws with exactly one fleet and glazed volume',layouts.length)
const protect=port.slice(port.indexOf('if(deiced&&(kindOut'),port.indexOf('// Vehicles are many copies'))
  .replace('$'+'{heatedFloorKind}',heatedFloorKind)
assert.ok(protect.includes('enclosed?1.:0.'))
const vs='#version 300 es\nvoid main(){gl_Position=vec4(gl_VertexID==2?3.:-1.,gl_VertexID==1?3.:-1.,0.,1.);}'
const fragment=['#version 300 es','precision highp float;precision highp int;',
 'layout(location=0) out vec4 water;',surfaceOutputs,
 'void classify(vec4 meta){water=vec4(0.);',decisions,'water=vec4(1.);}',
 'void main(){int i=int(gl_FragCoord.x),j=i/2;',
 'float kindOut=(i%2==1)?2.:1.;',
 'vec2 motorLights=vec2(j==0?-.8:j==1?1.:j==2?3.:4.,j==4?1.2:-17.);',
 'vec3 N=vec3(0.,1.,0.),albedo=vec3(.36,.125,.074);',
 'float rough=i%2==1?.069:.275,metal=.38,sunlit=.61,ao=.761;',
 'if(i<10){',hand,'}else{',
 'bool deiced=i<18,enclosed=i>=14;', 'metal=j==5||j==7?0.:1.;',
 protect,'lumenSurface(N,albedo,rough,metal,sunlit,ao,kindOut,0.);}',
 'classify(lumenMeta);}',
].join('\n')
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
 const page=await browser.newPage()
 const result=await page.evaluate(({vs,fragment})=>{
   const canvas=document.createElement('canvas');canvas.width=20;canvas.height=1
   const gl=canvas.getContext('webgl2',{alpha:false,antialias:false})
   const compile=(type,src)=>{
     const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s)
     if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s))
     return s
   }
   const p=gl.createProgram()
   gl.attachShader(p,compile(gl.VERTEX_SHADER,vs));gl.attachShader(p,compile(gl.FRAGMENT_SHADER,fragment))
   gl.linkProgram(p)
   if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p))
   gl.useProgram(p)
   gl.bindFramebuffer(gl.FRAMEBUFFER,gl.createFramebuffer())
   const buffers=[]
   for(let i=0;i<4;i++){
     const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture)
     gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,20,1)
     gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,texture,0)
     buffers.push(gl.COLOR_ATTACHMENT0+i)
   }
   gl.drawBuffers(buffers)
   gl.drawArrays(gl.TRIANGLES,0,3)
   const out=buffers.map(q=>{
     gl.readBuffer(q);const data=new Uint8Array(80)
     gl.readPixels(0,0,20,1,gl.RGBA,gl.UNSIGNED_BYTE,data)
     return [...data]
   })
   if(gl.getError())throw new Error('GL')
   return out
 },{vs,fragment})
 for(let i=0;i<10;i++){
   const sheltered=i===6||i===7
   assert.equal(result[0][4*i],sheltered?0:255)
   assert.equal(result[3][4*i+3],sheltered?255:249+i%2)
   assert.deepEqual(result[1].slice(4*i,4*i+4),result[1].slice(0,4))
   assert.deepEqual(result[2].slice(4*i,4*i+4),result[2].slice(i%2*4,i%2*4+4))
 }
 for(let i=10;i<20;i++){
   const sealed=i>=14&&i<18
   const hot=i<14&&i%2===0
   assert.equal(result[0][4*i],sealed?0:255)
   assert.equal(result[3][4*i+3],sealed||hot?7:1+i%2)
   assert.ok(Math.abs(result[3][4*i]-([10,11,14,15].includes(i)?0:255))<=1)
 }
 console.log('Display protection and unaffected active, roadside, roof and apron controls',result[3].filter((_,i)=>i%4===3))
}finally{await browser.close()}
