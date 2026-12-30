import type { Scene } from '@babylonjs/core/scene'

// Moving air around the ships, shared by everything that light things hang in
// or grow in: snow, rain, dust, smoke, spray, leaves and water. Wind, exhaust
// and wakes are one velocity, so no reader needs to know what caused it.
//
// The field is a function of place, not a grid. A few uniforms describe it, a
// reader evaluates it where it needs it, and an unread field costs nothing.
// Scene axes: east, up, south in metres. The scene origin rides with the ship.

export type Triple = readonly [number, number, number]
/** One burning engine, or a cluster that acts as one. */
export type Jet = {
  /** Centre of the exit, and unit direction of the gas. */
  at: Triple
  along: Triple
  thrust_n: number
  /** Speed of the gas at the exit, and radius of a round exit of equal area. */
  speed_m_s: number
  radius_m: number
  /** Height of the solid or water surface below it. */
  ground_m: number
  /** Upward normal of the ground there. Level when left out. */
  normal?: Triple
  /** Delivered fraction, for steam and the light scattered by loose matter. */
  power?: number
}
/** A craft that drags air along and presses it down to stay up. */
export type Mover = {
  id: string
  at: Triple
  /** Velocity through the air. */
  velocity_m_s: Triple
  weight_n: number
  span_m: number
  /** Frontal area times drag coefficient. */
  drag_m2: number
}
export type AirState = {
  time_s: number
  /** Scene origin on the site chart. Keeps gusts in place while the scene moves. */
  origin_m: Triple
  /** Mean wind, and the strength of its gusts. */
  wind_m_s: Triple
  gust_m_s: number
  density_kg_m3: number
  /** Pressure of the still air. Left out, it follows from the density at 250 K. */
  pressure_pa?: number
  /** Up to four representative streams for the shared vertex field. */
  jets: readonly Jet[]
  /** Exact nozzles when close to a surface. These do not increase the vertex loop. */
  outlets?: readonly Jet[]
  movers: readonly Mover[]
}
export const jetLimit = 4
export const wakeLimit = 8
export const airUniforms = ['airWind', 'airPlace', 'airJets', 'airWake', 'airWakeFlow'] as const

type Bindable = {
  setVector4(name: string, v: { x: number; y: number; z: number; w: number }): unknown
  setArray4(name: string, v: number[]): unknown
}

// The solver reports an RMS gust speed. Each independent sine contributes
// half its squared amplitude, with less vertical motion near the ground.
export const gustScale = 1 / Math.sqrt((0.8 ** 2 + 0.45 ** 2) / 2)

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

type Mark = { time: number; at: Triple; pull: number; press: number; ahead: Triple; radius: number }

export class Airflow {
  readonly wind = { x: 0, y: 0, z: 0, w: 0 }
  readonly place = { x: 0, y: 0, z: 0, w: 0 }
  /** Scene origin on the site chart. */
  origin: Triple = [0, 0, 0]
  /** How far the mean wind has carried the eddies. */
  private readonly drift = [0, 0, 0]
  readonly jets = new Array<number>(jetLimit * 12).fill(0)
  readonly wake = new Array<number>(wakeLimit * 4).fill(0)
  readonly wakeFlow = new Array<number>(wakeLimit * 4).fill(0)
  /** Active outlets in scene axes. Near a surface each gets its own impact. */
  burning: readonly Jet[] = []
  density_kg_m3 = 0
  pressure_pa = 0
  /** Marks a craft left behind, on the site chart, oldest first. */
  private readonly marks = new Map<string, Mark[]>()
  private last = NaN

  /** Rebuild wakes and accumulated drift from the next sample. */
  restart() {
    this.last = NaN
  }

