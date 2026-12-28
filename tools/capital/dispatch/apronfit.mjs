// Hosted close/road prototype inspection. The legacy motorpool batch
// already owns dispatch, steering and light sockets. Inspect the new cells
// on their own, then verify their presence in a full fleet issue.
import { Works,library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'
const { motor }=await library('../motorpool/index.ts')
const { Rig }=await library('../motorpool/shop.ts')
const { cell }=await library('mobility/heavy/apronCell.ts')
const { apronCells }=await library('mobility/motor/apronGlass.ts')
const { cross,dot,sub }=await library('../vessel/geometry.ts')
const loc=p=>p.map(n=>n.toFixed(4)).join(',')
const ref=p=>p.method+'('+loc(p.low.map((v,i)=>(v+p.high[i])*.5))+')'
const v=(p,i)=>p.slice(3*i,3*i+3)
const mounts={tanker:[-.579,3.085,2.278],tug:[.423,2.34,-.559],crane:[-.846,3.043,-2.804]}
const slot=(u,v)=>u>.75&&u<.922&&v<=-10+.0001&&v>=-11-.0001?Math.floor((u-.75)*128):-1
let flagged=0,draws=0
for(const site of ['range','frost','copper'])for(const key of Object.keys(apronCells)){
  const c=apronCells[key]
  let master
  for(const detail of ['road','near']){
    const tag=[site,key,detail].join('/'),fault=new Set()
    const w=new Works(),record=capture(w),options={site,detail,variant:site==='frost'?17:site==='range'?0:29}
    const r=new Rig(w,key,options)
    cell(r,key)
    const g=w.g,parts=record(),{pos,norm,uv}=g.content(),idx=g.idx
    for(const hit of skins(g,parts))fault.add('surface '+hit)
    for(const a of islands(g,parts))fault.add('loose '+a.length+' '+a.slice(0,3).map(ref).join(' '))
    const low=[Infinity,Infinity,Infinity],high=low.map(x=>-x)
    const panes=new Map()
    for(let i=0;i<pos.length/3;i++){
      const a=v(pos,i),n=v(norm,i),[x,y,z]=a
      for(let k=0;k<3;k++){
        low[k]=Math.min(low[k],a[k]);high[k]=Math.max(high[k],a[k])
      }
      if(![...a,...n,uv[2*i],uv[2*i+1]].every(Number.isFinite))fault.add('nonfinite')
      const id=slot(uv[2*i],uv[2*i+1])
      if(id<0)continue
      if(!panes.has(id))panes.set(id,[])
      panes.get(id).push(a)
      const side=id%4,level=(y-c.sill)/c.rise
      const u=((uv[2*i]-.75)*128-id-.125)/.75
      if(Math.abs(uv[2*i+1]+10+level)>.0001)fault.add('optical height')
      if(side){
        if(Math.abs(c.back+c.span*u-z)>.0001||Math.abs(x-c.x-(side===1?-1:1)*c.half)>.0001)
          fault.add('side registration')
      }else if(Math.abs(c.x+(2*u-1)*c.half-x)>.0001||Math.abs(y+z-c.sill-c.front)>.0001||
        Math.abs(n[1]-Math.SQRT1_2)>.0001||Math.abs(n[2]-Math.SQRT1_2)>.0001)
        fault.add('screen rake')
    }
    for(const face of [0,1,2])if(panes.get(c.id*4+face)?.length!==4)fault.add('glass count '+face)
    if(master&&master!==JSON.stringify([...panes]))fault.add('lens pop')
    master=JSON.stringify([...panes])
    if(low[0]<-r.f.half||high[0]>r.f.half||low[2]<c.z0-.096||high[2]>Math.min(c.z1+.055,r.f.nose)||
      high[1]>c.roof+.096||low[1]<1.10)fault.add('clearance')
    for(let j=0,k=0;j<idx.length;j+=3){
      while(k+1<parts.length&&parts[k].end<=idx[j])k++
      const ids=idx.slice(j,j+3),[a,b,d]=ids.map(i=>v(pos,i))
      const n=cross(sub(b,a),sub(d,a)),size=Math.hypot(...n)
      if(!(size>1e-12)||ids.some(i=>!(dot(n,v(norm,i))<-.5*size)))fault.add('winding '+ref(parts[k]))
      if(Math.min(a[1],b[1],d[1])<2*r.f.wheel+.04&&
        Math.max(Math.abs(a[0]),Math.abs(b[0]),Math.abs(d[0]))>r.f.half-.63)
        fault.add('wheel '+ref(parts[k]))
    }
    // Verify positive bearing at the actual hardpoint, including the
    // offset of the original lens. No capsule under the roof can count.
    const [x,y,z]=mounts[key],diam=.17
    let seated=false
    for(const part of parts) {
      if(part.high[1]<y-.044||part.low[1]>y+.055||part.low[1]<c.roof-.04)continue
      if(part.high[0]>x+diam&&part.low[0]<x-diam&&part.high[2]>z+diam&&part.low[2]<z-diam)seated=true
    }
    if(!seated)fault.add('beacon')
    const vehicle=new Works()
    motor(vehicle,key,options)
    const all=vehicle.g.content(),slots=new Map()
    for(let i=0;i<all.uv.length;i+=2){
      const n=slot(all.uv[i],all.uv[i+1])
      if(n>=0)slots.set(n,(slots.get(n)??0)+1)
    }
    for(const [n,a] of panes)if(slots.get(n)!==a.length)fault.add('production aperture '+n)
    const optical=vehicle.lamps.find(l=>Math.hypot(l.at[0]-x,l.at[1]-y-.25,l.at[2]-z)<.001)
    if(!optical)fault.add('beacon optic')
    const bodyEnd=all.pos.length
    if(bodyEnd<=pos.length)fault.add('incomplete vehicle')
    console.log(tag,loc(low),loc(high),'tri',idx.length/3,'motor',vehicle.g.idx.length/3,'flags',fault.size)
    for(const flag of fault)console.log(tag,flag)
    if(fault.size)flagged++
    draws++
  }
}
console.log({draws,flagged})
process.exitCode=flagged?1:0
