// Hosted only. THEMES=badlands TILE=512 PLATES=1 node tools/capital/dispatch/rollerLight.mjs
// Direct A/B of the actual six-lane model through cityRoadSkin, finishStock
// and portResidue. The diagonal sun and the raking pools are a fixed test
// rig, not a game capture. Strip charts and original wheel pigment reproduce
// the previous shader path without changing exposure, projection or weather.
import assert from 'node:assert/strict'
import { writeFileSync,readFileSync } from 'node:fs'
import { library,root,Works } from '../terrace/load.mjs'
import { chromium } from '../../../apps/web/node_modules/playwright/index.mjs'

const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const {prepareWorks}=await library('../port/prepared.ts')
const {deck}=await library('../urban/motorways/deck.ts')
const {zincFinish}=await library('roadlights/zincFinish.ts')
const {roadDefinition}=await library('../port/roadStock.ts')
const {siteNoise}=await library('../port/weathering.ts')
const {layers,metresPerTile,slopeRange}=await library('../light/substance.ts')
const {recipes}=await library('../light/recipes.ts')
const {readStock,finishStock,portResidue}=await library('../port/stockShader.ts')
assert(finishStock.includes(zincFinish))
const {streetWear}=await library('../urban/pavement/wear.ts')
assert(finishStock.includes(streetWear))
const text=path=>readFileSync(new URL(path,root),'utf8')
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
const bases={4:recipes.asphalt},size=+(process.env.TILE??512)
assert([256,512,1024].includes(size))
const list=v=>v.map(x=>x.toFixed(3)).join(',')

