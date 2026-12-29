// Hosted only. Real frontage and production mesh bake, including the roof chart.
// Every installed course must be metric at upload, weather sealed and complete.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Works,library,root} from '../terrace/load.mjs'
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'
const {prepareWorks}=await library('../port/prepared.ts')
const {buildingWorks}=await library('fabric/surfaces.ts')
const {address}=await library('../urban/fronts/site.ts')
const {display}=await library('../urban/fronts/fittings.ts')
const {shopDepth,upstand}=await library('fitout/refectoryKit.ts')
const {roofStudy,mapRoofs}=await library('../urban/daylight/relief.ts')
const {floorDefinitions,roomFloor}=await library('fitout/kitchenPaving.ts')
const port=readFileSync(new URL('light/port.ts',root),'utf8')
const hash=port.slice(port.indexOf('float lumenHash('),port.indexOf('void lumenTap('))
assert(hash.includes('float lumenPick('))
const classes=new Map(),seen=new Map()
let vertices=0,lit=0
for(const theme of process.env.THEMES.split(','))for(let id=0;id<12;id++)for(const hall of [false,true])for(const hand of [1,-1]){
  const w=new Works(),b=address(buildingWorks(w,theme),theme,id,2)
  const [name,trade]=(hall?b.plan.hall:b.plan.street)[hand<0?0:1]
  const d=shopDepth(name,trade)
  if(!d)continue
  const span=hall?b.front-b.back:b.edge-b.side,wide=Math.min(11.81,.396*span),x=-hand*.174*span
  display(b,trade,x,wide,upstand(name,trade),name)
  const {pos,norm}=w.g.content()
  const originals=Array.from(pos)
  mapRoofs(w,roofStudy(16,1,100,100,66),2)
  const update=prepareWorks(w,false,true)
  let step=update.next()
  while(!step.done)step=update.next()
  const {data:{uv,indices},panel}=step.value
  let first=Infinity,last=-Infinity,low=Infinity,high=-Infinity,n=0
  const key=[theme,id+90,name].join('/'),kinds=new Set()
  for(let j=0;j<uv.length;j+=2){
    const v=-uv[j+1]-64
    if(v<0)continue
    const k=3*j/2,kind=Math.floor(v/8)
    const q=v-8*kind
    assert(Math.abs(originals[k+1]-.021)<1.e-5,key+' stray face '+originals[k+1])
    assert(Math.abs(uv[j]-(originals[k]-x+wide*.5))<.00001&&Math.abs(q+originals[k+2])<.00001,key+' metric '+[uv[j],q])
    assert(panel[j*2]===-2&&panel[j*2+2]>=64&&panel[j*2+2]<=74,key+' stock')
    if(panel[j*2+1]!==0)lit++
    first=Math.min(first,uv[j]);last=Math.max(last,uv[j]);low=Math.min(low,q);high=Math.max(high,q)
    kinds.add(kind)
    n++
  }
  if(!n){console.log('other installation',key);continue}
  assert.equal(kinds.size,1,key)
  assert(Math.abs(first-.033)<.0001&&Math.abs(last-(wide-.033))<.0001,key+' width')
  assert(Math.abs(low-.054)<.0001&&Math.abs(high-d+.043)<.0001,key+' depth')
  for(let j=0;j<indices.length;j+=3){
    const faces=Array.from(indices.slice(j,j+3),i=>uv[i*2+1]<-64)
    assert(faces.every(v=>v===faces[0]),key+' crossing')
  }
  const k=[...kinds][0]
  classes.set(k,(classes.get(k)||0)+1)
  seen.set(name,k)
  vertices+=n
}
console.log('rooms',Object.fromEntries(seen),'classes',Object.fromEntries(classes),'lit',lit,'mapped',vertices)
assert(classes.size>=4&&vertices>1100&&lit>400)
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
 const page=await browser.newPage()
 const stats=await page.evaluate(({hash,floorDefinitions,roomFloor})=>{
 const size=256,canvas=document.createElement('canvas')
 canvas.width=size*5;canvas.height=size*2
 const gl=canvas.getContext('webgl2',{antialias:false})
 const prog=gl.createProgram()
 for(const [kind,src] of [[gl.VERTEX_SHADER,'#version 300 es\nvoid main(){gl_Position=vec4(4.*vec2(float(gl_VertexID&1),float(gl_VertexID>>1))-1.,0.,1.);}'],
 [gl.FRAGMENT_SHADER,`#version 300 es
 precision highp float;
 precision highp int;
 #define PORT_FACE
 #define DIFFUSE
 out vec4 dest;
 ${hash}
 ${floorDefinitions}
 void main(){
   vec2 at=gl_FragCoord.xy;
   float group=floor(at.x/256.);
   vec2 metre=mod(at,256.)*.011;
   float facing=at.y>256.?1.:-1.;
   vec2 vDiffuseUV=vec2(metre.x,-64.-8.*group-metre.y);
   vec2 duv=dFdx(vDiffuseUV),duw=dFdy(vDiffuseUV);
   bool enclosed=true; int stock=74; vec4 fitted=vec4(-2.,.236,74.,.617);
   vec3 n=vec3(0.,1.,0.),bump=vec3(0.),dpx=vec3(.011,0.,0.),dpy=vec3(0.,0.,-.011*facing);
   float rough=.62,metal=.03,ao=.93;
   vec3 albedo=vec3(.217,.164,.126);
   ${roomFloor}
   if(any(isnan(albedo+bump))||isnan(rough+metal+ao)||rough<.13||rough>1.||metal<0.||metal>1.||ao<.5){dest=vec4(1.,0.,1.,0.);return;}
   dest=facing>0.?vec4(pow(max(vec3(0.),albedo*ao*(.93+dot(bump,vec3(1.82,.1,.642)))),vec3(.455)),1.):vec4(rough,metal,.5+bump.z,1.);
 }`]]){
   const shader=gl.createShader(kind)
   gl.shaderSource(shader,src);gl.compileShader(shader)
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
   gl.attachShader(prog,shader)
 }
 gl.linkProgram(prog)
 if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog))
 gl.useProgram(prog);gl.drawArrays(gl.TRIANGLES,0,3)
 let bad=0,low=255,high=0,spread=[]
 for(let k=0;k<5;k++){
   const data=new Uint8Array(size*size*8)
   gl.readPixels(k*size,0,size,size*2,gl.RGBA,gl.UNSIGNED_BYTE,data)
   let sum=0,ss=0
   for(let i=0;i<data.length;i+=4){
     if(data[i+3]!==255)bad++
     if(i>=size*size*4){sum+=data[i];ss+=data[i]**2}
     else{low=Math.min(low,data[i]);high=Math.max(high,data[i])}
   }
   spread.push(Math.sqrt(ss/(size*size)-(sum/(size*size))**2))
 }
 return {bad,spread,low,high,err:gl.getError(),plate:canvas.toDataURL().split(',')[1]}
 },{hash,floorDefinitions,roomFloor})
 const {plate,...values}=stats
 writeFileSync('coursing.png',Buffer.from(plate,'base64'))
 console.log(values)
 assert.equal(values.err,0);assert.equal(values.bad,0)
 assert(values.spread.every(s=>s>3))
}finally{await browser.close()}
