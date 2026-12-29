// Hosted only. THEMES=badlands PLATES=1 TILE=512 node tools/capital/dispatch/macadamSkin.mjs
// The actual recipe generator and street skin in controlled dry light.
// TILE=1024 matches production. Keep this separate from the isolated
// pressure tests so a second texture mix cannot hide a shader regression.
import assert from 'node:assert/strict'
import { writeFileSync,readFileSync } from 'node:fs'
import { library,root } from '../terrace/load.mjs'
import { chromium } from '../../../apps/web/node_modules/playwright/index.mjs'

const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const {palette,mix}=await library('../urban/pavement/surface.ts')
const {streetWear}=await library('../urban/pavement/wear.ts')
const {siteNoise}=await library('../port/weathering.ts')
const {metal}=await library('../port/metalwork.ts')
const text=path=>readFileSync(new URL(path,root),'utf8')
const dust=Array.from(text('port/finish.ts').matchAll(/updateFloat4\('portDust',([^)]*)\)/g),m=>m[1].split(',').map(Number))
assert.equal(dust.length,3)
const climate={ice:dust[0],badlands:dust[1],alpine:dust[2]}

const section=(s,first,last)=>{
  const a=s.indexOf(first),b=s.indexOf(last,a+first.length)
  assert(a>=0&&b>a,'shader section '+first+' -> '+last)
  return s.slice(a,b)
}
const {layers,metresPerTile,slopeRange}=await library('../light/substance.ts')
const {recipes}=await library('../light/recipes.ts')
const {roadDefinition}=await library('../port/roadStock.ts')
const {readStock,finishStock,portResidue}=await library('../port/stockShader.ts')
const port=text('light/port.ts'),install=text('port/finish.ts')
assert.match(install,/roadSurface\(portSurface\('metal'\)\)/)
assert.equal([...roadDefinition.matchAll(/lumenSkin\(/g)].length,1)
assert.doesNotMatch(roadDefinition,/texture\w*\s*\(|sampler|while\s*\(|for\s*\(/)
assert(finishStock.includes(streetWear))
const skin=section(port,'float lumenHash(','// Frame of the panel')
const read=section(readStock,'if(stock==76 || stock==77)','    }else{\n      finishMix=stock==64')
const {botanicalFinish}=await library('arboretum/finish.ts')
assert(finishStock.includes(botanicalFinish))
const finish=finishStock.replace(botanicalFinish,'')
const lexer=s=>s.replace(/\$\{L\.(\w+)\}/g,(_,q)=>String(layers[q]))
const start=lexer(section(port,'albedo*=mix(vec3(1.),skin.tint,finishMix);','${kind === \'metal\' ? finishStock'))
const end=section(port,'bump+=finishMix*skin.bump','${kind === \'metal\' ? `if(deiced)')
const substance=section(text('light/substance.ts'),'precision highp float;',String.fromCharCode(96))
  .replace('varying vec2 vUV;','in vec2 vUV;')
const bases={0:recipes.concrete,4:recipes.asphalt},size=+(process.env.TILE??512)
assert([256,512,1024].includes(size))
const list=v=>v.map(x=>x.toFixed(3)).join(',')
const glsl=`#version 300 es
precision highp float;
precision highp int;
uniform vec4 portDust;
uniform vec3 base[6];
uniform vec4 setting;
uniform vec2 dims,loc;
uniform float foot;
uniform int sourceKind,photo;
out vec4 pixel;
${siteNoise}
#define PORT_FACE
#define DIFFUSE
precision highp sampler2DArray;
uniform sampler2DArray grainMap,finishMap;
const float tileMetres[8]=float[8](${list(metresPerTile)});
const float slopeRange[8]=float[8](${list(slopeRange)});
struct Skin{vec3 tint;float height;vec3 bump;float rough;float metal;};
vec4 fitted;
vec3 siteP;
${skin}
${roadDefinition}
void main(){
  vec2 uv=gl_FragCoord.xy/dims;
  vec2 at=loc+setting.xy*(uv-.5);
  if(photo==1){
    float ahead=1.55/(.14+(1.-uv.y)*.824);
    at=loc+vec2(ahead,ahead*(uv.x-.5)*2.251);
  }
  float span=max(foot,.5*(length(dFdx(at))+length(dFdy(at))));
  float lane=abs(at.y),gap=abs(abs(lane-2.35)-.849);
  int kind=sourceKind;
  if(kind<0)kind=lane>6.07?3:lane>5.77?4:
    ((lane>.066&&lane<.2)||abs(lane-5.57)<.0845)?2:gap<.285?1:0;
  int coat=kind<=1?76:kind==2?77:kind==3?78:79;
  float coating=kind==0?${metal.asphalt()[1]}:kind==1?${metal.wheelpath()[1]}:
    kind==2?${metal.stripe()[1]}:kind==3?setting.z:kind==4?${metal.grate()[1]}:${metal.tactile()[1]};
  fitted=vec4(setting.w,0.,float(coat),coating);
  siteP=vec3(at.x+230.117,0.,at.y-537.991);
  vec3 n=vec3(0.,1.,0.),siteN=n,lumenP=vec3(at.x,0.,at.y);
  vec3 dpx=dFdx(lumenP),dpy=dFdy(lumenP);
  if(foot>0.){dpx=vec3(foot,0.,0.);dpy=vec3(0.,0.,foot);}
  vec3 albedo=pow(base[kind],vec3(2.2)),bump=vec3(0.),glow=vec3(0.);
  float stockRough=coating,rough=.57,metal=0.,scale=1.,ao=1.,worn=0.,finishMix=1.;
  int stock=coat,layer=1;
  ${read}
  Skin skin=cityRoadSkin(layer,lumenP,n,dpx,dpy,scale);
  ${start}
  ${finish}
  ${end}
  float heated=setting.w<-.5?1.:0.;
  {${portResidue}}
  bool broken=any(isnan(albedo))||any(isinf(albedo))||any(isnan(bump))||any(isinf(bump))
    ||!(rough>=.10&&rough<=.99&&ao>.0)||any(lessThan(albedo,vec3(.000001)));
  if(photo<0){
    float lum=dot(albedo,vec3(.25,.61,.14))*ao;
    pixel=vec4(sqrt(lum),rough,min(1.,length(bump)),broken?0.:1.);
    return;
  }
  float minimumPaint=.025;
  albedo+=(1.-metal)*max(0.,minimumPaint-dot(albedo,vec3(.3,.6,.1)))*mix(vec3(1.),albedo/max(.002,dot(albedo,vec3(.3,.6,.1))),.5);
  vec3 normal=normalize(n+bump);
  vec3 lamp=normalize(vec3(.54,.48,-.884)),viewRay=normalize(vec3(-1.,.476,.08));
  float diffuse=.483+1.26*max(0.,dot(normal,lamp));
  float highlight=pow(max(0.,dot(normal,normalize(lamp+viewRay))),mix(36.,6.,rough));
  vec3 shade=albedo*diffuse*ao+.083*highlight*(1.-rough)*mix(vec3(.27),albedo,metal);
  pixel=vec4(pow(max(vec3(0.),shade),vec3(1./2.2)),1.);
}
`
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
const proof=[],flags=[]
try{
const page=await browser.newPage()
for(const theme of themes){
  const p=palette(theme)
  const palette3=[p.asphalt,mix(p.asphalt,p.track,.32),p.paint,p.walk,p.seam,p.caution].flatMap(rgb=>[rgb>>16,(rgb>>8)&255,rgb&255].map(v=>v/255))
  const result=await page.evaluate(({source,theme,palette3,dust,plan,substance,bases,size,slopeRange})=>{
    const el=document.createElement('canvas')
    el.width=1136;el.height=452
    const gl=el.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true})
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
      for(const i of [0,2,4]){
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
      const p=shader('#version 300 es\nvoid main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}',source)
      gl.useProgram(p)
      number(p,'grainMap',0);number(p,'finishMap',1)
      const report=[],planes=[]
    function read(kind,photo,W,H,x,z,xSpan,zSpan,foot=0,zone=-1){
      gl.viewport(0,0,W,H)
      gl.useProgram(p)
      const u=s=>gl.getUniformLocation(p,s)
      gl.uniform4fv(u('portDust'),dust)
      gl.uniform3fv(u('base[0]'),palette3)
      gl.uniform4f(u('setting'),xSpan,zSpan,theme==='ice'?.793:theme==='badlands'?.778:.753,zone)
      gl.uniform2f(u('loc'),x,z)
      gl.uniform2f(u('dims'),W,H)
      gl.uniform1f(u('foot'),foot)
      gl.uniform1i(u('sourceKind'),kind)
      gl.uniform1i(u('photo'),photo)
      gl.drawArrays(gl.TRIANGLES,0,3)
      const buffer=new Uint8Array(W*H*4)
      gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,buffer)
      const error=gl.getError()
      if(error!==0)throw Error('readback '+error)
      return buffer
    }
    function moments(data,dim){
      let total=0,sq=0,n=0,min=999,max=0,change=0
      for(let j=dim;j<data.length;j+=4){
        const x=data[j]/255
        min=Math.min(min,x);max=Math.max(max,x);total+=x;sq+=x*x;n++
        if(j>3)change+=Math.abs(x-data[j-4]/255)
      }
      const q=v=>+v.toFixed(6)
      return {avg:q(total/n),sd:q(Math.sqrt(Math.max(0,sq/n-(total/n)**2))),min:q(min),max:q(max),step:q(change/n)}
    }
    for(let kind=0;kind<6;kind++)for(const [level,w,h,foot] of [
      ['near',.746,.404,0],['block',14.2,7.92,0],['distant',.746,.404,1.8]]){
      const data=read(kind,-1,240,130,22.375,kind===1?3.199:4.372,w,h,foot)
      let invalid=0
      for(let j=3;j<data.length;j+=4)invalid+=data[j]!==255
      report.push({theme,kind,level,invalid,luma:moments(data,0),rough:moments(data,1),slope:moments(data,2)})
    }
    // Compare both treatments at an identical surveyed point. The
    // polish may read as a distinct material over the centre of an
    // insert, but not at its edge, where the next triangle takes over.
    const wheelEdge=[]
    for(const axis of [-3.199,-1.501,1.501,3.199])for(const edge of [-.285,.285]){
      const plate=(kind,z,photo)=>read(kind,photo,448,1,37.13,z,8.26,0,.006)
      const z=axis+edge,changes=(a,b,component)=>{
        let peak=0,sum=0
        for(let k=component;k<a.length;k+=4){
          const d=Math.abs(a[k]-b[k])/255
          peak=Math.max(peak,d);sum+=d
        }
        return {avg:sum*4/a.length,peak}
      }
      wheelEdge.push({axis,edge,red:changes(plate(0,z,2),plate(1,z,2),0),
        rough:changes(plate(0,z,-1),plate(1,z,-1),1),
        tread:changes(plate(0,axis,-1),plate(1,axis,-1),1)})
    }
    if(plan){
      const sheet=document.createElement('canvas'),ctx=sheet.getContext('2d')
      sheet.width=1136;sheet.height=1078
      function patch(x,y,arr,w,h){
        const image=ctx.createImageData(w,h)
        for(let j=0;j<h;j++)image.data.set(arr.subarray((h-1-j)*4*w,(h-j)*4*w),j*4*w)
        ctx.putImageData(image,x,y)
      }
      patch(0,0,read(-1,1,1136,414,-4.124,2.136,1,1),1136,414)
      patch(0,414,read(-1,2,568,332,3.2,4.732,6.28,3.67),568,332)
      patch(568,414,read(-1,2,568,332,2.23,7.82,6.28,3.67),568,332)
      patch(0,746,read(-1,2,568,332,2.137,3.52,1.27,.742),568,332)
      patch(568,746,read(-1,2,568,332,3.26,5.574,1.27,.742),568,332)
      planes.push(sheet.toDataURL('image/jpeg',.951).split(',')[1])
    }

    return {report,planes,wheelEdge}
  },{theme,palette3,dust:climate[theme],source:glsl,substance,bases,size,slopeRange,plan:!!process.env.PLATES})
  const {planes,report,wheelEdge}=result
  for(const q of wheelEdge)if(q.red.avg>.025||q.rough.avg>.009||q.tread.avg<.033)flags.push(['pressure',q])
  for(const row of report){
    if(row.invalid||row.rough.min<.109||row.rough.max>.985)flags.push(row)
    if(row.level==='near'&&row.kind<4&&row.luma.sd<.008)flags.push(['uniform',row])
    if(row.level==='distant'&&row.slope.max>.008)flags.push(['residual bump',row])
  }
  const near=kind=>report.find(r=>r.level==='near'&&r.kind===kind)
  if(near(2).luma.avg<1.65*near(0).luma.avg)flags.push('illegible paint')
  const out={theme,size,report,wheelEdge}
  proof.push(out)
  console.log(theme,'tile',size,'passes',report.length,'edge mean brightness delta',
    Math.max(...wheelEdge.map(q=>q.red.avg)),'paint contrast',near(2).luma.avg/near(0).luma.avg)
  if(planes.length)writeFileSync('macadamSkin-'+theme+'.jpg',Buffer.from(planes[0],'base64'))
}
}finally{await browser.close()}
writeFileSync('macadamSkin.json',JSON.stringify({proof,flags},null,2))
console.log(flags.length,'flags',JSON.stringify(flags.slice(0,4)))
if(flags.length)process.exitCode=1
