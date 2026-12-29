// Isolated two-frame strip highlights on the actual runner-prepared service court.
import assert from 'node:assert/strict'
import { writeFileSync,readFileSync } from 'node:fs'
import { library,root,Works } from '../terrace/load.mjs'
import { chromium } from '../../../apps/web/node_modules/playwright/index.mjs'

const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const {prepareWorks}=await library('../port/prepared.ts')
const {addressModel}=await library('../urban/models.ts')
const {address:site}=await library('../urban/fronts/site.ts')
const {courtPlan}=await library('fitout/courtWalk.ts')
const {courtLamps}=await library('fitout/courtBay.ts')
const {fixtureSurface}=await library('merchants/fixtureLight.ts')
const {lineReflection}=await library('merchants/lineSource.ts')
const {zincFinish}=await library('roadlights/zincFinish.ts')
const {roadDefinition}=await library('../port/roadStock.ts')
const {siteNoise}=await library('../port/weathering.ts')
const {layers,metresPerTile,slopeRange}=await library('../light/substance.ts')
const {recipes}=await library('../light/recipes.ts')
const {readStock,finishStock,portResidue}=await library('../port/stockShader.ts')
assert(finishStock.includes(zincFinish))
const original=finishStock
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

const poses=[
 [[.19,1.617,-1.946],[-4.41,1.576,.814],.899,'counter'],
 [[-1.971,1.643,-1.231],[-4.641,1.452,-.163],.742,'cook'],
 [[-1.88,1.65,1.146],[-4.548,1.505,-.103],.739,'reverse'],
 [[-2.516,1.616,1.456],[-4.676,1.587,1.985],.72,'lift'],
 [[1.381,1.678,-2.35],[4.324,1.67,-.479],.706,'key'],
 [[-2.351,1.622,6.478],[-4.67,1.444,7.19],.712,'tray'],
].map(p=>[...p,[.8,.619,.32]])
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
layout(location=0)out vec4 pixel;layout(location=1)out vec4 direct;layout(location=2)out vec4 normals;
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
  bool slot=chart.x>120.&&chart.y< -120.;
  if(masked==1&&slot)vDiffuseUV=vec2(-1.);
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
    #ifdef WITH_LINE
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
  vec3 vNormalW=n,wn=n,viewDirectionW=view,vPositionW=lumenP;
  ${fixtureSurface}
  #ifdef WITH_LINE
  ${lineReflection}
  #endif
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
  vec3 shaded=(base*.22+fresnel*env*.086)*ao+glow;
  vec3 mapped=max(vec3(0.),shaded*1.24)/(vec3(1.)+.56*shaded);
  bad=bad||any(isnan(mapped))||any(isinf(mapped));
  pixel=vec4(shaded-glow,bad?0.:slot?1.:.5);
  direct=vec4(glow,fixtureRay);
  normals=vec4(N,0.);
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
function mesh(theme){
 const w=new Works()
 addressModel(w,theme,92,0,2)
 const b=site(w,theme,2,2),lay=courtPlan(b)
 const lenses=[-1,1].flatMap(side=>courtLamps(side>0).map(l=>[
    side*(b.side-l.z),l.y,lay.station+side*l.x,l.w*.5
 ]))
 const stream=prepareWorks(w,false,true)
 let next
 do{next=stream.next()}while(!next.done)
 const {data:{position:p,normal:n,indices:ix,color:t,uv},panel:s}=next.value
 const map=new Int32Array(p.length/3).fill(-1)
 let mapped=0,dark=0,dist=0,corner=0
 for(let i=0;i<p.length/3;i++){
   const u=uv[i*2],v=uv[i*2+1]
   if(v>=-120||u<=120)continue
   const a=Math.round(u/16),b=Math.round(-v/16)
   const x=p[i*3]+u-16*a,y=(a-8)*.004,z=p[i*3+2]+v+16*b,half=((b-8)%512)*.008
   assert([64,65,66,69,72].includes(s[4*i+2]),'stock')
   if(!s[4*i+1])dark++
   mapped++
   assert.equal(s[4*i],-2)
   if(Math.abs(x)>4&&Math.abs(x)<4.9&&Math.abs(z-lay.station)<6.2){
     const d=Math.min(...lenses.map(([cx,cy,cz,ch])=>Math.hypot(cx-x,cy-y,cz-z,ch-half)))
     if(d>.005)throw Error('fixture centre drift '+[x,y,z,half,d]+' '+JSON.stringify(lenses))
     assert(b>519,'wrong axis')
     corner++;dist=Math.max(dist,d)
   }
 }
 console.log(theme,{mapped,dark,dist,corner})
 assert(mapped>700&&corner>250)
 const packed=[],faces=[]
 for(let j=0;j<ix.length;j+=3){
    const tri=[ix[j],ix[j+1],ix[j+2]]
    if(tri.every(i=>p[3*i+1]>3.72)||tri.every(i=>p[3*i+1]<-.08))continue
    for(const i of tri){
      if(uv[i*2+1]<-120&&uv[i*2]>120)for(const j of tri){
        for(const k of [0,1])assert.equal(Math.round(uv[2*i+k]/16), Math.round(uv[2*j+k]/16),'cell interpolation')
      }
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
const {camera}=await library('../light/glsl.ts')
const {lineShade}=await library('merchants/lineShade.ts')
const shadow=`#version 300 es
precision highp float;
precision highp sampler2D;
uniform vec2 full;
uniform sampler2D depthMap,indirectMap,normalMap,taskMap;
uniform bool applyShade;
out vec4 C;
${camera.slice(0,camera.indexOf('vec4 normalOf')<0?camera.indexOf('vec3 normalOf'):camera.indexOf('vec4 normalOf'))}
${lineShade}
void main(){
  ivec2 q=ivec2(gl_FragCoord.xy);
  vec4 base=texelFetch(indirectMap,q,0),lamp=texelFetch(taskMap,q,0);
  vec3 N=texelFetch(normalMap,q,0).rgb;
  float key=-lamp.a,depth=metres(texelFetch(depthMap,q,0).r);
  float visible=1.;
  bool tagged=key>=1.&&key<8.;
  if(tagged&&applyShade)visible=lineVisibility(q,normalize(N),depth,key);
  vec3 shaded=base.rgb+visible*lamp.rgb;
  vec3 mapped=max(vec3(0.),shaded*1.24)/(vec3(1.)+.56*shaded);
  bool bad=any(isnan(mapped))||any(isinf(mapped))||visible<.18||visible>1.||base.a==0.||tagged&&base.a<.999;
  C=vec4(pow(mapped,vec3(1./2.2)),bad?0.:tagged?1.:.5);
}`
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
const proof=[],flags=[]
try{
const page=await browser.newPage()
for(const theme of themes){
 const drawings=[mesh(theme)]
 const result=await page.evaluate(({theme,drawings,shadow,vertex,material,dust,substance,bases,size,slopeRange,plates})=>{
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
 if(!gl.getExtension('EXT_color_buffer_float'))throw Error('float attachment unavailable')
 const current=shader(vertex,material.replace('#version 300 es','#version 300 es\n#define WITH_LINE'))
 const shade=shader('#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}',shadow)
 const pre=gl.createFramebuffer()
 gl.bindFramebuffer(gl.FRAMEBUFFER,pre)
 for(let j=0;j<=3;j++){
   const map=gl.createTexture()
   gl.activeTexture(gl.TEXTURE2+j)
   gl.bindTexture(gl.TEXTURE_2D,map)
   gl.texStorage2D(gl.TEXTURE_2D,1,j===3?gl.DEPTH_COMPONENT24:gl.RGBA16F,w,h)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
   gl.framebufferTexture2D(gl.FRAMEBUFFER,j===3?gl.DEPTH_ATTACHMENT:gl.COLOR_ATTACHMENT0+j,gl.TEXTURE_2D,map,0)
 }
 gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1,gl.COLOR_ATTACHMENT2])
 if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('half float target')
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
        gl.bindFramebuffer(gl.FRAMEBUFFER,pre)
        gl.enable(gl.DEPTH_TEST)
        gl.clearBufferfv(gl.COLOR,0,new Float32Array([.011,.012,.013,.5]))
        gl.clearBufferfv(gl.COLOR,1,new Float32Array(4))
        gl.clearBufferfv(gl.COLOR,2,new Float32Array(4))
        gl.useProgram(p);gl.clear(gl.DEPTH_BUFFER_BIT)
        number(p,'grainMap',0);number(p,'finishMap',1);number(p,'masked',mask)
        gl.uniform4fv(loc(p,'portDust'),dust);gl.uniform3fv(loc(p,'sun'),sun)
        gl.uniform3fv(loc(p,'eye'),eye);gl.uniform3fv(loc(p,'aim'),target)
        gl.uniform2f(loc(p,'lens'),h/w/Math.tan(.5*fov),1/Math.tan(.5*fov))
        gl.drawElements(gl.TRIANGLES,index.length/4,gl.UNSIGNED_INT,0)
      }
      function read(yes){
        gl.bindFramebuffer(gl.FRAMEBUFFER,null)
        gl.disable(gl.DEPTH_TEST)
        gl.useProgram(shade)
        for(const [i,name] of ['indirectMap','taskMap','normalMap','depthMap'].entries())number(shade,name,i+2)
        number(shade,'applyShade',yes)
        gl.uniform2f(loc(shade,'clip'),.12/2.001,120)
        gl.uniform2f(loc(shade,'full'),w,h)
        gl.uniform4f(loc(shade,'lens'),w/h*Math.tan(.5*fov),Math.tan(.5*fov),0,0)
        const norm=a=>a.map(x=>x/Math.hypot(...a)),cross=(a,b)=>a.map((_,i)=>a[(i+1)%3]*b[(i+2)%3]-a[(i+2)%3]*b[(i+1)%3])
        const f=norm(target.map((x,i)=>x-eye[i]))
        const r=norm(cross(f,[0,1,0])),u=cross(r,f)
        gl.uniformMatrix4fv(loc(shade,'observer'),false,[...r,0,...u,0,...f.map(x=>-x),0,...eye,1])
        gl.drawArrays(gl.TRIANGLES,0,3)
        const pixels=new Uint8Array(w*h*4)
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
        const err=gl.getError()
        if(err)throw Error('readback '+err)
        return pixels
      }
      draw(current,0)
      const old=read(0),applied=read(1),stock=undefined
      if(!view){
        draw(current,1)
        const control=read(0),masked=read(1)
        if(control.some((x,i)=>x!==masked[i]))throw Error('visibility applied to masked material')
      }
      const photo=document.createElement('canvas')
      photo.width=w*2;photo.height=h
      const ctx=photo.getContext('2d'),img=ctx.createImageData(w*2,h)
      let bad=0,oldBad=0,seen=0,delta=0,unequal=0,other=0,covered=0,lighter=0,darker=0,high=0
      for(let j=0;j<w*h;j++){
        const k=j*4,write=4*((h-1-Math.floor(j/w))*2*w+j%w)
        const slot=applied[k+3]===255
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
      const name='shadeRoom-'+theme+'-'+key
      tests.push({name,covered,bad,oldBad,unequal,other,seen,lighter,darker,high,mean:delta/(Math.max(1,covered)*3)})
      if(plates){ctx.putImageData(img,0,0);photos.push([name,photo.toDataURL('image/jpeg',.961).split(',')[1]])}
   }
   gl.deleteBuffer(a);gl.deleteBuffer(b)
 }
 return {photos,tests}
 },{drawings,theme,shadow,vertex,material,dust:climate[theme],substance,bases,size,slopeRange,plates:process.env.PLATES==='1'})
 for(const [name,img] of result.photos)writeFileSync(name+'.jpg',Buffer.from(img,'base64'))
 for(const test of result.tests){
   console.log(JSON.stringify(test))
   proof.push(test)
   if(test.bad||test.oldBad||test.unequal||test.other||test.lighter||test.covered<120||!(test.mean>=0&&test.mean<40))flags.push(test)
 }
}
 if(proof.filter(t=>t.high>=15&&t.darker>=15).length<3)flags.push('missing occlusion')
}finally{await browser.close()}
writeFileSync('shadeRoom.json',JSON.stringify({proof,flags},null,2))
console.log('material views',proof.length,'failures',flags.length)
if(flags.length)process.exitCode=1
