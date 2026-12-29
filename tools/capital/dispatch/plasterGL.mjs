// Hosted. WebGL2 isolated material proof on the actual assembled passage.
// Left is stock, right adds today's pressed finish on identical geometry.
// This neutral proof omits atlas graphics and atmosphere; use courtFocus
// to evaluate the appearance of emitted paint inside a live street.
// THEMES=badlands PLATES=1 node tools/capital/dispatch/plasterGL.mjs
import assert from 'node:assert/strict'
import { writeFileSync,readFileSync } from 'node:fs'
import { library,root,Works } from '../terrace/load.mjs'
import { chromium } from '../../../apps/web/node_modules/playwright/index.mjs'

const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const {addressModel}=await library('../urban/models.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const {buildingFinish}=await library('fabric/finish.ts')
const {arcadeChart,arcadePatina}=await library('fitout/arcadePatina.ts')
const {fixtureSurface}=await library('merchants/fixtureLight.ts')
const {layers,metresPerTile,slopeRange}=await library('../light/substance.ts')
const {recipes}=await library('../light/recipes.ts')
const {readStock,finishStock,portResidue}=await library('../port/stockShader.ts')
assert.doesNotMatch(arcadeChart+arcadePatina,/texture\w*\s*\(|sampler|while\s*\(|for\s*\(/)
assert(buildingFinish.includes(arcadeChart)&&buildingFinish.includes(arcadePatina))
const original=buildingFinish.replace(arcadeChart,'').replace(arcadePatina,'').replaceAll('arcadeBase','vDiffuseUV.y')
const finish=finishStock.slice(0,finishStock.indexOf('    if(stock>=76 && stock<=79'))+'\n  }\n#endif\n'
assert(finish.includes('stockRough+.4*variation'))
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
assert(port.includes('buildingFinish +'))
const skin=section(port,'float lumenHash(',String.fromCharCode(96))
const lexer=s=>s.replace(/\$\{L\.(\w+)\}/g,(_,q)=>String(layers[q]))
const start=lexer(section(port,'albedo*=mix(vec3(1.),skin.tint,finishMix);','${kind === \'metal\' ? finishStock'))
const end=section(port,'bump+=finishMix*skin.bump','${kind === \'metal\' ? `if(deiced)')
const substance=section(text('light/substance.ts'),'precision highp float;',String.fromCharCode(96))
  .replace('varying vec2 vUV;','in vec2 vUV;')
const bases={0:recipes.concrete,4:recipes.asphalt},size=+(process.env.TILE??512)
assert([256,512,1024].includes(size))
const list=v=>v.map(x=>x.toFixed(3)).join(',')

// Draw from both street anchors and a close look at the reveal by the door.
const poses={
 92:[
   [[1.21,1.661,-16.67],[-1.711,2.822,8.95],1.04,'main'],
   [[-.311,1.626,-14.378],[-.671,5.576,-8.977],.957,'tray'],
   [[2.379,1.61,10.721],[4.347,.584,12.891],.952,'shoe'],
   [[-.86,1.614,-7.134],[.03,.028,-2.759],.902,'floor']
 ],
 99:[
   [[-1.71,1.661,11.67],[1.924,2.822,-7.16],1.04,'main'],
   [[-.733,1.67,11.432],[-.768,4.819,7.575],.95,'tray'],
   [[-2.738,1.609,8.175],[-4.312,.849,6.111],.958,'shoe'],
   [[-.62,1.61,7.893],[.053,.03,3.27],.961,'floor']
 ]
}
const material=`#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DArray;
uniform vec4 portDust;
uniform vec3 eye;
uniform sampler2DArray grainMap,finishMap;
uniform int masked;
in vec3 lumenP,lumenN,paint;
in vec4 fitted;
in vec2 chart;
out vec4 pixel;
#define PORT_FACE
#define DIFFUSE
const float tileMetres[8]=float[8](${list(metresPerTile)});
const float slopeRange[8]=float[8](${list(slopeRange)});
struct Skin{vec3 tint;float height;vec3 bump;float rough;float metal;};
vec4 legendFor(vec2 a,vec2 b,bool c){return vec4(.09,.12,.115,1.);}
${skin}
void main(){
  vec2 vDiffuseUV=chart;
  if(masked==1&&vDiffuseUV.x<-.5&&vDiffuseUV.y< -121.&&vDiffuseUV.y> -273.05)
    vDiffuseUV.y+=16.*floor((7.-vDiffuseUV.y)/16.);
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
    Skin skin=lumenSkin(layer,lumenP,n,dpx,dpy,scale);
    ${start}
    ${finish}
    #ifdef WITH_ARCADE
    ${buildingFinish}
    #else
    ${original}
    #endif
    ${end}
    float heated=deiced?1.:0.;
    { ${portResidue} }
    ${fixtureSurface}
  }
  bool bad=any(isnan(albedo))||any(isnan(bump))||any(isinf(albedo))||any(isinf(bump))||
    !(rough>=0.&&rough<=1.01&&metal>=-.01&&metal<=1.1&&ao>0.)||any(lessThan(albedo,vec3(-.0001)));
  vec3 view=normalize(eye-lumenP);
  vec3 normal=normalize(n+bump);
  vec3 source=normalize(vec3(-.45,.63,.674));
  float glint=pow(max(0.,dot(normal,normalize(view+source))),mix(72.,5.,rough))*(1.-rough);
  float grade=.64+.79*max(0.,dot(source,normal))+.23*max(0.,dot(view,normal));
  vec3 shaded=albedo*grade*ao+glow+.204*glint*mix(vec3(.36),albedo,metal);
  bool slot=chart.x<-.5&&chart.y< -121.&&chart.y> -273.05;
  pixel=vec4(pow(max(vec3(0.),shaded),vec3(1./2.2)),bad?0.:slot?1.:.5);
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
out vec4 fitted;
out vec2 chart;
void main(){
 vec3 f=normalize(aim-eye), r=normalize(cross(vec3(0.,1.,0.),f)), up=cross(f,r), delta=aPos-eye;
 lumenP=aPos;lumenN=aNormal;paint=aColor;fitted=aFit;chart=aUV;
 float d=dot(f,delta);
 gl_Position=vec4(-dot(r,delta)*lens.x,dot(up,delta)*lens.y,d*1.001-.12,d);
}`
function mesh(theme,f){
 const w=new Works()
 addressModel(w,theme,f,0,2)
 const stream=prepareWorks(w,false,true)
 let next
 do{next=stream.next()}while(!next.done)
 const {data:{position:p,normal:n,indices:ix,color:t,uv},panel:s}=next.value
 const map=new Int32Array(p.length/3).fill(-1)
 const packed=[],faces=[]
 for(let j=0;j<ix.length;j+=3){
    const tri=[ix[j],ix[j+1],ix[j+2]]
    if(tri.every(i=>p[3*i+1]>6.91)||tri.every(i=>p[3*i]< -8.09)||tri.every(i=>p[3*i]>8.09))continue
    for(const i of tri){
      if(map[i]<0){
        map[i]=packed.length/15
        packed.push(p[i*3],p[i*3+1],p[i*3+2],n[i*3],n[i*3+1],n[i*3+2],t[i*4],t[i*4+1],t[i*4+2],
          s[i*4],s[i*4+1],s[i*4+2],s[i*4+3],uv[i*2],uv[i*2+1])
      }
      faces.push(map[i])
    }
 }
 return {f,mesh:Buffer.from(Float32Array.from(packed).buffer).toString('base64'),
   idx:Buffer.from(Uint32Array.from(faces).buffer).toString('base64'),views:poses[f]}
}
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
const proof=[],flags=[]
try{
const page=await browser.newPage()
for(const theme of themes){
 const drawings=(process.env.BOTH==='1'||theme==='ice'?[92,99]:[theme==='alpine'?92:99]).map(f=>mesh(theme,f))
 const result=await page.evaluate(({theme,drawings,vertex,material,dust,substance,bases,size,slopeRange,plates})=>{
    const el=document.createElement('canvas')
    const w=664,h=374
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
      for(const i of [0,1,2,5]){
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
 const current=shader(vertex,material.replace('#version 300 es','#version 300 es\n#define WITH_ARCADE'))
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
   for(const [view,[eye,target,fov,key]] of drawing.views.entries()){
      function draw(p,mask){
        gl.useProgram(p);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
        number(p,'grainMap',0);number(p,'finishMap',1);number(p,'masked',mask)
        gl.uniform4fv(loc(p,'portDust'),dust)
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
      let bad=0,oldBad=0,seen=0,delta=0,unequal=0,other=0,covered=0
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
        if(slot){delta+=d; if(d>=6)seen++}
        else if(d>3)other++
      }
      const name='plasterGL-'+theme+'-'+drawing.f+'-'+key
      tests.push({name,covered,bad,oldBad,unequal,other,seen,mean:delta/(Math.max(1,covered)*3)})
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
   if(test.bad||test.oldBad||test.unequal||test.other||test.covered<800||test.seen/test.covered<.08||
      !(test.mean>.48&&test.mean<46))flags.push(test)
 }
}
}finally{await browser.close()}
writeFileSync('plasterGL.json',JSON.stringify({proof,flags},null,2))
console.log('material views',proof.length,'failures',flags.length)
if(flags.length)process.exitCode=1
