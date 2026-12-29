// Hosted Node 24 only. THEMES=alpine PLATES=1 node tools/capital/dispatch/refectory.mjs
import { createRequire } from 'node:module'
import { Works, library, root } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'
const {sub,cross,dot,Y,unit}=await library('../vessel/geometry.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const {buildingWorks}=await library('fabric/surfaces.ts')
const {address}=await library('../urban/fronts/site.ts')
const {display}=await library('../urban/fronts/fittings.ts')
const {shop}=await library('../urban/fronts/shop.ts')
const {shopDepth,upstand}=await library('fitout/refectoryKit.ts')
const {roofStudy,mapRoofs}=await library('../urban/daylight/relief.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const sharp=process.env.PLATES==='1'&&createRequire(new URL('station.ts',root))('sharp')
const width=+(process.env.PITCH??931),height=Math.round(width*.474)
const flags=new Set(),count=new Map()
const fmt=p=>p.map(n=>+n.toFixed(4)).join(',')
const ref=p=>p.method+'('+fmt(p.low.map((u,i)=>(p.high[i]+u)*.5))+')'
const choices=(process.env.VIEWS??'PANTRY,DINING,BAKEHOUSE,COFFEE,APRICOT,SPRING,INTERVAL,DAILIES,SLIPWARE,CLAY,FIRING,ORDERS').split(',')
let fitted=0,dry=0,lit=0,draws=0,triangles=0,depth=0
const lamps={boxes:0,apertures:0,opaqueReturns:0,down:0,out:0,rear:0,unshuttered:0}
for(const theme of themes){
  const frames=[]
  for(let id=0;id<12;id++)for(const hall of [false,true])for(const hand of [-1,1]){
    const w=new Works(),done=capture(w),b=address(buildingWorks(w,theme),theme,id,2)
    const [name,trade]=(hall?b.plan.hall:b.plan.street)[hand<0?0:1]
    const span=hall?b.front-b.back:b.edge-b.side,wide=Math.min(11.81,.396*span)
    const x=-hand*span*.174,d=shopDepth(name,trade)
    const low=d?upstand(name,trade):trade==='ticket'?.973:.573
    const key=theme+'/'+(90+id)+'/'+name,issue=(v)=>flags.add(key+' '+v)
    display(b,trade,x,wide,low,name)
    const g=w.g,parts=done(),size=g.idx.length/3
    const list=count.get(trade)??[];list.push(size);count.set(trade,list)
    draws++;triangles+=size
    if(!size||![g.pos,g.norm,g.uv,g.finish,g.tint].every(a=>a.every(Number.isFinite)))issue('stream')
    for(const p of parts){
      if(Math.max(x-p.low[0],p.high[0]-x)>wide/2+1e-6||p.low[1]<(d?-1e-6:low-.175)||
         p.high[1]>3.384||p.low[2]<-(d||1.672)-1e-6||p.high[2]>(d?0:.078))
        issue('outside '+ref(p)+' '+fmt(p.low)+' .. '+fmt(p.high))
      if(!d&&p.high[1]>3.14&&p.high[2]>-.667)issue('header '+ref(p))
    }
    for(const v of skins(g,parts))issue('overlap '+v)
    for(const group of islands(g,parts))issue('loose '+group.length+' '+group.slice(0,6).map(ref).join(' '))
    for(let k=0;k<g.idx.length;k+=3){
      const ids=g.idx.slice(k,k+3),[u,v,c]=ids.map(i=>g.pos.slice(i*3,i*3+3))
      const n=cross(sub(v,u),sub(c,u)),area=Math.hypot(...n)
      if(!(area>1e-10)||ids.some(i=>dot(n,g.norm.slice(3*i,3*i+3))>-.63*area))issue('winding '+fmt(u))
    }
    if(!d)continue
    // Count exposed optic rectangle area and hypothetical six-face area
    // from the real fitted dimensions. Turned glass shades are independent.
    let lenses=0
    for(const p of parts){
      if(p.method!=='box'||p.end-p.start!==24)continue
      let lit=0,metal=0,area=0
      for(let j=p.start;j<p.end;j+=4){
        if(g.finish[j*2+1]!==70){metal++;continue}
        lit++
        const [a,b,c]=[j,j+1,j+2].map(i=>at(g.pos,i))
        const size=Math.hypot(...cross(sub(b,a),sub(c,a)))
        const key=g.norm[j*3+1]<-.999?'down':g.norm[j*3+2]>.999?'out':'rear'
        lamps[key]+=size
        if(key==='rear')issue('emitting back '+ref(p))
        area+=size
      }
      if(!lit)continue
      const [dx,dy,dz]=sub(p.high,p.low)
      const envelope=2*(dx*dy+dx*dz+dy*dz)
      if(lit!==2||metal!==4||Math.abs(area-(dx*dz+dx*dy))>1e-6)issue('lamp housing '+ref(p))
      lamps.boxes++;lamps.apertures+=lit;lamps.opaqueReturns+=metal;lamps.unshuttered+=envelope;lenses++
    }
    if(!lenses)issue('missing task lens')
    const dots=g.pos.length/3,up=g.norm.filter((v,i)=>i%3===1)
    mapRoofs(w,roofStudy(16,1,100,100,66),2)
    const work=prepareWorks(w,false,true)
    let response=work.next()
    while(!response.done)response=work.next()
    const panel=response.value.panel
    let weather=0,pool=0
    for(let i=0;i<dots;i++){
      if(panel[4*i]===-2){
        dry++
        if(Math.abs(panel[4*i+1])>.035)pool++
      }else if(up[i]>.71)weather++
    }
    fitted++;lit+=pool;depth+=d
    if(weather)issue('wet '+weather)
    if(pool<64)issue('task illumination '+pool)
    if(size>9700)issue('cost '+size)
    console.log(key,{depth:d,triangles:size,illuminated:pool})
    if(sharp&&choices.includes(name)){
      const scene=new Works(),place=address(buildingWorks(scene,theme),theme,id,2)
      shop(place,span,hand,[name,trade],hall)
      const sight=wide*.608
      const eye=[x-hand*.528,1.641,sight],target=[x,1.54,-1.41]
      const input=await plate({g:scene.g,eye,target,fov:.74,start:0,end:scene.g.pos.length/3,key})
      const j=choices.indexOf(name)
      frames.push({input,left:width*(j%2),top:height*Math.floor(j/2)})
    }
  }
  if(sharp&&frames.length)await sharp({create:{width:width*2,height:height*Math.ceil(choices.length/2),channels:3,background:'#25262a'}})
    .composite(frames).jpeg({quality:94}).toFile('refectory-'+theme+'.jpg')
}
for(const [trade,list] of count)console.log(trade,list.length,Math.min(...list),Math.max(...list))
console.log({draws,fitted,triangles,depth,dry,lit,flags:flags.size})
console.log('installed planar lamps',lamps)
for(const f of [...flags].slice(0,Number(process.env.LIMIT??230)))console.log(f)
if((draws!==48*themes.length||fitted!==30*themes.length||flags.size)&&process.env.STRICT!=='0')process.exitCode=1
function at(p,j){return p.slice(j*3,j*3+3)}
async function plate({g,eye,target,fov,start,end,key}){
  const ss=2,w=width*ss,h=height*ss,k=h*.5/Math.tan(fov*.5)
  const f=unit(sub(target,eye)),r=unit(cross(Y,f)),up=cross(f,r)
  const z=new Float32Array(w*h),rgb=new Float32Array(w*h*3)
  const visible=new Uint8Array(w*h)
  const vertices=[]
  for(let i=0;i<g.pos.length/3;i++){
    const p=sub(at(g.pos,i),eye)
    vertices.push([-dot(r,p),-dot(up,p),dot(p,f)])
  }
  const sun=unit([-.498,.783,.532])
  for(let i=0;i<g.idx.length;i+=3){
    const j=g.idx[i],m=g.idx[i+1],n=g.idx[i+2]
    const fitted=j>=start&&j<end&&g.pos[j*3+2]+g.pos[m*3+2]+g.pos[n*3+2]<-3*1.672
    const triangle=[vertices[j],vertices[m],vertices[n]],near=.12
    if(triangle.every(q=>q[2]<near))continue
    const polygon=[]
    for(let u=0;u<3;u++){
      const a=triangle[u],b=triangle[(u+1)%3]
      if(a[2]>=near)polygon.push(a)
      if((a[2]>=near)!==(b[2]>=near)){
        const t=(near-a[2])/(b[2]-a[2])
        polygon.push(a.map((x,k)=>x+t*(b[k]-x)))
      }
    }
    // Long lintels can extend past the eye. Clip them at the camera
    // instead of dropping a complete building-wide triangle.
    const corners=polygon.map(([x,y,d])=>[w*.5+k*x/d,h*.5+k*y/d,1/d])
    for(let ix=2;ix<corners.length;ix++){
    const a=corners[0],b=corners[ix-1],c=corners[ix]
    const p=sub(b,a),q=sub(c,a),d=p[0]*q[1]-p[1]*q[0]
    if(d<.000001)continue
    const l=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),u=Math.min(w,Math.ceil(Math.max(a[0],b[0],c[0])))
    const t=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),v=Math.min(h,Math.ceil(Math.max(a[1],b[1],c[1])))
    if(l>=u||t>=v)continue
    const colour=[j,m,n].map(x=>{
      const normal=at(g.norm,x)
      const level=g.finish[2*x+1]===70?1.31:.693+.51*Math.max(0,dot(normal,sun))-.158*dot(normal,f)
      return g.tint.slice(x*4,x*4+3).map(y=>255*level*y)
    })
    for(let y=t;y<v;y++)for(let x=l;x<u;x++){
      const rx=x+.5-a[0],ry=y+.5-a[1],i=(rx*q[1]-ry*q[0])/d,j=(p[0]*ry-p[1]*rx)/d
      if(i<0||j<0||i+j>1)continue
      const depth=a[2]+p[2]*i+q[2]*j,index=y*w+x
      if(z[index]>=depth)continue
      z[index]=depth
      visible[index]=fitted?1:0
      for(let k=0;k<3;k++)rgb[3*index+k]=colour[0][k]*(1-i-j)+colour[1][k]*i+colour[2][k]*j
    }
    }
  }
  const pixels=Buffer.alloc(w*h*3,214)
  for(let i=0;i<w*h;i++)if(z[i]){
    let ao=0
    for(const off of [-1,1,-w,w,w+1,w-1,-w+1,-w-1]){
      if(z[i+off]>z[i]+.012*z[i]**2)ao+=.035
      if(z[i+off*8]>z[i]+.079*z[i]**2)ao+=.025
      if(z[i+off*26]>z[i]+.227*z[i]**2)ao+=.022
    }
    for(let k=0;k<3;k++)pixels[i*3+k]=Math.max(0,Math.min(255,Math.round((1-ao)*rgb[3*i+k])))
  }
  const area=visible.reduce((a,b)=>a+b,0)/(ss*ss)
  console.log(key,'visible room pixels beyond 1.672 metres',area)
  if(area<width*height*.058)flags.add(key+' obstructed deep room '+area)
  return sharp(pixels,{raw:{width:w,height:h,channels:3}}).resize(width,height).png().toBuffer()
}
