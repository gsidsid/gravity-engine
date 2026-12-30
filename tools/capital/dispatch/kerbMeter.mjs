// Hosted street lantern A/B study. Daylight must never supply emitted power.
// Both sides use the same mounted head, stock, real knife switch, recipes
// and film curves. Metered local environment, no atmosphere/post bloom.
// THEMES=alpine TILE=512 PLATES=1 node tools/capital/dispatch/kerbMeter.mjs
import assert from 'node:assert/strict'
import { writeFileSync,readFileSync } from 'node:fs'
import { library,root,Works } from '../terrace/load.mjs'
import { chromium } from '../../../apps/web/node_modules/playwright/index.mjs'

const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const {prepareWorks}=await library('../port/prepared.ts')
const {lantern}=await library('../urban/lantern.ts')
const {roadSwitch}=await library('roadlights/switch.ts')
const {zincFinish}=await library('roadlights/zincFinish.ts')
const {roadDefinition}=await library('../port/roadStock.ts')
const {siteNoise}=await library('../port/weathering.ts')
const {layers,metresPerTile,slopeRange}=await library('../light/substance.ts')
const {recipes}=await library('../light/recipes.ts')
const {readStock,finishStock,portResidue}=await library('../port/stockShader.ts')
assert(finishStock.includes(zincFinish))
const {headFinish}=await library('roadlights/headFinish.ts')
assert(zincFinish.includes(headFinish))
const {kerbFinish}=await library('roadlights/kerbFinish.ts')
const {response}=await library('../light/glsl.ts')
const text=path=>readFileSync(new URL(path,root),'utf8')
const shading=text('urban/daylight/shading.ts')
assert(shading.includes('${kerbFinish}')&&shading.indexOf('${kerbFinish}')>shading.indexOf('export const cityApply')&&
  shading.indexOf('${kerbFinish}')<shading.indexOf('cityLight(siteP,siteNormal,siteView'))
const dust=Array.from(text('port/finish.ts').matchAll(/updateFloat4\('portDust',([^)]*)\)/g),m=>m[1].split(',').map(Number))
assert.equal(dust.length,3)
const climate={ice:dust[0],badlands:dust[1],alpine:dust[2]}

const section=(s,first,last)=>{
  const a=s.indexOf(first),b=s.indexOf(last,a+first.length)
  assert(a>=0&&b>a,'shader section '+first+' -> '+last)
  return s.slice(a,b)
}
const port=text('light/port.ts')
assert(port.includes('finishStock +'))
const skin=section(port,'float lumenHash(',String.fromCharCode(96))
const lexer=s=>s.replace(/\$\{L\.(\w+)\}/g,(_,q)=>String(layers[q]))
const start=lexer(section(port,'albedo*=mix(vec3(1.),skin.tint,finishMix);','${kind === \'metal\' ? finishStock'))
const end=section(port,'bump+=finishMix*skin.bump','${kind === \'metal\' ? `if(deiced)')
const substance=section(text('light/substance.ts'),'precision highp float;',String.fromCharCode(96))
  .replace('varying vec2 vUV;','in vec2 vUV;')
const bases={0:recipes.concrete,4:recipes.asphalt},size=+(process.env.TILE??512)
assert([256,512,1024].includes(size))
const list=v=>v.map(x=>x.toFixed(3)).join(',')

