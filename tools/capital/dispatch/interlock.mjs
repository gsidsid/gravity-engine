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
  // A previous save does not include the A1 survey. Give it a distinct
  // ward-array identity so that the production orbit cache stays valid.
  const legacy={...city,wards:city.wards.slice()}
  delete legacy.arterial
  const old=orbits(legacy).loops
  const opened=old.flatMap(r=>r.spans).filter(({a})=>radialCut(a,1)||radialCut(a,-1))
  const missing=radialGates(legacy,old)
  console.log(file,'legacy belts',old.length,'gates',missing.length,'cut shoulders',opened.length)
  if(missing.length||opened.length)errors++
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

// Transform the actual belt and open lift bay to the gate's P1 frame.
// Recalculate part bounds after rotating, not just their centres.
function check(theme,city,route,gate,lod){
  const id=theme+'/'+gate.loop+'/'+lod+'/'+gate.distance.toFixed(2)
  const w=new Works(),g=w.g,done=capture(w),issues=new Set()
  const {pos,norm,idx}=g
  function append(kind,draw,c,s,x,y){
    const start=done().length
    draw()
    for(const p of done().slice(start)){
      p.method=kind+' '+p.method
      p.low=[Infinity,Infinity,Infinity];p.high=p.low.map(v=>-v)
      for(let j=p.start;j<p.end;j++){
        for(const v of [pos,norm]){
          const k=j*3,a=v[k],b=v[k+2]
          v[k]=a*c+b*s;v[k+2]=b*c-a*s
          if(v===pos){v[k]+=x;v[k+1]+=y}
        }
        for(let k=0;k<3;k++){
          p.low[k]=Math.min(p.low[k],pos[3*j+k])
          p.high[k]=Math.max(p.high[k],pos[3*j+k])
        }
      }
    }
  }
  append('apron',()=>apron(w,theme,lod,gate),1,0,0,0)
  const apronTri=idx.length/3
  const selected=route.spans.filter(({a})=>{
    const delta=Math.abs(a.station-gate.station)
    return Math.min(delta,route.length-delta)<a.length+44
  })
  for(const arm of gate.arms)if(!selected.some(({a})=>radialCut(a,arm.hand)))
    issues.add('no opening '+arm.s)
  if(gate.arms.length===1&&selected.some(({a})=>radialCut(a,-gate.arms[0].hand)))
    issues.add('open far side of T')
  append('orbital',()=>wearing(w,theme,selected,[gate.x,gate.y,gate.z],lod),gate.dx,gate.dz,0,0)
  for(const arm of gate.arms)append('bay',()=>bay(w,theme,lod,1,65,true),arm.s,0,128*arm.s,65)
  const parts=done(),triangles=[]
  if(!apronTri||![pos,norm,g.tint,g.finish,g.uv].every(b=>b.every(Number.isFinite)))issues.add('streams')
  for(let i=0,k=0;i<idx.length;i+=3){
    while(k+1<parts.length&&parts[k].end<=idx[i])k++
    const ids=idx.slice(i,i+3),p=parts[k],v=ids.map(j=>at(pos,j))
    const n=cross(sub(v[1],v[0]),sub(v[2],v[0]))
    if(Math.hypot(...n)<1e-10||ids.some(j=>dot(n,at(norm,j))>=0))issues.add('winding '+center(p))
    if(p.low[1]>12||p.high[1]<-7||p.low[2]>13||p.high[2]<-13)continue
    triangles.push({v,p})
  }
  const boxes=Array.from(orbitBoxes(city,{x:gate.x,z:gate.z,radius:113}),r=>r.box)
  const meets=(b,x,y,z)=>{
    const [u,v,a,h,low,rise,c,s]=b
    const dx=gate.x+x*gate.dx-z*gate.dz-u,dz=gate.z+z*gate.dx+x*gate.dz-v
    return Math.abs(dx*c-dz*s)<a&&Math.abs(dz*c+dx*s)<h&&
      gate.y+y+.78<low+rise&&gate.y+y+4.1>low
  }
  let samples=0,gap=0,step=0
  for(const arm of gate.arms)for(const lane of [-9.9,-4.5,4.5,9.9])for(const offset of [-1.34,0,1.34]){
    const z=lane+offset
    const section=[]
    for(const {v,p} of triangles){
      if(p.low[2]>z||p.high[2]<z)continue
      const u=[]
      for(let i=0;i<3;i++){
        const a=v[i],b=v[(i+1)%3]
        if((a[2]>z)===(b[2]>z))continue
        const t=(z-a[2])/(b[2]-a[2])
        u.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])])
      }
      if(u.length!==2)continue
      u.sort((a,b)=>a[0]-b[0])
      section.push({a:u[0],b:u[1],p})
    }
    const deck=(x,witness=false)=>{
      let h=-Infinity
      const levels=[]
      for(const {a,b,p} of section){
        if(x<a[0]-1e-7||x>b[0]+1e-7||b[0]-a[0]<1e-8)continue
        const y=a[1]+(x-a[0])/(b[0]-a[0])*(b[1]-a[1])
        if(y<3.6&&y>-3.6&&Math.abs(b[1]-a[1])<.35*(b[0]-a[0]))h=Math.max(h,y)
        levels.push([y,p])
      }
      if(!Number.isFinite(h))issues.add('missing road '+fmt([x,z]))
      for(const [y,p] of levels)if(y>h+.061&&y<h+4.15)issues.add('clearance '+center(p))
      if(!witness)for(const b of boxes)if(meets(b,x,h,z))issues.add('collision '+fmt([x,h,z])+' '+fmt(b))
      samples++
      return h
    }
    const [x,h]=joint(arm,z)
    const e=deck(x-arm.s*.002,true),f=deck(x+arm.s*.002,true)
    const end=deck(94*arm.s-.002,true),enter=deck(94*arm.s+.002,true)
    const delta=Math.max(Math.abs(e-h),Math.abs(f-h),Math.abs(end),Math.abs(enter))
    gap=Math.max(gap,delta)
    if(!(delta<.045))issues.add('bearing step '+fmt([x,z,e,h,f,end,enter]))
    let prev=x-arm.s*3,last=deck(prev)
    while(prev*arm.s<105){
      const q=prev+arm.s*.376,next=deck(q)
      step=Math.max(step,Math.abs(next-last))
      if(Math.abs(next-last)>.137)issues.add('pitch '+fmt([q,z,next-last]))
      prev=q;last=next
    }
  }
  const overlap=skins(g,parts).filter(h=>h.includes('apron')||h.includes('bay'))
  const lift=(v,i)=>i%3===1?v+24:v
  const loose=islands({idx,pos:pos.map(lift)},parts.map((p,i)=>({
    ...p,i,low:p.low.map(lift),high:p.high.map(lift)
  }))).filter(group=>group.some(p=>!p.method.startsWith('orbital')))
    .map(group=>group.length+' '+group.slice(0,3).map(p=>center(parts[p.i])).join('/'))
  console.log(id,'tri',apronTri,'bearings',samples,'seam',gap,'step',step,
    'fit',issues.size,'overlap',overlap.length,'loose',loose.length)
  for(const [kind,items] of [['fit',[...issues]],['overlap',overlap],['loose',loose]])
    for(const item of items.slice(0,+(process.env.LIMIT??40)))console.log(id,kind,item)
  if(issues.size+overlap.length+loose.length)errors++
  draws++
}
