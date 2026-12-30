import type { Scene } from '@babylonjs/core/scene'
import type { Deposit } from './matter'
import { scarLimit } from './wash.ts'

// Snow and dust that plants catch, and lose again to wind, warmth and engine
// wash. Plants have no place in the snow sheets: each one asks here how much
// it carries and how that looks. Same rules for any deposit.

/** Water held by a full crown, mm (Hedstrom and Pomeroy 1998 find 4 to 8 for
 * spruce and pine), and snow that has to fall to fill it to 63 percent. */
const fill_mm = 6
/** Unloading rates of Roesch et al. 2001: per second and m/s of wind, and per
 * second and kelvin above -3 degrees C. */
const byWind = 1 / 1.56e5,
  byWarmth = 1 / 1.87e5

export type Exposure = {
  time_s: number
  /** Fall of the deposit as water, mm per hour, and what lies on open ground, metres. */
  fall_mm_h: number
  depth_m: number
  wind_m_s: number
  temperature_k: number
}
type Bindable = {
  setVector4(name: string, v: { x: number; y: number; z: number; w: number }): unknown
  setArray4(name: string, v: number[]): unknown
}
export const canopyUniforms = ['laden', 'ladenPlace', 'ladenTone', 'ladenScars'] as const

export class Canopy {
  /** Load of an open crown, 0 to 1, hoar on needles, how gusty it has been,
   * and the depth on open ground, metres. */
  readonly laden = { x: 0, y: 0, z: 0, w: 0 }
  readonly place = { x: 0, y: 0, z: 0, w: 0 }
  readonly tone = { x: 0.86, y: 0.885, z: 0.92, w: 0.82 }
  readonly scars = new Array<number>(scarLimit * 4).fill(0)
  private last = NaN
  private lay = 0
  private counted = 0

  /** Rebuild the first load from the destination's weather, even when a
   * checkpoint or stand change reuses the same timestamp. */
  restart() {
    this.last = NaN
    this.lay = this.counted = 0
    this.laden.x = this.laden.y = this.laden.z = this.laden.w = 0
    this.scars.fill(0)
  }

  update(e: Exposure, matter: Deposit, hoar: number) {
    const dt = e.time_s - this.last
    this.last = e.time_s
    const melts = Number.isFinite(matter.melts) ? Math.max(0, e.temperature_k - matter.melts + 3) * byWarmth : 0
    // Above the melting point a load is gone within the hour.
    const thaw = e.temperature_k > matter.melts ? (e.temperature_k - matter.melts) / 3600 : 0
    // Strong wind lifts it at once, beyond the slow loss of a breeze.
    const strip = Math.max(0, e.wind_m_s - 12) ** 2 * 4e-5
    const loss = e.wind_m_s * byWind + melts + thaw + strip
    const gain = e.fall_mm_h / 3600 / fill_mm
    // Snow that came to lie beyond what was seen falling fell in between. The
    // depth is told in steps, so what fell counts until the next one, in mm.
    if (dt >= 0 && dt < 5) this.counted = Math.min(3, this.counted + (dt * e.fall_mm_h) / 3600)
    const more = Math.max(0, e.depth_m - this.lay) * 100,
      missed = Math.max(0, more - this.counted)
    this.counted = Math.max(0, this.counted - more)
    // What melts on the ground melts on a plant too, and there the air reaches
    // it from all sides.
    const left = Number.isFinite(matter.melts) && e.depth_m < this.lay ? (e.depth_m / this.lay) ** 1.5 : 1
    this.lay = e.depth_m
    let load = this.laden.x * left
    if (dt >= 0 && dt < 5) {
      // Exact for a steady hour, so the frame rate does not matter.
      const rate = gain + loss
      if (rate > 0) load = gain / rate + (load - gain / rate) * Math.exp(-rate * dt)
      load += (1 - load) * (1 - Math.exp(-missed / fill_mm))
    } else {
      // No past is known: snow of this depth fell, and the wind of now blew for
      // some hours since.
      load = (1 - Math.exp((-e.depth_m * 100) / fill_mm)) * Math.exp(-loss * 1.5e4)
      if (gain > 0) load = Math.max(load, gain / (gain + loss))
    }
    if (!(e.depth_m > 0 || gain > 0 || load > 0.002)) load = 0
    this.laden.x = Math.min(1, Math.max(0, load))
    this.laden.y = hoar
    this.laden.z = Math.min(1, e.wind_m_s / 20)
    this.laden.w = e.depth_m
    Object.assign(this.tone, { x: matter.fresh[0], y: matter.fresh[1], z: matter.fresh[2], w: matter.rough })
  }
  /** `origin` is the scene origin on the site. Scars come in site axes. */
  settle(origin: { x: number; y: number; z: number }, scars: readonly number[]) {
    Object.assign(this.place, { x: origin.x, y: origin.y, z: origin.z })
    scars.forEach((v, i) => (this.scars[i] = v))
  }
  bind(m: Bindable) {
    m.setVector4('laden', this.laden)
    m.setVector4('ladenPlace', this.place)
    m.setVector4('ladenTone', this.tone)
    m.setArray4('ladenScars', this.scars)
  }
}

const canopies = new WeakMap<Scene, Canopy>()
/** What the plants of a scene carry. Everyone gets the same one. */
export function canopyOf(scene: Scene) {
  let c = canopies.get(scene)
  if (!c) canopies.set(scene, (c = new Canopy()))
  return c
}
