// Hosted. Real fixture ownership, table state, WebGL2 diffuse pool and
// direction fields. The two captured programs use the same depth and lamps.
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {readFileSync} from 'node:fs'
import {bench,save} from './chromeShelf.mjs'
const target=new URL('../../../apps/web/src/sandbox/light/haze.ts',import.meta.url)
const scope=registerHooks({load(id,ctx,next){
 if(id!==target.href)return next(id,ctx)
 return {format:'module-typescript',shortCircuit:true,source:readFileSync(target,'utf8')+
   '\nexport {poolVertex,poolFragment,vertexHead,sources}\n'}
}})
const {library,root}=await import('../terrace/load.mjs')
const {Haze,poolVertex,poolFragment,vertexHead,sources,COARSE}=await import(target)
const {camera}=await library('../light/glsl.ts')
const {EMBER}=await library('../light/embers.ts')
scope.deregister()
assert.equal(EMBER,12)
assert.equal(COARSE,4)
assert.match(readFileSync(new URL('urban/illuminance.ts',root),'utf8'),/screenPools:\s*true/)
const transform=[1,0,0,0,0,1,0,0,0,0,1,0,13,3,-4,1]
const rootNode={isEnabled:()=>true,computeWorldMatrix:()=>({m:transform})}
function table(id,count,screenPools=false){
 const data=new Float32Array(EMBER*count)
 for(let k=0;k<count;k++)data.set([k,4,2,id+k,.86,1.08,1,.185,-1,0,0,0],k*EMBER)
 return {root:rootNode,data,count,screenPools}
}
const streets={limit:11,data:new Float32Array(11*EMBER),texture:{update(){}},count:0}
const ctx={streets,ready:true,on:true}
const survey=(inputs,expected,low,high)=>{
 ctx.local=new Set(inputs)
 Haze.prototype.prepareStreets.call(ctx)
 assert.equal(streets.count,expected.length)
 assert.deepEqual([ctx.panelStart,ctx.panelEnd],[low,high])
 for(const [j,id] of expected.entries()){
  const k=j*EMBER
  assert.equal(streets.data[k+3],id)
  assert.equal(streets.data[k+8],-1)
  assert.equal(streets.data[k+7],Math.fround(.185))
  assert.deepEqual(Array.from(streets.data.subarray(k,k+3)),[13+(id%10),7,-2])
 }
}
const muted={...table(90,3,true),root:{isEnabled:()=>false}}
survey([table(10,3,true),table(20,1)],[10,11,12,20],0,3)
survey([table(10,3),muted],[10,11,12],0,0)
survey([],[],0,0)
survey([table(20,2),table(40,4,true),table(60,3),muted,table(80,4,true)],
       [20,21,40,41,42,43,80,81,60,61,62],2,8)
