// Hosted-only. Original factories, camera charts and actual moving-leaf poses.
// Compare the exact active terminal mask against the original on the same camera poses.
// SwiftShader browser, one run for all five instrumented draws.
import { readFileSync, writeFileSync } from 'node:fs'
import { Works, root, library } from '../terrace/load.mjs'
const { carriage, track, displacement } = await library('../berths/carriage.ts')
const { finishes } = await library('../berths/markings.ts')
const { lock } = await library('harbours/iceward/lock.ts')
const { flightYard } = await library('fabric/command.ts')
const { moorings } = await library('../urban/moorings.ts')
const { ice:{capital:c} }=JSON.parse(readFileSync(new URL('berths/airfields.json',root)))
const sub=(a,b)=>a.map((v,i)=>v-b[i]), add=(a,b)=>a.map((v,i)=>v+b[i])
const unit=a=>a.map(v=>v/Math.hypot(...a))
const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u]
const dot=(a,b)=>a.reduce((k,v,i)=>k+v*b[i],0)
const length=(a,b)=>Math.hypot(...sub(a,b))
const fold=([x,y,z])=>[x,y-(x*x+z*z)*.0000005,z]
// Recovered site-to-world frame, independent of stale thin instance bounds.
function lens(from,to,fov,observer,jitter,band) {
  const offset=[observer[0]-from[0],observer[1]-from[1]+(observer[0]**2+observer[2]**2)*.0000005,observer[2]-from[2]]
  const f=unit(sub(fold(add(to,offset)),observer)),r=unit(cross(f,[0,1,0])),u=cross(r,f)
  const scale=360/Math.tan(fov*.5)
  function project(o){
    const delta=sub(fold(o),observer),w=dot(delta,f)
    return [640+jitter[0]+scale*dot(delta,r)/w,360-jitter[1]-scale*dot(delta,u)/w,w]
  }
  return {observer,r,f,u,fov,jitter,offset,project,band:band.map(v=>v*1280/1360)}
}
const pipe=lens([-3436.066,337.63,1095.154],[-3433.648,337.718,1091.409],.729,
  [-636.0659790039062,-2167.965087890625,3845.154052734375],[.28125,-.09259259],[1084,370,1360,403])
const jamb={...pipe,band:[0,194,236,236].map(v=>v*1280/1360)}
const tray=lens([-2939.6295717638627,505.651,3182.8869258966392],[-2939.525170723856,505.227,3180.9775371402966],.615,
  [-1139.629638671875,-274.5672607421875,3022.88671875],[.03125,.42592593],[0,349,242,431])
