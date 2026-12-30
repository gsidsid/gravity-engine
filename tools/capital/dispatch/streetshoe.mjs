// Hosted, Node 24. Replay the physical three-level avenue over real
// addresses. Compare every new pose with the identical unloaded timing.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {root,library,Works} from '../terrace/load.mjs'
const {streetPlan}=await library('projectors/plan.ts')
const {corridors,carriageway}=await library('../urban/carriageways/plan.ts')
const {timetable,drive}=await library('../urban/carriageways/timetable.ts')
const {axleSeat}=await library('../urban/motorways/timetable.ts')
const {inventory,furnish}=await library('../urban/fittings.ts')
const {sills,paving}=await library('../urban/terraces.ts')
const {axles}=await library('../urban/fleet/schedule.ts')
const {accessLots}=await library('access/routes.ts')
const {winterLots,registerWinterSeats}=await library('access/frostSites.ts')
const {palette,stop}=await library('../urban/pavement/surface.ts')
const {leadIn}=await library('kerbs/approachWear.ts')
const {skyline,doors,pocket,carriage,intersection}=await library('../urban/pavement/sections.ts')
const raw=JSON.parse(readFileSync(process.argv[2],'utf8'))
const city=streetPlan(raw.capital??raw),{wards}=city,theme=['alpine','badlands','ice'][city.gate[6]]
const go=f=>{for(;;){const q=f.next();if(q.done)return q.value}}
const masks=sills(city),kit=inventory(theme),scheme=palette(theme)
const streets={},seats=ward=>furnish(wards[ward],city,kit,true)
registerWinterSeats(streets,seats)
const source=readFileSync(new URL('urban/carriageways/dispatch.ts',root),'utf8')
assert.match(source,/local: true, deflection: p\.deflection/)
const flags=new Set(),fault=(key,what)=>{
 if(!flags.has(key)&&flags.size<20)console.log('FAIL',key,what)
 flags.add(key)
}
const running={y:0,grade:0}
const preload=axleSeat(running,0,23,1,false)
const center=running.y+preload
function faces(w,origin){
  const {pos:p,idx}=w.g,tri=[]
  const point=i=>[p[i*3],p[i*3+1]-origin,p[i*3+2]]
  for(let i=0;i<idx.length;i+=3){
    const a=point(idx[i]),b=point(idx[i+1]),c=point(idx[i+2])
    if(Math.min(a[1],b[1],c[1])>.19||Math.max(a[1],b[1],c[1])<-.035)continue
    tri.push({r:[a,b,c],lo:Math.min(a[0],b[0],c[0]),hi:Math.max(a[0],b[0],c[0]),l:Math.min(a[2],b[2],c[2]),h:Math.max(a[2],b[2],c[2])})
  }
  return tri
}
function height(tri,x,z){
  let h=-1
  for(const t of tri){
    if(x<t.lo-1e-7||x>t.hi+1e-7||z<t.l-1e-7||z>t.h+1e-7)continue
    const [a,b,c]=t.r,dx=x-a[0],dz=z-a[2],bx=b[0]-a[0],bz=b[2]-a[2],cx=c[0]-a[0],cz=c[2]-a[2]
    const den=bx*cz-bz*cx
    if(Math.abs(den)<1e-12)continue
    const u=(dx*cz-dz*cx)/den,v=(dz*bx-dx*bz)/den
    if(u>=-1e-6&&v>=-1e-6&&u+v<=1.000001)h=Math.max(h,a[1]+u*(b[1]-a[1])+v*(c[1]-a[1]))
  }
  return h
}

const stats={theme,corridors:0,drivers:0,compact:0,courseBytes:0,controls:0,slopes:0,seated:0,crossing:0,
 stops:0,reversals:0,eased:0,entries:0,minimumMM:Infinity,maximumMM:-Infinity,referenceErrorMM:0,
 pieces:0,tiles:0,top:0,casts:0,levels:[0,0,0]}