let interval,records=[]
const gl={clearBufferfv(){},drawArraysInstanced(){records.push(interval)}}
const tex={count:1,texture:{getInternalTexture(){}}}
streets.texture=tex.texture
Object.assign(ctx,{
 engine:{_gl:gl,enableEffect(){},setAlphaMode(){},depthCullingState:{},applyStates(){},bindVertexArrayObject(){},_unbindVertexArrayObject(){}},
 effects:{pool:{setMatrix(){},setFloat(){},setFloat4(){},_bindTexture(){},
   setFloat2(k,u,v){if(k==='panelRows')interval=[u,v]}}},
 pools:true,airport:true,still:{halo:tex},live:tex,
})
const draw=()=>Haze.prototype.draw.call(ctx,'pool',{sunHeight:-.5,cloud:.2,precipitation:0,sight_m:4000,sunshine:1,forward:.63},{},[640,360],1,()=>{})
draw()
assert.deepEqual(records,[[0,0],[0,0],[2,8]])
records=[]
ctx.airport=false
draw()
assert.deepEqual(records,[[2,8]])
console.log('table admission, disabled sites, paired roots, bound range and apron reset passed')
// The castings31 pool, held verbatim as an off-target control.
const oldVertex = vertexHead + camera + sources + String.raw`
flat out vec3 vAt,vLight,vAxis;
flat out vec2 vSpan;     // radius, reach
// The tangents between which a ball is seen along one axis of the view, where
// z runs ahead. The first is larger than the second when it lies behind.
vec2 seenFrom(float x,float z,float r){
  float d=length(vec2(x,z));
  if(d<=r*1.001)return vec2(-99.,99.);
  float a=atan(x,z),h=asin(r/d);
  if(a-h>1.55||a+h<-1.55)return vec2(1.,-1.);
  return vec2(tan(max(a-h,-1.55)),tan(min(a+h,1.55)));
}
void main(){
  Ember e=emberAt(gl_InstanceID);
  vec3 to=e.at-observer[3].xyz,v=to*mat3(observer);
  float reach=min(sqrt(e.power/.12),90.);
  vAt=e.at;vLight=e.color*e.power;vAxis=e.axis;vSpan=vec2(e.beat<0.?-e.radius:e.radius,reach);
  gl_Position=vec4(2.,2.,2.,1.);
  if(reach<.6||v.z>reach)return;
  vec2 x=seenFrom(v.x,-v.z,reach),y=seenFrom(v.y,-v.z,reach);
  if(x.x>x.y||y.x>y.y)return;
  vec2 low=vec2(x.x,y.x)/lens.xy-lens.zw,high=vec2(x.y,y.y)/lens.xy-lens.zw;
  if((high.y-low.y)*full.y<10.||any(greaterThan(low,vec2(1.)))||any(lessThan(high,vec2(-1.))))return;
  gl_Position=vec4(clamp(mix(low,high,vec2(gl_VertexID&1,gl_VertexID>>1)),-1.,1.),0.,1.);
}`
const oldFragment = String.raw`
precision highp float;
precision highp int;
uniform highp sampler2D depthMap;
uniform vec2 full;
flat in vec3 vAt,vLight,vAxis;
flat in vec2 vSpan;
layout(location=0) out vec4 outColor;
layout(location=1) out vec4 outWay;   // direction times brightness, brightness
` + camera + String.raw`
void main(){
  ivec2 q=min(ivec2(gl_FragCoord.xy)*COARSE+COARSE/2,ivec2(full)-1);
  float far=texelFetch(depthMap,q,0).r;
  if(far>=.999999)discard;
  vec3 P=worldAt((vec2(q)+.5)/full,metres(far)),L=vAt-P;
  float d2=dot(L,L),d=sqrt(d2);
  if(d>=vSpan.y)discard;
  L/=max(d,1e-3);
  float window=1.-pow(d/vSpan.y,4.);
  float lobe=max(0.,-dot(vAxis,L))+.25*(1.-length(vAxis));
  if(vSpan.x<0.){
    // A full-cutoff lens does not illuminate the sky. Check two
    // intermediate depths across the bright core, where a flyover
    // or an enclosed loading bay can occlude the road below.
    lobe*=smoothstep(.19,.69,-dot(vAxis,L));
    if(lobe<.0001)discard;
    if(d>6.&&d<46.){
      mat3 axis=transpose(mat3(observer));
      for(int j=0;j<2;j++){
        vec3 v=axis*((P-observer[3].xyz)+L*d*(.28+.421*float(j)));
        if(v.z>=-clip.x)continue;
        vec2 uv=(v.xy/-v.z/lens.xy-lens.zw)*.5+.5;
        if(any(lessThan(uv,vec2(0.)))||any(greaterThanEqual(uv,vec2(1.))))continue;
        float depth=metres(texelFetch(depthMap,ivec2(uv*full),0).r);
        float gap=-v.z-depth;
        // An unrelated foreground object cannot block the lamp.
        float hit=smoothstep(.053+.0014*depth,.31+.0014*depth,gap)
          *(1.-smoothstep(.19*d+1.,.31*d+2.,gap));
        lobe*=1.-.91*hit;
      }
    }
  }
  vec3 sent=vLight*(lobe*window*window/(d2+vSpan.x*vSpan.x+.3));
  float bright=dot(sent,vec3(.2126,.7152,.0722));
  outColor=vec4(sent,1.);outWay=vec4(L*bright,bright);
}`.replaceAll('COARSE', String(COARSE))


