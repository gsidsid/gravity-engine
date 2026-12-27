// Node 24, from the repository root. No city engine, WASM or renderer.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { alignment, offset } from '../../../apps/web/src/sandbox/citykit/orbits/alignment.ts'
import { interchange } from '../../../apps/web/src/sandbox/citykit/orbits/interchange.ts'
import { approach, reach, stagger } from '../../../apps/web/src/sandbox/citykit/orbits/weave.ts'
import { sections, circulate, cruise } from '../../../apps/web/src/sandbox/citykit/orbits/traffic.ts'
import { halfWidth } from '../../../apps/web/src/sandbox/citykit/orbits/grade.ts'
import { orbits } from '../../../apps/web/src/sandbox/citykit/orbits/survey.ts'
import { route, departures, registration } from '../../../apps/web/src/sandbox/urban/motorways/timetable.ts'
import { offset as shoulder } from '../../../apps/web/src/sandbox/citykit/lifts/survey.ts'

const close=(a,b,tol,msg)=>assert(Math.abs(a-b)<tol,msg+' '+a+' vs '+b)
const plate=a=>[a.id,a.number]
const city={wards:[],motorways:[],gate:[0,0,0,0,1,0,0]}
const land={height:a=>Math.abs(a.z)>1850?172:0}
const streets={visible:()=>true}
const noop=()=>{}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
// Conservative envelope of the largest urban/fleet/schedule.ts stock,
// including full steering lock. No vehicle meshes or materials imported.
const extent=(p,x,z)=>3.22*Math.abs(p.dx*x+p.dz*z)+1.2*Math.abs(p.dz*x-p.dx*z)
function clearance(a,b){
  const gap=(x,z)=>Math.abs((a.x-b.x)*x+(a.z-b.z)*z)-extent(a,x,z)-extent(b,x,z)
  return Math.max(gap(a.dx,a.dz),gap(a.dz,-a.dx),gap(b.dx,b.dz),gap(b.dz,-b.dx))
}

// Interpolate inside an actual pavement triangle. Reject an extrapolated
// plane even if a car on the neighbouring interval has the same plate.
function height(a,b,p) {
  const cut=(q,w)=>({x:q.x-w*Math.sin(q.tangent),y:q.y,z:q.z+w*Math.cos(q.tangent)})
  const u=cut(a,-halfWidth),v=cut(b,halfWidth)
  for(const w of [cut(a,halfWidth),cut(b,-halfWidth)]){
    const cross=(r,s)=>(r.x-u.x)*(s.z-u.z)-(r.z-u.z)*(s.x-u.x)
    const x=cross(p,w)/cross(v,w),z=cross(v,p)/cross(v,w)
    if(x>=-1e-6&&z>=-1e-6&&x+z<=1.000001)return u.y+x*(v.y-u.y)+z*(w.y-u.y)
  }
  assert.fail('tyre point outside assigned pavement')
}