const bodies=new Set(),published=[],views=new Map(),wardPos=new Map()
function page(i){
  const w=wards[i],u=w[2],v=w[3],use=w[10]-4,mask=masks[i]
  const fields=[]
  for(const lod of [0,1,2]){
    let pieces=[]
    function add(draw,x0=0,c=1,sx=1,sz=1){
      const g=new Works()
      draw(g)
      const p=g.g.pos
      for(let t=0;t<p.length;t+=3){
        p[t]=x0+c*sx*p[t]
        p[t+2]*=c*sz
      }
      const shape=faces(g,0)
      for(const q of shape){
        if(q.h< -5.18||q.l>5.18||(q.h<.94&&q.l>-.94))continue
        for(const p of q.r)stats.top=Math.max(stats.top,p[1])
        pieces.push(q)
      }
      stats.pieces++
    }
    if(!lod)add(g=>skyline(g,scheme,use,false),0,1,u/168,v/102)
    if(lod===1){
      const long=u-Math.max(pocket(mask&3),pocket((mask>>2)&3))>leadIn
      const start=long?leadIn:stop
      add(g=>intersection(g,scheme,long))
      for(const sign of [-1,1]){
        const end=mask>>(sign<0?2:0)&3,bay=pocket(end)
        add(g=>carriage(g,scheme),sign*start,sign,(u-start-bay)/100)
        if(bay)add(g=>doors(g,scheme,end),sign*(u-bay),sign)
      }
    }
    if(lod===2){
      const lots=accessLots(city,w)
      const blocks=theme==='ice'?winterLots(streets,city,i,lots):lots
      add(g=>paving(g,theme,u,v,mask,false,use,blocks,w[11]))
    }
    const bins=new Map()
    for(const q of pieces)for(let k=Math.floor(q.lo/5);k<=Math.floor(q.hi/5);k++){
      if(!bins.has(k))bins.set(k,[])
      bins.get(k).push(q)
    }
    fields.push(bins)
  }
  stats.tiles++
  const sample=(x,z)=>{
    for(let lod=0;lod<3;lod++){
      const y=height(fields[lod].get(Math.floor(x/5))??[],x,z)
      stats.casts++;stats.levels[lod]++
      if(Math.abs(y)>1e-6)fault('surface '+i+'/'+lod,[x,z,y])
    }
  }
  // Both stripes, both wheel shoulders and the loading bay. Include
  // near-parallel rays on each side of the pedestrian ladder.
  for(let k=-104;k<=104;k++)for(const z of [1.53,1.636,3.064,3.167,3.882,4.714])
    for(const hand of [-1,1])sample(k*.08,hand*z)
  for(let k=0;k<257;k++)for(const s of [-1,1])for(const z of [1.636,3.064])
    sample((u-4)*(.0078125*k-1),s*z)
  wardPos.set(i,sample)
  return sample
}
const list=go(corridors(city,masks))
assert(list.length)
const selected=new Set()
for(const f of [v=>v.length,v=>-v.length,v=>-v.blocks.length,
 v=>Math.min(...v.blocks.map(b=>wards[b.ward][2]))]){
  for(const line of list.slice().sort((q,p)=>f(q)-f(p)).slice(0,4))selected.add(line)
}
for(let k=0;k<38;k++)selected.add(list[Math.floor((k+.25)/38*list.length)])
for(const line of selected){
  stats.corridors++
  const stations=new Map()
  for(const {ward} of line.blocks)if(wards[ward][11]&2){
    stations.set(ward,seats(ward).filter(q=>q.piece.id.startsWith('shelter ')).map(q=>({at:q.x,side:Math.sign(q.z)})))
  }
  const paths=[false,true].map(back=>carriageway(wards,line,stations,back))
  const roster=go(timetable(wards,line,paths))
  stats.drivers+=roster.length
  // Observe entire journeys, including gear changes, stops and a full
  // repeated clock boundary. Sample one driver per actual shared track.
  for(const driver of roster){
    const {id,track,dwell,arrival,duration}=driver.trip
    if(bodies.has(track))continue
    bodies.add(track)
    const compact=id===0||id===4
    if(compact){stats.compact++;stats.courseBytes+=track.bearing.byteLength}
    else assert(!track.bearing)
    const reference={...driver,trip:{...driver.trip,track:{...track,bearing:undefined}}}
    for(let k=0;k<arrival.length-1;k++)for(const f of [0,.28,.53,.94]){
      const at=arrival[k]+f*(arrival[k+1]-arrival[k])
      const time=driver.time+at/duration*driver.period
      const p=drive(driver,time),q=drive(reference,time)
      stats.controls++
      if(p.grade!==0)stats.slopes++
      if(track.gear[k]===-1)stats.reversals++
      for(const field of ['x','z','dx','dz','wheel','bend','yaw','signal','grade','brake'])
        if(p[field]!==q[field])fault('changed '+field,[id,time,p[field],q[field]])
      if(!Number.isFinite(p.y+p.deflection)||p.deflection<0||p.deflection>preload)fault('bad load',p)
      if(!compact||p.grade!==0||track.gear[k]===-1){
        if(p.deflection||p.y!==q.y)fault('changed slope or non-compact',[id,p,q])
      }
      const e=Math.abs(p.y+p.deflection-q.y+(.014-center)*p.deflection/preload)
      stats.referenceErrorMM=Math.max(stats.referenceErrorMM,e*1000)
      if(!p.deflection)continue
      stats.seated++
      if(p.deflection<preload-.000001)stats.eased++
      let site
      for(const {ward} of line.blocks){
        const w=wards[ward],dx=p.x-w[0],dz=p.z-w[1]
        const x=dx*w[6]-dz*w[7],z=dx*w[7]+dz*w[6]
        if(Math.abs(z)>4.07||Math.abs(x)>w[2]-4.19||Math.abs(w[4]+.014-q.y)>.00009)continue
        site={i:ward,w,x,z}
        break
      }
      if(!site){fault('unsupported pose',[id,k,p,q]);continue}
      const {i,w,x,z}=site
      const gap=(p.y+p.deflection-w[4])*1000
      stats.minimumMM=Math.min(gap,stats.minimumMM)
      stats.maximumMM=Math.max(gap,stats.maximumMM)
      if(Math.abs(x)<5.22){
        stats.crossing++
        if(Math.abs(gap-center*1000)>.06)fault('crossing seat',[i,x,z,gap])
      }
      if(track.mode[k]===2&&dwell[k]>0)stats.stops++
      if(track.mode[k]===1)stats.entries++
      const key=(masks[i]&15)*2+Number(!!(w[11]&2))
      if(!views.has(key)&&views.size<18)views.set(key,i)
      if(views.get(key)!==i)continue
      const sample=wardPos.get(i)??page(i)
      const a=p.dx*w[6]-p.dz*w[7],b=p.dx*w[7]+p.dz*w[6]
      for(const along of axles[id])for(const side of [-1,1])for(const stud of [.637,.714,.791]){
        sample(x+along*a+side*stud*b,z+along*b-side*stud*a)
      }
      if(Math.abs(x)<5.22&&f===.53&&published.length<16)
        published.push({ward:i,x,z,datum:w[4],gap,time,id,number:driver.trip.number})
    }
  }
}
const report={stats,examples:published,flags:[...flags]}
console.log(JSON.stringify(stats))
writeFileSync('streetshoe.json',JSON.stringify(report,null,2))
assert(stats.seated>0&&stats.crossing>0&&stats.casts>0&&stats.slopes+stats.reversals>0)
assert(stats.referenceErrorMM<.00001&&stats.minimumMM>.29&&stats.maximumMM<14.11)
assert.equal(flags.size,0)
