// Hosted WebGL2. Project the #430b registered wing into a fixed depth
// map, move chart zero, then apply production relief compensation. The
// simple analytic sky is a controlled test field, not a game screenshot.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Works,root,library} from '../terrace/load.mjs'
import {bench,save} from './chromeShelf.mjs'
const {camera}=await library('../light/glsl.ts')
const {registerDye}=await library('mobility/workshop/dyes.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const {fleet}=await library('../urban/fleet.ts')
const raw=readFileSync(new URL('light/passes.ts',root),'utf8')
function between(a,b){
 const i=raw.indexOf(a),j=raw.indexOf(b,i+a.length)
 assert(i>0&&j>i,'missing '+a+' -> '+b)
 return raw.slice(i,j)
}
const scheme=between('  vec3 plain=normalize(cross(dFdx(P)','  if(kind==0||drawn.a>.5)')
const prior=scheme.slice(0,scheme.indexOf(';')+1)
assert(scheme.includes('vec2 slope=change')&&scheme.includes('code==249'))
const factors=between('    float gain=(brightness(N)+.02)','  }\n  // Leaves of a crown')
const shader=`
 precision highp float; precision highp int;
 uniform vec2 full,streetLens;
 uniform float skyMips,channel,marker;
 uniform highp sampler2D dataMap;
 out vec4 result;
 ${camera}
 float brightness(vec3 d){return mix(.11,.81,smoothstep(-.457,.466,d.y));}
 void main(){
   ivec2 q=ivec2(gl_FragCoord.xy);
   vec4 data=texelFetch(dataMap,q,0);
   int code=int(channel);
   vec4 drawn=vec4(0.,0.,0.,marker);
   float far=data.w,depth=metres(far);
   vec3 P=worldAt((vec2(q)+.5)/full,depth),V=normalize(observer[3].xyz-P);
   ${scheme}
   if(far==0.){result=vec4(0.);return;}
   if(dot(plain,V)<0.)plain=-plain;
   vec3 N=normalize(data.xyz);
   if(dot(N,V)<0.)N=-N;
   vec4 b=vec4(1.);
   ${factors}
   result=vec4(b.r,plain);
 }`
const vertex=`#version 300 es
 precision highp float;
 layout(location=0) in vec3 position;
 layout(location=1) in vec3 normal;
 layout(location=4) in vec4 portFace;
 out vec3 nominal;
 flat out float selected;
 uniform vec3 eye,aim;
 uniform float focal;
 uniform mat4 orientation;
 void main(){
  vec3 f=normalize(aim-eye),right=normalize(cross(f,vec3(0,1,0))),up=cross(right,f);
  vec3 eyeTo=position-eye;
  float z=dot(f,eyeTo);
  gl_Position=vec4(dot(right,eyeTo)*focal*.5625,dot(up,eyeTo)*focal,z*1.01-.21,z);
  nominal=mat3(orientation)*normal;
  selected=portFace.x==10.&&portFace.z==69.?1.:0.;
 }`
const fragment=`#version 300 es
 precision highp float;
 in vec3 nominal;
 flat in float selected;
 out vec4 result;
 void main(){
   result=vec4(nominal,selected*gl_FragCoord.z);
 }`
const encode=b=>Buffer.from(b.buffer,b.byteOffset,b.byteLength).toString('base64')
const theme=(process.env.THEMES||'badlands').split(',')[0]
const w=new Works()
fleet(w,theme,10,2);registerDye(w,10)
const finish=it=>{for(;;){const s=it.next();if(s.done)return s.value}}
const {panel,data}=finish(prepareWorks(w,false,true))
const asset={indices:encode(Uint32Array.from(data.indices))}
for(const [name,v]of Object.entries({position:data.position,normal:data.normal,panel}))
  asset[name]=encode(Float32Array.from(v))
const report=await bench(page=>page.evaluate(({asset,shader,control,vertex,fragment})=>{
 const {gl:g,program,picture,colour,draw,verify}=lab
 function compile(vs,fs){
  const p=g.createProgram()
  for(const [kind,s] of [[g.VERTEX_SHADER,vs],[g.FRAGMENT_SHADER,fs]]){
   const shader=g.createShader(kind)
   g.shaderSource(shader,s);g.compileShader(shader)
   if(!g.getShaderParameter(shader,g.COMPILE_STATUS)){
     const msg=g.getShaderInfoLog(shader),i=Number(msg.match(/0:(\d+)/)?.[1]??0)
     throw Error(msg+'\n'+s.split('\n').slice(i-4,i+6).join('\n'))
   }
   g.attachShader(p,shader)
  }
  g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p))
  return p
 }
 const current=compile(vertex,fragment)

 const vao=g.createVertexArray();g.bindVertexArray(vao)
 const data=(name,kind=Float32Array)=>new kind(Uint8Array.from(atob(asset[name]),c=>c.charCodeAt(0)).buffer)
 for(const [k,name,n] of [[0,'position',3],[1,'normal',3],[4,'panel',4]]){
   g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer())
   g.bufferData(g.ARRAY_BUFFER,data(name),g.STATIC_DRAW)
   g.enableVertexAttribArray(k);g.vertexAttribPointer(k,n,g.FLOAT,false,0,0)
 }
 const ids=data('indices',Uint32Array)
 g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,g.createBuffer())
 g.bufferData(g.ELEMENT_ARRAY_BUFFER,ids,g.STATIC_DRAW)
 const W=1456,H=819,R=[545,26,867,245]
 const [x0,y0,w,h]=R
 const fb=g.createFramebuffer(),tex=g.createTexture()
 g.bindFramebuffer(g.FRAMEBUFFER,fb);g.bindTexture(g.TEXTURE_2D,tex)
 g.texStorage2D(g.TEXTURE_2D,1,g.RGBA32F,W,H)
 g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,tex,0)
 const d=g.createRenderbuffer()
 g.bindRenderbuffer(g.RENDERBUFFER,d);g.renderbufferStorage(g.RENDERBUFFER,g.DEPTH_COMPONENT24,W,H)
 g.framebufferRenderbuffer(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.RENDERBUFFER,d)
 g.enable(g.DEPTH_TEST);g.enable(g.SCISSOR_TEST);g.viewport(0,0,W,H)
 g.scissor(x0-2,H-y0-h-2,w+4,h+4)
 g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.NEAREST);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.NEAREST)
 const eye=[2.391,.593,-.494],aim=[.921,.463,-.908]
 const [dx,dy,dz]=aim.map((v,i)=>v-eye[i])
 const wide=Math.hypot(dx,dz),len=Math.hypot(wide,dy)
 let fx=0,fy=0
 for(const xx of [.859,.963])for(const yy of [.173,.716])for(const zz of [-1.391,-.442]){
   const x=xx-eye[0],y=yy-eye[1],z=zz-eye[2],q=Math.max(.2,(dx*x+dy*y+dz*z)/len)
   fx=Math.max(fx,Math.abs(dz*x-dx*z)/(wide*q))
   fy=Math.max(fy,Math.abs(y*wide-dy*(dx*x+dz*z)/wide)/(len*q))
 }
 const focal=1/Math.max(fx/(W/H*.829),fy/.795)
 const baseline=program(control),fixed=program(shader),buffer=colour(W,H,{linear:false})
 const results=[],images={}
 let shiftMax=0
 for(const [key,heading,slope,where] of [
  ['copper',Math.atan2(.400155,.874826),0,[-4594.10205078125,40.46491622924805,1061.7958984375]],
  ['uphill',-1.213,.072,[6813.75,506,-9709.2]],
  ['westbound',2.992,-.059,[-7240.1,38.2,4858.04]]]){
   const c=Math.cos(heading),s=Math.sin(heading),f=Math.sin(slope),k=Math.cos(slope)
   const m=[c,0,-s,0,-s*f,k,-c*f,0,s*k,f,c*k,0,0,0,0,1]
   const orient=v=>[0,1,2].map(i=>m[i]*v[0]+m[i+4]*v[1]+m[i+8]*v[2]).concat(0)
   const angles=[
      ...orient([-dz/wide,0,dx/wide]),
      ...orient([-dx*dy/(wide*len),wide/len,-dz*dy/(wide*len)]),
      ...orient([-dx/len,-dy/len,-dz/len])]
   g.bindVertexArray(vao);g.enable(g.DEPTH_TEST)
   g.bindFramebuffer(g.FRAMEBUFFER,fb);g.viewport(0,0,W,H)
   g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT)
   g.useProgram(current)
   const at=key=>g.getUniformLocation(current,key)
   g.uniform3fv(at('eye'),eye);g.uniform3fv(at('aim'),aim);g.uniform1f(at('focal'),focal)
   g.uniformMatrix4fv(at('orientation'),false,m)
   g.drawElements(g.TRIANGLES,ids.length,g.UNSIGNED_INT,0)
   verify('draw registered wing')
   g.disable(g.DEPTH_TEST);g.bindVertexArray(null)
   const read=(p,x,channel=249,strength=1,skyMips=6,marker=0)=>{
     draw(p,buffer,{dataMap:{tex}},{full:[W,H],lens:[W/H/focal,1/focal,0,0],clip:[.21/2.01,21],
       observer:[...angles,...x,1],streetLens:[strength,0],skyMips,channel,marker})
     const out=new Float32Array(w*h*4)
     g.readPixels(x0,H-y0-h,w,h,g.RGBA,g.FLOAT,out)
     verify('read '+key)
     return out
   }
   const old=read(baseline,where),now=read(fixed,where),zero=read(baseline,[0,0,0])
   for(const mode of [[1],[7],[9],[250],[255],[249,0],[249,1,0],[249,1,6,-1]]){
     const q=read(fixed,where,...mode)
     for(let i=0;i<q.length;i++)shiftMax=Math.max(shiftMax,Math.abs(q[i]-old[i]))
   }
   const pic=new Uint8Array(w*h*4*3),span=w*h*4
   for(let j=0;j<w*h;j++)for(let b=0;b<3;b++){
     const i=j*4,chart=[zero,now,old][b][i]
     const v=chart>0?Math.min(255,Math.max(0,121+(chart-1)*294)):0
     pic[i+span*b]=v;pic[i+span*b+1]=v;pic[i+span*b+2]=v;pic[i+span*b+3]=255
   }
   images[key]=picture(w,h*3,pic)
   for(const [patch,u,v,sw,sh]of [
      ['fender',940,74,134,84],['wing',1147,66,198,65],['vent',592,172,165,79]]){
     let n=0,a=0,b=0,c=0,d=0,peak=0
     const delta=(q,j)=>Math.hypot(...[1,2,3].map(i=>q[j+i]-zero[j+i]))
     for(let y=v;y<v+sh;y++)for(let x=u;x<u+sw;x++){
       const j=((h-1-y+y0)*w+x-x0)*4
       if(zero[j]<=0)continue
       n++;a+=(old[j]-zero[j])**2;b+=(now[j]-zero[j])**2
       c+=delta(old,j)**2;d+=delta(now,j)**2;peak=Math.max(peak,Math.abs(now[j]-zero[j]))
     }
     const rms=v=>Math.sqrt(v/n)
     results.push({key,patch,n,oldGain:rms(a),newGain:rms(b),oldN:rms(c),newN:rms(d),peak})
   }
 }
 return {images,results,shiftMax}
},{asset,shader,control:shader.replace(scheme,prior),vertex,fragment}))
save('skyPress',report)
console.table(report.results)
console.log('max control drift',report.shiftMax)
assert(report.shiftMax===0,'changed a control')
for(const r of report.results){
 assert(r.n>5000,'camera '+r.patch)
 assert(r.oldN>.005,'failed to expose quantization '+r.patch)
 assert(r.newN<.004&&r.newN<r.oldN*.03,'plane shifted '+r.patch)
 assert(r.newGain<.004,'diffuse modulation '+r.patch)
}
