// Node 24, hosted. Run the real #430 wing and door through moving dye,
// presswork, derivative and normal anti-aliasing in WebGL 2. Holding clip
// XY and Z fixed isolates the return from a change of survey origin.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Works,root,library} from '../terrace/load.mjs'
import {bench,save} from './chromeShelf.mjs'
const {registerDye,coachDye}=await library('mobility/workshop/dyes.ts')
const {roadLot,roadDemand,trafficPaint}=await library('mobility/trafficPaint.ts')
const {chassis}=await library('mobility/workshop/identity.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const {fleet}=await library('../urban/fleet.ts')
const {fleetGLSL}=await library('../light/vehicles.ts')
const text=f=>readFileSync(new URL(f,root),'utf8')
const raw=text('light/port.ts')
function between(a,b){
 const i=raw.indexOf(a),j=raw.indexOf(b,i+a.length)
 assert(i>0&&j>i,'missing '+a+' -> '+b)
 return raw.slice(i,j)
}
const tag=between('#if defined(LUMEN) && defined(MOTOR_TRACTION)','\n`')
const write=between('#ifdef MOBILE_PRESS_DATUM','    lumenP=positionUpdated')
const press=(between('// Negative lots are','else fleetWear(')+between('else fleetWear(',';')+';')
 .replace('$'+'{layers.enamel}','1').replace('$'+'{layers.rubber}','5')
const blend=between('// Tilt the world normal',"${kind === 'metal' ? passageLight").replace(/\$\{kind === 'metal' \? '([^']+)' : '[^']+'\}/g,'$1')
assert(blend.includes('datum=componentP')&&!blend.includes('$'+'{'))
assert(raw.includes('definitions: pressDatum +')&&raw.includes('pressDatum + surfaceOutputs'))
assert.match(text('port/finish.ts'),/fitted=portFace;\s*\$\{coachDye\}/)
const encode=b=>Buffer.from(b.buffer,b.byteOffset,b.byteLength).toString('base64')
const headers=['#version 300 es','precision highp float;precision highp int;',
 '#define LUMEN','#define THIN_INSTANCES','#define DIFFUSE','#define UV1',
 '#define VERTEXCOLOR','#define PORT_FACE','#define MOTOR_TRACTION',tag].join('\n')
const vertex=[headers,`
 layout(location=0)in vec3 position;layout(location=1)in vec3 normal;
 layout(location=2)in vec4 colour;layout(location=3)in vec2 uv;layout(location=4)in vec4 portFace;
 uniform mat4 finalWorld;
 uniform vec4 motorDemand,motorPhase;
 uniform vec3 eye,aim;
 uniform float focal;
 out vec2 vDiffuseUV,motorLights;
 out vec4 vColor,fitted;
 out vec3 componentP,vPositionW,lumenP,lumenN;
 void main(){
  vec3 f=normalize(aim-eye),right=normalize(cross(f,vec3(0,1,0))),up=cross(right,f);
  vec3 eyeTo=position-eye;
  float z=dot(f,eyeTo);
  gl_Position=vec4(dot(right,eyeTo)*focal*.5625,dot(up,eyeTo)*focal,z*1.01-.21,z);
  vec3 positionUpdated=position;
  vPositionW=(finalWorld*vec4(positionUpdated,1.)).xyz;
  componentP=position;
  lumenP=positionUpdated;lumenN=normal;
  vDiffuseUV=uv;vColor=colour;fitted=portFace;motorLights=motorDemand.zw;
 `,coachDye,write,'}'].join('\n')