// Use real alignment, dispatch and clock code on four small surveyed
// streets. The two opposing belts have different bearings, grades,
// lift heights, headways and arrival phases. No saved atlas required.
for(const [radius,theta] of [[13800,.082],[18800,.061]])for(const side of [-1,1]){
  const c=-Math.sin(theta),s=-Math.cos(theta)
  const x=-side*radius*s,z=-side*radius*c,y=152+13*city.motorways.length
  const point=d=>[x+d*c,z-d*s]
  const start=546+city.motorways.length*16,end=607+city.motorways.length*7
  const ward=(d,level)=>city.wards.push([...point(d),113,65,level,155,c,s,0,0,0,953+city.wards.length*57])
  const left=ward(-start+108,32+side*17),right=ward(end-108,42+side*10)
  const station=(d,id,role)=>[point(d)[0],y,point(d)[1],id,role]
  city.motorways.push([station(-start,left,2),station(-395,left,1),station(395,right,1),station(end,right,2)])
}
const loops=[false,true].map(outer=>{
  const loop=alignment(city,land,outer)
  assert.equal(loop?.joints.length,2,'expected two real openings per ring')
  const spans=loop.marks.map((a,i)=>({a,b:loop.marks[(i+1)%loop.marks.length]}))
  return {...loop,spans}
})
function audit(city,loops,name){
const synthetic=name==='fixture'
const paths=city.motorways.map(road=>route(city,road))
const chunks=sections(loops)
const first=chunks.filter(q=>q.start===0)
const initial=first.map(q=>q.lanes.map(l=>l.count))
const links=interchange(paths,chunks,registration)
const gates=loops.flatMap(loop=>loop.joints)
const groups=new Map()
const missing=gates.filter(g=>{
  const lane=paths[g.road]?.lanes.find(l=>l.hand===g.hand&&l.lane===2)
  const slot=links.openings.get(g)
  if(!slot||!links.host.has(lane))return true
  if(!groups.has(lane))groups.set(lane,[])
  groups.get(lane).push(slot)
  return false
}).map(g=>[g.road,g.station,g.hand,!!paths[g.road]?.lifts])
console.log(name,'rings',loops.length,'active mouths',links.openings.size,'host lanes',links.host.size,'missing',missing)
assert.equal(missing.length,0,'unassigned opening')
assert.equal(links.openings.size,gates.length,'unique opening assignments')
assert.equal(links.host.size,groups.size,'distinct active lanes')
let sharedGap=Infinity
for(const [lane,slots] of groups){
  const order=slots.map(d=>d.first).sort((a,b)=>a-b)
  assert.deepEqual(order,slots.map((_,i)=>i),'every dispatch class assigned exactly once')
  assert(slots.every(d=>d.step===slots.length),'correct shared host period')
  if(slots.length===1)continue
  const drive=links.host.get(lane)
  // Compare consecutive dispatches along the whole road. The pair
  // travels at different speeds because their exit mouths differ.
  for(let slot=-slots.length;slot<slots.length;slot++){
    for(let t=0;t+lane.period<=lane.duration;t+=.25){
      const time=slot*lane.period-lane.phase+t
      const rear=drive(slot,time,t),front=drive(slot-1,time,t+lane.period)
      assert(rear&&front,'scheduled shared lane')
      sharedGap=Math.min(sharedGap,front.distance-rear.distance)
    }
  }
  assert(sharedGap>22,'shared approach gap '+sharedGap)
}
assert.equal(links.ring.size,2)
const road=departures(paths,streets,noop,noop,links)
const orbit=(time,eye)=>{
  const out=[]
  circulate(chunks,streets,time,eye,out,links)
  return out
}
let frames=0,events=0,minGap=Infinity,maxRollError=0,contacts=0,warped=0
let bodyGap=Infinity,noseGap=Infinity
const hands=new Set()
for(const [index,row] of first.entries()){
  const lane=row.lanes[0],rate=lane.speed/cruise
  assert(lane.count<=initial[index][0])
  assert.deepEqual(row.lanes.slice(1).map(l=>l.count),initial[index].slice(1))
  const spans=chunks.filter(q=>q.lanes===row.lanes).flatMap(q=>q.spans)
  const lap=spans.at(-1).exit
  const service=links.ring.get(lane)
  const graded=spans.filter(p=>Math.abs(p.a.y-p.b.y)>.5&&p.a.length>36)
  assert(graded.length,'expected a grade in each belt')
  for(const steep of [graded[0],graded.at(-1)]){
    const mid=(steep.entry+steep.exit)/2
    for(let slot=0;slot<9;slot++){
      const time=(mid-slot*lane.step)/rate
      const trip=service(slot,time,mid)
      if(trip.p)continue
      const {a,b,initial,entry,acceleration}=trip.span??steep
      if(Math.abs(a.y-b.y)<.05)continue
      const seconds=trip.phase-entry
      const u=seconds*(initial+seconds*acceleration*.5)/a.length
      const x=q=>q.x-lane.offset*Math.sin(q.tangent)
      const z=q=>q.z+lane.offset*Math.cos(q.tangent)
      const target={x:(1-u)*x(a)+u*x(b),z:(1-u)*z(a)+u*z(b)}
      const rows=orbit(time,a).filter(d=>d.id===trip.driver.id&&d.number===trip.driver.number&&
        Math.hypot(d.p.x-target.x,d.p.z-target.z)<.001)
      assert.equal(rows.length,1,'assigned car on grade')
      const p=rows[0].p
      close(p.y,height(a,b,p)+.014,1e-5,'graded approach')
      assert(Math.abs(p.grade)>1e-5,'pitched vehicle')
      contacts++
      if(trip.span)warped++
    }
  }
  for(const span of spans.filter(p=>p.a.opening)){
    const g=span.a.opening,path=paths[g.road]
    const outside=path.lanes.find(l=>l.hand===g.hand&&l.lane===2)
    const transfer=links.host.get(outside)
    hands.add(g.hand)
    const m=(path.intervals[g.station-1]+path.intervals[g.station])/2
    const at=(g.hand>0?m:path.length-m)-outside.berth
    const {midpoint,v}=approach(outside,at,span.initial*rate)
    const project=p=>[(p.x-g.x)*g.tx+(p.z-g.z)*g.tz,(p.z-g.z)*g.tx-(p.x-g.x)*g.tz]
    const assigned=links.openings.get(g)
    for(const relative of synthetic?[-7,2,3181]:assigned.step>1?[-4,5,3181]:[5]){
      const slot=assigned.first+relative*assigned.step
      const start=slot*outside.period-outside.phase,end=start+outside.duration,t=start+midpoint
      const entrant=registration(outside.seed,slot),leaver=transfer(slot,end,outside.duration).driver
      const n=Math.round(((span.entry+span.exit)/2-rate*t)/lane.step)
      // A car at station zero must remain the same through the lap
      // splice, including when a shift straddles that cut.
      const zero=-n*lane.step/rate,eps=1e-4
      const a=service(n+lane.count,zero-eps,lap-rate*eps)
      const b=service(n,zero+eps,rate*eps)
      assert.deepEqual(a.driver,b.driver)
      const point=spans[0].a
      const nearest=(time,driver)=>orbit(time,point)
        .filter(d=>d.id===driver.id&&d.number===driver.number)
        .sort((a,b)=>dist(a.p,point)-dist(b.p,point))[0]?.p
      const u=nearest(zero-eps,a.driver),w=nearest(zero+eps,b.driver)
      assert(u&&w&&dist(u,w)<.012&&Math.abs(u.wheel-w.wheel)<.012,'lap continuity')
      for(const entering of [false,true]){
        const expected=entering?entrant:leaver
        let prev,blinks=0
        for(let i=-47;i<=47;i++){
          const time=t+(entering?-stagger:stagger)+i/v
          const cars=[...road(time,g),...orbit(time,g)]
          const laneCars=cars.filter(({p})=>{
            const [x,h]=project(p)
            return Math.abs(x-i)<.5&&h>9.7&&h<15.3&&Math.abs(p.y-g.y)<.05
          })
          assert.equal(laneCars.length,1,'unique car inside transfer at '+i)
          const d=laneCars[0],p=d.p
          assert.deepEqual(plate(d),plate(expected),'plate handoff')
          close(p.y,g.y+.014,1e-5,'level wheels')
          close(Math.hypot(p.dx,p.dz),1,1e-7,'unit heading')
          const [x,h]=project(p)
          if(Math.abs(i)<=reach)noseGap=Math.min(noseGap,55-Math.abs(x)-extent(p,g.tx,g.tz))
          if(Math.abs(i)<=reach)close(x,i,.0001,'constant longitudinal speed')
          if(Math.abs(i)>=reach)close(h,(i>0)===entering?offset+lane.offset:shoulder,.003,'lane center')
          if((entering?-1:1)*p.signal>.75)blinks++
          if(prev){
            const error=Math.abs(p.wheel-prev.wheel-dist(p,prev))
            assert(error<.008&&p.wheel>prev.wheel,'wheel slip or reversing')
            maxRollError=Math.max(maxRollError,error)
            assert(p.dx*prev.dx+p.dz*prev.dz>.9998,'steering continuity')
          }
          for(const other of cars){
            if(other===d)continue
            if(Math.abs(other.p.y-p.y)<2.89&&dist(other.p,p)<38)
              bodyGap=Math.min(bodyGap,clearance(p,other.p))
            const [along,across]=project(other.p)
            if(across>9.5&&across<15.5&&Math.abs(along)<54&&Math.abs(other.p.y-g.y)<.05)
              minGap=Math.min(minGap,Math.abs(x-along))
          }
          prev=p
          frames++
        }
        assert(blinks>4,'direction indicator')
        // The same driver belongs to the moving deck during both
        // handovers. No second owner at the exact dispatch time.
        const sill=entering?start:end
        const side=entering?outside.hand:-outside.hand
        const [east,y,south]=side===1?path.road[0]:path.road.at(-1)
        const target={
          x:east+path.c*side*outside.berth+path.s*outside.hand*shoulder,
          z:south-path.s*side*outside.berth+path.c*outside.hand*shoulder,
          y:y+.014
        }
        for(const dt of [-eps,0,eps]){
          const rows=road(sill+dt,target).filter(({p})=>dist(p,target)<.025)
          assert.equal(rows.length,1,'shared lift instant')
          assert.deepEqual(plate(rows[0]),plate(expected),'lift handoff')
        }
      }
      events++
    }
  }
}
if(synthetic)assert.equal(hands.size,2)
assert(contacts>=4)
assert(minGap>22&&Number.isFinite(minGap),'longitudinal gap '+minGap)
assert(bodyGap>.35&&Number.isFinite(bodyGap),'overlapping vehicle envelopes '+bodyGap)
assert(noseGap>7.6,'barrier end clearance '+noseGap)
console.log(JSON.stringify({name,rings:links.ring.size,openings:links.openings.size,hosts:links.host.size,events,frames,minGap,bodyGap,noseGap,sharedGap,maxRollError,contacts,warped}))
}

audit(city,loops,'fixture')
for(const arg of process.argv.slice(2)){
  const path=arg.endsWith('.json')?arg:'.local/harbor/atlas11-'+arg+'.json'
  const payload=JSON.parse(readFileSync(path,'utf8'))
  const capital=payload.site?.capital??payload.capital
  assert(capital?.motorways?.length&&capital?.wards?.length,'missing surveyed capital in '+path)
  audit(capital,orbits(capital).loops,arg)
}
