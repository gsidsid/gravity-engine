// Replay the real island transect with the release flight worker's WASM.
// Sample the ground and air independently of pilot inputs. The path crosses
// the island, so this is a survey line and cannot double as a safe autopilot.
import { readFileSync } from 'node:fs'
import { initSync, descent } from '../src/pkg/gravity.js'
import { launchParameters } from '../src/sandbox/simulation/launch.ts'
import { globe, goTo } from '../src/sandbox/simulation/body.ts'
import { add, cross, scale } from '../src/sandbox/simulation/frames.ts'
import { directionOn, vectorOn } from '../src/sandbox/simulation/stations.ts'
import { worldFor } from '../src/sandbox/simulation/worlds.ts'

export function islandApproach(speed=120, spacing=40) {
  if (!Number.isFinite(speed) || speed<=0 || !Number.isFinite(spacing) || spacing<1) throw RangeError('Invalid survey step')
  initSync({ module: readFileSync(new URL('../src/pkg/gravity_bg.wasm', import.meta.url)) })
  const { setup } = launchParameters('?flight=ocean','kestrel')
  goTo(setup)
  const world=worldFor(setup)
  const heading=setup.heading*Math.PI/180, east=Math.sin(heading), south=-Math.cos(heading)
  const { radius_m, spin_rad_s }=globe
  const forward=vectorOn(setup.place,[east,0,south])
  const samples=[]
  for(let d=0;d<=5600;d+=spacing){
    const time_s=d/speed
    const angle=time_s*spin_rad_s,c=Math.cos(angle),s=Math.sin(angle)
    const turn=([x,y,z])=>[x*c-y*s,x*s+y*c,z]
    const nose=turn(forward)
    const up=turn(directionOn(setup.place,d*east,d*south))
    // Stay clear of the relief to read both shores at a common height.
    // At the coast sample a low approach without forcing a rain setting.
    const position_m=scale(up,radius_m+Math.max(32,Math.min(360,32+(d-940)*.4)))
    const velocity_m_s=add(cross([0,0,spin_rad_s],position_m),scale(nose,speed))
    const state={ position_m,velocity_m_s,time_s,fuel_kg:setup.fuel }
    const observation=JSON.parse(descent(JSON.stringify({world,state,dry_kg:8900,shield_kg:0,throttle:0,nose,step_s:0})))
    const e=observation.environment
    samples.push({d,time_s,offset:e.offset_m,water:e.water,ground:observation.ground_m,
      rain:e.rain_mm_h,cloud:e.cloud,wind:e.wind_m_s,clearance:Math.hypot(...position_m)-radius_m-observation.ground_m})
  }
  return {setup,world,samples}
}

if (import.meta.main) {
  for (const speed of [120,535,2140]){
    const {world,setup,samples}=islandApproach(speed)
    const changes=samples.filter((p,i)=>i&&p.water!==samples[i-1].water)
    const rain=samples.filter(p=>p.d<1200).map(p=>p.rain)
    console.log(JSON.stringify({place:world.place,heading:setup.heading,speed_m_s:speed,samples:samples.length,
      rain_mm_h:[Math.min(...rain),Math.max(...rain)],shorelines_m:changes.map(p=>p.d),
      highest_m:Math.max(...samples.map(p=>p.ground)),minimum_clearance_m:Math.min(...samples.map(p=>p.clearance))}))
  }
}