const fragment=[headers,`
 in vec2 vDiffuseUV,motorLights;
 in vec4 vColor,fitted;
 in vec3 componentP,vPositionW,lumenP,lumenN;
 uniform mat4 finalWorld;
 uniform vec3 eye;
 out vec4 result;
`,between('float lumenHash(','void lumenTap('),fleetGLSL,trafficPaint,`
 void main(){
  int stock=int(floor(fitted.z+.5));
  int layer=(stock==65||stock==66)?2:(stock==67||stock==73)?5:1;
  float metal=stock==65?.85:stock==66?.95:0.,ao=1.;
  float rough=stock>=64?fitted.w:.44,kindOut=1.;
  vec3 n=normalize(lumenN),dpx=dFdx(lumenP),dpy=dFdy(lumenP);
  vec3 albedo=pow(max(vColor.rgb,vec3(0.)),vec3(2.2)),bump=vec3(0.),glow=vec3(0.);
  vec3 viewDirectionW=normalize(mat3(finalWorld)*(eye-lumenP));
  vec3 N=normalize(mat3(finalWorld)*lumenN);
  if(dot(N,viewDirectionW)<0.)N=-N;
  if(!pressDatumAt(motorLights,fitted.xyz,vDiffuseUV.y)){
    result=vec4(0.);return;
  }
`,press,blend,`
  result=vec4(N,rough);
 }`].join('\n')
const modes=
  [[10,69,-1,0,-1,1],[17,69,-1,0,-998,1],[11,69,-1,3,-98,1],
   [220,72,-1,0,-1,1],[224,72,-1,0,-1,1],[14,69,-1,0,-3,1],
   [10,69,-1,4,-1,0],[17,69,-1,4,-1,0],[10,69,-1,0,2,0],
   [0,72,-1,0,-1,0],[10,71,-10,0,-1,0],[10,67,-31,0,-1,0],
   [10,69,-13,0,-1,0],[10,69,0,0,-1,0],[213,69,-1,0,-1,0],
   [15,69,-1,0,-1,0],[16,69,-1,0,-1,0],[10,66,-1,0,-1,0],
   [0,68,-1,0,-1,0],[0,64,-1,0,-1,0],[0,70,-1,0,-1,0]]
