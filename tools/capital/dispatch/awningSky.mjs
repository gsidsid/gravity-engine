// Hosted WebGL2 control strip and actual f0/1, f1/1 and SEN 100/3 surfaces.
// Emit diffuse-loss diagnostic photographs, not a substitute game renderer.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {bench,save} from './chromeShelf.mjs'
import {Works,library,root} from '../terrace/load.mjs'
const {addressModel}=await library('../urban/models.ts')
const {floorView,diffuse}=await library('../urban/daylight/occluders.ts')
const {shelter}=await library('../urban/daylight/shelter.ts')
const code=readFileSync(new URL('urban/daylight/contact.ts',root),'utf8')
const shader=readFileSync(new URL('urban/daylight/shading.ts',root),'utf8')
assert.match(shader,/lumenMeta\.b\*=1\.-nearbyCover\(point,normal\)/)
assert.match(code,/ALPHA_EQUATION_MAX/)
assert.deepEqual([diffuse.pixels,diffuse.span,diffuse.behind,diffuse.reach],[1024,40,8,8])
const band=code.match(/float band=elevation[\s\S]*?value=mask[^;]+;/)?.[0]
assert.ok(band)
const source=`precision highp float;
precision highp int;
#define LUMEN
#define THIN_INSTANCES
#define PORT_FINISH 3
uniform vec4 vEyePosition,streetFloor,citySun;
vec3 vPositionW;
${shelter}


float oldScreen(ivec2 p,vec3 normal,float y,vec2 horizontal,float scale) {
  vec4 sampleHeight=texelFetch(cityRelief,p,0);
  vec4 dz=vec4(-8.,-4.,0.,4.)+(sampleHeight*255.-1.)*(4./254.)-y;
  vec4 present=step(.002,sampleHeight);
  // Nearest exposed surface above the receiving plane, even when a
  // retaining wall or steps cross from one level to another.
  vec4 h=dz*normal.y+dot(horizontal,normal.xz);
  vec4 rise=max(vec4(0.),h-.019);
  vec4 occlusion=present*smoothstep(.0,.053+scale*.21,rise);
  occlusion*=rise*rise/(vec4(scale*scale*.61+.0002)+rise*rise);
  occlusion*=1./(1.+dz*dz*.93);
  return max(max(occlusion.x,occlusion.y),max(occlusion.z,occlusion.w));
}
float before(vec3 point,vec3 normal){
  if(streetFloor.w==0. || normal.y<.08)return 0.;
  vec3 local=point-streetFloor.xyz;
  float edge=max(abs(local.x),abs(local.z));
  if(edge>18. || local.y< -7.9 || local.y>6.)return 0.;
  float fade=(1.-smoothstep(14.,18.,edge))*smoothstep(-7.9,-6.,local.y)
    *(1.-smoothstep(4.,6.,local.y))*smoothstep(.08,.64,normal.y);
  vec2 uv=local.xz*streetFloor.w+.5;
  float span=float(textureSize(cityRelief,0).x);
  vec2 q=uv*span;
  ivec2 p=ivec2(q);
  float pitch=1./(span*streetFloor.w);
  vec2 shift=(.5-fract(q))*pitch;
  float shade=oldScreen(p,normal,local.y,shift,pitch*.46)*.31;
  for(int i=0;i<3;i++){
    float r=i==0?2.:i==1?6.:16.;
    float weight=i==0?.331:i==1?.273:.208;
    vec2 axis=i==0?vec2(.447,.894):i==1?vec2(.985,.174):vec2(.772,.636);
    float block=0.;
    for(int j=0;j<6;j++){
      ivec2 delta=ivec2(round(r*axis));
      block+=oldScreen(p+delta,normal,local.y,shift+vec2(delta)*pitch,r*pitch);
      axis=mat2(.5,.8660254,-.8660254,.5)*axis;
    }
    shade+=block*(weight/6.);
  }
  return fade*min(.73,shade);
}

`
const models=[
  ['balcony',0,1,[-11.42,1.648,15.45],[-7.79,3.34,7.39],1.003],
  ['well',1,1,[8.24,1.648,17.97],[12.77,3.66,9.79],1.037],
  ['sen',100,3,[-10.12,1.648,28.46],[-6.39,2.47,19.57],.928]
]
const session=(process.env.THEMES??'alpine').split(',')[0]
function model([id,f,k,eye,aim,fov]){
  const w=new Works()
  addressModel(w,session,f,k,2)
  const {idx,pos,norm,tint,finish}=w.g
  const points=[],[x,y,z]=eye
  const centre=floorView({x,y,z}).centre
  for(let i=0;i<idx.length;i+=3){
    const ids=[idx[i],idx[i+1],idx[i+2]]
    if(ids.every(j=>pos[j*3+1]>12.5)||ids.every(j=>pos[j*3+2]<centre[2]-21))continue
    if(ids.every(j=>pos[3*j]>centre[0]+21)||ids.every(j=>pos[3*j]<centre[0]-21))continue
    for(const j of ids)points.push(...pos.slice(j*3,j*3+3),...norm.slice(j*3,j*3+3),
      ...tint.slice(j*4,j*4+3),finish[2*j+1]===70?1:0)
  }
  assert.ok(points.length>3000&&points.every(Number.isFinite))
  return {id,f,k,eye,aim,fov,centre,coords:Buffer.from(Float32Array.from(points).buffer).toString('base64')}
}
const report=await bench(async page=>{
 const controls=await page.evaluate(src=>{
    const {gl:g,program,colour,draw,pixels,discard}=lab
    const test=program(src+`
    uniform vec4 subject;
    uniform vec3 facing;
    out vec4 values;
    void main(){
      vPositionW=subject.xyz;
      vec3 n=normalize(facing);
      values=vec4(nearbyCover(vPositionW,n),before(vPositionW,n),0.,1.);
    }`)
    const W=1024,out=colour(1,1),scope={}
    function measure(centre,depth,shelf=3.75){
      const bytes=new Uint8Array(W*W*4)
      const set=(i,y)=>{
        const t=(y-centre[1]+8)*.25,j=Math.floor(t)
        if(j<0||j>=4)return
        bytes[4*i+j]=Math.max(bytes[4*i+j],1+Math.round((t-j)*254))
      }
      for(let row=0;row<W;row++){
        const forward=centre[2]+((row+.5)/W-.5)*40
        for(let j=0;j<W;j++){
          const i=row*W+j
          set(i,0)
          if(forward<depth&&depth>0)set(i,shelf)
        }
      }
      const img=colour(W,W,{type:g.UNSIGNED_BYTE,bytes,linear:false})
      const point=(at=[0,1.6,0],facing=[0,0,1],light=.74,chart=.025,eye=[.15,1.63,4.61])=>{
        draw(test,out,{cityRelief:img},{subject:[...at,1],facing,streetFloor:[...centre,chart],vEyePosition:[...eye,1],citySun:[.11,light,.41,1]})
        return Array.from(pixels(out).slice(0,2))
      }
      const metrics={
        wall:point(), soffit:point([.07,shelf-.31,.1],[0,-1,0]),
        close:point([0,3.42,0]), low:point([0,.18,0]),
        night:point(undefined,undefined,-.07), dawn:point(undefined,undefined,.10),
        unbound:point(undefined,undefined,.7,0), deep:point([0,1.6,0],undefined,.8,.025,[0,1.64,20]),
        unlit:point([.07,shelf-.31,.1],[0,-1,0],-.42),
        floor:point([0,.04,0],[0,1,0]), incline:point([0,.33,.14],[0,.35,1]),
        ledge:point([0,shelf-.31,.14],[0,1,0]),
      }
      discard(img)
      return metrics
    }
    const start=[0,0,0]
    scope.bare=measure(start,0)
    scope.narrow=measure(start,.729)
    scope.broad=measure(start,3.10)
    scope.snapped=measure([5,4,-5],3.10)
    scope.previous=measure([-5,-4,-5],3.10)
    scope.lintel=measure(start,3.10,4.088)
    return scope
 },source)
 const result={controls,stats:{},images:{}}
 for(const asset of models){
   const measured=await page.evaluate(({asset,src,band})=>{
      const {gl:g,verify,colour,decode,pixels,picture,discard}=lab
      const {coords,id,f,k,eye,aim,fov,centre}=asset
      const vertices=decode(coords),count=vertices.length/10
      const vao=g.createVertexArray(),buf=g.createBuffer()
      g.bindVertexArray(vao)
      g.bindBuffer(g.ARRAY_BUFFER,buf);g.bufferData(g.ARRAY_BUFFER,vertices,g.STATIC_DRAW)
      for(let i=0;i<3;i++){
        g.enableVertexAttribArray(i)
        g.vertexAttribPointer(i,i===2?4:3,g.FLOAT,false,40,12*i)
      }
      function effect(vs,fs){
        const p=g.createProgram()
        for(const [kind,raw] of [[g.VERTEX_SHADER,vs],[g.FRAGMENT_SHADER,fs]]){
          const sh=g.createShader(kind)
          g.shaderSource(sh,'#version 300 es\n'+raw)
          g.compileShader(sh)
          if(!g.getShaderParameter(sh,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(sh))
          g.attachShader(p,sh);g.deleteShader(sh)
        }
        g.linkProgram(p)
        if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p))
        g.useProgram(p)
        return key=>g.getUniformLocation(p,key)
      }
      const relief=colour(1024,1024,{type:g.UNSIGNED_BYTE,linear:false})
      const overlay=effect(`precision highp float;
      layout(location=0) in vec3 position;
      uniform vec3 centre;
      out float elevation;
      void main(){
        vec3 v=position-centre;
        elevation=v.y+8.;
        gl_Position=vec4(v.xz*(2./40.),v.y*.125,1.);
      }`,`precision highp float;
      in float elevation;
      out vec4 value;
      void main(){${band}}`)
      g.uniform3fv(overlay('centre'),centre)
      g.viewport(0,0,1024,1024)
      g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT)
      g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE);g.blendEquation(g.MAX)
      g.drawArrays(g.TRIANGLES,0,count)
      g.disable(g.BLEND);verify('relief')
      const W=732,H=414,img=colour(W,H),frames=colour(W,H)
      g.bindFramebuffer(g.FRAMEBUFFER,img.fb)
      g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT1,g.TEXTURE_2D,frames.tex,0)
      g.drawBuffers([g.COLOR_ATTACHMENT0,g.COLOR_ATTACHMENT1])
      const dep=g.createRenderbuffer()
      g.bindRenderbuffer(g.RENDERBUFFER,dep)
      g.renderbufferStorage(g.RENDERBUFFER,g.DEPTH_COMPONENT24,W,H)
      g.framebufferRenderbuffer(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.RENDERBUFFER,dep)
      const uniforms=effect(`precision highp float;
      layout(location=0) in vec3 position;
      layout(location=1) in vec3 face;
      layout(location=2) in vec4 tint;
      uniform vec4 vEyePosition,field;
      out vec3 p,n;
      out vec4 ink;
      void main(){
         p=position;n=face;ink=tint;
         vec3 f=normalize(field.xyz-vEyePosition.xyz);
         vec3 r=normalize(cross(f,vec3(0,1,0))),up=cross(r,f),v=p-vEyePosition.xyz;
         float z=dot(v,f);
         gl_Position=vec4(dot(v,r)*.56557*field.w,dot(v,up)*field.w,z*1.001-.173,z);
      }`,src+`
      in vec3 p,n;
      in vec4 ink;
      layout(location=0) out vec4 painted;
      layout(location=1) out vec4 heat;
      void main(){
         vPositionW=p;
         vec3 m=n*inversesqrt(max(.000001,dot(n,n)));
         if(dot(m,vEyePosition.xyz-p)<0.)m=-m;
         float base=before(p,m);
         float changed=nearbyCover(p,m);
         // Neutral material study. Direct and self-powered light held fixed.
         vec3 body=ink.rgb*ink.rgb;
         float key=.55+.27*max(0.,m.y);
         float direct=ink.a*3.3+max(0.,dot(citySun.xyz,m))*.52;
         float visible=direct+(1.-base)*key;
         painted=vec4(body*visible,key/max(.0001,visible));
         heat=vec4(base,changed,m.y,p.y+32.);
      }`)
      g.uniform4fv(uniforms('vEyePosition'),[...eye,1])
      g.uniform4fv(uniforms('field'),[...aim,1/Math.tan(fov*.5)])
      g.uniform4fv(uniforms('citySun'),[-.436,.893,.112,1])
      g.uniform4fv(uniforms('streetFloor'),[...centre,.025])
      g.uniform1i(uniforms('cityRelief'),0)
      g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,relief.tex)
      g.viewport(0,0,W,H)
      g.enable(g.DEPTH_TEST);g.depthFunc(g.LESS)
      g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);g.drawArrays(g.TRIANGLES,0,count)
      g.disable(g.DEPTH_TEST)
      verify('fronts')
      const paint=pixels(img),heat=pixels(frames),pic=new Uint8Array(W*H*12)
      const stats={f,k,tris:count/3,wall:0,soffit:0,flat:0,paving:0,peak:0,meanWall:0,meanSoffit:0}
      for(let i=0;i<W*H;i++){
        const index=i*4,old=heat[index],next=heat[index+1],ny=heat[index+2]
        const loss=next-old,bg=heat[index+3]===0
        const face=ny<-.81?'soffit':Math.abs(ny)<.066?'wall':null
        if(!bg&&(!Number.isFinite(loss)||loss<-.0001))throw Error(id+' invalid '+loss)
        if(!bg&&face&&loss>.004){
          stats[face]++
          stats[face==='wall'?'meanWall':'meanSoffit']+=loss
        }
        if(!bg&&ny>.12){
          stats.flat++
          if(loss!==0)stats.paving++
        }
        stats.peak=Math.max(stats.peak,loss)
        const gain=Math.max(0,1-loss*paint[index+3])
        for(let j=0;j<3;j++){
           const col=paint[index+j]
           const out=index+j,span=W*H*4
           pic[out+span*2]=bg?184:Math.min(255,Math.round(255*Math.sqrt(col)))
           pic[out+span]=bg?184:Math.min(255,Math.round(255*Math.sqrt(col*gain)))
           pic[out]=bg?18:Math.min(255,Math.round(22+loss*[588,366,142][j]))
        }
        for(let row=0;row<3;row++)pic[index+row*W*H*4+3]=255
      }
      stats.meanWall/=Math.max(1,stats.wall);stats.meanSoffit/=Math.max(1,stats.soffit)
      for(const tex of [relief,img,frames])discard(tex)
      g.deleteRenderbuffer(dep);g.deleteVertexArray(vao);g.deleteBuffer(buf)
      return {stats,image:picture(W,H*3,pic)}
   },{asset:model(asset),src:source,band})
   result.stats[asset[0]]=measured.stats
   result.images[session+'-'+asset[0]]=measured.image
 }
 return result
})
save('awningSky',report)
console.log(session,report.controls)
console.table(report.stats)
for(const [name,q] of Object.entries(report.controls)){
 for(const key of ['unbound','night','unlit','deep','floor','incline','ledge'])assert.equal(q[key][0],q[key][1],name+' '+key)
}
const {bare,narrow,broad,snapped,previous,lintel}=report.controls
const amount=(a,key)=>a[key][0]-a[key][1]
assert.equal(amount(bare,'wall'),0)
assert.ok(amount(broad,'wall')>.12&&amount(broad,'wall')>amount(narrow,'wall')+.06&&amount(narrow,'wall')>0)
assert.ok(amount(broad,'close')>amount(broad,'wall')&&amount(broad,'wall')>amount(broad,'low'))
assert.ok(amount(broad,'soffit')>amount(bare,'soffit')+.08&&amount(broad,'soffit')<.385)
assert.ok(amount(broad,'dawn')<amount(broad,'wall')&&amount(broad,'dawn')>0)
assert.ok(amount(broad,'wall')>amount(lintel,'wall'))
for(const s of [snapped,previous])for(const k of ['wall','close','low','soffit','dawn'])assert.ok(Math.abs(amount(s,k)-amount(broad,k))<.002,k+' chart drift')
for(const {wall,soffit,peak,paving,flat} of Object.values(report.stats)){
  assert.ok(wall>350&&soffit>90&&flat>60&&peak>.165&&peak<.38)
  assert.equal(paving,0)
}
console.log('Real façades and controls clear')
