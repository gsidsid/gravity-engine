import type { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Airborne } from '../light/flakes'
import { deposits } from '../light/matter'
import { falloutAt, hydrometeors } from '../simulation/weather'
import type { PlanetWeather } from './planet'

/** Advect the cloud and surface contributions in chart metres. Flight swaps
 * the airborne state on restart, so always use the frame's current record. */
export function createFallout(frame: { airborne: Airborne }) {
  let last = NaN
  return {
    update(weather: PlanetWeather, temperature: number, eye: Vector3, velocity: readonly number[], amount: number, clearance = eye.y) {
      const { theme, precipitation, wind_m_s: wind, seconds, transport_m: transport } = weather
      const { drift, rain, snow } = hydrometeors(theme, temperature, precipitation, wind, weather.local)
      const { falling, blown, suspended } = falloutAt(eye.y, clearance, weather.base_m, weather.top_m)
      const sky = frame.airborne
      // Snow beyond what the clouds send down was lifted from the ground.
      const lifted = Math.max(0, snow - Math.max(0, precipitation - rain))
      const sand = weather.local ? drift > lifted : theme === 'dune' || theme === 'badlands'
      sky.rain = rain * falling
      sky.snow = (snow - lifted) * falling
      sky.drift = drift * (weather.local ? suspended : blown) + lifted * blown
      sky.loose = sand ? deposits.sand : deposits.snow
      sky.amount = amount > .002 && sky.drift + sky.rain + sky.snow > .002 ? amount : 0
      sky.seconds = seconds
      eye.toArray(sky.at)
      const dt = seconds - last
      for (let i = 0; i < 3; i++) {
        sky.run[i] = dt >= 0 && dt < 1 ? sky.run[i] + wind[i] * dt : transport?.[i] ?? wind[i] * seconds
        sky.past[i] = -velocity[i]
      }
      last = seconds
    },
    restart() { last = NaN },
    dispose() { frame.airborne.amount = 0 },
  }
}