const poses=[
 [[-11.12,1.86,-2.758],[-5.898,0.,-5.873],.453,'day',[.63,.899,-.553]],
 [[-11.12,1.86,-2.758],[-5.898,0.,-5.873],.453,'night',[.63,.899,-.553]],
 [[-.7,35.,6.42],[0.,0.,6.42],.479,'plan',[.63,.899,-.553]],
]
const material=`#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DArray;
uniform vec4 portDust;
uniform vec3 eye,sun;
uniform sampler2DArray grainMap,finishMap;
uniform int masked,level,side;
in vec3 lumenP,lumenN,pigment;
in vec4 installed;
vec4 fitted;
in vec2 chart;
out vec4 pixel;
#define PORT_FACE
#define DIFFUSE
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
  bool slot=abs(fitted.x+1.)<.001&&fitted.y< -224.438&&fitted.y> -236.402;
  vec3 paint=pigment;
  bool band=slot&&abs(fitted.z-76.)<.5&&fitted.w<.71;
  if(masked==1&&slot){
    fitted.y=0.;
    if(band)paint*=vec3(52./56.,57./61.,60./64.);
  }
  // The medium model uses one continuous .801 course at the wheel
  // contact. Force that stock at the same texel to detect LOD seams.
  if(masked==2&&band)fitted.w=.801;
  vec3 n=normalize(lumenN),siteN=n;
  vec2 road=vec2(lumenP.x,lumenP.z);
  if(level>=2&&masked==3)road.y*=float(-side);
  vec2 along=vec2(-.875604691,.483028389);
  vec2 depot=vec2(8948.429527,6267.320858)+road.x*along+(road.y+2.42)*vec2(-along.y,along.x);
  vec3 siteP=vec3(depot.x,359.9885,depot.y);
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
  if(level>=2){
    float v=dot(albedo,vec3(.25,.61,.14))*ao;
    // Heat and traffic markings retain the survey's absolute positions.
    // The four channels below encode pressure, luminance, grain and stock.
    pixel=vec4(rough,sqrt(max(.0,v)),min(1.,length(bump)),
      bad?0.:!slot?.125:stock==77?.5:band?1.:.75);
    return;
  }
  albedo+=(1.-metal)*max(0.,.025-dot(albedo,vec3(.3,.6,.1)))*
    mix(vec3(1.),albedo/max(.002,dot(albedo,vec3(.3,.6,.1))),.5);
  // In a neutral identity instance, tangent coverage and gloss spread
  // use the renderer's actual first derivatives. Leave the sky unoccluded
  // to expose small lips and pockets to a difference in incidence.
  vec3 view=normalize(eye-lumenP);
  vec3 r1=cross(dpy,n),r2=cross(n,dpx);
  float det=dot(dpx,r1);
  vec3 grad=(r1*dot(bump,dpx)+r2*dot(bump,dpy))/(abs(det)<1e-12?1e-12:det);
  grad*=min(1.,1.2/max(1e-5,length(grad)));
  vec3 N=normalize(n+grad);
  vec3 nx=dFdx(N),ny=dFdy(N);
  float spread=min(.18,.25*(dot(nx,nx)+dot(ny,ny)));
  rough=sqrt(sqrt(clamp(pow(rough,4.)+(kindOut<1.5?spread:0.),0.,1.)));
  vec3 fixture=vec3(-.37,6.13,-6.28)-lumenP;
  float pool=.85/(1.+.091*dot(fixture.xz,fixture.xz));
  bool night=level==1;
  vec3 L=normalize(night?fixture:sun),H=normalize(view+L);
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
  vec3 shaded=(base+fresnel*env*(.967-.293*rough)+lobe*vec3(2.63,2.47,2.21))*ao+glow;
  if(night)shaded=((base+fresnel*env*.69)*vec3(.082,.116,.169)+lobe*vec3(2.67,2.26,1.91)*pool)*ao+glow;
  vec3 mapped=max(vec3(0.),shaded*1.24)/(vec3(1.)+.56*shaded);
  bad=bad||any(isnan(mapped))||any(isinf(mapped));
  pixel=vec4(pow(mapped,vec3(1./2.2)),bad?0.:slot?1.:.5);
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
uniform int level,side;
out vec3 lumenP,lumenN,pigment;
out vec4 installed;
out vec2 chart;
void main(){
 vec3 f=normalize(aim-eye), r=normalize(cross(vec3(0.,1.,0.),f)), up=cross(f,r), delta=aPos-eye;
 lumenP=aPos;lumenN=aNormal;pigment=aColor;installed=aFit;chart=aUV;
 if(level>=2){
   // Both lanes occupy exactly the same image rectangle in opposed
   // tests. The chemistry interpolates over the actual mesh triangles.
   lumenP.z*=float(side);
   gl_Position=vec4(aPos.x/16.,(lumenP.z-6.4)/5.96,0.,1.);
   return;
 }
 float d=dot(f,delta);
 gl_Position=vec4(-dot(r,delta)*lens.x,dot(up,delta)*lens.y,d*1.001-.12,d);
}`
function mesh(theme){
 const w=new Works()
 deck(w,theme,2)
 const stream=prepareWorks(w,false,true)
 let next
 do{next=stream.next()}while(!next.done)
 const {data:{position:p,normal:n,indices:ix,color:t,uv},panel:s}=next.value
 const map=new Int32Array(p.length/3).fill(-1)
 const packed=[],faces=[]
 for(let j=0;j<ix.length;j+=3){
    const tri=[ix[j],ix[j+1],ix[j+2]]
    if(tri.some(i=>s[i*4]!==-1||s[i*4+1]>-224.438||s[i*4+1]<-236.402))continue
    for(const i of tri){
      if(map[i]<0){
        map[i]=packed.length/15
        packed.push(p[i*3],p[i*3+1],p[i*3+2],n[i*3],n[i*3+1],n[i*3+2],t[i*4],t[i*4+1],t[i*4+2],
          s[i*4],s[i*4+1],s[i*4+2],s[i*4+3],uv[i*2],uv[i*2+1])
      }
      faces.push(map[i])
    }
 }
 return {mesh:Buffer.from(Float32Array.from(packed).buffer).toString('base64'),
   idx:Buffer.from(Uint32Array.from(faces).buffer).toString('base64'),views:poses}
}
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
const proof=[],flags=[]
try{
const page=await browser.newPage()
for(const theme of themes){
 const drawings=[mesh(theme)]
 const result=await page.evaluate(({theme,drawings,vertex,material,dust,substance,bases,size,slopeRange,plates})=>{
    const el=document.createElement('canvas')
    const w=808,h=348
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
      for(const i of [4]){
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
 const current=shader(vertex,material)
 const photos=[],tests=[]
 gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LESS)
 gl.viewport(0,0,w,h);gl.clearColor(.045,.055,.061,.125)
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
      function draw(mask,side=1){
        const p=current
        gl.useProgram(p);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
        number(p,'grainMap',0);number(p,'finishMap',1);number(p,'masked',mask);number(p,'level',view);number(p,'side',side)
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
      const old=draw(1),applied=draw(0),name='roller-'+theme+'-'+key
      if(view===2){
        const inverse=draw(0,-1),opposite=draw(3),smooth=draw(2)
        const stat=()=>({n:0,diff:0,max:0}),compare=(row,u,v)=>{
          const d=Math.abs(u-v)
          row.n++;row.diff+=d;row.max=Math.max(row.max,d)
        }
        const gap=stat(),swap=stat(),tracks=stat()
        const moments=()=>({n:0,sum:0,sq:0})
        const add=(row,x)=>{row.n++;row.sum+=x;row.sq+=x*x}
        const q=x=>+x.toFixed(6)
        const mean=r=>r.sum/Math.max(1,r.n)
        const result=r=>({n:r.n,avg:q(mean(r)),sd:q(Math.sqrt(Math.max(0,r.sq/Math.max(1,r.n)-mean(r)**2)))})
        const delta=r=>({n:r.n,mean8:q(r.diff/Math.max(1,r.n)),peak8:r.max})
        const cell=()=>({luma:moments(),rough:moments(),pressure:moments(),paint:moments(),binder:moments(),bump:moments()})
        const rows=[cell(),cell(),cell()]
        let bad=0
        for(let j=0;j<w*h;j++){
          const k=4*j
          for(const lane of [applied,inverse,smooth,opposite,old])if(!lane[k+3])bad++
          if(applied[k+3]<100)continue
          if(applied[k+3]!==inverse[k+3]){bad++;continue}
          const z=.44+(Math.floor(j/w)+.5)*11.92/h
          for(let c=0;c<3;c++){
            compare(swap,applied[k+c],inverse[k+c])
            if(applied[k+3]===255)compare(gap,applied[k+c],smooth[k+c])
          }
          const pressure=Math.abs(Math.abs((z-.54)%3.76-1.88)-.84)
          for(const [i,lane] of [old,applied,opposite].entries()){
            const r=rows[i]
            if(lane[k+3]<160){add(r.paint,lane[k+1]/255);continue}
            if(z<1.32||z>10.91)continue
            add(r.luma,lane[k+1]/255);add(r.rough,lane[k]/255);add(r.bump,lane[k+2]/255)
            if(pressure<.084)add(r.pressure,lane[k]/255)
            if(pressure>.55)add(r.binder,lane[k]/255)
            if(i===1)compare(tracks,lane[k+1],opposite[k+1])
          }
        }
        const stats=rows.map(x=>Object.fromEntries(Object.keys(x).map(k=>[k,result(x[k])])))
        tests.push({name,bad,swap:delta(swap),gap:delta(gap),siteVariance:delta(tracks),old:stats[0],live:stats[1],otherHand:stats[2]})
        continue
      }
      const photo=document.createElement('canvas')
      photo.width=w*2;photo.height=h
      const ctx=photo.getContext('2d'),img=ctx.createImageData(w*2,h)
      let bad=0,oldBad=0,seen=0,delta=0,other=0,covered=0,lighter=0,darker=0,high=0
      for(let j=0;j<w*h;j++){
        const k=j*4,write=4*((h-1-Math.floor(j/w))*2*w+j%w)
        const slot=applied[k+3]===255
        if(applied[k+3]===0)bad++
        if(old[k+3]===0)oldBad++
        if(slot)covered++
        let d=0
        for(let c=0;c<3;c++){
           d+=Math.abs(old[k+c]-applied[k+c])
           img.data[write+c]=old[k+c];img.data[write+4*w+c]=applied[k+c]
        }
        img.data[write+3]=img.data[write+w*4+3]=255
        if(slot){
          delta+=d
          if(d>=6)seen++
          const lift=applied[k+1]-old[k+1]
          high=Math.max(high,Math.abs(lift))
          if(lift>6)lighter++
          if(lift< -6)darker++
        }
        else if(d>3)other++
      }
      tests.push({name,covered,bad,oldBad,other,seen,lighter,darker,high,mean:delta/(Math.max(1,covered)*3)})
      if(plates){ctx.putImageData(img,0,0);photos.push([name,photo.toDataURL('image/jpeg',.961).split(',')[1]])}
   }
   gl.deleteBuffer(a);gl.deleteBuffer(b)
 }
 return {photos,tests}
 },{drawings,theme,vertex,material,dust:climate[theme],substance,bases,size,slopeRange,plates:process.env.PLATES==='1'})
 for(const [name,img] of result.photos)writeFileSync(name+'.jpg',Buffer.from(img,'base64'))
 for(const t of result.tests){
   proof.push(t)
   console.log(JSON.stringify(t))
   if(t.live){
     const a=t.live,b=t.otherHand
     if(t.bad||t.swap.n<600000||t.swap.mean8>.4||t.gap.n<125000||t.gap.mean8>.04||
        Math.abs(a.luma.avg-b.luma.avg)>.03||a.paint.avg<1.75*a.luma.avg||
        a.binder.avg-a.pressure.avg<.06||b.binder.avg-b.pressure.avg<.06||
        a.bump.avg<.0001||a.luma.sd<.004||a.luma.n<145000||
        (theme==='badlands'&&a.luma.sd>.86*t.old.luma.sd))flags.push(t)
   }else if(t.bad||t.oldBad||t.other||t.covered<133000||t.seen<380||t.high<5||
             !(t.mean>.081&&t.mean<46))flags.push(t)
 }
}
}finally{await browser.close()}
writeFileSync('rollerLight.json',JSON.stringify({proof,flags},null,2))
console.log('material views',proof.length,'failures',flags.length)
if(flags.length)process.exitCode=1