  update(s: AirState) {
    // A jump in time starts with clean air, so a seek shows the same as before.
    // The eddies ride on the sum of the wind so far, so a change of wind does
    // not move them all at once.
    const step = s.time_s - this.last,
      jump = !(step >= 0 && step < 1)
    // The ground was laid out again around another point, so old marks are elsewhere.
    const moved = Math.hypot(s.origin_m[0] - this.origin[0], s.origin_m[2] - this.origin[2]) > 2000
    this.density_kg_m3 = s.density_kg_m3
    this.pressure_pa = s.pressure_pa ?? s.density_kg_m3 * 287 * 250
    if (jump || moved || this.thin) this.marks.clear()
    for (let i = 0; i < 3; i++)
      this.drift[i] = jump ? s.wind_m_s[i] * s.time_s : this.drift[i] + s.wind_m_s[i] * step
    this.last = s.time_s
    this.origin = s.origin_m
    this.wind.x = this.thin ? 0 : s.wind_m_s[0]
    this.wind.y = this.thin ? 0 : s.wind_m_s[1]
    this.wind.z = this.thin ? 0 : s.wind_m_s[2]
    this.wind.w = s.time_s
    Object.assign(this.place, {
      x: s.origin_m[0] - this.drift[0],
      y: s.origin_m[1] - this.drift[1],
      z: s.origin_m[2] - this.drift[2],
      w: this.thin ? 0 : s.gust_m_s,
    })
    this.jets.fill(0)
    const strong = s.jets.filter(j => j.thrust_n > 0).sort((a, b) => b.thrust_n - a.thrust_n)
    if (strong.length > jetLimit) strong.length = jetLimit
    this.burning = s.outlets ?? strong
    // Without air nothing carries the gas along, so the field stays at rest.
    // `burning` and `presses` still tell what the exhaust does to the ground.
    if (!this.thin) strong.forEach((j, i) => {
      const down = -j.along[1]
      const hit = down > 0.17 ? Math.max(0.5, (j.at[1] - j.ground_m) / down) : 1e6
      this.jets.splice(
        i * 12, 12,
        ...j.at, Math.sqrt(j.thrust_n / s.density_kg_m3),
        ...j.along, j.speed_m_s,
        j.normal?.[0] ?? 0, hit, j.radius_m, j.normal?.[2] ?? 0,
      )
    })
    this.trail(s)
  }

  /** Too little air to carry dust, drops or gas along. */
  get thin() {
    return !(this.density_kg_m3 > 1e-5)
  }

  /** Free gas on the ground: how far from the foot of the axis it presses
   * harder than `pressure_pa`. It spreads as the cosine to the power of `focus`. */
  presses(j: Jet, pressure_pa: number, focus = 9) {
    const down = -j.along[1]
    if (down <= 0.17) return
    const h = Math.max(0.5, (j.at[1] - j.ground_m) / down)
    const most = (j.thrust_n * (focus + 1)) / (2 * Math.PI * h * h)
    if (most <= pressure_pa) return
    const center: Triple = [j.at[0] + j.along[0] * h, j.ground_m, j.at[2] + j.along[2] * h]
    return { center, most_pa: most, radius_m: h * Math.sqrt((most / pressure_pa) ** (2 / (focus + 4)) - 1) }
  }

  /** Where a jet strikes the ground, and how far out its wash is faster than
   * `speed_m_s` there. Undefined where it misses or is too weak. */
  scours(j: Jet, speed_m_s: number) {
    const down = -j.along[1]
    if (down <= 0.17 || this.thin) return
    const h = Math.max(0.5, (j.at[1] - j.ground_m) / down)
    const ratio = (1.32 * Math.sqrt(j.thrust_n / this.density_kg_m3)) / (h * speed_m_s)
    if (ratio < 0.266) return // even the fastest wash, at 0.3 h, is slower
    const center: Triple = [j.at[0] + j.along[0] * h, j.ground_m, j.at[2] + j.along[2] * h]
    return { center, radius_m: h * ratio ** (1 / 1.1) }
  }

