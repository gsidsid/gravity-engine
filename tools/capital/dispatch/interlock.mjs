// Hosted Node 24. Real production and alternate capital plans.
import { readFileSync } from 'node:fs'
import { Works,library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'
const {orbits,orbitBoxes}=await library('orbits/survey.ts')
const {portRail}=await library('mobility/portway.ts')
const {radialGates,radialCut,joint}=await library('mobility/interlock.ts')
const {wearing}=await library('orbits/steel.ts')
const {bay}=await library('interline/bay.ts')
const {cross,dot,sub}=await library('../vessel/geometry.ts')
const sites=process.argv.includes('--sites')
const {apron}=sites?{}:await library('mobility/interlockArt.ts')
const keys=['alpine','badlands','ice'],detail=process.env.DETAIL??'012'
const themes=(process.env.THEMES??keys.join(',')).split(',')
const args=process.argv.slice(2).filter(x=>x.endsWith('.json'))
if(!args.length)throw Error('expected live.json alternate.json')
const fmt=a=>a.map(v=>+v.toFixed(5)).join(',')
const center=p=>p.method+' '+fmt(p.low.map((v,i)=>(v+p.high[i])*.5))
const at=(v,i)=>v.slice(i*3,i*3+3)
const point=(gate,x,z)=>[(x-gate.x)*gate.dx+(z-gate.z)*gate.dz,(z-gate.z)*gate.dx-(x-gate.x)*gate.dz]
let plans=0,draws=0,errors=0
for(const file of args){
  const data=JSON.parse(readFileSync(file,'utf8')),city=data.capital??data
  const theme=keys[city.gate[6]]
  if(!themes.includes(theme))continue
  const loops=orbits(city).loops
  const gates=radialGates(city,loops)
  console.log(file,theme,'belts',loops.length,'gates',gates.length)
  plans++
  if(gates.length!==2||gates.some((g,i)=>g.loop!==i||g.distance<=1500||g.arms.length!==2-i))errors++
  const origin=portRail(city)
  for(const [i,ring] of loops.entries()){
    if(!gates.some(g=>g.loop===i)||sites){
      for(const {a,b} of ring.spans){
        const [x,z]=point(origin,a.x,a.z),[u,v]=point(origin,b.x,b.z)
        if(Math.max(x,u)<1300||Math.min(z,v)>126||Math.max(z,v)<-126)continue
        console.log('span',i,fmt([x,a.y,z,u,b.y,v]),'road',a.junction?.road,b.junction?.road,
          'opening',a.opening?.road,'t',a.t,b.t)
      }
    }
    for(const p of ring.posts){
      const [x,z]=point(origin,p.x,p.z)
      if(Math.abs(z)>110||x<500||x>gates[gates.length-1]?.distance+400)continue
      console.log('pier',i,'gate distance/z/loY/hiY',fmt([x,z,p.level,p.y]),'hand',p.hand)
    }
  }
  for(const gate of gates){
    const {distance,y,station,tx,tz,arms}=gate,route=loops[gate.loop]
    console.log('crossing',gate.loop,'distance/y/station/tx/tz',fmt([distance,y,station,tx,tz]))
    for(const a of arms)console.log('arm',a.s,'hand',a.hand,'seam',a.edge.map(fmt).join(' / '))
    if(!sites)for(const d of detail)check(theme,city,route,gate,+d)
  }
}
if(!plans)throw Error('No matching capital')
console.log({plans,draws,errors})
if(errors&&process.env.STRICT!=='0')process.exitCode=1
