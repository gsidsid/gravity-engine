// Hosted only. Check each pressure cell before the original ladders,
// optics and actuators are bolted down. Then inspect the production rig.
import { Works,library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'
const { motor }=await library('../motorpool/index.ts')
const { Rig }=await library('../motorpool/shop.ts')
const { rescueCell,plowCell }=await library('mobility/heavy/apronResponse.ts')
const { cross,dot,sub }=await library('../vessel/geometry.ts')
const loc=p=>p.map(n=>n.toFixed(4)).join(',')
const ref=p=>p.method+'('+loc(p.low.map((v,i)=>(v+p.high[i])*.5))+')'
const v=(p,i)=>p.slice(3*i,3*i+3)
let draws=0,flagged=0
const slot=(u,v)=>u>.75&&u<.961&&v<=-10+.0001&&v>=-11-.0001?Math.floor((u-.75)*128):-1
function glass(w){
  const {uv,pos}=w.g.content(),windows=new Map()
  for(let i=0;i<uv.length;i+=2){
    const id=slot(uv[i],uv[i+1])
    if(id<0)continue
    if(!windows.has(id))windows.set(id,[])
    windows.get(id).push(v(pos,i/2))
  }
  return windows
}
for(const site of ['range','frost','copper'])for(const role of ['service','plow']){
  const plow=role==='plow'
  for(let variant=0;variant<(plow?4:3);variant++){
    let prior
    const lead=variant===1?1:-1
    const slope=[.151,.255,.192,.082][variant]
    const lift=[.038,.171,.09,-.074][variant]
    const shift=[0,-.134,.138,0][variant]
    const height=(y,z)=>y+lift-slope*(z-1.09-shift)
    const beacon=plow?[0,height(3.613,.661+shift)+.015,.661+shift]:[lead*.698,3.008,1.327]
    const spec=plow?[6]:variant===2?[3]:variant===1?[3,5]:[3,4]
    for(const detail of ['road','near']){
      const tag=[site,role,variant,detail].join('/'),fault=new Set(),options={site,variant,detail}
      let count=0
      for(const key of spec){
        const w=new Works(),g=w.g,record=capture(w)
        const r=new Rig(w,role,options)
        if(plow)plowCell(r,shift,lift,height)
        else rescueCell(r,key===3?lead:-lead,key===3,variant===1)
        const parts=record()
        for(const hit of skins(g,parts))fault.add(key+' surface '+hit)
        for(const a of islands(g,parts))fault.add(key+' loose '+a.length+' '+a.slice(0,3).map(ref).join(' '))
        const {idx,pos,norm}=g
        for(let i=0,k=0;i<idx.length;i+=3){
          while(k+1<parts.length&&parts[k].end<=idx[i])k++
          const ids=idx.slice(i,i+3),[a,b,d]=ids.map(j=>v(pos,j))
          const n=cross(sub(b,a),sub(d,a)),size=Math.hypot(...n)
          if(!(size>1e-12)||ids.some(j=>!(dot(n,v(norm,j))<-.5*size)))fault.add(key+' winding '+ref(parts[k]))
        }
        const panes=glass(w)
        for(const side of [0,1,2]){
          const q=panes.get(4*key+side)
          if(q?.length!==4){fault.add(key+' glass '+side);continue}
          if(!side&&q.some(([,y,z])=>Math.abs(y+z-q[0][1]-q[0][2])>.0001))fault.add('rake')
        }
        const seat=(x,y,z)=>parts.some(p=>[x,y,z].every((n,i)=>n>p.low[i]&&n<p.high[i]))
        if(key===3&&!seat(beacon[0],beacon[1]-.027,beacon[2]))fault.add('beacon stool')
        if(plow){
          if(!seat(0,beacon[1]-.096,beacon[2]))fault.add('beacon riser')
          const vz=[.016,.361,.847,.361][variant]+shift
          for(const s of [-1,1])
            if(!seat(.611*s,height(3.577,vz)-.083,vz))fault.add('heat exchanger seat')
        }
        for(let i=0;i<pos.length;i+=3){
          const [x,y,z]=pos.slice(i,i+3)
          if(!Number.isFinite(x+y+z)||Math.abs(x)>r.f.half||y<2*r.f.wheel+.045||
            y>(plow?3.95:3.19)||z>(plow?3.109:4.427)||z<(plow?-.592:.33))fault.add(key+' envelope')
          // Keep every original nozzle sleeve through the gap, including
          // the 181 mm pressure joint at the front of the rescue body.
          if(!plow&&Math.abs(x)<.182&&Math.abs(y-(2.527-.187*(z-.239)))<.21)fault.add(key+' hose '+ref(parts.find(p=>p.end>i/3)))
        }
        count+=idx.length/3
      }
      const vehicle=new Works()
      motor(vehicle,role,options)
      const all=glass(vehicle)
      if(all.size!==3*spec.length||[...all].some(([n,a])=>a.length!==4||!spec.includes(n>>2)))fault.add('installed glass')
      if(prior&&prior!==JSON.stringify([...all]))fault.add('window pop')
      prior=JSON.stringify([...all])
      const h=plow?variant%2===1:variant===1
      const lamp=[beacon[0],beacon[1]+(h?.117:.186)+.064,beacon[2]]
      if(!vehicle.lamps.find(l=>Math.hypot(...sub(l.at,lamp))<.0001))fault.add('beacon position')
      console.log(tag,'tri',count,'motor',vehicle.g.idx.length/3,'flags',fault.size)
      for(const f of fault)console.log(tag,f)
      if(fault.size)flagged++
      draws++
    }
  }
}
console.log({draws,flagged})
process.exitCode=flagged?1:0