  /** Air a craft has passed through keeps moving for a while. */
  private trail(s: AirState) {
    this.wake.fill(0)
    this.wakeFlow.fill(0)
    if (this.thin || !s.movers.length) return
    const spots: { near: number; at: number[]; radius: number; flow: number[]; gap: number }[] = []
    for (const m of s.movers) {
      const speed = Math.hypot(...m.velocity_m_s)
      let list = this.marks.get(m.id)
      if (!list) this.marks.set(m.id, (list = []))
      const at: Triple = [m.at[0] + s.origin_m[0], m.at[1] + s.origin_m[1], m.at[2] + s.origin_m[2]]
      const spacing = Math.max(6, speed * 0.35)
      const tail = list[list.length - 1]
      if (speed > 4 && s.density_kg_m3 > 1e-3 && (!tail || Math.hypot(at[0] - tail.at[0], at[1] - tail.at[1], at[2] - tail.at[2]) > spacing)) {
        const v = m.velocity_m_s
        list.push({
          time: s.time_s,
          at,
          ahead: [v[0] / speed, v[1] / speed, v[2] / speed],
          pull: speed * m.drag_m2,
          // Downwash of the vortex pair that carries the weight.
          press: Math.min(0.12 * speed, (2 * m.weight_n) / (Math.PI * s.density_kg_m3 * speed * m.span_m ** 2)),
          radius: m.span_m * 0.5,
        })
        if (list.length > wakeLimit) list.shift()
      }
      list.forEach((k, i) => {
        const age = s.time_s - k.time
        const radius = k.radius * Math.cbrt(1 + 1.6 * age)
        const fade = Math.exp(-age / 3.5)
        const pull = (k.pull / (Math.PI * radius * radius)) * fade
        const press = k.press * (k.radius / radius) * fade
        const x = k.at[0] + s.wind_m_s[0] * age - s.origin_m[0],
          y = k.at[1] - press * age - s.origin_m[1],
          z = k.at[2] + s.wind_m_s[2] * age - s.origin_m[2]
        const next = list![i + 1]?.at ?? at
        spots.push({
          near: Math.hypot(x, y, z),
          at: [x, y, z],
          radius,
          flow: [k.ahead[0] * pull, k.ahead[1] * pull - press, k.ahead[2] * pull],
          gap: Math.hypot(next[0] - k.at[0], next[1] - k.at[1], next[2] - k.at[2]) * 0.7,
        })
      })
    }
    spots.sort((a, b) => a.near - b.near)
    spots.slice(0, wakeLimit).forEach((w, i) => {
      this.wake.splice(i * 4, 4, w.at[0], w.at[1], w.at[2], w.radius)
      this.wakeFlow.splice(i * 4, 4, w.flow[0], w.flow[1], w.flow[2], w.gap)
    })
  }

  /** Fastest air within reach of the ground, m/s. Leaves there move this fast at most. */
  get peak() {
    let joined = 0
    for (let i = 0; i < jetLimit * 12; i += 12) {
      const force = this.jets[i + 3], h = this.jets[i + 9]
      if (force > 0 && h < 1e5) joined = Math.hypot(joined, Math.min(this.jets[i + 7], ((1.32 * force) / h) * 3.76))
    }
    let most = Math.max(joined, Math.hypot(this.wind.x, this.wind.z) + this.place.w)
    for (let i = 0; i < wakeLimit * 4; i += 4)
      if (this.wake[i + 3] > 0) most = Math.max(most, Math.hypot(this.wakeFlow[i], this.wakeFlow[i + 1], this.wakeFlow[i + 2]))
    return most
  }

  bind(m: Bindable) {
    m.setVector4('airWind', this.wind)
    m.setVector4('airPlace', this.place)
    m.setArray4('airJets', this.jets)
    m.setArray4('airWake', this.wake)
    m.setArray4('airWakeFlow', this.wakeFlow)
  }

