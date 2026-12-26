import { clamp } from '../simulation/frames.ts'
import type { Environment } from '../simulation/worlds.ts'

// The wind displaces suspended particles at their own age. Advection of
// the texture uses the weather system's transport integral, so a gust
// cannot rephase every wisp by the whole age of the flight.
export function driftAt(e: Environment, seconds: number, sheltered: number) {
  const [u,v,w]=e.wind_m_s
  const [x,,z]=e.transport_m??[0,0,0]
  const [a,,b]=e.steady_m_s??e.wind_m_s
  const gust=clamp(seconds,0,1.1)
  const exposure=1-.83*clamp(sheltered)
  const rain=clamp((e.rain_mm_h??0)/4)
  const powder=clamp((e.snow_kg_m3??0)*1400)
  const grit=clamp((e.dust_kg_m3??0)*1200)
  return {
    x:exposure*(x+gust*(u-a)),z:exposure*(z+gust*(w-b)),
    east:exposure*clamp(u,-48,48),south:exposure*clamp(w,-48,48),
    up:exposure*clamp(v,-5,5),
    turbulence:clamp((e.turbulence_m_s??0)/4),
    loose:(1-.8*rain)*(1+.16*powder+.12*grit),
  }
}

// A moving shutter stops injecting particles when it stops. Its last
// deposit decays on the simulation clock. A seek or lane change instead
// starts from the short velocity-based reconstruction in flow().
export function shutterWake() {
  let lane = '', time = -Infinity, last = 0, rate = 0
  return function advance(id: string, seconds: number, open: number, source: number, heavy: boolean) {
    const dt=seconds-time
    const reset=lane!==id||dt<0||dt>.5||Math.abs(open-last)>.011+dt*.52
    const live=Math.max(0,source)
    if(reset) rate=live
    else if(dt>0) {
      const response=live>rate?.21:heavy?1.12:.72
      rate=live+(rate-live)*Math.exp(-dt/response)
    }
    lane=id
    time=seconds
    last=open
    return rate
  }
}
