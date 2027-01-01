import type { EnginePack } from '../avionics/vehicle.ts'
import { vehicles } from '../avionics/vehicle.ts'
import { drives } from '../thrusters/layout.ts'
import { burning, type Delivery } from '../optics/nozzles.ts'
import { jetLimit, type Jet, type Triple } from './airflow.ts'
import { liftNozzles, liftRadius } from './nozzles.ts'
import type { LiftBalance } from '../undercarriage/layout.ts'

export type LiftFlow = {
  thrust_n: number
  speed_m_s: number
  vanes?: readonly [number, number]
  balance?: LiftBalance
}

type Input = {
  delivery?: Delivery
  engines?: EnginePack
  origin_m: Triple
  near: boolean
  throttle: number
  thrust_n: number
  lift?: LiftFlow
  heightAt(east: number, south: number): number
}

/** The nozzle axes and footprint belong to the same delivered state as the
 * visible exhaust. Keep every footprint for dust, snow and water. The field
 * sampled by every leaf and flake uses a smaller set of equivalent sources. */
export function streams(s: Input, m: ArrayLike<number>) {
  const [ox, oy, oz] = s.origin_m
  const pack = s.engines ?? vehicles.lander.engines
  function jet(
    from: readonly number[],
    axis: Triple,
    thrust_n: number,
    speed_m_s: number,
    radius_m: number,
    power: number,
    representative = false,
  ): Jet {
    const project = (v: readonly number[], i: number) => v[0] * m[i] + v[1] * m[i + 4] + v[2] * m[i + 8]
    const at: Triple = [project(from, 0) + m[12], project(from, 1) + m[13], project(from, 2) + m[14]]
    const dx = project(axis, 0),
      dy = project(axis, 1),
      dz = project(axis, 2)
    const length = Math.hypot(dx, dy, dz)
    const along: Triple = length > 1e-8 ? [dx / length, dy / length, dz / length] : axis
    let ground = -1e6,
      normal: Triple | undefined
    if (s.near && along[1] < -0.17) {
      // Iterate the intersection on the real survey, including tilted vanes.
      const x = ox + at[0],
        z = oz + at[2]
      let height = s.heightAt(x, z) - oy
      for (let i = 0; i < 2 && along[1] > -0.999999 && Number.isFinite(height); i++) {
        const t = Math.max(0, (at[1] - height) / -along[1])
        const next = s.heightAt(x + t * along[0], z + t * along[2]) - oy
        if (next === height) break
        height = next
      }
      if (Number.isFinite(height)) {
        ground = height
        if (representative) {
          const t = Math.max(0, (at[1] - ground) / -along[1])
          const e = x + t * along[0],
            q = z + t * along[2]
          const de = (s.heightAt(e + 5, q) - s.heightAt(e - 5, q)) / 10
          const ds = (s.heightAt(e, q + 5) - s.heightAt(e, q - 5)) / 10
          const norm = Math.hypot(de, 1, ds)
          if (Number.isFinite(norm)) normal = [-de / norm, 1 / norm, -ds / norm]
        }
      }
    }
    return { at, along, thrust_n, speed_m_s, radius_m, ground_m: ground, normal, power }
  }
  const jets: Jet[] = []
  let main: Jet | undefined
  if (s.throttle > .001 && s.thrust_n > 0) {
    if (s.delivery?.outlets) {
      // Preserve both the momentum and the moment of an asymmetric
      // exhaust bank in the reduced airflow field sampled by plants.
      let sum = 0, area = 0, x = 0, z = 0
      drives.forEach(([at,r],i) => {
        const weight = (s.delivery!.outlets!.main[i] ?? 0)*r*r
        if (weight<=0) return
        area += r*r
        sum += weight
        x += weight*at[0]
        z += weight*at[2]
      })
      if (sum>0) main = jet([x/sum,0,z/sum],[-1,0,0],s.thrust_n,pack.mainExhaust,Math.sqrt(area),sum/area,true)
    } else main = jet([-12, 0, 0], [-1, 0, 0], s.thrust_n, pack.mainExhaust, 1.57, s.throttle, true)
  }
  if (main) jets.push(main)
  const lift = s.lift
  const balance = s.delivery?.balance ?? lift?.balance
  if (lift && lift.thrust_n > 0)
    for (const { at, along, share, factor } of liftNozzles(lift.vanes ?? s.delivery?.vanes, balance)) {
      if (share <= 0) continue
      jets.push(
        jet(
          at,
          along,
          lift.thrust_n * share,
          lift.speed_m_s,
          liftRadius,
          (lift.thrust_n / pack.liftN) * factor,
          true,
        ),
      )
    }

  if (!s.near || !s.delivery) return { jets, main }
  const outlets: Jet[] = [],
    controls: Jet[] = []
  const state = balance && !s.delivery.balance ? { ...s.delivery, balance } : s.delivery
  burning(state, (kind, at, axis, power, radius, share) => {
    if (power <= 0.001 && (kind !== 'lift' || !balance)) return
    // The per-nozzle share is a fraction of *rated* force. Convert
    // delivered collective to this motor's load exactly once.
    const force = kind === 'drive' ? (state.outlets ? pack.mainN*power : s.thrust_n)
      : kind === 'lift' ? (lift?.thrust_n ?? 0) * (balance ? power / state.lift : 1)
      : pack.mainN * power
    if (!(force > 0)) return
    const speed =
      kind === 'drive' ? pack.mainExhaust : kind === 'lift' ? pack.liftExhaust : pack.trimExhaust
    const source = jet(at, axis, force * share, speed, radius, power)
    outlets.push(source)
    if (kind === 'jet' && source.ground_m > -1e5) controls.push(source)
  })
  // Translation is a force through the centre, without a visible extra bell.
  const [a, b, c] = s.delivery.trim,
    trim = Math.hypot(a, b, c)
  if (trim > 0.001) {
    const level = Math.min(1, trim)
    const source = jet(
      [0, 0, 0],
      [-a / trim, -b / trim, -c / trim],
      pack.trimN * level,
      pack.trimExhaust,
      0.38,
      level,
    )
    outlets.push(source)
    if (source.ground_m > -1e5) controls.push(source)
  }
  controls.sort((a, b) => b.thrust_n - a.thrust_n)
  for (const control of controls) {
    if (jets.length >= jetLimit) break
    jets.push(control)
  }
  return { jets, main, outlets }
}