  /** The same field on the CPU, for particles, sound, tests and choices of what
   * to draw. Plain numbers throughout, as hundreds of particles call it. */
  at(p: Triple): [number, number, number, number] {
    const { wind, place, jets, wake, wakeFlow } = this
    const { sin, exp, sqrt, max, min } = Math
    const px = p[0], py = p[1], pz = p[2]
    let vx = wind.x, vy = wind.y, vz = wind.z
    if (place.w > 0.01) {
      const qx = (px + place.x) * 0.021, qy = (py + place.y) * 0.021, qz = (pz + place.z) * 0.021
      const ax = sin(qz + 1.9 * sin(qy * 0.61)),
        ay = sin(qx * 1.7 + 2.1 + 1.9 * sin(qz * 0.61)),
        az = sin(qy * 1.3 + 4.2 + 1.9 * sin(qx * 0.61))
      const gust = place.w * gustScale
      vx += gust * (ax * 0.8 + sin(qy * 3.1 + ax * 1.3 + 1.3) * 0.45)
      vy += gust * (ay * 0.8 + sin(qz * 2.7 + ay * 1.3) * 0.45) * 0.45
      vz += gust * (az * 0.8 + sin(qx * 3.7 + az * 1.3 + 2.6) * 0.45)
    }
    for (let i = 0; i < wakeLimit * 4; i += 4) {
      const r = wake[i + 3]
      if (r <= 0) break
      const x = px - wake[i], y = py - wake[i + 1], z = pz - wake[i + 2]
      const fx = wakeFlow[i], fy = wakeFlow[i + 1], fz = wakeFlow[i + 2]
      const along = (x * fx + y * fy + z * fz) / max(0.001, sqrt(fx * fx + fy * fy + fz * fz)),
        wide = max(r, wakeFlow[i + 3]),
        a2 = along * along
      const e = (x * x + y * y + z * z - a2) / (r * r) + a2 / (wide * wide)
      if (e > 12) continue
      const k = exp(-e)
      vx += fx * k
      vy += fy * k
      vz += fz * k
    }
    // Jets that meet join their momentum.
    let bx = 0, by = 0, bz = 0
    for (let i = 0; i < jetLimit * 12; i += 12) {
      const force = jets[i + 3]
      if (force <= 0) break
      const dx = jets[i + 4], dy = jets[i + 5], dz = jets[i + 6], top = jets[i + 7], h = jets[i + 9]
      const x = px - jets[i], y = py - jets[i + 1], z = pz - jets[i + 2],
        run = x * dx + y * dy + z * dz
      let u = 0
      if (run > 0) {
        const wide = max(0.0848 * run, 0.62 * jets[i + 10])
        const xi = (max(0, x * x + y * y + z * z - run * run) / (wide * wide)) * 0.4142
        u = (min(top, (7.41 * force) / max(run, 0.01)) / ((1 + xi) * (1 + xi))) * (1 - smooth(0.72 * h, 1.02 * h, run))
      }
      let jx = dx * u, jy = dy * u, jz = dz * u
      if (h < 1e5) {
        const nx = jets[i + 8], nz = jets[i + 11], ny = sqrt(max(0.01, 1 - nx * nx - nz * nz))
        let sx = x - dx * h, sy = y - dy * h, sz = z - dz * h
        const over = sx * nx + sy * ny + sz * nz
        sx -= nx * over
        sy -= ny * over
        sz -= nz * over
        const r = max(sqrt(sx * sx + sy * sy + sz * sz), 0.001), k = max(r / h, 0.3), up = max(0, over)
        const thick = 0.098 * h * k ** 0.9
        const e = (0.693 * up * up) / (thick * thick)
        if (e < 12) {
          const peak = ((1.32 * force) / h) * k ** -1.1 * smooth(0, 0.3, r / h) * max(0.15, 1 + (1.3 * (sx * dx + sy * dy + sz * dz)) / r)
          const f = (min(top, peak) * exp(-e)) / r
          jx += sx * f
          jy += sy * f
          jz += sz * f
        }
      }
      const s = sqrt(jx * jx + jy * jy + jz * jz)
      bx += jx * s
      by += jy * s
      bz += jz * s
    }
    const s = sqrt(sqrt(bx * bx + by * by + bz * bz))
    if (s < 0.01) return [vx, vy, vz, 0]
    const c = s / (s + sqrt(vx * vx + vy * vy + vz * vz) + 0.001)
    return [vx + (bx / s - vx) * c, vy + (by / s - vy) * c, vz + (bz / s - vz) * c, s / (s + 14)]
  }
}

const fields = new WeakMap<Scene, Airflow>()
/** The air of a scene. Everyone gets the same one. */
export function airflowOf(scene: Scene) {
  let air = fields.get(scene)
  if (!air) fields.set(scene, (air = new Airflow()))
  return air
}

/** Density and pressure with height, the column the flight model uses. */
const column = [1.22, 0.414, 0.09, 0.0184, 0.004, 0.00103, 0.00031, 8.3e-5, 1.8e-5, 3.4e-6, 6e-7, 1e-7]
const warmth = [288, 224, 218, 227, 248, 268, 247, 216, 198, 190, 196, 209, 230]
export function airColumn(height_m: number, flow?: {density_kg_m3: number; temperature_k: number}) {
  // Solver telemetry wins inside the column, including an airless surface.
  // Above its top even a previously cached skin sample cannot supply air.
  if (height_m >= 120000) return { density_kg_m3: 0, pressure_pa: 0 }
  if (flow && Number.isFinite(flow.density_kg_m3) && flow.density_kg_m3 >= 0) {
    const { density_kg_m3, temperature_k } = flow
    if (!density_kg_m3) return { density_kg_m3, pressure_pa: 0 }
    if (Number.isFinite(temperature_k) && temperature_k > 0)
      return { density_kg_m3, pressure_pa: density_kg_m3 * 287 * temperature_k }
  }
  const k = clamp(height_m, 0, 120000) / 10000,
    i = Math.min(11, Math.floor(k)),
    f = k - i
  const low = column[i],
    high = column[i + 1] ?? 1e-9
  const density = Math.exp(Math.log(low) * (1 - f) + Math.log(high) * f)
  return { density_kg_m3: density, pressure_pa: density * 287 * (warmth[i] * (1 - f) + warmth[i + 1] * f) }
}
