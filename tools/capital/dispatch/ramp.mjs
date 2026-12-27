// Node 24, hosted capital fixtures. Exercise real interchange clocks and
// the same orbital sections, lift motions and visibility calls as the game.
import { readFileSync } from 'node:fs'
import { library } from '../terrace/load.mjs'
const {orbits}=await library('orbits/survey.ts')
const {sections,circulate}=await library('orbits/traffic.ts')
const {route,registration}=await library('../urban/motorways/timetable.ts')
const {interchange}=await library('orbits/interchange.ts')
const {program,ramps}=await library('../urban/fleet/ramp.ts')
const {identity,roadPose}=await library('../urban/fleet/rampRun.ts')
const {spec}=await library('../urban/fleet/schedule.ts')
const {liftSchedule}=await library('../urban/fleet/rampSeats.ts')
const {turnSpeed}=await library('mobility/rampRing.ts')
const args=process.argv.slice(2).filter(s=>s.endsWith('.json'))
const themes=(process.env.THEMES??'alpine,badlands,ice').split(',')
const visible={visible:()=>true},xy=p=>[p.x,p.y,p.z]
const fmt=a=>a.map(v=>+v.toFixed(5)).join(',')
const dist=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)
const fleet=process.env.DEPARTURES?.split(',').map(Number)??[-365,0,7,1782]
const shortest=(a,b)=>Math.hypot(a.dx-b.dx,a.dz-b.dz)
const report=(p,q)=>[dist(p,q),shortest(p,q),Math.abs(p.wheel-q.wheel),Math.abs(p.yaw-q.yaw),
  Math.abs(p.grade-q.grade),Math.abs(p.bank-q.bank)]
