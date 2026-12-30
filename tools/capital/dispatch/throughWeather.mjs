// Actual aperture on the generated parking structure and WebGL reads
// of streetWeather() for airborne flakes, deposited water and haze.
import {library,Works} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const {cityWeatherShader,RainShadow}=await library('glazing/rainShadow.ts')
const {yard}=await library('garages/yard.ts')
const {roads}=await library('garages/ramp.ts')
const {rampX,rampHalf}=await library('garages/plan.ts')
const {property,landing}=await library('garages/parcel.ts')
const missions={spaceport:'alpine',snowport:'ice',dustport:'badlands'}
const theme=missions[process.env.MISSION]||'ice'
const close=(a,b,t=.00001)=>assert.ok(Math.abs(a-b)<=t,[a,b,t].join(' '))
const samples=[]
function record(b,probes,i){
 assert.equal(b.roofs,8)
 assert.equal(b.streets,3)
 assert.equal(b.rows.length,88)
 samples.push({rows:Array.from(b.rows),probes,i})
}
function test(X,Y,Z,c,s,f,e,i){
 const {u,v}=property(f)
 const w=new Works(),done=capture(w)
 roads(yard(w,theme,f,e-1))
 const slab=done().find(q=>Math.abs(q.low[1]-3.651)<1e-6&&Math.abs(q.high[1]-landing)<1e-6)
 assert.ok(slab,'missing actual slab')
 const [left,soffit,back]=slab.low,[right,top,edge]=slab.high
 close(left,rampX+rampHalf)
 close(right,u-.329)
 close(edge,v-.406)
 close(back,-v+.287)
 const b=new RainShadow()
 b.begin({x:X,y:Y+1.689,z:Z})
 for(let j=11;j>=0;j--)b.pavement(10*j,X+390*j,Y,Z,c,s,130,90)
 for(let j=13;j>0;j--)b.address(8*j,95*4,X-150*j,Y,Z,c,s,36,16)
 b.address(0,4*f+e,X,Y,Z,c,s,u,v)
 const [xc,zc,,,a,h,level,ceiling]=b.rows
 const lx=(xc-X)*c-(zc-Z)*s,lz=(xc-X)*s+(zc-Z)*c
 close(lx-a,left,.0015)
 close(lz+h,edge,.0015)
 close(lx+a,u-.618,.0015)
 close(lz-h,-v+.311,.0015)
 close(level,Y,.001)
 assert(ceiling>Y+soffit&&ceiling<Y+top)
 const probes=[
  [0,.044,0,0],[-3.376,1.236,v-13.759,0],[-3.616,.213,v-6.2,0],
  [-9.92,2.745,v-4.15,0],[3.215,2.75,back+.6,0],
  [9,1.55,v-6.39,0],[u-1.42,2,v-.94,0],[-.244,soffit-.2,-6.54,0],
  [-1.314,3.38,v-3.44,0],[left+.31,.052,v-1,0],
  [rampX,1.674,v-3.13,1],[left-.4,1.42,v-3.13,1],
  [1.244,1.632,v+2.112,1],[0,.09,v-.175,1],[0,top+.02,0,1],
  [u-.296,.387,v-.761,1],[0,.262,-v-.21,1],[0,1.7,edge-.24,0],
  [.824,1.689,v-.39,.806],[0,.132,edge+.129,1]
 ].map(([x,y,z,sky])=>[X+c*x+s*z,Y+y,Z+c*z-s*x,sky])
 record(b,probes,i)
}
for(let f=99;f<=101;f++)for(let e=1;e<=3;e++){
 const a=[.35,Math.PI*.5,-2.298][e-1]
 test(3250.476,337.008,-3441.118,Math.cos(a),Math.sin(a),f,e,theme+'/'+f+'/'+e)
}
const plan=process.argv[2]
if(plan?.endsWith('.json')){
 const {address,building}=await library('../urban/chart.ts')
 const {garagePlot}=await library('garages/plan.ts')
 const raw=JSON.parse(readFileSync(plan,'utf8'))
 const city=raw.capital??raw.site?.capital??raw
 const [j,i]=[[194,2244],[1798,22763],[201,1981]][city.gate[6]],w=city.wards[j]
 const q=garagePlot(city,w)
 assert(q&&q.i===i&&q.variant===3)
 const [x,z,,,y,,c,s]=building(w,address(city,i))
 test(x,y,z,c,s,q.family,q.variant,'live-address-'+i)
}
// Original canopy probes. x=68 is the centre of the garage walk.
// Retain the old exposed-drive control on the ramp at x=53.74.
for(const [i,a] of [0,.35,Math.PI*.5,-2.298].entries()){
 const s=Math.sin(a),c=Math.cos(a),X=1570-i*1734,Y=336+i*64,Z=-4371+i*1935
 const b=new RainShadow()
 b.begin({x:X,y:Y+1.5,z:Z})
 assert.equal(b.streets+b.roofs,0)
 for(let j=11;j>=0;j--) b.pavement(10*j,X+390*j,Y,Z,c,s,130,90)
 for(let j=13;j>0;j--) b.address(j*8,95*4,X-150*j,Y,Z,c,s,36,16)
 b.address(0,94*4,X,Y,Z,c,s,34,19)
 b.address(1,100*4+3,X+68*c,Y,Z-68*s,c,s,36,22)
 record(b,[
  [0,1.4,0,0],[0,.005,18.43,0],[0,.321,19.1,1],[32,3,17,0],[32,9,17,1],[34,.7,10,1],
  [68,1,15,0],[53.74,1,15,1],[83.089,.15,16.553,0],[83.089,1.43,16.553,0],
  [83.089,3.99,16.553,1],[70,.09,28,1],[0,-2.92,9,1],[20,2,-18.41,0],[20,.03,-19.4,1]
 ].map(([x,y,z,sky])=>[X+c*x+s*z,Y+y,Z+c*z-s*x,sky]),'legacy-'+i)
}

const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
 const page=await browser.newPage()
 let count=0
 for(const {probes,rows,i} of samples){
  const result=await page.evaluate(({inputs,rows,code,i})=>{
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
   const prog=build(v,'#version 300 es\nprecision highp float;\n'+code+'\nuniform vec3 checks['+inputs.length+'];out vec4 result;void main(){vec3 q=checks[int(gl_FragCoord.x)];q.y-=dot(q.xz,q.xz)*localCeiling.z;vec2 hit=streetWeather(q);result=vec4(hit.x,float(hit.y> -1000.),0.,1.);}')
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
     if(Math.abs(rgb[j*4]-(on?p[3]:1)*255)>(p[3]===.806?3:1)||rgb[j*4+1]!==on*255)throw Error('exposure '+[i,j,on,p,rgb[j*4],rgb[j*4+1]].join(','))
    }
   }
   return {samples:inputs.length*2,err:gl.getError()}
  },{i,inputs:probes,rows,code:cityWeatherShader})
  assert.equal(result.err,0)
  count+=result.samples
 }
 console.log({theme,poses:samples.length,count,issues:0})
}finally{await browser.close()}