function streetAngles(theme) {
 const [h,d]=theme==='alpine'?[8.46,4.35]:theme==='ice'?[7.64,4.19]:[8.83,4.84]
 return [
   [[-12.933,1.414,4.94],[0,h*.606,1.129],.817,'street',[-.641,.621,.529]],
   [[4.633,h-1.46,-.951],[0,h-.11,1.899],.626,'knee',[.676,.624,-.384]],
   [[1.871,h-1.84,4.839],[0,h-.19,3.324],.731,'collector',[.727,.426,.598]],
   [[-1.896,d-1.493,-2.155],[0,d-.19,-.937],.806,'foot',[-.732,.591,-.346]],
 ]
}
const material=`#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DArray;
uniform vec4 portDust;
uniform vec3 eye,sun;
uniform vec4 citySun;
uniform vec2 meter;
uniform sampler2DArray grainMap,finishMap;
uniform int masked;
in vec3 lumenP,lumenN,paint;
in vec4 installed;
vec4 fitted;
in vec2 chart;
out vec4 pixel;
#define PORT_FACE
#define DIFFUSE
#define CITY_COVER
${response}
const float tileMetres[8]=float[8](${list(metresPerTile)});
const float slopeRange[8]=float[8](${list(slopeRange)});
struct Skin{vec3 tint;float height;vec3 bump;float rough;float metal;};
vec4 legendFor(vec2 a,vec2 b,bool c){return vec4(.09,.12,.115,1.);}
${siteNoise}
${skin}
${roadDefinition}
void main(){
  vec2 vDiffuseUV=chart;
  fitted=installed;
  bool slot=fitted.x>235.54&&fitted.x<247.46&&fitted.y> -158.5&&fitted.y< -145.5;
  if(masked==1&&slot)fitted.xy=vec2(0.);
  vec3 n=normalize(lumenN),siteP=lumenP+vec3(198.37,0.,337.11),siteN=n;
  vec3 viewDirectionW=normalize(eye-lumenP),N=n;
  if(dot(N,viewDirectionW)<0.)N=-N;
  vec3 dpx=dFdx(lumenP),dpy=dFdy(lumenP);
  vec2 duv=dFdx(vDiffuseUV),duw=dFdy(vDiffuseUV);
  float stockRough=-1.,rough=.6,metal=0.,scale=1.,ao=1.,worn=0.,finishMix=1.,kindOut=1.;
  bool deiced=fitted.x<-.5;
  int layer=${layers.enamel};
  vec3 albedo=pow(max(vec3(0.),paint),vec3(2.2)),glow=vec3(0.),bump=vec3(0.);
  ${readStock}
  { finishMix=.32; }
  if(kindOut<1.5) {
    Skin skin=cityRoadSkin(layer,lumenP,n,dpx,dpy,scale);
    ${start}
    ${finishStock}
    ${end}
    float heated=deiced?1.:0.;
    { ${portResidue} }
  }
  bool bad=any(isnan(albedo))||any(isnan(bump))||any(isinf(albedo))||any(isinf(bump))||
    !(rough>=0.&&rough<=1.01&&metal>=-.01&&metal<=1.1&&ao>0.)||any(lessThan(albedo,vec3(-.0001)));
  // In a neutral identity instance, tangent coverage and gloss spread
  // use the renderer's actual first derivatives. Leave the sky unoccluded
  // to expose small lips and pockets to a difference in incidence.
  vec3 view=normalize(eye-lumenP);
  vec3 r1=cross(dpy,n),r2=cross(n,dpx);
  float det=dot(dpx,r1);
  vec3 grad=(r1*dot(bump,dpx)+r2*dot(bump,dpy))/(abs(det)<1e-12?1e-12:det);
  grad*=min(1.,1.2/max(1e-5,length(grad)));
  N=normalize(N+grad);
  vec3 nx=dFdx(N),ny=dFdy(N);
  float spread=min(.18,.25*(dot(nx,nx)+dot(ny,ny)));
  rough=sqrt(sqrt(clamp(pow(rough,4.)+(kindOut<1.5?spread:0.),0.,1.)));
  vec3 nCity=dot(view,n)<0.?-n:n;
  vec4 lumenBase=vec4(sqrt(clamp(albedo,0.,1.)),rough);
  vec4 lumenMeta=vec4(metal,1.,ao,kindOut/255.);
  vec4 lampEncoded=vec4(pack(glow),0.);
  // Keep diagnostics off the measured material/role channels. Measure
  // raw linear emission and its encoded result independently.
  bool linearLeak=any(notEqual(glow,vec3(0.)));
  float pre=max(lampEncoded.r,max(lampEncoded.g,lampEncoded.b));
  #ifdef WITH_ZINC
    ${kerbFinish.replaceAll('gl_FragColor','lampEncoded')}
  #endif
  if(masked==2){pixel=lumenBase;return;}
  if(masked==3){
    if(!slot||stock!=71){pixel=vec4(0.);return;}
    pixel=vec4(linearLeak?1.:0.,pre>1.e-10?1.:pre!=0.?.5:0.,
      any(notEqual(lampEncoded.rgb,vec3(0.)))?1.:0.,1.);
    return;
  }
  glow=unpack(lampEncoded.rgb);
  albedo=lumenBase.rgb*lumenBase.rgb;rough=lumenBase.a;metal=lumenMeta.r;ao=lumenMeta.b;
  vec3 L=normalize(sun),H=normalize(view+L);
  float nl=max(dot(N,L),0.),nv=max(.004,dot(N,view)),nh=max(.0,dot(N,H)),vh=max(.0,dot(view,H));
  float a2=clamp(pow(rough,4.)+.007,.009,1.);
  float k=nh*nh*(a2-1.)+1.;
  float D=a2/(3.141593*k*k);
  float V=.5/max(.001,nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2));
  vec3 f0=mix(vec3(.041),albedo,metal);
  vec3 F=mix(f0,vec3(1.),pow(1.-clamp(vh,0.,1.),5.));
  vec3 lobe=nl*((vec3(1.)-F)*(1.-metal)*albedo*.31831+F*V*D);
  vec3 R=reflect(-view,N);
  float sky=smoothstep(-.092-.48*rough,.053+.54*rough,R.y);
  vec3 env=mix(vec3(.079,.082,.075),vec3(.522,.605,.688),sky);
  vec3 fresnel=mix(f0,max(vec3(1.-rough),f0),pow(1.-clamp(nv,0.,1.),5.));
  vec3 base=albedo*(1.-.86*metal)*(.356+.202*N.y);
  // Compare against the same quarter sky and ambient field on the
  // inspected bracket. The measured scene gain and screen position
  // drive the actual film response from light/glsl.
  vec3 shaded=((base+fresnel*env*(.967-.293*rough))*meter.y
    +lobe*vec3(2.63,2.47,2.21)*(citySun.y>0.?1.:0.))*ao+glow*citySun.w;
  vec2 corner=gl_FragCoord.xy/vec2(1360.,765.)-.5;
  vec3 light=shaded*meter.x*(1.-.34*dot(corner,corner));
  light*=1.+.4*exp(-luminance(light)*24.);
  vec3 shown=pack(toneCurve(light));
  bad=bad||any(isnan(shown))||any(isinf(shown))||any(isnan(glow))||any(isinf(glow));
  pixel=vec4(shown,bad?0.:slot?(stock==70?1.:stock==71?.875:.75):.5);
}`
const vertex=`#version 300 es
precision highp float;
layout(location=0)in vec3 aPos;
layout(location=1)in vec3 aNormal;
layout(location=2)in vec3 aColor;
layout(location=3)in vec4 aFit;
layout(location=4)in vec2 aUV;
uniform vec3 eye,aim;
uniform vec2 lens;
out vec3 lumenP,lumenN,paint;
out vec4 installed;
out vec2 chart;
void main(){
 vec3 f=normalize(aim-eye), r=normalize(cross(vec3(0.,1.,0.),f)), up=cross(f,r), delta=aPos-eye;
 lumenP=aPos;lumenN=aNormal;paint=aColor;installed=aFit;chart=aUV;
 float d=dot(f,delta);
 gl_Position=vec4(-dot(r,delta)*lens.x,dot(up,delta)*lens.y,d*1.001-.12,d);
}`
function mesh(theme,phase,lod=2){
 const on=phase==='night'||phase==='dawn'
 const h=phase==='night'?-.63:phase==='dawn'||phase==='dusk'?-.009:.721
 const gain=phase==='day'?1:phase==='night'?Math.pow(24,.6):3.13
 const ambient=phase==='day'?1:phase==='night'?.0066:.044
 const suite=streetAngles(theme)
 const tests=lod===2&&(phase==='night'||phase==='day')?suite:lod===2?suite.slice(2,4):suite.slice(0,2)
 const w=new Works()
 lantern(w,theme,lod)
 const stream=prepareWorks(w,false,true)
 let next
 do{next=stream.next()}while(!next.done)
 const {data:{position:p,normal:n,indices:ix,color:t,uv},panel:s}=next.value
 // Use the real switch to build the daytime and normal operating buffers.
 const state=roadSwitch()
 let face,dispose
 state.install({key:['civic silhouette','fixture','hardware'][lod]+' street lantern',mesh:{
   getVerticesData:k=>k==='normal'?n:s,
   setVerticesData:(k,f)=>{face=f},updateVerticesData:(k,f)=>{face=f},
   onDisposeObservable:{addOnce:f=>dispose=f}
 }})
 if(phase==='dawn')state.update(-.29)
 state.update(h)
 assert(face&&face.length===s.length)
 assert.equal(face.filter((v,j)=>j%4===2&&v===70).length,on?12:0)
 dispose()
 const map=new Int32Array(p.length/3).fill(-1)
 const packed=[],faces=[]
 for(let j=0;j<ix.length;j+=3){
    const tri=[ix[j],ix[j+1],ix[j+2]]
    if(tri.every(i=>p[3*i+1]<3.34))continue
    for(const i of tri){
      if(map[i]<0){
        map[i]=packed.length/15
        packed.push(p[i*3],p[i*3+1],p[i*3+2],n[i*3],n[i*3+1],n[i*3+2],t[i*4],t[i*4+1],t[i*4+2],
          face[i*4],face[i*4+1],face[i*4+2],face[i*4+3],uv[i*2],uv[i*2+1])
      }
      faces.push(map[i])
    }
 }
 return {mesh:Buffer.from(Float32Array.from(packed).buffer).toString('base64'),
   idx:Buffer.from(Uint32Array.from(faces).buffer).toString('base64'),on,views:tests,phase,h,gain,ambient,lod}
}
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
const proof=[],flags=[]
try{
const page=await browser.newPage()
for(const theme of themes){
 const drawings=['day','dusk','dawn','night'].map(q=>mesh(theme,q))
 for(const lod of [0,1])for(const phase of ['day','night'])drawings.push(mesh(theme,phase,lod))
 const result=await page.evaluate(({theme,drawings,vertex,material,dust,substance,bases,size,slopeRange,plates})=>{
    const el=document.createElement('canvas')
    const w=1360,h=765
    el.width=w;el.height=h
    const gl=el.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true,premultipliedAlpha:false})
    if(!gl)throw Error('No WebGL2')
    gl.disable(gl.DITHER)
      const shader=(a,b)=>{
        const p=gl.createProgram()
        for(const [type,text] of [[gl.VERTEX_SHADER,a],[gl.FRAGMENT_SHADER,b]]){
          const s=gl.createShader(type)
          gl.shaderSource(s,text);gl.compileShader(s)
          if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){
            const log=gl.getShaderInfoLog(s),line=+(log.match(/0:(\d+):/)?.[1]??1)
            throw Error(log+'\n'+text.split('\n').map((v,i)=>(i+1)+' '+v).slice(Math.max(0,line-10),line+10).join('\n'))
          }
          gl.attachShader(p,s)
        }
        gl.linkProgram(p)
        if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
        return p
      }
      const loc=(p,k)=>gl.getUniformLocation(p,k)
      const scalar=(p,k,v)=>gl.uniform1f(loc(p,k),v)
      const number=(p,k,v)=>gl.uniform1i(loc(p,k),v)
      const gen=shader('#version 300 es\nout vec2 vUV;void main(){vUV=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);gl_Position=vec4(vUV*2.-1.,0.,1.);}',
        '#version 300 es\n'+substance)
      gl.useProgram(gen)
      const maps=[0,1].map(i=>{
        gl.activeTexture(gl.TEXTURE0+i)
        const t=gl.createTexture()
        gl.bindTexture(gl.TEXTURE_2D_ARRAY,t)
        gl.texStorage3D(gl.TEXTURE_2D_ARRAY,1+Math.log2(size),gl.RGBA8,size,size,8)
        gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
        return t
      })
      const fbo=gl.createFramebuffer()
      gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.viewport(0,0,size,size)
      scalar(gen,'size',size)
      for(const i of [0,1,2,4,5]){
        const recipe=bases[i],array=(key,n)=>recipe?.[key]?.flat()??new Array(n).fill(0)
        scalar(gen,'range',slopeRange[i])
        for(const key of ['gain','skew','slope','hue','gloss'])
          gl.uniform1fv(loc(gen,key+'[0]'),array(key,9))
        gl.uniform3fv(loc(gen,'ramp[0]'),array('ramp',36))
        gl.uniform3fv(loc(gen,'rough'),array('rough',3))
        gl.uniform3fv(loc(gen,'axis'),array('axis',3))
        scalar(gen,'follow',recipe?.follow??0)
        scalar(gen,'seed',100+i*977)
        scalar(gen,'layer',i)
        maps.forEach((t,k)=>gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+k,t,0,i))
        gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1])
        if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('tile target')
        gl.drawArrays(gl.TRIANGLES,0,3)
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER,null)
      maps.forEach((t,k)=>{gl.activeTexture(gl.TEXTURE0+k);gl.bindTexture(gl.TEXTURE_2D_ARRAY,t);gl.generateMipmap(gl.TEXTURE_2D_ARRAY)})
 const decode=src=>Uint8Array.from(atob(src),v=>v.charCodeAt(0))
 const previous=shader(vertex,material)
 const current=shader(vertex,material.replace('#version 300 es','#version 300 es\n#define WITH_ZINC'))
 const photos=[],tests=[]
 gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS)
 gl.viewport(0,0,w,h);gl.clearColor(.021,.029,.031,.5)
 for(const drawing of drawings){
   const a=gl.createBuffer(),b=gl.createBuffer()
   gl.bindBuffer(gl.ARRAY_BUFFER,a)
   gl.bufferData(gl.ARRAY_BUFFER,decode(drawing.mesh),gl.STATIC_DRAW)
   const index=decode(drawing.idx)
   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,b)
   gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,index,gl.STATIC_DRAW)
   ;[3,3,3,4,2].forEach((size,i)=>{
     gl.enableVertexAttribArray(i)
     gl.vertexAttribPointer(i,size,gl.FLOAT,false,60,[0,12,24,36,52][i])
   })
   for(const [view,[eye,target,fov,key,sun]] of drawing.views.entries()){
    for(const exposure of drawing.phase==='night'?[2.9]:[1.12]){
      function draw(p,mask){
        gl.useProgram(p);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
        number(p,'grainMap',0);number(p,'finishMap',1);number(p,'masked',mask)
        gl.uniform4f(loc(p,'citySun'),0,drawing.h,0,drawing.gain)
        gl.uniform2f(loc(p,'meter'),exposure,drawing.ambient)
        gl.uniform4fv(loc(p,'portDust'),dust);gl.uniform3fv(loc(p,'sun'),sun)
        gl.uniform3fv(loc(p,'eye'),eye);gl.uniform3fv(loc(p,'aim'),target)
        gl.uniform2f(loc(p,'lens'),h/w/Math.tan(.5*fov),1/Math.tan(.5*fov))
        gl.drawElements(gl.TRIANGLES,index.length/4,gl.UNSIGNED_INT,0)
        const pixels=new Uint8Array(w*h*4)
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
        const err=gl.getError()
        if(err)throw Error('readback '+err)
        return pixels
      }
      const old=draw(previous,0),applied=draw(current,0)
      const {on,phase,lod}=drawing
      const transition=phase==='dawn'||phase==='dusk'
      const matteOld=transition?draw(previous,2):null,matteNew=transition?draw(current,2):null
      const energy=on?null:draw(current,3)
      let rawLeaks=0,encodedResidual=0,subLSB=0,standby=0,materialShift=0
      const name=['kerbLantern',theme,key,phase,lod,exposure].join('-')
      let leaks=0,bad=0,escaped=0,offChart=0,glass=0,changed=0,changedSteel=0,steel=0
      let bright=0,wells=0,clipped=0,burnt=0,hot=0,steelLift=0,top=0,darker=0,y0=0,y1=0
      let photo,ctx,img
      if(plates&&(phase==='day'||phase==='night')&&(lod===2||key==='street')){
        photo=document.createElement('canvas');photo.width=w*2;photo.height=h
        ctx=photo.getContext('2d');img=ctx.createImageData(w*2,h)
      }
      for(let j=0;j<w*h;j++){
        const k=j*4,a=applied[k+3]
        if(!a||a!==old[k+3])bad++
        if(energy&&energy[k+3]===255){
          standby++
          if(energy[k])rawLeaks++
          if(energy[k+1]===255)encodedResidual++
          else if(energy[k+1]>0)subLSB++
          if(energy[k+2])leaks++
        }
        const slot=a===191,optic=a>=222
        if(img){
          const write=4*((h-1-Math.floor(j/w))*2*w+j%w)
          for(let c=0;c<3;c++){
            img.data[write+c]=old[k+c]
            img.data[write+w*4+c]=applied[k+c]
          }
          img.data[write+3]=img.data[write+w*4+3]=255
        }
        if(!slot&&!optic){
          if(Math.abs(old[k]-applied[k])+Math.abs(old[k+1]-applied[k+1])+Math.abs(old[k+2]-applied[k+2])>3)offChart++
          continue
        }
        const prev=old[k+1],now=applied[k+1],delta=now-prev
        const peak=Math.max(applied[k],now,applied[k+2]),priorPeak=Math.max(old[k],prev,old[k+2])
        const drift=Math.max(Math.abs(old[k]-applied[k]),Math.abs(delta),Math.abs(old[k+2]-applied[k+2]))
        if(optic){
          glass++
          if(a!==(on?255:223))escaped++
          if(drift>2)changed++
          if(peak>=254)clipped++
          if(priorPeak>=254)burnt++
          if(now>=192)bright++
          if(now<168)wells++
          hot=Math.max(hot,now)
        }else {
          steel++
          if(drift>2)changedSteel++
          if(transition){
            const material=Math.max(Math.abs(matteOld[k]-matteNew[k]),Math.abs(matteOld[k+1]-matteNew[k+1]),
              Math.abs(matteOld[k+2]-matteNew[k+2]),Math.abs(matteOld[k+3]-matteNew[k+3]))
            if(material>2)materialShift++
          }
          if(delta< -2)darker++
          if(delta>7)steelLift++
          top=Math.max(top,delta)
          y0+=prev;y1+=now
        }
      }
      tests.push({name,phase,lod,key,exposure,on,leaks,rawLeaks,encodedResidual,subLSB,standby,materialShift,bad,escaped,offChart,glass,changed,bright,wells,
        hot,clipped,burnt,steel,darker,changedSteel,steelLift,top,from:y0/Math.max(1,steel),to:y1/Math.max(1,steel)})
      if(img){
        ctx.putImageData(img,0,0)
        photos.push([name,photo.toDataURL('image/jpeg',.965).split(',')[1]])
      }
    }
   }
   gl.deleteBuffer(a);gl.deleteBuffer(b)
 }
 return {photos,tests}
 },{drawings,theme,vertex,material,dust:climate[theme],substance,bases,size,slopeRange,plates:process.env.PLATES==='1'})
 for(const [name,img] of result.photos)writeFileSync(name+'.jpg',Buffer.from(img,'base64'))
 for(const test of result.tests){
   const t=test,errors=[]
   const insist=(condition,why)=>{if(!condition)errors.push(why)}
   insist(!t.bad&&!t.offChart&&!t.escaped,'NaN, off-chart, or role change')
   insist(t.glass>90&&t.steel>527,'photograph missed fixture')
   if(t.phase==='dawn'||t.phase==='dusk'){
     // Near the switch point no extra return is intentionally active.
     // Check live RGB + roughness before quantization in very dim shade.
     insist(t.materialShift>t.steel*.45,'transition steel unchanged')
     insist(t.steelLift<t.steel*.005,'spurious night reflection in twilight')
   }else insist(t.changedSteel>t.steel*.075,'installed metal unchanged')
   if(!t.on){
     insist(t.standby===t.glass,'missing emission diagnostics')
     insist(t.leaks===0&&t.rawLeaks===0,'light emitted from switched-off face')
     insist(t.changed>t.glass*.493,'daylight optics not fitted')
   }
   if(t.phase==='night'){
     insist(t.burnt>.85*t.glass,'baseline exposure too low')
     insist(t.clipped<.05*t.glass&&t.changed>.71*t.glass,'retained clipping')
     insist(t.hot>197&&t.bright>.35*t.glass,'lost bright core')
     if(t.key==='collector'||t.key==='foot')insist(t.wells>.047*t.glass,'lost cup walls')
     insist(t.steelLift>t.steel*.04&&t.top>14&&t.to>t.from+1.03,'missing glints')
     insist(t.to<t.from+49&&t.top<180,'washed-out steel')
   }
   console.log(JSON.stringify({...t,errors}))
   proof.push(t)
   if(errors.length)flags.push([t.name,errors])
 }
}
}finally{await browser.close()}
writeFileSync('kerbLantern.json',JSON.stringify({proof,flags},null,2))
console.log('metered views',proof.length,'failures',flags.length,flags)
if(flags.length)process.exitCode=1
