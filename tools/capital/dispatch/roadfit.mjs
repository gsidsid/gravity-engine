// Node 24, Works only. Exercises both lift approaches, moving shutters,
// the normal motorway section, both merge chiralities and lane gantries.
import {Works,library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {gate,gantry,leaf}=await library('../urban/motorways/gates.ts')
const {deck}=await library('../urban/motorways/deck.ts')
const {first,pitch}=await library('../urban/motorways/timetable.ts')
const {sub,cross,dot}=await library('../vessel/geometry.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const names=process.argv.slice(2)
const cases=[
  ['deck',deck,[-18,-13,-13.18],[18,1.46,13.18]],
  ['left',(w,t,l)=>deck(w,t,l,-1),[-18,-13,-13.18],[18,1.46,13.18]],
  ['right',(w,t,l)=>deck(w,t,l,1),[-18,-13,-13.18],[18,1.46,13.18]],
  ['gantry',gantry,[-1.45,5.4,-18.28],[1.54,8.91,18.28]],
  ['orbit',(w,t,l)=>gantry(w,t,l,['R1','R2']),[-1.45,5.4,-18.28],[1.54,8.91,18.28]],
  ['gate',gate,[-.11,-12.82,-20.41],[34.91,13.74,20.41]],
  ['roll',(w,t,l)=>gate(w,t,l,true),[-.11,-12.82,-20.41],[34.91,13.74,20.41]],
  ['shutter',leaf,[-.132,-.007,-1.706],[.226,4.087,1.706]],
]
const key=(p)=>p.map(x=>+x.toFixed(5)).join(',')
const center=(p)=>p.method+'('+key(p.low.map((x,i)=>(x+p.high[i])*.5))+')'
const at=(p,j)=>p.slice(j*3,j*3+3)
const limit=+(process.env.LIMIT??24)
let tested=0,failures=0
for(const theme of themes)for(const [name,draw,min,max] of cases) {
 if(names.length&&!names.includes(name))continue
 for(const level of name==='shutter'?'2':process.env.DETAIL??'012'){
  const id=[name,theme,level].join('/')
  const w=new Works(),record=capture(w)
  draw(w,theme,+level)
  const parts=record(),g=w.g,{pos,idx,norm}=g
  const hits=new Set(),seen=new Set()
  const low=min.map(()=>Infinity),high=low.map(()=>-Infinity)
  if(!idx.length||![pos,norm,g.tint,g.finish,g.uv].every(a=>a.every(Number.isFinite))) hits.add('invalid mesh')
  for(const p of parts){
    for(let i=0;i<3;i++){
      low[i]=Math.min(low[i],p.low[i]);high[i]=Math.max(high[i],p.high[i])
      if(p.low[i]<min[i]-.0001||p.high[i]>max[i]+.0001)hits.add('bounds '+center(p)+' '+key(p.low)+' '+key(p.high))
    }
    // The gate has a solid end behind the pickup point. Sweep lanes to
    // the wall, above detector strips and below the inspection catwalk.
    if(name==='shutter'||p.high[1]<=.065||p.low[1]>=3.33||
       (name==='gate'||name==='roll')&&p.high[0]<=1.152)continue
    for (const r of [-1,1]) for(let k=0;k<3;k++) {
      const z=r*(first+k*pitch)
      if(p.high[2]>z-1.27&&p.low[2]<z+1.27)hits.add('traffic clearance '+center(p)+' lane '+z)
    }
  }
  let area=0
  for(let i=0,k=0;i<idx.length;i+=3){
    while(k<parts.length-1&&idx[i]>=parts[k].end)k++
    const ids=idx.slice(i,i+3)
    const [a,b,c]=ids.map(j=>at(pos,j))
    const m=cross(sub(b,a),sub(c,a))
    if(!(Math.hypot(...m)>1e-11)||ids.some(j=>!(dot(m,at(norm,j))<0)))hits.add('winding '+center(parts[k]))
    const triangle=[a,b,c].map(key).sort().join('/')
    if(seen.has(triangle))hits.add('repeat '+center(parts[k]))
    seen.add(triangle)
    if(a[1]===0&&b[1]===0&&c[1]===0&&m[1]<0)area-=m[1]*.5
  }
  if(name==='deck'||name==='left'||name==='right'){
    const target=72*(12.38-.44)+(name==='deck'?0:36*.02)
    if(Math.abs(area-target)>1e-5)hits.add('bearing area '+area+' / '+target)
  }
  const overlap=skins(g,parts)
  // Use the deck soffit as the lower datum so that detached fittings
  // underneath a suspended road are visible to the contact test.
  const copy=parts.map(p=>({...p,low:p.low.slice(),high:p.high.slice()}))
  for(const p of copy){p.low[1]+=15;p.high[1]+=15}
  const raised={idx,pos:pos.map((x,i)=>i%3===1?x+15:x)}
  const groups=islands(raised,copy)
  const loose=groups.map(group=>group.length+' '+group.slice(0,3).map(p=>center(parts[copy.indexOf(p)])).join(' '))
  console.log(id,'tri',idx.length/3,'bounds',key(low),key(high),'fit',hits.size,'overlap',overlap.length,'loose',loose.length)
  for(const [category,list] of [['fit',[...hits]],['overlap',overlap],['joint',loose]])
    for(const item of list.slice(0,limit))console.log(id,category,item)
  failures+=+(hits.size+overlap.length+loose.length>0)
  tested++
 }
}
console.log('road surveys',tested,'flagged',failures)
if(failures&&process.env.STRICT!=='0')process.exitCode=1