function measure({coarse,oldVertex,oldFragment,poolVertex,poolFragment}){
 const {gl:g,verify,picture}=globalThis.lab
 const W=640,H=360,w=W/coarse,h=H/coarse
 const cx=79,cy=44,xp=cx*coarse+coarse/2+.5,yp=cy*coarse+coarse/2+.5
 const lens=[.8,.45,1.-2*xp/W,1.-2*yp/H],clip=[.1,500]
 const matrix=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]
 const project=z=>(1-clip[0]/z)/(1-clip[0]/clip[1])
 const test=(ok,why,d)=>{if(!ok)throw Error(why+' '+JSON.stringify(d))}
 const program=(v,f)=>{
  const p=g.createProgram()
  for(const [k,src] of [[g.VERTEX_SHADER,v],[g.FRAGMENT_SHADER,f]]){
   const s=g.createShader(k)
   g.shaderSource(s,'#version 300 es\n'+src);g.compileShader(s)
   if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(s))
   g.attachShader(p,s)
  }
  g.linkProgram(p)
  if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p))
  return p
 }
 const a=program(oldVertex,oldFragment),b=program(poolVertex,poolFragment)
 const buffer=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,buffer)
 const texture=(unit,internal,n,m)=>{
  const t=g.createTexture();g.activeTexture(g.TEXTURE0+unit);g.bindTexture(g.TEXTURE_2D,t)
  g.texStorage2D(g.TEXTURE_2D,1,internal,n,m)
  for(const k of [g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(g.TEXTURE_2D,k,g.NEAREST)
 }
 for(let i=0;i<2;i++){
  texture(3+i,g.RGBA32F,w,h)
  g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0+i,g.TEXTURE_2D,g.getParameter(g.TEXTURE_BINDING_2D),0)
 }
 g.drawBuffers([g.COLOR_ATTACHMENT0,g.COLOR_ATTACHMENT1])
 test(g.checkFramebufferStatus(g.FRAMEBUFFER)===g.FRAMEBUFFER_COMPLETE,'GL framebuffer',null)
 g.viewport(0,0,w,h)
 texture(0,g.R32F,W,H);texture(1,g.RGBA32F,3,1)
 const depth=new Float32Array(W*H)
 let activeMap
 function setup(s){
  const key=JSON.stringify([s.wall,s.start,s.end,s.offset,s.floor])
  if(key===activeMap)return
  activeMap=key
  const z=s.floor??8
  depth.fill(project(z))
  if(s.wall)for(let j=0;j<H;j++)for(let i=0;i<W;i++){
    const x=(i+.5-xp)*z/400+(s.offset??0),y=(j+.5-yp)*z/400
    if(x>=(s.start??.72)&&x<=(s.end??2.96)&&Math.abs(y)<1.68)depth[j*W+i]=project(s.wall)
  }
  g.activeTexture(g.TEXTURE0)
  g.texSubImage2D(g.TEXTURE_2D,0,0,0,W,H,g.RED,g.FLOAT,depth)
 }
 function image(p,s,all=false){
  setup(s)
  const {bearing=0,x=4,y=0,r=.31,k=0,power=28,n=1,mark=[0,1],floor=8,delta=0}=s
  const c=Math.cos(bearing),t=Math.sin(bearing)
  const [tx,ty,tz]=bearing?[4712.25,416,-5631.25]:[0,0,0]
  const transform=[c,0,-t,0,0,1,0,0,t,0,c,0,tx,ty,tz,1]
  const z=delta-floor,len=Math.hypot(x,y,delta)
  const row=[tx+c*x+t*z,ty+y,tz+c*z-t*x,power,1.1,.86,.61,r,
    -n*(c*x+t*delta)/len,-n*y/len,n*(t*x-c*delta)/len,k]
  g.activeTexture(g.TEXTURE1)
  g.texSubImage2D(g.TEXTURE_2D,0,0,0,3,1,g.RGBA,g.FLOAT,new Float32Array(row))
  g.useProgram(p)
  const u=k=>g.getUniformLocation(p,k)
  g.uniformMatrix4fv(u('observer'),false,transform)
  g.uniformMatrix4fv(u('siteToWorld'),false,matrix)
  g.uniform1i(u('embers'),1);g.uniform1i(u('depthMap'),0)
  g.uniform4fv(u('lens'),lens);g.uniform2fv(u('clip'),clip);g.uniform2f(u('full'),W,H)
  g.uniform1f(u('clock'),0.);g.uniform4f(u('beam'),.0006,.6,1,.001)
  g.uniform2fv(u('panelRows'),mark)
  g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT)
  g.drawArraysInstanced(g.TRIANGLE_STRIP,0,4,1)
  const take=(j,many)=>{
    g.readBuffer(g.COLOR_ATTACHMENT0+j)
    const out=new Float32Array((many?w*h:1)*4)
    if(many)g.readPixels(0,0,w,h,g.RGBA,g.FLOAT,out)
    else g.readPixels(cx,cy,1,1,g.RGBA,g.FLOAT,out)
    verify('read pool')
    return out
  }
  const col=take(0,all)
  if(all)return col
  return [...col,...take(1,false)]
 }
 const probes={}
 function check(id,s,lo=1,hi=1){
  const old=image(a,s),now=image(b,s),gain=now[7]/old[7]
  const why={id,s,old,now,gain}
  test(old.every(Number.isFinite)&&now.every(Number.isFinite)&&old[7]>1e-6,'invalid control',why)
  test(gain>=lo-.00002&&gain<=hi+.00002,'direction gain',why)
  for(let j=0;j<8;j++){
   if(lo===1&&hi===1)test(old[j]===now[j],'outside scope changed',why)
   else test(Math.abs(now[j]-old[j]*(j===3?1:gain))<.00012,'colour/normal bias',why)
  }
  probes[id]=+gain.toFixed(6)
 }
 const screen={wall:7.4}
 check('open',{})
 check('blocked',screen,.19,.34)
 check('rotated',{...screen,bearing:-1.129},.19,.34)
 check('crossing',{...screen,delta:.47},.19,.39)
 check('near post',{...screen,start:.83,end:1.31},.43,.59)
 check('far post',{...screen,start:2.17,end:2.61},.43,.59)
 check('foreground',{wall:2.4})
 check('shallow',{wall:7.975})
 check('behind',{wall:9.4})
 check('cropped',{...screen,start:5.58,end:6.7,x:14,power:188})
 check('weak',{...screen,power:2.19})
 check('point',{...screen,r:.12})
 check('strobe',{...screen,k:1})
 check('billboard',{...screen,r:3.1})
 check('warning',{...screen,n:0})
 check('headlamp',{...screen,r:.182,mark:[1,2]})
 check('airport',{...screen,mark:[0,0]})
 check('cutoff',{...screen,k:-1})
 check('far',{floor:74,wall:73.55})
 const sheets={}
 const tile=(name,opts)=>{
   const left=image(a,opts,true),right=image(b,opts,true)
   const out=new Uint8Array(2*w*h*4)
   let dark=0,clear=0
   for(let j=0;j<h;j++)for(let i=0;i<w;i++){
     const k=4*(j*w+i)
     if(left[k]>right[k]+.015)dark++
     if(left[k]===right[k]&&left[k]>.05)clear++
     for(let m=0;m<2;m++){
       const p=4*(2*j*w+i+m*w),t=m?right:left
       for(let q=0;q<3;q++)out[p+q]=255*Math.sqrt(t[k+q]/(1+t[k+q]))
       out[p+3]=255
     }
   }
   test(dark>20&&clear>20,'blocked and exposed', {dark,clear})
   sheets[name]=picture(w*2,h,out)
 }
 tile('post',{...screen,delta:.15,start:1.06,end:1.94})
 tile('bank',{...screen,delta:.15})
 return {probes,images:sheets}
}
const result=await bench(page=>page.evaluate(measure,{oldVertex,oldFragment,poolVertex,poolFragment,coarse:COARSE}))
save('lighthouse',result)
console.log(result.probes)
