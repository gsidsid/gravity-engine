// Hosted Node 24. Check every component of the actual saloons, work
// cabs, door rails, service steps, rack mounts and payloads
// against the inner face of the wing and the full swept wheel envelope.
import assert from 'node:assert/strict'
import { Works, library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
const { vehicle }=await library('../urban/fleet/schedule.ts')
const { salon }=await library('mobility/motor/salon.ts')
const { chariotFrame }=await library('mobility/motor/chariot.ts')
const { tramFrame }=await library('mobility/motor/tram.ts')
const { estateFrame }=await library('mobility/motor/estate.ts')
const { hireValance,estateRig,shuttleTrack }=await library('mobility/motor/equipment.ts')
const { driver }=await library('mobility/heavy/cab.ts')
const { gauge }=await library('mobility/heavy/chassis.ts')
const { fifthSupports,reeferSteps,sweepService }=await library('mobility/heavy/service.ts')
const { steerLock }=await library('../motorpool/chassis.ts')
const { fleet }=await library('../urban/fleet.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const mm=x=>Math.round(x*1000)
let count=0,problems=0
for(const theme of themes)for(const detail of [1,2])for (const [model,frame] of [
  [0,chariotFrame],[3,tramFrame],[4,estateFrame],[1,null],[2,null],[5,null]
]){
  const car=new Works(),g=new Works(),record=capture(g)
  const b=vehicle(g,theme,model,detail), { r,track,halfTyre,axles }=b
  const wall=track-halfTyre-.53*r
  const arch=frame?.arch??gauge(b).arch
  if(frame){
    salon(b)
    if(model===0)hireValance(b)
    else if(model===3)shuttleTrack(b)
    else estateRig(b)
  }else{
    driver(b)
    if(model===1)sweepService(b)
    else if(model===2)fifthSupports(b)
    else for(const s of [-1,1])reeferSteps(b,s)
  }
  const parts=record()
  assert.ok(parts.length>=12)
  fleet(car,theme,model,detail)
  const name=[theme,model,detail].join('/')
  let minArch=Infinity, minWheel=Infinity
  for(const z of axles)for(const s of [-1,1]){
    const p=car.g.pos
    const groups=car.uniforms.filter(([i,,v,u])=>s*p[3*i]>0&&Math.abs(v+32+z)<1e-6&&Math.abs(u-r*.25)<1e-6)
    assert.equal(groups.length,1)
    const [first,end]=groups[0]
    let reach=0,radius=0
    for(let i=first;i<end;i++){
      const dx=Math.abs(s*p[i*3]-track)
      const spin=Math.hypot(p[i*3+1]-r,p[i*3+2]-z)
      const stop=Math.min(steerLock, Math.atan2(spin,dx))
      reach=Math.max(reach,dx*Math.cos(stop)+spin*Math.sin(stop))
      radius=Math.max(radius,Math.hypot(spin,dx))
    }
    for(const {low,high,method} of parts){
      const x=s<0?-low[0]:high[0]
      // Use nearest point of each part's AABB, including interior
      // crossings which a vertex-only fit misses on large floor plates.
      const dz=Math.max(0,low[2]-z,z-high[2]),dy=Math.max(0,low[1]-r,r-high[1])
      const onSide=Math.hypot(dz,dy)
      const archGap=Math.max(wall-x,onSide-arch)
      const wheelGap=Math.max(track-reach-x,onSide-radius)
      minArch=Math.min(minArch,archGap)
      minWheel=Math.min(minWheel,wheelGap)
      if(archGap<.005 || wheelGap<.01){
        console.log(name,'seat interference',method,low,high,s,z,mm(archGap),mm(wheelGap))
        problems++
      }
    }
  }
  console.log(name,'parts',parts.length,'min mm behind arch',mm(minArch),'min mm to steering',mm(minWheel))
  count++
}
console.log('seat fits',count,'problems',problems)
if(problems)process.exitCode=1
