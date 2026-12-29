// Hosted only. Pack rimeSite.mjs with this probe.
// MISSION=snowport node tools/capital/dispatch/rimeProof.mjs seatplan/live.json
// Feed the actual thermal cells from the street worker into the production
// deferred weather pass. A neutral base distinguishes snow from painted tile;
// this plate isolates the receiver, without the tower, stalls or night lights.
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'
import {Works,library} from '../terrace/load.mjs'
import {site,from,at,lens} from './rimeSite.mjs'
const {RainShadow}=await library('glazing/rainShadow.ts')
const {curbWalk,walkWidth}=await library('access/frostWalks.ts')
const {soakShader}=await library('../light/rain.ts')
const {deposits,packDeposit}=await library('../light/matter.ts')
const {heatedFloorKind}=await library('../light/glsl.ts')
const {paving}=await library('../urban/terraces.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const {w,id,plots,line,mask,areas}=site(process.argv[2])
const [a,b,u,v,y,,c,s,,,use,seed]=w
assert.equal(id,298)
assert.equal(line,13)
assert.equal(walkWidth,1.83)
assert.ok(Math.abs(curbWalk-8.955)<.00001)
assert.ok(areas.some(r=>r.i===3306))
const work=new Works()
paving(work,...structuredClone(['ice',u,v,mask,false,use-4,plots,seed]))
const task=prepareWorks(work,false,true)
let it=task.next()
while(!it.done)it=task.next()
const {data:{position:p,normal:n,indices:idx},panel}=it.value
const faces=[]
let heated=0
for(let j=0;j<idx.length;j+=3){
  const q=[idx[j],idx[j+1],idx[j+2]]
  if(q.some(k=>Math.abs(p[k*3+1])>.0001||n[k*3+1]<.9))continue
  if(q.every(k=>p[3*k]<-86)||q.every(k=>p[3*k]>-27)||q.every(k=>p[3*k+2]<6)||q.every(k=>p[3*k+2]>16.5))continue
  const hot=q.map(k=>panel[k*4]<-.5)
  assert.ok(hot.every(h=>h===hot[0]))
  for(const k of q)faces.push(p[k*3],p[k*3+2],hot[0]?heatedFloorKind:1)
  if(hot[0])heated++
}
assert.ok(heated>0&&heated<faces.length/9)
const survey=new RainShadow()
survey.begin({x:from[0],y:from[1],z:from[2]})
survey.pavement(0,a,y,b,c,s,u,v,line)
for(const {body:t,d} of areas)survey.address(d,t[8]*4+t[9],t[0],t[4],t[1],t[6],t[7],t[2],t[3])
assert.equal(survey.rows.length,88)
assert.equal(survey.streets,1)
assert.equal(survey.rows[71],y+line)
const rows=Array.from(survey.rows),roofs=survey.roofs
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
const page=await browser.newPage()
const {records,plate}=await page.evaluate(({rows,roofs,w,faces,from,at,lens,deposit,soak,hot})=>{
 const [a,b,,,,,c,s]=w
 const ground=w[4]
 const canvas=document.createElement('canvas')
 const gl=canvas.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true})
 if(!gl)throw Error('WebGL2 unavailable')
 const mat='uniform mat4 observer;uniform vec4 lens;uniform vec2 clip;'
 const plain='#version 300 es\nprecision highp float;'
 const draw=plain+mat+`
 layout(location=0)in vec3 face;
 uniform vec2 bearing;
 out float code;
 void main(){
   vec3 P=vec3(face.x*bearing.x+face.y*bearing.y,0.,face.y*bearing.x-face.x*bearing.y);
   vec3 q=transpose(mat3(observer))*(P-observer[3].xyz);
   float d=-q.z;
   gl_Position=vec4(q.xy/lens.xy-lens.zw*d,((clip.y+clip.x)*d-2.*clip.x*clip.y)/(clip.y-clip.x),d);
   code=face.z;
 }`
 const gbuffer=plain+`
 in float code;
 layout(location=0)out vec4 normal;
 layout(location=1)out vec4 colour;
 layout(location=2)out vec4 meta;
 void main(){
   normal=vec4(128.,255.,0.,255.)/255.;
   colour=vec4(.238,.247,.264,.71);
   meta=vec4(0.,.95,.92,code/255.);
 }`
 const quad=plain+`
 out vec2 vUV;void main(){vUV=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(vUV*2.-1.,0.,1.);}`
 function compile(v,f){
   const prog=gl.createProgram()
   for(const [kind,src] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){
     const shader=gl.createShader(kind)
     gl.shaderSource(shader,src.includes('#version')?src:'#version 300 es\n'+src)
     gl.compileShader(shader)
     if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader).slice(0,720))
     gl.attachShader(prog,shader)
   }
   gl.linkProgram(prog)
   if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog))
   return prog
 }
 const drawProgram=compile(draw,gbuffer),weather=compile(quad,soak)
 const mesh=gl.createVertexArray()
 gl.bindVertexArray(mesh)
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(faces),gl.STATIC_DRAW)
 gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0)
 gl.bindVertexArray(null)
 const unit=v=>{const size=Math.hypot(...v);return v.map(x=>x/size)}
 const cross=([x,y,z],[j,k,l])=>[y*l-z*k,z*j-x*l,x*k-y*j]
 const front=unit(at.map((x,i)=>x-from[i])),right=unit(cross(front,[0,1,0])),up=unit(cross(right,front))
 const id=(x=0,y=0,z=0)=>[1,0,0,0,0,1,0,0,0,0,1,0,x,y,z,1]
 function texture(unit,W,H,depth=false,data=null){
   const q=gl.createTexture()
   gl.activeTexture(gl.TEXTURE0+unit)
   gl.bindTexture(gl.TEXTURE_2D,q)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
   gl.texImage2D(gl.TEXTURE_2D,0,depth?gl.DEPTH_COMPONENT24:gl.RGBA8,W,H,0,depth?gl.DEPTH_COMPONENT:gl.RGBA,depth?gl.UNSIGNED_INT:gl.UNSIGNED_BYTE,data)
   return q
 }
 texture(0,1,1,false,new Uint8Array([128,128,128,128]))
 const attachments=[gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1,gl.COLOR_ATTACHMENT2]
 const photos=document.createElement('canvas')
 photos.width=1440;photos.height=336*2+384*2+4*29
 const ctx=photos.getContext('2d')
 ctx.fillStyle='#132027';ctx.fillRect(0,0,photos.width,photos.height)
 let top=0
 const records=[]
 function scene(name,W,H,observer,extent){
   const target=(slot,depth)=>{
     const buffer=gl.createFramebuffer()
     gl.bindFramebuffer(gl.FRAMEBUFFER,buffer)
     attachments.forEach((where,i)=>gl.framebufferTexture2D(gl.FRAMEBUFFER,where,gl.TEXTURE_2D,texture(slot+i,W,H),0))
     gl.drawBuffers(attachments)
     if(depth)gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,texture(4,W,H,true),0)
     if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('bad target')
     return buffer
   }
   const base=target(1,true),processed=target(5,false)
   const at=(p,n)=>gl.getUniformLocation(p,n)
   function camera(p){
     gl.useProgram(p)
     gl.uniformMatrix4fv(at(p,'observer'),false,observer)
     gl.uniform4fv(at(p,'lens'),extent)
     gl.uniform2f(at(p,'clip'),.45,2200)
   }
   function read(i){
     const bytes=new Uint8Array(W*H*4)
     gl.readBuffer(attachments[i])
     gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
     const err=gl.getError()
     if(err)throw Error('webgl '+err+' '+name)
     return bytes
   }
   gl.viewport(0,0,W,H)
   gl.bindFramebuffer(gl.FRAMEBUFFER,base);gl.bindVertexArray(mesh)
   camera(drawProgram)
   gl.uniform2f(at(drawProgram,'bearing'),c,s)
   gl.clearColor(0,0,0,0)
   gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT)
   gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL)
   gl.drawArrays(gl.TRIANGLES,0,faces.length/3)
   gl.disable(gl.DEPTH_TEST);gl.bindVertexArray(null)
   const groundMeta=read(2)
   gl.bindFramebuffer(gl.FRAMEBUFFER,processed)
   camera(weather)
   const loc=n=>at(weather,n)
   gl.uniform2f(loc('full'),W,H)
   ;['surfaceNormal','surfaceBase','surfaceMeta','depthMap'].forEach((n,i)=>gl.uniform1i(loc(n),i+1))
   gl.uniform4f(loc('localCeiling'),roofs,1,0,1)
   gl.uniform4f(loc('pile'),1,1,20,90)
   gl.uniform4f(loc('plan'),0,0,100,100)
   gl.uniform4f(loc('fall'),0,0,.105,0)
   gl.uniform2f(loc('snowWind'),.917,.399)
   gl.uniform4fv(loc('deposit[0]'),deposit)
   gl.uniform3f(loc('sunward'),.5,.8,.2)
   gl.uniform1f(loc('detailGrain'),extent[1]*2/H)
   gl.uniform1f(loc('most'),.125)
   gl.uniformMatrix4fv(loc('toSite'),false,id(a,ground,b))
   const dry=[...rows];dry[71]=ground
   function drive(apply,yard=1,rise=0){
     gl.uniform4fv(loc('localSection[0]'),apply?rows:dry)
     gl.uniform1f(loc('yard'),yard)
     gl.uniformMatrix4fv(loc('localMap'),false,id(a,ground+rise,b))
     gl.drawArrays(gl.TRIANGLES,0,3)
     return {ink:read(1),mix:read(2),normal:read(0)}
   }
   const before=drive(false),after=drive(true)
   const result={name,cold:0,warm:0,changed:0,warmChange:0,otherClimate:0,high:0,drip:0,dripBefore:0,dripAfter:0,edge:0,edgeBefore:0,edgeAfter:0,field:0,snow:0,scuff:0,pressure:0,missing:0}
   function changed(A,B,k){
     for(const layer of ['ink','mix','normal'])for(let i=k;i<k+4;i++)if(A[layer][i]!==B[layer][i])return true
     return false
   }
   if(name==='Plan'){
     for(const [key,climate,h] of [['otherClimate',0,0],['high',1,.15]]){
       const x=drive(false,climate,h),z=drive(true,climate,h)
       for(let i=0;i<x.ink.length;i+=4)if(changed(x,z,i))result[key]++
     }
   }
   for(let j=0;j<H;j++)for(let i=0;i<W;i++){
     const k=(j*W+i)*4,kind=groundMeta[k+3]
     const diff=changed(before,after,k)
     if(kind===hot){result.warm++;if(diff)result.warmChange++}
     if(kind===1){result.cold++;if(diff)result.changed++}
     if(name!=='Plan')continue
     const X=Math.abs(-42.5-(i+.5-W*.5)/60),Z=10.9+(j+.5-H*.5)/60
     const start=before.ink[k],end=after.ink[k]
     if(!kind){result.missing++;continue}
     if(kind!==1)continue
     const cut=Math.abs(X-45)-1.51
     if(Z>13.01&&Z<13.2&&cut>.08){
       result.drip++
       if(start>138)result.dripBefore++
       if(end>100)result.dripAfter++
     }
     if(Z>8.955&&Z<11.17&&cut>.001){
       const edge=Math.min(Z-8.955,11.17-Z,cut)
       if(edge<.075){result.edge++;if(start>150)result.edgeBefore++;if(end>115)result.edgeAfter++}
       if(edge>.15){
         result.field++
         if(end>172)result.snow++
         if(start-end>37)result.scuff++
         if(after.mix[k+2]<221&&after.ink[k]>85)result.pressure++
       }
     }
   }
   records.push(result)
   for(const [label,pixel] of [['Geometric cut',before],['Surveyed melt and compacted snow',after]]){
     const art=ctx.createImageData(W,H)
     for(let j=0;j<H;j++)for(let i=0;i<W;i++){
       const k=(j*W+i)*4,m=((H-j-1)*W+i)*4
       const shade=.52+.48*pixel.mix[k+2]/255
       for(let t=0;t<3;t++)art.data[m+t]=pixel.ink[k+t]*shade
       art.data[m+3]=255
     }
     ctx.fillStyle='#f0eee9';ctx.font='15px sans-serif'
     ctx.fillText(name+'    /    '+label+'    /    Frost 298    ·    deferred albedo, uniform incident light',16,top+20)
     ctx.putImageData(art,(photos.width-W)/2,top+29)
     top+=H+29
   }
 }
 const scale=Math.tan(lens.fov/2)/lens.height
 scene('Camera 301',1360,336,[...right,0,...up,0,...front.map(f=>-f),0,from[0]-a,from[1]-ground,from[2]-b,1],
      [1360*scale,336*scale,0,1-lens.height/336])
 scene('Plan',1440,384,[-c,0,s,0,s,0,c,0,0,1,0,0,-42.5*c+10.9*s,10,42.5*s+10.9*c,1],[1.2,.32,0,0])
 return {records,plate:photos.toDataURL('image/jpeg',.967).split(',')[1]}
},{rows,roofs,w,faces,from,at,lens,deposit:packDeposit(deposits.snow),soak:soakShader,hot:heatedFloorKind})
console.log({id,triangles:faces.length/9,heated,roofs,records})
writeFileSync('rime.jpg',Buffer.from(plate,'base64'))
writeFileSync('rime.json',JSON.stringify(records,null,2))
for(const r of records){
  assert.ok(r.cold>18000&&r.warm>18000)
  assert.equal(r.warmChange+r.otherClimate+r.high,0)
  assert.ok(r.changed>.25*r.cold)
}
const r=records[1]
assert.ok(r.drip>10000&&r.dripBefore>.84*r.drip&&r.dripAfter<r.drip*.005)
assert.ok(r.edge>8600&&r.edgeBefore>.92*r.edge&&r.edgeAfter<r.edge*.05)
assert.ok(r.field>90000&&r.snow>.37*r.field&&r.scuff>.105*r.field&&r.pressure>.012*r.field)
assert.ok(r.missing<.001*1440*384)
console.log('Frost 298 / 3306 receiver clear')
}finally{await browser.close()}
