// Node 24, from the repository root. No city engine, WASM or renderer.
import assert from 'node:assert/strict'
import { alignment, offset } from '../../../apps/web/src/sandbox/citykit/orbits/alignment.ts'
import { interchange } from '../../../apps/web/src/sandbox/citykit/orbits/interchange.ts'
import { approach, reach, stagger } from '../../../apps/web/src/sandbox/citykit/orbits/weave.ts'
import { sections, circulate, cruise } from '../../../apps/web/src/sandbox/citykit/orbits/traffic.ts'
import { elevation } from '../../../apps/web/src/sandbox/citykit/orbits/grade.ts'
import { route, departures, registration } from '../../../apps/web/src/sandbox/urban/motorways/timetable.ts'
import { offset as shoulder } from '../../../apps/web/src/sandbox/citykit/lifts/survey.ts'

const close=(a,b,tol,msg)=>assert(Math.abs(a-b)<tol,msg+' '+a+' vs '+b)
const plate=a=>[a.id,a.number]
const city={wards:[],motorways:[],gate:[0,0,0,0,1,0,0]}
const land={height:a=>Math.abs(a.z)>1850?172:0}
const streets={visible:()=>true}
const noop=()=>{}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)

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
const paths=city.motorways.map(road=>route(city,road))
const chunks=sections(loops)
const first=chunks.filter(q=>q.start===0)
const initial=first.map(q=>q.lanes.map(l=>l.count))
const links=interchange(paths,chunks,registration)
assert.equal(links.host.size,4)
assert.equal(links.ring.size,2)
const road=departures(paths,streets,noop,noop,links)
const orbit=(time,eye)=>{
  const out=[]
  circulate(chunks,streets,time,eye,out,links)
  return out
}
let frames=0,events=0,minGap=Infinity,maxRollError=0
const hands=new Set()
for(const [index,row] of first.entries()){
  const lane=row.lanes[0],rate=lane.speed/cruise
  assert(lane.count<=initial[index][0])
  assert.deepEqual(row.lanes.slice(1).map(l=>l.count),initial[index].slice(1))
  const spans=chunks.filter(q=>q.lanes===row.lanes).flatMap(q=>q.spans)
  const lap=spans.at(-1).exit
  const service=links.ring.get(lane)
  const steep=spans.find(p=>Math.abs(p.a.y-p.b.y)>.5&&p.a.length>48)
  assert(steep)
  const mid=(steep.entry+steep.exit)/2
  const car=orbit(mid/rate,steep.a).find(({p})=>Math.hypot(p.x-steep.a.x,p.z-steep.a.z)<steep.a.length*.84&&Math.abs(p.grade)>1e-4)
  assert(car,'expected tyre contact on a grade')
  close(car.p.y,elevation(steep.road,car.p.x,car.p.z)+.014,1e-5,'graded approach')
  for(const span of spans.filter(p=>p.a.opening)){
    const g=span.a.opening,path=paths[g.road]
    const outside=path.lanes.find(l=>l.hand===g.hand&&l.lane===2)
    const transfer=links.host.get(outside)
    hands.add(g.hand)
    const m=(path.intervals[g.station-1]+path.intervals[g.station])/2
    const at=(g.hand>0?m:path.length-m)-outside.berth
    const {midpoint,v}=approach(outside,at,span.initial*rate)
    const project=p=>[(p.x-g.x)*g.tx+(p.z-g.z)*g.tz,(p.z-g.z)*g.tx-(p.x-g.x)*g.tz]
    for(const slot of [-7,2,3181]){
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
            return Math.abs(x-i)<.5&&h>9.7&&h<15.3
          })
          assert.equal(laneCars.length,1,'unique car inside transfer at '+i)
          const d=laneCars[0],p=d.p
          assert.deepEqual(plate(d),plate(expected),'plate handoff')
          close(p.y,g.y+.014,1e-5,'level wheels')
          close(Math.hypot(p.dx,p.dz),1,1e-7,'unit heading')
          const [x,h]=project(p)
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
            const [along,across]=project(other.p)
            if(across>9.5&&across<15.5&&Math.abs(along)<54)
              minGap=Math.min(minGap,Math.abs(x-along))
          }
          prev=p
          frames++
        }
        assert(blinks>4,'direction indicator')
        // The same driver belongs to the moving deck during both
        // handovers. No second owner at the exact dispatch time.
        const sill=entering?start:end
        const target=entering?-at:outside.run-at
        for(const dt of [-eps,0,eps]){
          const rows=road(sill+dt,g).filter(({p})=>{
            const [x,h]=project(p)
            return Math.abs(x-target)<.025&&Math.abs(h-shoulder)<.01
          })
          assert.equal(rows.length,1,'shared lift instant')
          assert.deepEqual(plate(rows[0]),plate(expected),'lift handoff')
        }
      }
      events++
    }
  }
}
assert.equal(hands.size,2)
assert(minGap>22&&Number.isFinite(minGap),'longitudinal gap '+minGap)
console.log(JSON.stringify({rings:links.ring.size,openings:links.host.size,events,frames,minGap,maxRollError}))
