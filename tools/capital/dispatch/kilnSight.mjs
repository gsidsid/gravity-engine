// Hosted Node 24. PLATES=1 THEMES=ice,badlands node tools/capital/dispatch/kilnSight.mjs
// Run each ordinary support, then compare the complete shipped aisle
// against the very same branch with just its two new calls omitted.
import {createRequire,registerHooks} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const hooks=registerHooks({load(url,ctx,next){
  const input=next(url,ctx)
  if(url.endsWith('/fitout/traverseWire.ts')){
    const source=Buffer.from(input.source).toString()
    const held='if(a.b.id===9&&a.b.ice)'
    if(!source.includes(held))throw Error('missing F99 transfer')
    return {...input,source:source.replace(held,'if(!globalThis.__kilnPrior&&a.b.id===9&&a.b.ice)')}
  }
  for(const [file,name,tag] of [['kilnWet','frostLink',2],['kilnCanopy','kilnCanopy',1]]){
    if(!url.endsWith('/fitout/'+file+'.ts'))continue
    const source=Buffer.from(input.source).toString()
    const f='export function '+name+'('
    if(!source.includes(f))throw Error('missing overhead service '+name)
    return {...input,source:source.replace(f,'function mounted'+name+'(')+
      '\nexport function '+name+'(...args){return globalThis.__kilnTrace('+tag+',mounted'+name+',args)}\n'}
  }
  return input
}})
let spans=[]
globalThis.__kilnTrace=(id,fn,args)=>{
  if(globalThis.__kilnPrior)return
  const t=args[0].t
  const start=t.pos.length/3,n=t.idx.length
  fn(...args)
  spans.push({id,start,end:t.pos.length/3,cost:(t.idx.length-n)/3})
}
const {sub,cross,dot,Y,unit}=await library('../vessel/geometry.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const {buildingWorks}=await library('fabric/surfaces.ts')
const {address}=await library('../urban/fronts/site.ts')
const {passage}=await library('../urban/fronts/passage.ts')
const {traverse}=await library('fitout/traverse.ts')
const {kilnCanopy}=await library('fitout/kilnCanopy.ts')
const {roofStudy,mapRoofs}=await library('../urban/daylight/relief.ts')
hooks.deregister()
const sites=(process.env.THEMES??'ice,badlands,alpine').split(',')
const sharp=process.env.PLATES==='1'&&createRequire(new URL('station.ts',root))('sharp')
const width=+(process.env.PITCH??851),height=Math.round(width*9/16)
const fmt=p=>Array.from(p,x=>+x.toFixed(4)).join(',')
const ref=p=>p.method+'('+fmt(p.low.map((u,k)=>(u+p.high[k])/2))+')'
const flags=new Set()
const at=(p,j)=>p.slice(j*3,j*3+3)
function draw(theme,d,prior,whole,trace=false){
  globalThis.__kilnPrior=prior
  spans=[]
  const w=new Works(),done=trace&&capture(w),b=address(buildingWorks(w,theme),theme,9,d)
  if(whole)passage(b)
  else {
    traverse(b)
    if(b.ice||b.dry)kilnCanopy(b)
  }
  const g=w.g,parts=done&&done(),markers=new Uint8Array(g.pos.length/3)
  for(const p of spans)markers.fill(p.id,p.start,p.end)
  return {w,g,b,parts,markers,added:spans}
}
function measure(src){
  const {w,g,markers}=src
  const data=[JSON.stringify(w.lamps)]
  let extra=0
  for(let i=0;i<markers.length;i++)if(g.finish[2*i+1]===70){
    if(markers[i]===1){extra++;continue}
    data.push([...at(g.pos,i),...at(g.norm,i),...g.tint.slice(i*4,i*4+4)].join(','))
  }
  return {data:data.join('|'),extra}
}
function inspect(theme,d,full){
  const key=theme+'/'+d+(full?'/production':'/cradle'),guard=x=>flags.add(key+' '+x)
  const ref0=draw(theme,d,true,full)
  const live=draw(theme,d,false,full,true)
  const {g,parts,b,markers,added}=live,{pos,norm,idx}=g
  const a=measure(ref0),m=measure(live)
  const budget=theme==='alpine'?0:d===2?1900:180
  const delta=(idx.length-ref0.g.idx.length)/3
  if(a.data!==m.data||m.extra!==((theme==='badlands'&&d===2)?8:0))guard('lighting '+m.extra)
  if(theme==='alpine'&&(delta!==0||added.length))guard('unchanged control')
  if(added.length!==(theme==='ice'?2:theme==='badlands'?1:0))guard('incorrect number of installations')
  if(delta>budget)guard('net growth '+delta)
  const fresh=added.find(q=>q.id===1)
  if(fresh&&fresh.cost>budget)guard('canopy cost '+fresh.cost)
  let lo=Infinity,hi=-Infinity,seen=0,seats=0
  for(const part of parts){
    if(!markers[part.start])continue
    part.method='exposed/'+part.method
    if(!markers[part.end-1])guard('span:'+ref(part))
    lo=Math.min(lo,part.low[1])
    hi=Math.max(hi,part.high[1])
    for(const [i,[l,r]] of [[-3.55,3.55],[3.75,b.ceiling+.02],[b.back,b.front]].entries()){
      if(part.low[i]<l||part.high[i]>r)guard('clearance '+ref(part)+' '+fmt(part.low)+' / '+fmt(part.high))
    }
    if(part.high[1]>=b.ceiling)seats++
  }
  for(let j=0;j<idx.length;j+=3){
    if(!markers[idx[j]])continue
    const ids=idx.slice(j,j+3),[a,c,e]=ids.map(k=>at(pos,k))
    const n=cross(sub(c,a),sub(e,a)),size=Math.hypot(...n)
    if(!(size>1e-10)||ids.some(i=>dot(n,at(norm,i))>-.62*size))guard('winding '+fmt(a))
    seen++
  }
  if(seen!==added.reduce((n,k)=>n+k.cost,0))guard('incomplete draw')
  if(added.length&&d===2&&seats<3)guard('hanger count '+seats)
  if(!full){
    for(const group of islands(g,parts))guard('loose '+group.length+' '+group.slice(0,5).map(ref).join(' '))
    for(const clash of skins(g,parts))if(clash.includes('exposed/'))guard('overlap '+clash)
  }else if(added.length){
    const selected=parts.filter(v=>v.high[1]>3.735&&v.low[0]<3.6&&v.high[0]>-3.6)
    // skins keys are indexed by vertex ranges. Keep the complete part
    // stream here as upper slabs can start outside the local aperture.
    for(const clash of skins(g,parts))if(clash.includes('exposed/'))guard('shell '+clash)
    if(!selected.length)guard('missing ceiling in shell')
  }
  console.log(key,{baseline:ref0.g.idx.length/3,delta,seen,seats,interval:added.length?[lo,hi]:[],lamps:live.w.lamps.length,added})
  return [ref0,live]
}
function prepare(w){
  mapRoofs(w,roofStudy(16,1,100,100,66),2)
  const it=prepareWorks(w,false,true)
  let response=it.next()
  while(!response.done)response=it.next()
  return response.value.panel
}
async function plate({g,eye,target,fov,markers,panel,key}){
  const ss=2,w=width*ss,h=height*ss,k=h*.5/Math.tan(fov*.5)
  const f=unit(sub(target,eye)),r=unit(cross(Y,f)),up=cross(f,r)
  const z=new Float32Array(w*h),rgb=new Float32Array(w*h*3)
  const visible=new Uint8Array(w*h)
  const center=(h>>1)*w+(w>>1)
  let through
  const vertices=[]
  for(let i=0;i<g.pos.length/3;i++){
    const p=sub(at(g.pos,i),eye)
    vertices.push([-dot(r,p),-dot(up,p),dot(p,f)])
  }
  const sun=unit([-.498,.783,.532])
  for(let i=0;i<g.idx.length;i+=3){
    const j=g.idx[i],m=g.idx[i+1],n=g.idx[i+2]
    const fitted=markers[j]
    const tip=at(g.pos,j)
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
      const level=g.finish[2*x+1]===70?1.63:.476+.293*Math.max(0,dot(normal,sun))-.091*dot(normal,f)
      const energy=panel[4*x]===-2?panel[4*x+1]:0
      const temperature=energy<0?[1,.704,.414]:[.76,.907,1]
      return g.tint.slice(x*4,x*4+3).map((y,k)=>255*(level+Math.abs(energy)*.667*temperature[k])*y)
    })
    for(let y=t;y<v;y++)for(let x=l;x<u;x++){
      const rx=x+.5-a[0],ry=y+.5-a[1],i=(rx*q[1]-ry*q[0])/d,j=(p[0]*ry-p[1]*rx)/d
      if(i<0||j<0||i+j>1)continue
      const depth=a[2]+p[2]*i+q[2]*j,index=y*w+x
      if(z[index]>=depth)continue
      z[index]=depth
      if(index===center)through=[['host','plant','cross','strip'][fitted],fmt(eye.map((p,k)=>p+f[k]/depth)),fmt(tip)]
      visible[index]=fitted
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
  const area=[1,2,3].map(id=>visible.reduce((a,b)=>a+Number(b===id),0)/(ss*ss))
  console.log(key,'visible area, main / return / strip',area,'at axis',through?.[0])
  return {area,input:await sharp(pixels,{raw:{width:w,height:h,channels:3}}).resize(width,height).png().toBuffer()}
}

for(const theme of sites){
  for(const d of [1,2]){
    inspect(theme,d,false)
    const pair=inspect(theme,d,true)
    if(theme==='alpine'||d!==2)continue
    const frames=[]
    let reference=0
    for(const [row,q] of pair.entries()){
      const {g,b,markers}=q
      const panel=prepare(draw(theme,2,row===0,true).w)
      const {front,back,ceiling:h}=b
      const span=(front-back)/5,strip=front-2*span
      let sheltered=0,count=0,shine=0
      for(let j=0;j<markers.length;j++){
        if(markers[j]===1){
          count++
          if(panel[4*j]===-2){
            sheltered++
            const gain=panel[4*j+1]
            if(gain>0||gain<-.13)flags.add(theme+'/return outside bound '+gain)
            if(gain<0)shine++
          }
        }
        if(!markers[j]&&g.finish[j*2+1]===70&&Math.abs(g.pos[j*3+2]-strip)<.09&&
          Math.abs(g.pos[j*3+1]-(h-.298))<.031)markers[j]=3
      }
      if(row===1&&(sheltered<count*.77||shine<count*.52))flags.add(theme+' missing dry or lit metal')
      console.log(theme,row,{count,sheltered,shine})
      if(!sharp)continue
      const poses=[
        ['arches',[-1.71,1.661,11.67],theme==='ice'?[1.924,2.822,-7.16]:[2.01,2.822,-7.10],1.04],
        ['return',[-.564,1.631,8.174],[theme==='ice'?-.271:-1.433,4.618,4.811],1.059],
        ['drive',[-.288,1.614,7.904],[1.368,4.619,5.032],1.06],
        ['switch',[.176,1.643,4.41],[-.711,4.789,-.154],1.131]
      ]
      for(const [j,[name,eye,target,fov]] of poses.entries()){
        const key=theme+'/'+name+'/'+row
        const {input,area}=await plate({g,eye,target,fov,markers,panel,key})
        if(j===0&&!row)reference=area[2]
        if(j===0&&row&&(reference<10||area[2]<reference*.95))flags.add(key+' lamp obstructed '+area[2]+' / '+reference)
        if(row&&j<3&&area[0]<width*height*(j?.024:.005))flags.add(key+' too little plant visible '+area[0])
        if(row&&j===3&&theme==='ice'&&area[1]<width*height*.016)flags.add(key+' closed crossover hidden '+area[1])
        frames.push({input,left:(j%2)*width,top:(Math.floor(j/2)*2+row)*height})
      }
    }
    if(frames.length)await sharp({create:{width:width*2,height:height*4,channels:3,background:'#18364a'}})
      .composite(frames).jpeg({quality:95}).toFile('kilnFit-'+theme+'.jpg')
  }
}
console.log('Kiln installation',flags.size,'flags',Array.from(flags).slice(0,64))
if(flags.size)process.exitCode=1