function separation(a,b){
  const dx=a.p.x-b.p.x,dz=a.p.z-b.p.z
  let margin=-Infinity
  const reach=(c,x,z)=>.5*(Math.abs(c.p.dx*x+c.p.dz*z)*spec[c.id][0]+
    Math.abs(c.p.dx*z-c.p.dz*x)*spec[c.id][1])
  for(const {p} of [a,b])for(const [x,z] of [[p.dx,p.dz],[p.dz,-p.dx]])
    margin=Math.max(margin,Math.abs(dx*x+dz*z)-reach(a,x,z)-reach(b,x,z))
  return margin
}
let total=0,failures=0
for(const file of args){
  const data=JSON.parse(readFileSync(file,'utf8')),city=data.capital??data
  const theme=['alpine','badlands','ice'][city.gate[6]]
  if(!themes.includes(theme))continue
  total++
  const errors=new Set(),say=(...s)=>console.log(theme,file,...s)
  const paths=city.motorways.map(r=>route(city,r)),chunks=sections(orbits(city).loops)
  const links=interchange(paths,chunks,registration)
  const plan=program(city,chunks,links)
  if(!plan){say('no prepared roads');failures++;continue}
  const {period,clear,tours,belts}=plan
  say('gates',belts.length,'period',period,'min phase',clear,'ready',plan.ready)
  for(const row of belts){
    const {clock,belt,slots}=row
    say('orbital',belt.gate.loop,'lap',clock.lap,'standard count',belt.lanes[1].count,
      'through count',slots.length*clock.groups,'slots',slots.length,'waves',clock.groups)
    if(slots.length*clock.groups<belt.lanes[1].count)errors.add('lost through density '+belt.gate.loop)
  }
  for(const t of tours)for(const [i,r] of t.rides.entries())for(const a of [r.enter,r.exit]){
    const name=[t.width,i,a.sign].join('/')
    const where=a.nodes.filter(n=>!Number.isFinite(n.y+n.grade+n.bank)).slice(0,3)
    say('turn',name,'radius/min R',fmt([a.radius,1/a.peak]),'outside',a.outside,
       'join/at/d',fmt([a.q,a.transfer?.at??NaN,a.d]),'invalid',where.map(n=>fmt([n.x,n.z])))
    if(!a.transfer||a.outside||a.peak>1/6.9)errors.add('invalid turn '+name)
    if(a.transfer&&a.transfer.at<a.straight-.001)errors.add('early conflict '+name)
  }
  if(!plan.ready){say('rejected',[...errors]);failures++;continue}
  const service=ramps(city,chunks,links)
  let frames=0,contacts=0,joints=0,stages=0,closest=Infinity,location='',cars=0
  const maximum=[0,0,0,0,0,0]
  const check=(name,p,q)=>{
    const diff=report(p,q)
    diff.forEach((v,i)=>{maximum[i]=Math.max(maximum[i],v)})
    if(!diff.every(v=>v<.0001))errors.add('jump '+name+' '+fmt(diff))
    joints++
  }
  for(const path of service.dispatch){
    const {tour,entries}=path
    for(const j of fleet){
      const driver=identity(tour,j)
      for(const [i,m] of tour.moves.entries()){
        const lane=m.lane,live=liftSchedule.get(m.plan.line)
        for(const end of [false,true])for(const u of [0,.09,.43,.71,1]){
          const at=end?lane.end:lane.origin
          const age=(end?lane.road.duration:0)+(end?1:-1)*(.91+u*lane.travel[at])
          const t=m.start+j*period+age
          const p=lane.vehicle(j,age,driver.id)
          const trays=[]
          live.lanes.find(l=>l.side===lane.side).sample(t,-200,m.plan.line.length+200,q=>trays.push(q))
          const q=trays.find(q=>q.number===at)
          if(!q||dist(p,q)>1e-5)errors.add('platen '+[tour.width,i,j,at,u])
          contacts++
        }
      }
      for(const [i,event] of entries.entries()){
        const {r}=event,{start,finish}=event.shifts(j)
        const a=tour.moves[i],b=tour.moves[i+1]
        const at=t=>event.locate(t+j*period,j,driver)
        check('street in',roadPose(a,driver,j,a.last-a.start),at(r.first))
        check('street out',roadPose(b,driver,j,b.first-b.start),at(r.last))
        for(const [turn,slip,base] of [[r.enter,start,r.phase+r.stagger],[r.exit,finish,r.phase+r.lap-r.stagger]]){
          const atGate=base+turn.q/turnSpeed+slip
          check('merge',at(atGate-.000001),at(atGate+.000001))
          const stamp=base+turn.transfer.time+slip+j*period
          for(let k=-84;k<=84;k++){
            const time=stamp+k*.1,p=event.locate(time,j,driver),all=[]
            if(!xy(p).every(Number.isFinite))errors.add('nonfinite turn '+i)
            circulate(service.through,visible,time,p,all,links)
            service.update(time,p,visible,all)
            const owned=all.filter(c=>c.number===driver.number)
            if(owned.length!==1||owned[0]?.id!==driver.id||dist(owned[0].p,p)>.0001){
              errors.add('ownership '+[tour.width,i,j,k,turn.sign,owned.length])
              continue
            }
            const owner=owned[0]
            for(const other of all){
              if(other===owner||Math.abs(other.p.y-p.y)>3.4||dist(p,other.p)>21)continue
              const gap=separation(owner,other)
              if(gap<closest){
                closest=gap
                location=[tour.width,i,j,turn.sign,k,owner.id,other.id,other.number].join('/')
              }
              if(gap<.16)errors.add('body clearance '+[tour.width,i,j,turn.sign,owner.id,other.id,other.number])
              cars++
            }
            frames++
          }
        }
      }
      for(const m of tour.moves)for(const joint of [m.first,m.last]){
        if(joint<=path.first||joint>=path.last)continue
        for(const d of [-.0001,0,.0001]){
          const found=[]
          path.sample(joint+period*j+d,(p,c)=>{if(c.number===driver.number)found.push(p)},()=>true)
          if(found.length!==1)errors.add('handoff count '+found.length)
          stages++
        }
      }
    }
  }
  say('seams',joints,'max pose, wheel and grade error',fmt(maximum),'lift contacts',contacts,
    'ownership',stages,'frames',frames,'neighbours',cars,'minimum margin',closest,location)
  for(const label of [...errors].slice(0,45))say('issue',label)
  if(errors.size)failures++
}
console.log({total,failures})
if(!total||failures&&process.env.STRICT!=='0')process.exitCode=1
