import { dot, local, surfaceVelocity } from '../simulation/frames.ts'
import { globe } from '../simulation/body.ts'
import { runway } from '../simulation/rollout.ts'
import type { Air, Setup } from '../simulation/schema.ts'
import { worldFor, type Place, type Theme } from '../simulation/worlds.ts'

// Match the actual threshold stencils, including Copper's 17 / 35.
export function runwayEnd(theme: Theme, southbound: boolean) {
  return theme === 'badlands' ? southbound ? '17' : '35' : southbound ? '18' : '36'
}

// The runway follows a meridian. The launcher can run before the active
// body has changed to the globe. Stay inside the Frost express crossing.
function threshold(theme: Theme, place: Place, southbound: boolean, offset: number) {
  const arc = Math.atan((runway(theme).threshold+offset)/globe.radius_m)
  const lat = place[0]+Math.round((southbound?1:-1)*arc*180e6/Math.PI)
  return {place:[lat,place[1]] as Place,heading:southbound?180:0}
}

/** Line up 40 m beyond the threshold bar or approach it from 40 m out. */
export function thresholdStart(theme: Theme, place: Place, southbound: boolean) {
  return {...threshold(theme,place,southbound,-40),start:'landed' as const,height:0}
}
export function thresholdFinal(theme: Theme, place: Place, southbound: boolean) {
  return {...threshold(theme,place,southbound,40),start:'final' as const,height:16}
}
export function runwayMark(air: Air, setup: Setup) {
  if (air.rollout?.off_strip) {
    const slide=Math.hypot(air.rollout.speed_m_s,air.rollout.side_m_s)
    return slide>.5 ? 'SKIDDING · '+slide.toFixed(1)+' m/s' : 'HARD LANDING · CHECK GEAR'
  }
  const site = worldFor(setup)
  if (!air.rollout || !site?.port) return
  const southbound = dot(local(air.state.position_m).north,surfaceVelocity(air.state)) < 0
  const wheels=air.rollout, grip=wheels.grip??1
  const condition = Math.abs(wheels.side_m_s)>2 ? ' · SKID' :
    grip<.95 ? ' · GRIP '+Math.round(grip*100)+'%' : ''
  return 'RWY '+runwayEnd(site.theme,southbound)+' · '+(wheels.braking?'BRAKING':'ROLLING')+
    condition+' · '+Math.round(wheels.remaining_m)+' m left'
}