const theme=(process.env.THEMES||'badlands').split(',')[0]
const stats=[],finish=it=>{for(;;){const s=it.next();if(s.done)return s.value}}
let asset
for(const id of [0,4,10,11,12,13,14,17])for(const d of [0,1,2]){
 const w=new Works()
 fleet(w,theme,id,d)
 registerDye(w,id)
 const {panel,data}=finish(prepareWorks(w,false,true)),{indices,position,normal,color,uv}=data
 const selected=new Uint8Array(position.length/3)
 let count=0
 for(let j=0;j<selected.length;j++){
   const coat=panel[4*j],stock=panel[4*j+2],v=uv[2*j+1]
   if(id===0||id===4){if(stock!==72||coat!==220+id)continue}
   else if(stock!==69||coat!==id)continue
   assert(Math.abs(v+1)<.25,'unexpected registered UV '+[id,d,j,v])
   selected[j]=1;count++
 }
 let split=0
 for(let j=0;j<indices.length;j+=3){
   const a=selected[indices[j]]+selected[indices[j+1]]+selected[indices[j+2]]
   if(a===1||a===2)split++
 }
 stats.push({id,d,count,split})
 if(id===10&&d===2){
   asset={indices:encode(Uint32Array.from(indices)),demand:roadDemand(roadLot(theme,chassis(id)),16,0)}
   for(const [name,v] of Object.entries({position,normal,color,uv,panel}))asset[name]=encode(Float32Array.from(v))
 }
}
console.table(stats)
const report=await bench(page=>page.evaluate(({fragment,vertex,headers,asset,modes})=>{
 const {gl:g,verify,picture,program,colour,pixels,discard}=lab
 const gate=program(headers.replace('#version 300 es\n','')+'\nout vec4 result;void main(){' +
   modes.map(([id,s,v,x,y],i)=>'if(int(gl_FragCoord.x)=='+i+')result=vec4(pressDatumAt(vec2('+x+','+y+'),vec3('+id+',0,'+s+'),'+v+'.)?1.:0.);').join('')+'}')
 const test=colour(modes.length,1)
 const values=pixels(lab.draw(gate,test,{},{}))
 for(let j=0;j<modes.length;j++)if(values[4*j]!==modes[j][5])throw Error('gate drift '+modes[j])
 discard(test)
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
 const prior=compile(vertex,fragment.replace('datum=componentP;','datum=vPositionW;'))
 const vao=g.createVertexArray();g.bindVertexArray(vao)
 const data=(name,kind=Float32Array)=>new kind(Uint8Array.from(atob(asset[name]),c=>c.charCodeAt(0)).buffer)
 for(const [k,name,n] of [[0,'position',3],[1,'normal',3],[2,'color',4],[3,'uv',2],[4,'panel',4]]){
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
 g.scissor(x0,H-y0-h,w,h)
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
 const draw=(program,heading,tilt,origin)=>{
   const c=Math.cos(heading),s=Math.sin(heading),f=Math.sin(tilt),k=Math.cos(tilt)
   const m=[c,0,-s,0,-s*f,k,-c*f,0,s*k,f,c*k,0,...origin,1]
   g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT)
   g.useProgram(program)
   const at=key=>g.getUniformLocation(program,key)
   g.uniform3fv(at('eye'),eye);g.uniform3fv(at('aim'),aim);g.uniform1f(at('focal'),focal)
   g.uniform4f(at('motorDemand'),.714,0,0,asset.demand)
   g.uniform4f(at('motorPhase'),0,0,2,0)
   g.uniformMatrix4fv(at('finalWorld'),false,m)
   g.drawElements(g.TRIANGLES,ids.length,g.UNSIGNED_INT,0)
   let out=new Float32Array(w*h*4)
   g.readPixels(x0,H-y0-h,w,h,g.RGBA,g.FLOAT,out)
   verify('normal replay')
   return out
 }
 const results=[],images={}
 for(const [key,heading,slope,shift]of [
   ['copper',Math.atan2(.400155,.874826),0,[-4596.08,39.87,1063.24]],
   ['uphill',-1.213,.072,[6813.75,506,-9709.2]],
   ['westbound',2.992,-.059,[-7240.1,38.2,4858.04]]]){
   const zero=draw(prior,heading,slope,[0,0,0])
   const before=draw(prior,heading,slope,shift),now=draw(current,heading,slope,shift)
   const pic=new Uint8Array(w*h*4*3)
   let n=0,raw=0,fixed=0,peak=0,rawR=0,newR=0
   for(let i=0;i<w*h;i++){
     const j=i*4,span=w*h*4
     for(let m=0;m<3;m++)pic[j+span*m+3]=255
     if(zero[j+3]<=0)continue
     n++
     const gap=a=>Math.hypot(a[j]-zero[j],a[j+1]-zero[j+1],a[j+2]-zero[j+2])
     const q=gap(before),z=gap(now)
     raw+=q*q;fixed+=z*z;peak=Math.max(z,peak)
     rawR+=(before[j+3]-zero[j+3])**2;newR+=(now[j+3]-zero[j+3])**2
     // False-colour relief. Surface Y in two upper bands, measured
     // angular error in the red/green pair below (old/new respectively).
     for(let b=0;b<3;b++){
       pic[j+span*2+b]=Math.min(255,Math.max(0,125+before[j+1]*971))
       pic[j+span+b]=Math.min(255,Math.max(0,125+now[j+1]*971))
       pic[j+b]=b===0?Math.min(255,Math.round(6300*q)):b===1?Math.min(255,Math.round(6300*z)):0
     }
   }
   results.push({key,n,rms:Math.sqrt(raw/n),fixed:Math.sqrt(fixed/n),peak,oldRough:Math.sqrt(rawR/n),newRough:Math.sqrt(newR/n)})
   images[key]=picture(w,h*3,pic)
 }
 return {gates:modes.length,focal,results,images}
},{asset,headers,vertex,fragment,modes}))
save('pressDatum',{...report,stats})
console.table(report.results)
console.log('gates',report.gates,'focal',report.focal)
for(const row of report.results){
 assert(row.n>5000&&row.rms>.00003,'unresolved old shifts '+row.key)
 assert(row.fixed<.00003&&row.fixed<row.rms*.02,'normal survives '+row.key)
 assert(row.newRough<.0005,'variance survives '+row.key)
}
assert(stats.every(s=>s.split===0&&s.count>0),'split or absent selection')
