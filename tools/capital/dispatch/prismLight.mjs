// Hosted SwiftShader. Actual prepared #325/326 geometry, full metal chart
// and library textures in a controlled sky with one raking soft source.
// Compare identical exposures left (disconnected) and right (installed).
// THEMES=alpine TILE=512 PLATES=1 node tools/capital/dispatch/prismLight.mjs
import assert from 'node:assert/strict'
import { writeFileSync,readFileSync } from 'node:fs'
import { library,root,Works } from '../terrace/load.mjs'
import { chromium } from '../../../apps/web/node_modules/playwright/index.mjs'

const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const {prepareWorks}=await library('../port/prepared.ts')
const {spanLight}=await library('roadlights/mast.ts')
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
const original=finishStock.replace(headFinish,'')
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
const bases={0:recipes.concrete,4:recipes.asphalt},size=+(process.env.TILE??512)
assert([256,512,1024].includes(size))
const list=v=>v.map(x=>x.toFixed(3)).join(',')

// The lamp-arm angle is the live lantern-fork photograph. The hub
// view matches mastFocus, and the third view looks into an outer bank.
const close=[
  [[-5.87,15.2,12.92],[0,17.31,9.594],.612,'fork',[-.715,.351,.567]],
  [[-7.39,16.11,2.369],[0,17.544,0],.519,'hub',[-.615,.741,-.46]],
  [[1.467,13.356,11.378],[.1,16.524,9.783],.721,'lens',[.686,.315,.591]],
]
const wide=[[[-24.27,1.48,6.18],[0,14.8,.5],.524,'approach',[.611,.624,.537]]]
const material=`#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DArray;
uniform vec4 portDust;
uniform vec3 eye,sun;
uniform sampler2DArray grainMap,finishMap;
uniform int masked;
in vec3 lumenP,lumenN,paint;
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
  bool slot=fitted.x>215.54&&fitted.x<227.46&&fitted.y> -124.&&fitted.y< -100.;
  if(masked==1&&slot)fitted.xy=vec2(0.);
  vec3 n=normalize(lumenN),siteP=lumenP+vec3(198.37,0.,337.11),siteN=n;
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
    #ifdef WITH_ZINC
    ${finishStock}
    #else
    ${original}
    #endif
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
  vec3 N=normalize(n+grad);
  vec3 nx=dFdx(N),ny=dFdy(N);
  float spread=min(.18,.25*(dot(nx,nx)+dot(ny,ny)));
  rough=sqrt(sqrt(clamp(pow(rough,4.)+(kindOut<1.5?spread:0.),0.,1.)));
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
  vec3 shaded=(base+fresnel*env*(.967-.293*rough)+lobe*vec3(2.63,2.47,2.21))*ao+glow;
  vec3 mapped=max(vec3(0.),shaded*1.24)/(vec3(1.)+.56*shaded);
  bad=bad||any(isnan(mapped))||any(isinf(mapped));
  pixel=vec4(pow(mapped,vec3(1./2.2)),bad?0.:slot?(stock==70?1.:stock==71?.875:.75):.5);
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
function mesh(theme,on){
 const w=new Works()
 spanLight(w,theme,2,false)
 const stream=prepareWorks(w,false,true)
 let next
 do{next=stream.next()}while(!next.done)
 const {data:{position:p,normal:n,indices:ix,color:t,uv},panel:s}=next.value
 // Use the real switch to build the daytime and normal operating buffers.
 const state=roadSwitch()
 let face,dispose
 state.install({key:'Expressway street lantern span/2',mesh:{
   getVerticesData:k=>k==='normal'?n:s,
   setVerticesData:(k,f)=>{face=f},updateVerticesData:(k,f)=>{face=f},
   onDisposeObservable:{addOnce:f=>dispose=f}
 }})
 state.update(on?-.63:.84)
 assert(face&&face.length===s.length)
 assert.equal(face.filter((v,j)=>j%4===2&&v===70).length,on?24:0)
 dispose()
 const map=new Int32Array(p.length/3).fill(-1)
 const packed=[],faces=[]
 for(let j=0;j<ix.length;j+=3){
    const tri=[ix[j],ix[j+1],ix[j+2]]
    if(tri.every(i=>p[3*i+1]<12))continue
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
   idx:Buffer.from(Uint32Array.from(faces).buffer).toString('base64'),on,views:on?[...close,...wide]:close}
}
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
const proof=[],flags=[]
try{
const page=await browser.newPage()
for(const theme of themes){
 const drawings=[mesh(theme,false),mesh(theme,true)]
 const result=await page.evaluate(({theme,drawings,vertex,material,dust,substance,bases,size,slopeRange,plates})=>{
    const el=document.createElement('canvas')
    const w=796,h=448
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
      function draw(p,mask){
        gl.useProgram(p);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
        number(p,'grainMap',0);number(p,'finishMap',1);number(p,'masked',mask)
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
      const old=draw(previous,1),stock=view===0?draw(current,1):undefined,applied=draw(current,0)
      const photo=document.createElement('canvas')
      photo.width=w*2;photo.height=h
      const ctx=photo.getContext('2d'),img=ctx.createImageData(w*2,h)
      let bad=0,oldBad=0,seen=0,delta=0,unequal=0,other=0,covered=0,lighter=0,darker=0,high=0
      let glass=0,changed=0,white=0,rebate=0,escaped=0,rim=0
      for(let j=0;j<w*h;j++){
        const k=j*4,write=4*((h-1-Math.floor(j/w))*2*w+j%w)
        const slot=applied[k+3]===191,optic=applied[k+3]>=222
        if(applied[k+3]===0)bad++
        if(old[k+3]===0)oldBad++
        if(slot)covered++
        let d=0
        for(let c=0;c<3;c++){
           d+=Math.abs(old[k+c]-applied[k+c])
           if(stock&&Math.abs(old[k+c]-stock[k+c])>1)unequal++
           img.data[write+c]=old[k+c];img.data[write+4*w+c]=applied[k+c]
        }
        img.data[write+3]=img.data[write+w*4+3]=255
        if(optic){
          glass++
          if(d>2)changed++
          if(applied[k+3]!== (drawing.on?255:223))escaped++
          if(applied[k+1]>239)white++
          if(applied[k+1]<178)rebate++
          if(applied[k+1]>=178&&applied[k+1]<=239)rim++
        }else if(slot){
          delta+=d
          if(d>=6)seen++
          const lift=applied[k+1]-old[k+1]
          high=Math.max(high,Math.abs(lift))
          if(lift>6)lighter++
          if(lift< -6)darker++
        }
        else if(d>3)other++
      }
      const name='prismLight-'+theme+'-'+(drawing.on?'on':'off')+'-'+key
      tests.push({name,on:drawing.on,pose:key,glass,changed,white,rebate,rim,escaped,covered,bad,oldBad,unequal,other,seen,lighter,darker,high,mean:delta/(Math.max(1,covered)*3)})
      if(plates){ctx.putImageData(img,0,0);photos.push([name,photo.toDataURL('image/jpeg',.961).split(',')[1]])}
   }
   gl.deleteBuffer(a);gl.deleteBuffer(b)
 }
 return {photos,tests}
 },{drawings,theme,vertex,material,dust:climate[theme],substance,bases,size,slopeRange,plates:process.env.PLATES==='1'})
 for(const [name,img] of result.photos)writeFileSync(name+'.jpg',Buffer.from(img,'base64'))
 for(const test of result.tests){
   console.log(JSON.stringify(test))
   proof.push(test)
   const wide=test.pose==='approach'
   const glass=test.pose==='fork'||test.pose==='lens'
   if(test.bad||test.oldBad||test.unequal||test.other||test.escaped||
      test.covered<(wide?1000:4500)||!wide&&(test.seen/test.covered<.23||
      test.lighter<12||test.darker<48||test.high<14||!(test.mean>2.1&&test.mean<48))||
      !test.on&&test.changed||glass&&test.glass<4500||
      glass&&test.on&&(test.changed/test.glass<.031||test.white/test.glass<.31||
        test.rebate/test.glass<.014||test.rim<70))flags.push(test)
 }
}
}finally{await browser.close()}
writeFileSync('prismLight.json',JSON.stringify({proof,flags},null,2))
console.log('material views',proof.length,'failures',flags.length)
if(flags.length)process.exitCode=1
