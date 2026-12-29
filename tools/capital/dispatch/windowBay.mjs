// THEMES=badlands PLATES=1 node tools/capital/dispatch/windowBay.mjs
import { createRequire } from 'node:module'
import { Works, library, root } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'
const {sub,cross,dot,Y,unit}=await library('../vessel/geometry.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const {buildingWorks}=await library('fabric/surfaces.ts')
const {roofStudy,mapRoofs}=await library('../urban/daylight/relief.ts')
const {frontage,shopfront}=await library('../urban/estates/front.ts')
const {clients,estateIndex,firstAddition,familyLimit}=await library('../urban/estates/ledger.ts')
const {windows,windowGlass}=await library('fitout/windowPlan.ts')
const {fitWindow}=await library('fitout/windowRooms.ts')
const {packLights}=await library('tenants/returnsFilm.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const sharp=process.env.PLATES==='1'&&createRequire(new URL('station.ts',root))('sharp')
const width=+(process.env.PITCH??935),height=Math.round(width*.465)
const fmt=p=>p.map(n=>+n.toFixed(4)).join(',')
const ref=p=>p.method+'('+fmt(p.low.map((u,i)=>(p.high[i]+u)*.5))+')'
const flags=new Set(),distinct=new Map(),stats=[0,0,0],peak=[0,0,0]
let jobs=0,samples=0,lit=0,filled=0,panes=0,dry=0,checks=0
function inspect(p,lease,index,near,theme,issue){
  const w=new Works(),g=w.g,end=capture(w)
  const b={lease,g:buildingWorks(w,theme),face:0,works:lease.use===3,publicHall:lease.use===1,
    hot:theme==='badlands',cold:theme==='ice'}
  fitWindow(b,p,index,near)
  const parts=end()
  const tris=g.idx.length/3
  for(const part of parts){
    if(Math.max(p.x-part.low[0],part.high[0]-p.x)>p.width*.5+.041||
      part.high[1]>p.top+.16||part.low[1]<0||part.low[2]< -p.depth-.119||part.high[2]>p.z+.064)
      issue('outside '+ref(part)+' '+fmt(part.low)+' '+fmt(part.high))
  }
  if(!tris||![g.pos,g.norm,g.tint,g.finish].every(a=>a.every(Number.isFinite)))issue('bad stream')
  for(const s of skins(g,parts))issue('overlap '+s)
  for(const a of islands(g,parts))issue('loose '+a.length+' '+a.slice(0,4).map(ref).join(' '))
  for(let i=0;i<g.idx.length;i+=3){
    const ids=g.idx.slice(i,i+3),[a,b,c]=ids.map(j=>at(g.pos,j))
    const n=cross(sub(b,a),sub(c,a)),area=Math.hypot(...n)
    if(!(area>1e-11)||ids.some(j=>dot(n,at(g.norm,j))>-.62*area))issue('normal '+fmt(a))
    if(ids.some(j=>g.finish[2*j+1]===71))issue('virtual duplicate')
  }
  mapRoofs(w,roofStudy(16,1,100,100,66),2)
  const q=prepareWorks(w,false,true)
  let v=q.next()
  while(!v.done)v=q.next()
  const panel=v.value.panel
  let wet=0,count=0
  for(let j=0;j<panel.length;j+=4){
    if(panel[j]===-2){
      dry++
      if(Math.abs(panel[j+1])>.025)count++
    }else if(g.norm[j*.75+1]>.61)wet++
  }
  if(wet)issue('wet '+wet)
  if(count<31)issue('unlit '+count)
  lit+=count
  checks++
  return tris
}
function glass(f,k,index,theme,plan,issue){
  const pose=new Float32Array(32),seats=[]
  pose.set([.6,0,-.8,0,0,1,0,0,.8,0,.6,0,2034,407,-3127,1],16)
  windowGlass({set:(panel,x,y,z,c,s)=>seats.push({panel,x,y,z,c,s})},pose,1,f,k)
  const {p,axis}=packLights(seats,seats.length,theme)
  if(plan.length!==seats.length)issue('collector count')
  const front=clients[index].size[1]-2.85
  let j=0
  for(const a of plan){
    for(let h=0;h<a.count;h++){
      const x=a.x+a.pitch*(h+.5-a.count*.5)
      for(let i=0;i<4;i++,j+=3){
        const dx=p[j]-2034,dz=p[j+2]+3127
        const X=dx*.6-dz*.8,Z=dx*.8+dz*.6
        const Y=p[j+1]-407
        if(!(Math.abs(X-x-(i===1||i===2?1:-1)*(a.pitch*.5-.019))<.0004&&
             Math.abs(Y-(i<2?a.bottom:a.top))<.0001&&Math.abs(Z-front-a.z)<.0004&&
             Math.abs(axis[j]-.8)<1e-5&&Math.abs(axis[j+2]-.6)<1e-5))issue('glazing '+fmt([X,Y,Z]))
      }
      panes++
    }
  }
}

// Parallel sightlines through the actual exterior wall, both distances.
// Ignore the carry-through of a single external mullion. Test all lights.
function rays(g,front,p,issue){
  const screen=p.bottom+.097,finish=p.top-.354
  for(let i=0;i<p.count;i++){
    const x=p.x+p.pitch*(i+.5-p.count*.5),list=[]
    for(let j=0;j<3;j++)for(let k=1;k<6;k++){
      list.push([x+(j-1)*p.pitch*.217,screen+(finish-screen)*k/6,-Infinity])
    }
    const low=x-p.pitch*.223,high=x+p.pitch*.223
    for(let j=0;j<g.idx.length;j+=3){
      const a=g.idx[j]*3,b=g.idx[j+1]*3,c=g.idx[j+2]*3,pos=g.pos
      if(Math.max(pos[a],pos[b],pos[c])<low||Math.min(pos[a],pos[b],pos[c])>high)continue
      const u=pos[b]-pos[a],v=pos[b+1]-pos[a+1],l=pos[c]-pos[a],m=pos[c+1]-pos[a+1]
      const area=u*m-v*l
      if(area>=-1e-10)continue
      for(const point of list){
        const x=point[0]-pos[a],y=point[1]-pos[a+1],t=(x*m-y*l)/area,s=(y*u-x*v)/area
        if(t<0||s<0||s+t>1)continue
        const z=pos[a+2]*(1-s-t)+s*pos[c+2]+t*pos[b+2]
        if(z>point[2])point[2]=z
      }
    }
    const open=list.filter(a=>Number.isFinite(a[2])&&a[2]<front-.067)
    if(open.length<5)issue('blocked '+fmt([x,open.length]))
    if(list.some(a=>!Number.isFinite(a[2])))issue('unclosed wall '+fmt([x]))
    samples+=list.length
    filled+=open.length
  }
}


// Restrict the expensive plane comparison to the real joints. No new
// frontage part can touch the building outside this depth interval.
// Keep complete primitives as they cross an interval boundary.
function installed(w,parts,lease,plan,issue){
  const g=w.g,front=lease.size[1]-2.85,end=lease.size[0]-.6
  const part=parts.find(p=>p.low[0]>0&&Math.abs(p.high[0]-end)<1e-6&&
    p.low[1]<.001&&p.high[1]>5.99&&Math.abs(p.high[2]-front)<1e-5)
  if(!part)return issue('missing right-hand door return')
  const stop=part.end
  let j=0
  const keep=[],idx=[]
  for(const p of parts){
    const start=j
    while(j<g.idx.length&&g.idx[j]<p.end)j+=3
    if(p.high[2]<front-.166||p.low[2]>front+.293||p.low[1]>4.19)continue
    if(p.start<stop)p.method='added.'+p.method
    keep.push(p)
    for(let k=start;k<j;k++)idx.push(g.idx[k])
  }
  for(const s of skins({pos:g.pos,idx},keep))if(s.includes('added.'))issue('seam '+s)
  // Compact middle-distance rooms omit the secondary flashings. Verify
  // actual attachment at both jambs of every opening at either distance.
  for(const a of plan)for(const side of [-1,1]){
    const x=a.x+side*a.width*.5
    const seated=keep.some(p=>p.start<stop&&p.low[0]<=x&&p.high[0]>=x&&
      p.low[1]<=a.bottom&&p.high[1]>=a.top&&p.low[2]<=front-.5&&p.high[2]>=front)
    if(!seated)issue('unmeasured jamb '+x.toFixed(4))
  }
  const tags=g.finish.slice(0,stop*2),up=g.norm.slice(0,stop*3)
  mapRoofs(w,roofStudy(16,1,100,100,66),2)
  const job=prepareWorks(w,false,true)
  let step=job.next()
  while(!step.done)step=job.next()
  const panel=step.value.panel
  let wet=0,energy=0,virtual=0
  for(let i=0;i<stop;i++){
    if(panel[4*i]===-2&&Math.abs(panel[4*i+1])>.025)energy++
    if(panel[4*i]!==-2&&up[i*3+1]>.71&&tags[2*i+1]!==70)wet++
    if(tags[2*i+1]===71)virtual++
  }
  if(wet||virtual||!energy)issue('installed weather '+wet+' virtual '+virtual+' light '+energy)
}

for(const theme of themes){
  const frames=[]
  for(let f=16;f<familyLimit;f++){
    if(f>45&&f<firstAddition)continue
    const index=estateIndex(f),lease=clients[index]
    for(const k of f===35||f===37?[0,1]:[0]){
      const branch=k===1?f:undefined
      const plan=windows(index,branch),key=theme+'/'+f+'/'+k+'/'+lease.name
      const issue=v=>flags.add(key+' '+v)
      glass(f,k,index,theme,plan,issue)
      if(!lease.use){if(plan.length)issue('residential');continue}
      if(plan.filter(p=>p.lobby).length!==2)issue('vestibules')
      for(const level of [1,2]){
        let tris=0
        for(const [i,p] of plan.entries()){
          const id=[theme,f,
            (index*5+(p.side===1?2:0)+p.ordinal*5)%6,p.side,p.ordinal,p.count,p.lobby,p.width,level].join('/')
          if(!distinct.has(id))distinct.set(id,inspect(p,lease,index,level===2,theme,
            v=>issue(level+'/'+i+' '+v)))
          tris+=distinct.get(id)
        }
        stats[level]+=tris;peak[level]=Math.max(peak[level],tris)
        jobs++
        const w=new Works()
        const contact=process.env.SEAMS==='1'&&[28,35,37,45,136].includes(f)?capture(w):undefined
        const g=buildingWorks(w,theme)
        ;(level===2?frontage:shopfront)(g,theme,index,branch)
        const front=lease.size[1]-2.85
        for(const p of plan)rays(w.g,front,p,v=>issue(level+' '+v))
        const view=sharp&&level===2&&!k&&[45,136,28,37].includes(f)
        if(view)console.log(key,{tris})
        const views=[]
        if(view&&f===45){
          for(const a of plan.filter(p=>!p.lobby&&p.side<0))views.push([a.x,a.width*.612,.711,1.748])
          views.push([-31.47,15.481,.822,1.778])
        }
        if(view&&f===136){
          views.push([0,6.89,.855,1.731])
          for(const a of plan.filter(p=>p.lobby))views.push([a.x,2.423,1.061,1.577])
        }
        if(view&&(f===28||f===37)){
          const a=plan.find(p=>!p.lobby)
          if(a)views.push([a.x,a.width*.614,.834,1.678])
        }
        for(const [x,v,fov,y] of views){
          const input=await plate({g:w.g,eye:[x-.283,1.637,front+v],target:[x,y,front-.972],
            fov,start:0,end:w.g.pos.length/3,key,front})
          const n=frames.length
          frames.push({input,top:height*Math.floor(n/2),left:width*(n%2)})
        }
        // prepareWorks transfers the backing arrays out of Shell. Retain
        // them for every camera before submitting the fitted roof chart.
        if(contact)installed(w,contact(),lease,plan,v=>issue(level+' '+v))
      }
    }
  }
  if(sharp&&frames.length)await sharp({create:{width:2*width,height:Math.ceil(frames.length/2)*height,channels:3,background:'#282a29'}})
    .composite(frames).jpeg({quality:95}).toFile('window-'+theme+'.jpg')
}
console.log({jobs,checks,panes,samples,filled,lit,dry,triangles:stats.map(v=>Math.round(v*2/jobs)),peak,flags:flags.size})
for(const s of [...flags].slice(0,+(process.env.LIMIT??2200)))console.log(s)
if((!checks||!panes||flags.size)&&process.env.STRICT!=='0')process.exitCode=1
function at(p,j){return p.slice(j*3,j*3+3)}
async function plate({g,eye,target,fov,start,end,key,front}){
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
    const fitted=j>=start&&j<end&&g.pos[j*3+2]+g.pos[m*3+2]+g.pos[n*3+2]<3*(front-.108)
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
  console.log(key,'visible room pixels behind the old opaque pane',area)
  if(area<width*height*.058)flags.add(key+' obstructed deep room '+area)
  return sharp(pixels,{raw:{width:w,height:h,channels:3}}).resize(width,height).png().toBuffer()
}
