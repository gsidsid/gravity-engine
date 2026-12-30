// GPU decode comparison on production light wells. No world, WASM or game.
// Execute on a hosted graphics adapter with the printed city and a focal point.
import {readFileSync,writeFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {Works,library,root} from '../terrace/load.mjs'
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'
const sharp=createRequire(new URL('assets.ts',root))('sharp')
const {paint,steps,width,cells,tile}=await library('../urban/daylight/plan.ts')
const {address}=await library('../urban/chart.ts')
const {album}=await library('../urban/daylight/roofs.ts')
const {silhouette}=await library('../urban/horizon.ts')
const {cityDefinitions}=await library('../urban/daylight/shading.ts')
const city=JSON.parse(readFileSync(process.argv[2])).capital
const theme=['alpine','badlands','ice'][city.gate[6]]
assert.equal(theme,process.env.THEMES)
const camera=({"alpine":{"name":"range-avenue-terrace","from":[-4631.356,361.716,-382.1578],"at":[-4642.976580094275,362.776,-365.4868036808672],"fov":1.018,"metric":true,"wait":136},"ice":{"name":"frost-avenue-terrace","from":[-3955.7316,337.716,1278.9108],"at":[-3974.7208593876835,338.776,1286.1473757031401],"fov":1.018,"metric":true,"wait":136},"badlands":{"name":"copper-avenue-terrace","from":[7039.5293,409.716,650.1208],"at":[7026.749557267337,410.776,665.920742268469],"fov":1.018,"metric":true,"wait":136}})[theme]
const [x,y,z]=camera.from
const field=tile(steps[0],x,z)
const profiles=[],paper=album()
for(const ward of city.wards){
 if(Math.hypot(ward[0]-x,ward[1]-z)>245)continue
 for(let j=ward[8];j<ward[8]+ward[9];j++){
  const [,,w,d,h,f,k]=address(city,j),id=f*4+k
  if(profiles[id]||f>=9&&f<16||f>=46&&f<52)continue
  silhouette(new Works(),theme,f,k,w,d,h,profiles[id]=[],paper)
 }
}
const map=new Uint8Array(cells*4)
for(const _ of paint(city,profiles,map,field)){}
console.log(theme,profiles.filter(Boolean).length,field)
const map64=Buffer.from(map).toString('base64')
const start=cityDefinitions.indexOf('vec2 cityLevels(')
const finish=cityDefinitions.indexOf('float cityEdge(',start)
assert(start>=0&&finish>start)
const source=cityDefinitions.slice(start,finish)
const old="vec2 oldLevels(vec2 pos,vec4 page,float row) {\n  vec2 uv=(pos-page.xy)*page.z+.5;\n  if(max(abs(uv.x-.5),abs(uv.y-.5))>.498)return vec2(-512.);\n  // A single bilinear survey page. Adjacent rays stop at different\n  // buildings, so no implicit screen gradient exists inside the march.\n  vec4 h=textureLod(citySurvey,vec2(uv.x,(uv.y+row)/4.),0.);\n  return vec2(dot(h.rg,vec2(6528.,25.5)),dot(h.ba,vec2(6528.,25.5)))-512.;\n}\n"
const previous=source.slice(source.indexOf('float cityWell(')).replaceAll('cityLevels','oldLevels').replaceAll('cityWell','oldWell')
const functionAt=id=>`
vec4 cover${id}(vec3 p,vec4 page){
  vec2 axis=vec2(.933,.36)*(page.w*1.21+23.);
  vec2 side=vec2(-axis.y,axis.x);
  float well=${id}Well(axis,p,page,0.)+${id}Well(-axis,p,page,0.)+
             ${id}Well(side,p,page,0.)+${id}Well(-side,p,page,0.);
  vec2 cap=${id}Levels(p.xz,page,0.);
  float roof=smoothstep(p.y,p.y+6.,cap.y)*smoothstep(p.y+5.,p.y+12.,cap.x);
  return vec4(well*.25,roof,clamp(well*.225+roof*.55,0.,1.),1.);
}`
const shader=`#version 300 es
precision highp float;precision highp int;
uniform vec4 page;
uniform highp sampler2D citySurvey;
uniform vec3 eye;
uniform float stepSize;
uniform int mode;
uniform vec4 gaze;
out vec4 value;
${source}
${old}
${previous}
${functionAt('old')}
${functionAt('city')}
void main(){
 vec2 xy=gl_FragCoord.xy;
 vec3 p=eye+vec3(xy.x-512.,0.,xy.y-192.)*stepSize;
 vec3 f=normalize(gaze.xyz), r=normalize(cross(vec3(0.,1.,0.),f)),u=cross(f,r);
 vec3 ray=f+gaze.w*((2.*xy.x-1024.)*r+(2.*xy.y-576.)*u)/576.;
 if(mode==1)p.xz=eye.xz-ray.xz*1.65/min(-.01,ray.y);
 if(mode==2){
   vec2 q=(xy-vec2(512.,192.))*.012;
   vec2 a=cityLevels(page.xy+q,page,0.);
   vec2 b=oldLevels(page.xy+q,page,0.);
   value=vec4(a,b)/1600.;
   return;
 }
 vec3 body=p+vec3(0.,page.w*.78+1.45,0.);
 vec3 a=coverold(body,page).rgb,b=covercity(body,page).rgb;
 value=vec4(a.z,b.z,.5+3.*(a.z-b.z),max(a.y,b.y));
}`
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
let result
try{
 const tab=await browser.newPage()
 result=await tab.evaluate(({map64,width,field,camera,shader})=>{
  const canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=384
  const g=canvas.getContext('webgl2',{antialias:false,premultipliedAlpha:false,preserveDrawingBuffer:true})
  g.disable(g.DITHER)
  const program=g.createProgram()
  function stage(type,src){
    const s=g.createShader(type)
    g.shaderSource(s,src);g.compileShader(s)
    if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(s))
    g.attachShader(program,s)
  }
  stage(g.VERTEX_SHADER,'#version 300 es\nvoid main(){gl_Position=vec4(gl_VertexID==2?3.:-1.,gl_VertexID==1?3.:-1.,0.,1.);}')
  stage(g.FRAGMENT_SHADER,shader)
  g.linkProgram(program)
  if(!g.getProgramParameter(program,g.LINK_STATUS))throw Error(g.getProgramInfoLog(program))
  g.useProgram(program)
  const u=s=>g.getUniformLocation(program,s)
  const all=new Uint8Array(width*width*16)
  all.set(Uint8Array.from(atob(map64),c=>c.charCodeAt(0)))
  g.bindTexture(g.TEXTURE_2D,g.createTexture())
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR)
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR)
  g.texImage2D(g.TEXTURE_2D,0,g.RGBA,width,width*4,0,g.RGBA,g.UNSIGNED_BYTE,all)
  g.uniform1i(u('citySurvey'),0)
  g.uniform3f(u('eye'),camera.from[0],camera.from[1]-1.65,camera.from[2])
  g.uniform4f(u('page'),field.x,field.z,1/(width*field.unit),field.unit)
  g.uniform4f(u('gaze'),...camera.at.map((x,i)=>x-camera.from[i]),Math.tan(camera.fov*.5))
  const ret=[]
  function snap(mode,step){
   g.uniform1f(u('stepSize'),step)
   g.uniform1i(u('mode'),mode)
   g.drawArrays(g.TRIANGLES,0,3)
   if(g.getError())throw Error('survey read failed')
   ret.push(canvas.toDataURL().split(',')[1])
  }
  snap(1,.028);snap(0,.03);snap(0,.18)
  return ret
 },{map64,width,field,camera,shader})
}finally{await browser.close()}
for(const [j,row] of result.entries()){
 const rgba=await sharp(Buffer.from(row,'base64')).ensureAlpha().raw().toBuffer()
 const w=1024,h=384
 const image=Buffer.alloc(w*h*2*3)
 let delta=0,old=0,fresh=0,max=0,altered=0,nonzero=0
 for(let i=0;i<w*h;i++){
  const a=rgba[4*i],b=rgba[4*i+1],d=Math.abs(a-b)
  delta+=d;max=Math.max(max,d)
  if(d>2)altered++
  if(a>0)nonzero++
  if(i%w>0&&i%w+1<w){
   old+=Math.abs(2*a-rgba[4*i-4]-rgba[4*i+4])
   fresh+=Math.abs(2*b-rgba[4*i-3]-rgba[4*i+5])
  }
  for(let c=0;c<3;c++){
   const q=(Math.floor(i/w)*2*w+i%w)*3+c
   image[q]=255-a;image[q+3*w]=255-b
  }
 }
 console.log({theme,j,delta,old,fresh,max,altered,nonzero})
 await sharp(image,{raw:{width:w*2,height:h,channels:3}}).jpeg({quality:97}).toFile('wellProbe-'+theme+'-'+j+'.jpg')
 assert(nonzero>3000)
}