const sites=[]
const {caisson}=await library('../berths/caisson.ts')
caisson({order(title,draw,...placements){
 if(title!=='end bearings')return
 const g=new Works();draw(g)
 const poses=placements.map(([x,y,z,q=0])=>[2800+x,-2318.552734375+y,2750+z,0,q===2?-1:1])
 if(g.g.idx.length!==59517)throw Error('wrong end bearings '+g.g.idx.length)
 sites.push({name:'F4.end',g:g.g,expected:59517,lens:pipe,poses})
},detail(){}},'',c,finishes.ice)
for(let j=0;j<3;j++){
  const g=new Works()
  carriage(g,c,finishes.ice,j,false)
  const poses=[-1,1].map(s=>[2800+c.x+s*displacement(c,j,0),-2318.552734375+track(c,j),2750+c.z,s,0])
  sites.push({name:'F4.'+(j+1),g:g.g,expected:[10983,13788,13800][j],lens:pipe,poses})
}
lock((name,_,draw)=>{
  if(name!=='Frost freight bed')return
  const g=new Works()
  draw(flightYard(g,'ice',1))
  sites.push({name,g:g.g,expected:40920,lens:jamb,poses:[add(jamb.offset,[-1100,990,0]).concat(0,1)]})
})
{
  const g=new Works()
  moorings(g,'alpine',4,false)
  sites.push({name:'Signal Wharf',g:g.g,expected:39810,lens:tray,poses:[add(tray.offset,[-3610.325843331526,197,1797.3970916223573]).concat(-.7636004423026189,-.6456890617899956)]})
}
import { chromium } from '../../../apps/web/node_modules/playwright/index.mjs'
import { stripTypeScriptTypes } from 'node:module'
const contract=readFileSync(new URL('port/finish.ts',root),'utf8')
const gate=contract.match(/function terminalSheet\([\s\S]*?\n\}/)?.[0]
const block=contract.match(/#if defined\(PORT_SHEET\) && defined\(THIN_INSTANCES\)([\s\S]*?)#endif/)?.[1]
if(!gate||!block||/gl_FragDepth/.test(block)||!contract.includes('PORT_SHEET: !!this.surfaces')||
    !contract.includes('terminalSheet(mesh, this.field.site?.name)'))throw Error('production gate missing')
const {terminalSheet}=await import('data:text/javascript;base64,'+Buffer.from(stripTypeScriptTypes('export '+gate)).toString('base64'))
const street={gravityMobile:true,streetInstances:true,city:true},roof={gravityMobile:true,movingRoof:false}
const box=(x,y,z)=>({minimum:{x:-x/2,y:-y/2,z:-z/2},maximum:{x:x/2,y:y/2,z:z/2}})
const tests=[
  ['FROST',null,box(1579,415,56),true,true],['FROST',{},box(1579,415,56),true,true],
  ['FROST',undefined,box(137,415,56),true,false],['FROST',{},box(1579,415,56),false,false],
  [undefined,null,box(1579,415,56),true,false],['FROST',{city:true},box(1579,415,56),true,false],
  [undefined,street,box(1124,19,532),true,true],['FROST',roof,box(167,26,1745),true,true],
  ['FROST',street,box(1142,440,2142),true,true],['COPPER',roof,box(169,26,1520),true,true],
  ['FROST',roof,box(120,810,480),true,false],['COPPER',roof,box(140,590,1531),false,false],
  [undefined,roof,box(1800,48,32),true,false],['TEST',street,box(1200,24,1203),true,false],
  ['FROST',{...street,cityShapes:1},box(1320,300,1300),true,false],
  ['COPPER',{gravityMobile:true,city:true},box(1024,2,1204),true,false],
  [undefined,{gravityMobile:true},box(1310,2,1210),true,false],
  ['FROST',{movingRoof:false},box(1530,24,1570),true,false]]
for(const [site,metadata,extend,hasThinInstances,expected] of tests)
  if(terminalSheet({metadata,hasThinInstances,geometry:{extend}},site)!==expected)
    throw Error('wrong program: '+JSON.stringify([site,metadata,extend,hasThinInstances]))
console.log('production metadata',tests.length,'correct')
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
const output=[]
try{
 const page=await browser.newPage()
 for(const site of sites){
   const {name,g:{pos,idx},lens:{observer,r,f,u,fov,jitter,band},poses}=site
   const pts=[]
   for(let i=0;i<pos.length;i+=3)pts.push(pos.slice(i,i+3))
   const points=[]
   for(let i=0;i<idx.length;i+=3)points.push([pts[idx[i]],pts[idx[i+1]],pts[idx[i+2]]])
   const source=points.flat(2)
   const result=await page.evaluate(inspect,{name,source,observer,r,f,u,fov,jitter,band,poses,
     block,sweep:Math.max(1,Number(process.env.TAA||9))})
   const suspect=new Set(result.flatMap(row=>row.bad.map(x=>x.id)))
   const sample=Array.from(suspect).slice(0,40).map(id=>{
     const t=points[id]
     if(!t)return {id}
     const [a,b,c]=t
     const span=Math.max(length(a,b),length(b,c),length(c,a))
     return {id,span,altitude:Math.hypot(...cross(sub(a,b),sub(b,c)))/span,face:t}
   })
   output.push({name,result,sample})
   for(const {bad,...record} of result)console.log(JSON.stringify({name,...record,example:bad[0]}))
 }
}finally{await browser.close()}
writeFileSync('bearingSeal.json',JSON.stringify(output,null,2))
const hits=mode=>output.reduce((n,o)=>n+o.result.find(r=>r.mode===mode).total,0)
console.log('guard',hits('raw'),'→',hits('protected'))
if(!hits('raw')||hits('protected'))throw Error('foreground contamination or control missing')
function inspect({name,source,observer,r,f,u,fov,jitter,band,poses,block,sweep}){
 const root=document.createElement('canvas'),width=1280,height=720
 root.width=width;root.height=height
 const g=root.getContext('webgl2',{antialias:false,alpha:false,preserveDrawingBuffer:true})
 if(!g||!g.getExtension('EXT_color_buffer_float'))throw Error('no D32F fixture')
 const out=g.createFramebuffer()
 g.bindFramebuffer(g.FRAMEBUFFER,out)
 for(const [attachment,storage]of [[g.COLOR_ATTACHMENT0,g.RGBA32F],[g.DEPTH_ATTACHMENT,g.DEPTH_COMPONENT32F]]){
   const rb=g.createRenderbuffer()
   g.bindRenderbuffer(g.RENDERBUFFER,rb)
   g.renderbufferStorage(g.RENDERBUFFER,storage,width,height)
   g.framebufferRenderbuffer(g.FRAMEBUFFER,attachment,g.RENDERBUFFER,rb)
 }
 if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw Error('incomplete framebuffer')
 const dot=(v,w)=>v.reduce((n,x,i)=>n+x*w[i],0)
 const vertex='#version 300 es\nprecision highp float;precision highp int;\n'+[
   'layout(location=0)in vec4 point;uniform mat4 vp,instance;uniform vec2 zc;',
   'flat out highp vec2 facet;void main(){',
   ' vec4 world=instance*vec4(point.xyz,1.);',
   ' world.y-=dot(world.xz,world.xz)*.0000005;',
   ' gl_Position=vp*world;',
   name.startsWith('F4')?'':' gl_Position.z=-gl_Position.w*zc.x+zc.y;',
   ' facet=vec2(point.w,gl_Position.w);',
   '}'].join('\n')
 const modes=new Map()
 const fragment='#version 300 es\nprecision highp float;precision highp int;\nflat in highp vec2 facet;out vec4 col;\nvoid main(){\n'
 const tests={raw:'',protected:block}
 for(const [mode,guard] of Object.entries(tests)){
   const p=g.createProgram()
   for(const [type,text]of [[g.VERTEX_SHADER,vertex],[g.FRAGMENT_SHADER,fragment+guard+'\n col=vec4(gl_FragCoord.zw,facet);\n}']]){
     const s=g.createShader(type);g.shaderSource(s,text);g.compileShader(s)
     if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(s))
     g.attachShader(p,s)
   }
   g.linkProgram(p)
   if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p))
   modes.set(mode,p)
 }
 const buf=g.createBuffer()
 g.bindBuffer(g.ARRAY_BUFFER,buf)
 g.vertexAttribPointer(0,4,g.FLOAT,false,0,0);g.enableVertexAttribArray(0)
 g.enable(g.DEPTH_TEST);g.depthFunc(g.LEQUAL);g.depthMask(true)
 g.enable(g.SCISSOR_TEST)
 // Clear to a plane ~1.4 m ahead. Any coloured sample is impossible for
 // these subjects. A second pass should not remove a physically near pixel.
 g.clearDepth(.95);g.clearColor(-7,-7,-7,-7)
 const left=Math.max(0,Math.floor(band[0])-2),bottom=Math.max(0,height-Math.ceil(band[3])-2)
 const w=Math.min(width,Math.ceil(band[2])+2)-left,h=Math.min(height,height-Math.floor(band[1])+2)-bottom
 g.viewport(0,0,width,height);g.scissor(left,bottom,w,h)
 const pixels=new Float32Array(w*h*4)
 const near=.071,far=52000,k=1/Math.tan(fov*.5)
 const az=-(far+near)/(far-near),bz=-2*far*near/(far-near)
 const line=(v,sign=1)=>[...v.map(x=>sign*x),-sign*dot(v,observer)].map(Math.fround)
 const U=line(r),V=line(u),Z=line(f,-1)
 const outputs=[],number=x=>Number.isFinite(x)?x:String(x)
 {
   const vertices=[]
   for(let i=0;i<source.length;i+=3)vertices.push(source[i],source[i+1],source[i+2],Math.floor(i/9))
   g.bufferData(g.ARRAY_BUFFER,new Float32Array(vertices),g.STATIC_DRAW)
   for(const [mode,p]of modes){
     const loc=v=>g.getUniformLocation(p,v)
     g.useProgram(p);g.uniform2f(loc('zc'),az,bz)
     const bad=[],frames=[]
     let total=0
     for(let n=0;n<sweep;n++){
       const dx=n?(n*.5%1-.25):jitter[0],dy=n?(n*.253246%1-.5):jitter[1]
       const vp=[]
       for(let i=0;i<4;i++)vp.push(
         Math.fround(k*height/width)*U[i]-Math.fround(2*dx/width)*Z[i],
         Math.fround(k)*V[i]-Math.fround(2*dy/height)*Z[i],
         Math.fround(az)*Z[i]+(i===3?Math.fround(bz):0),-Z[i])
       g.uniformMatrix4fv(loc('vp'),false,vp)
       g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT)
       for(const [x,y,z,c,s]of poses){
         g.uniformMatrix4fv(loc('instance'),false,[c,0,-s,0,0,1,0,0,s,0,c,0,x,y,z,1])
         g.drawArrays(g.TRIANGLES,0,vertices.length/4)
       }
       g.readPixels(left,bottom,w,h,g.RGBA,g.FLOAT,pixels)
       if(g.getError()!==g.NO_ERROR)throw Error('raster')
       let count=0
       for(let i=0;i<w*h;i++){
         const t=i*4
         if(pixels[t+2]===-7)continue
         count++
         if(bad.length<128)bad.push({j:n,x:i%w+left,y:height-1-bottom-((i/w)|0),
           z:number(pixels[t]),w:number(pixels[t+1]),id:number(pixels[t+2]),vertex:number(pixels[t+3])})
       }
       frames.push(count);total+=count
     }
     outputs.push({mode,tris:vertices.length/12,total,frames,bad})
   }
 }
 // Near clipping, near-ground projected overlap, orbital-scale distant sheet.
 // Raster the same 72-by-56 region with both shaders and compare all RGBA32F
 // witnesses, including every retained depth and every discarded sample.
 if(name==='F4.1'){
   const nw=72,nh=56
   g.viewport(0,0,nw,nh);g.scissor(0,0,nw,nh);g.clearDepth(1)
   const points=[]
   for(const [ix,range] of [[0,.07101],[1,.08],[2,.8],[3,30],[4,1024],[5,6100],[6,41400],[7,3]]){
     const xmin=ix*.25-.978,xmax=xmin+.197
     for(const [x,y] of [[xmin,-.83],[xmax,-.83],[xmax,.83],[xmin,-.83],[xmax,.83],[xmin,.83]]){
       const distance=ix===7&&y<0?.036:range
       const bend=.0000005*distance*distance*(1+x*x)
       points.push(distance*x,distance*y+bend,-distance,ix)
     }
   }
   g.bufferData(g.ARRAY_BUFFER,new Float32Array(points),g.STATIC_DRAW)
   const rendered=[]
   for(const [mode,p] of modes){
     const loc=v=>g.getUniformLocation(p,v)
     g.useProgram(p)
     g.uniform2f(loc('zc'),az,bz)
     g.uniformMatrix4fv(loc('instance'),false,[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1])
     g.uniformMatrix4fv(loc('vp'),false,[1,0,0,0,0,1,0,0,0,0,az,-1,0,0,bz,0])
     g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT)
     g.drawArrays(g.TRIANGLES,0,points.length/4)
     const c=new Float32Array(nw*nh*4)
     g.readPixels(0,0,nw,nh,g.RGBA,g.FLOAT,c)
     if(g.getError()!==g.NO_ERROR)throw Error('controls')
     rendered.push(c)
   }
   const kept=new Array(8).fill(0)
   for(let i=0;i<rendered[0].length;i++){
     if(rendered[0][i]!==rendered[1][i])throw Error('valid sample changed '+i+' '+rendered[0][i]+' / '+rendered[1][i])
     if(i%4===2&&rendered[0][i]>=0)kept[rendered[0][i]]++
   }
   if(kept.some(n=>n===0))throw Error('incomplete controls '+kept)
   outputs.push({mode:'valid-controls',kept,bad:[]})
 }
 return outputs
}
