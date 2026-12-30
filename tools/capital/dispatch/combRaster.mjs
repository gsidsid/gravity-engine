// Hosted-only. Original factories, camera charts and actual moving-leaf poses.
// Compare a symmetric longest-edge bisection with the submitted triangles.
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
     levels:[0,512,128],sweep:Math.max(1,Number(process.env.TAA||3))})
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
writeFileSync('combRaster.json',JSON.stringify(output,null,2))
function inspect({name,source,observer,r,f,u,fov,jitter,band,poses,levels,sweep}){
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
 const tests={raw:'',
   finite:'if(!(gl_FragCoord.z>=0.&&gl_FragCoord.z<=1.&&gl_FragCoord.w>0.))discard;',
   slope:'if(!(abs(1.-.071*gl_FragCoord.w-gl_FragCoord.z)<.02))discard;',
   anchor:'if(facet.y>350.&&!(gl_FragCoord.z>=.5))discard;',
   split:'if(!(gl_FragCoord.z>=.5||gl_FragCoord.w>1.))discard;'}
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
 const length=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
 for(const limit of levels){
   const vertices=[]
   function triangle(a,b,c,id){
     if(limit){
       const ab=length(a,b),bc=length(b,c),ca=length(c,a)
       if(Math.max(ab,bc,ca)>limit){
         if(bc>=ab&&bc>=ca)[a,b,c]=[b,c,a]
         else if(ca>=ab)[a,b,c]=[c,a,b]
         const m=a.map((x,k)=>(x+b[k])*.5)
         triangle(a,m,c,id);triangle(m,b,c,id)
         return
       }
     }
     vertices.push(...a,id,...b,id,...c,id)
   }
   for(let i=0;i<source.length;i+=9)triangle(source.slice(i,i+3),source.slice(i+3,i+6),source.slice(i+6,i+9),i/9)
   g.bufferData(g.ARRAY_BUFFER,new Float32Array(vertices),g.STATIC_DRAW)
   for(const [mode,p]of modes){
     if(limit&&mode!=='raw')continue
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
     outputs.push({mode,limit,tris:vertices.length/12,total,frames,bad})
   }
 }
 return outputs
}
