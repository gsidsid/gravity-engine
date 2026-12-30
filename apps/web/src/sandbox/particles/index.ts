import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import type { Lamp } from '../light/lamps'
import { pipelineOf } from '../light/pipeline'
import { airflowOf, type Jet, type Triple } from './airflow'
import { createGrit } from './grit'
import { water, type Ground } from './ground'
import type { EnginePack } from '../avionics/vehicle'
import type { Delivery } from '../optics/nozzles'
import { streams } from './streams'
import { expand, mainEngine } from './nozzle'
import { Loose } from './loose'
import { createLayer } from './layer'
import { createPuffs } from './puffs'
import { createSwept } from './swept'
import { lingers, ventRange, ventsAround, ventVisibility, white, type Vent } from './vents'

// Everything the ship stirs up. `feed` runs before the ship is drawn and tells
// the shared airflow what blows. `draw` runs once the camera is set, moves the
// loose matter and draws it.

export type Surroundings = {
  /** Scene time, including time spent parked in view. */
  time_s: number
  /** The ship stands or lies still. Suspended matter keeps settling. */
  ended: boolean
  /** Scene origin on the site chart: east, up, south. */
  origin_m: Triple
  /** Instantaneous wind for relative speed, steady wind for the drifting eddies. */
  wind_m_s: Triple
  steady_m_s?: Triple
  gust_m_s?: number
  density_kg_m3: number
  pressure_pa: number
  /** Pull of the body below, 9.81 when left out. */
  gravity_m_s2?: number
  temperature_k: number
  /** Velocity over the ground, scene axes. */
  velocity_m_s: Triple
  delivery?: Delivery
  engines?: EnginePack
  throttle: number
  thrust_n: number
  /** The engines under the hull: their whole thrust, the speed of their gas,
   * and how far their vanes turn it aft and to the left. */
  lift?: { thrust_n: number; speed_m_s: number; vanes?: readonly [number, number] }
  weight_n: number
  /** The hull is breaking up in the air stream. */
  failed: boolean
  /** Close enough to a surface, and drawn. */
  near: boolean
  /** Height of the surface on the chart, and what covers it. */
  heightAt(east: number, south: number): number
  groundAt(east: number, south: number): Ground
  /** Share of warm ground that lets steam out, on worlds that have some. */
  heatAt?(east: number, south: number): number
}

/** Where a failing hull burns through, in body axes. */
const wounds: readonly Triple[] = [[-8.5, 1.1, -2.4], [2.5, 1.2, 1.2], [-3.5, -0.4, 3.4]]
const wrap = (a: number) => a * 2 * Math.PI

type Effects = ReturnType<typeof build>
const active = new WeakMap<Scene, Effects>()
/** The effects of a live flight scene, for damage and other sources of sparks and smoke. */
export const effectsOf = (scene: Scene): Effects | undefined => active.get(scene)
export function createEffects(scene: Scene, ship: TransformNode) {
  const effects = build(scene, ship)
  active.set(scene, effects)
  return effects
}

function build(scene: Scene, ship: TransformNode) {
  const air = airflowOf(scene), pipeline = pipelineOf(scene)
  const puffs = createPuffs(scene), grit = createGrit(scene), supply = new Loose()
  let seed = 20431, last = NaN, dt = 0
  let now: Surroundings | undefined, main: Jet | undefined
  const mean: [number, number, number] = [0, 0, 0]
  let unrest = 0
  const layer = createLayer(scene), swept = layer && createSwept(scene)
  let vents: Vent[] = [], sought: readonly [number, number, number, number] | undefined, full = true
  const owed = { wash: 0, grains: 0, steam: 0, wake: 0, smoke: 0, chips: 0 }
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const between = (a: number, b: number) => a + (b - a) * rand()
  const flame: Lamp = { from: new Vector3(), to: new Vector3(), color: [0, 0, 0], radius: 1.2, reach: 130 }
  const exit = new Vector3(), along = new Vector3()
  const glow = { at: new Vector3(), light: new Vector3(), from: new Vector3(), along: new Vector3(), length: 0 }

  /** Whole events due now, at `rate` per second. */
  function due(kind: keyof typeof owed, rate: number) {
    owed[kind] = Math.min(40, owed[kind] + rate * dt)
    const n = Math.floor(owed[kind])
    owed[kind] -= n
    return n
  }

  function feed(s: Surroundings) {
    now = s
    const step = s.time_s - last
    last = s.time_s
    const shifted = Math.hypot(s.origin_m[0] - air.origin[0], s.origin_m[2] - air.origin[2]) > 2000
    const jump = shifted || !(step >= 0 && step < 1.5)
    const k = jump ? 1 : 1 - Math.exp(-step / 8)
    let off = 0
    for (let i = 0; i < 3; i++) {
      off += (s.wind_m_s[i] - mean[i]) ** 2
      mean[i] = s.steady_m_s?.[i] ?? mean[i] + (s.wind_m_s[i] - mean[i]) * k
    }
    unrest += (Math.sqrt(off) - unrest) * k
    if (jump) {
      unrest = 0.15 * Math.hypot(...mean)
      for (const key of Object.keys(owed) as (keyof typeof owed)[]) owed[key] = 0
      supply.clear()
      puffs.clear()
      sought = undefined
      full = false
      grit.clear()
      layer?.clear()
    }
    // Repeated launch draws have no elapsed scene time. At liftoff the
    // clock still includes the time spent waiting on the ground.
    dt = step > 0 && !jump ? Math.min(s.ended ? 0.125 : 0.1, step) : 0
    ship.computeWorldMatrix(true)
    const flow = streams(s, ship.getWorldMatrix().m)
    main = flow.main
    const v: Triple = [s.velocity_m_s[0] - s.wind_m_s[0], s.velocity_m_s[1] - s.wind_m_s[1], s.velocity_m_s[2] - s.wind_m_s[2]]
    const q = 0.5 * s.density_kg_m3 * (v[0] ** 2 + v[2] ** 2)
    air.update({
      time_s: s.time_s,
      origin_m: s.origin_m,
      wind_m_s: [...mean],
      gust_m_s: s.gust_m_s ?? unrest,
      density_kg_m3: s.density_kg_m3,
      pressure_pa: s.pressure_pa,
      jets: flow.jets,
      outlets: flow.outlets,
      movers: s.near ? [{ id: 'ship', at: [0, 0, 0], velocity_m_s: v, weight_n: Math.min(s.weight_n, q * 90), span_m: 13, drag_m2: 9 }] : [],
    })
    lightUp(s)
  }

  function lightUp(s: Surroundings) {
    glow.light.setAll(0)
    const flicker = 1 + 0.05 * Math.sin(s.time_s * 61) + 0.04 * Math.sin(s.time_s * 97 + 1)
    if (main && s.throttle >= 0.005) {
      const k = s.throttle * flicker, thick = 1 - expand(mainEngine, s.throttle, s.pressure_pa).free
      exit.set(...main.at)
      along.set(...main.along)
      const hit = along.y < -0.17 ? Math.max(0, (exit.y - main.ground_m) / -along.y) : 1e6
      const end = Math.min(4 + 12 * s.throttle, Math.max(0, hit - 0.14))
      along.scaleToRef(Math.min(1.8, end * 0.4), flame.from).addInPlace(exit)
      along.scaleToRef(end, flame.to).addInPlace(exit)
      flame.color[0] = k * (8 + 168 * thick)
      flame.color[1] = k * (11 + 117 * thick)
      flame.color[2] = k * (17 + 211 * thick)
      pipeline?.lamps.add(flame)
      Vector3.LerpToRef(flame.from, flame.to, 0.6, glow.at)
      glow.from.copyFrom(exit)
      glow.along.copyFrom(along)
      glow.length = Math.min(38, hit)
      shine(...flame.color)
    } else pipeline?.lamps.delete(flame)

    // The individual lift and attitude lamps already light the deck. Their
    // centroid lights the dust itself and splits it around the exhaust.
    if (!s.near || !air.burning.length) return
    let force = 0, x = 0, y = 0, z = 0, u = 0, v = 0, w = 0, gap = 0
    for (const jet of air.burning) {
      if (jet.ground_m < -1e5) continue
      const f = jet.thrust_n
      force += f
      x += jet.at[0] * f; y += jet.at[1] * f; z += jet.at[2] * f
      u += jet.along[0] * f; v += jet.along[1] * f; w += jet.along[2] * f
      gap += (jet.at[1] - jet.ground_m) * f
    }
    if (!(force > 0) || (main && main.ground_m > -1e5 && main.thrust_n > force * 0.5)) return
    const level = Math.min(1, force / (s.engines?.liftN ?? 260000))
    const depth = Math.min(0.4 + 2 * Math.sqrt(level), Math.max(0, gap / force * 0.5))
    glow.from.set(x / force, y / force, z / force)
    glow.along.set(u, v, w).normalize()
    glow.along.scaleToRef(depth, glow.at).addInPlace(glow.from)
    glow.length = 2 * depth
    const k = level * flicker
    shine(k * 42, k * 64, k * 92)
  }

  function shine(red: number, green: number, blue: number) {
    // Repeated scattering makes the hot core nearly white in the cloud.
    const even = 0.3 * red + 0.59 * green + 0.11 * blue
    glow.light.set(even + 0.12 * (red - even), even + 0.12 * (green - even), even + 0.12 * (blue - even))
  }

  function liftable(g: Ground, x: number, z: number) {
    return g.dust > 0 && supply.lift(x, z, g.stock, rand() / g.dust)
  }

  /** Without air, exhaust drives dust out along the ground as a thin, fast
   * sheet, one to three degrees up. It never billows and stops with the burn. */
  function sheet(s: Surroundings, jet: Jet, below: Ground, share: number) {
    const swept = air.presses(jet, 4)
    if (!swept || below.wet || !(below.dust > 0)) return
    const [ox, , oz] = s.origin_m, [cx, , cz] = swept.center
    const reach = Math.min(swept.radius_m, 45), force = Math.min(1, Math.log10(swept.most_pa / 4) / 2.5)
    const throwOut = () => {
      const r = reach * Math.sqrt(0.01 + 0.3 * rand()), a = wrap(rand()), up = between(0.017, 0.055)
      const x = ox + cx + Math.cos(a) * r, z = oz + cz + Math.sin(a) * r
      return { x, z, y: s.heightAt(x, z), c: Math.cos(a), n: Math.sin(a), up }
    }
    for (let n = due('wash', 170 * force * share); n > 0; n--) {
      const { x, y, z, c, n: q, up } = throwOut()
      if (!Number.isFinite(y) || !liftable(below, x, z)) continue
      const v = between(24, 115) * (0.5 + 0.5 * force), size = between(2.6, 5.5)
      puffs.add({
        x, y: y + 0.25, z, vx: c * v, vy: v * up, vz: q * v,
        age: 0, life: between(0.8, 1.8), size, spread: between(1.5, 3.5),
        matter: between(1, 1.9) * size * size * force * below.thick, tone: shaded(below.tone), lift: 0, seed: rand(), floor: y - 1,
      })
    }
    for (let n = due('grains', 420 * force * share); n > 0; n--) {
      const { x, y, z, c, n: q, up } = throwOut(), v = between(25, 170)
      if (!Number.isFinite(y) || !liftable(below, x, z)) continue
      grit.add({
        x, y: y + 0.05, z, vx: c * v, vy: v * up * between(0.6, 2.2), vz: q * v,
        age: 0, life: between(0.8, 2.6), size: below.grain_m * between(0.4, 1.5) ** 2,
        drag: 0, tone: shaded(below.tone, 0.85), hot_k: 0, floor: y, bounce: 0.2,
      })
    }
  }

  function blown(s: Surroundings) {
    // Share one emission budget across all jets that actually reach a surface.
    let total = 0
    for (const jet of air.burning) if (jet.ground_m > -1e5) total += jet.thrust_n
    if (!total) return
    for (const jet of air.burning) if (jet.ground_m > -1e5) blow(s, jet, jet.thrust_n / total)
  }
  function blow(s: Surroundings, jet: Jet, share: number) {
    const h = Math.max(0.5, (jet.at[1] - jet.ground_m) / -jet.along[1])
    const [ox, oy, oz] = s.origin_m
    // The receiving surface lies under the steered plume, not the engine.
    const below = s.groundAt(ox + jet.at[0] + h * jet.along[0], oz + jet.at[2] + h * jet.along[2])
    if (below === water) return
    if (air.thin) return sheet(s, jet, below, share)
    const force = Math.sqrt(jet.thrust_n / s.density_kg_m3)
    const wash = air.scours(jet, below.lifts_m_s)
    if (wash) {
      const [cx, , cz] = wash.center
      const reach = Math.min(wash.radius_m, 62)
      // Fastest wind on the ground against the wind that lifts this bed.
      const vigour = Math.max(0, Math.min(1, ((1.32 * 3.76 * force) / h / below.lifts_m_s - 1) / 4))
      // A moving jet meets fresh ground all the time, so it throws up more, and
      // leaves it behind sooner.
      const moving = Math.min(1, Math.hypot(s.velocity_m_s[0], s.velocity_m_s[2]) / 50)
      // The advected layer carries the dust. Keep individual bodies
      // for thin air, wet spray and engines without layer support.
      if (!layer || below.wet) for (let n = due('wash', (5 + 85 * vigour) * (1 + 0.8 * moving) * share); n > 0; n--) {
        // Most is torn loose where the wash is fastest, a little further out.
        const r = reach * (0.08 + 0.72 * rand() ** 1.3), a = wrap(rand())
        const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r
        const g = s.groundAt(ox + x, oz + z)
        if (g === water || !liftable(g, ox + x, oz + z)) continue
        const y = s.heightAt(ox + x, oz + z)
        if (!Number.isFinite(y)) continue
        const [u, , w] = air.at([x, y - oy + 0.5, z])
        const size = (2 + 4.6 * rand() ** 1.6) * (0.7 + 0.5 * vigour)
        puffs.add({
          x: ox + x, y: y + size * 0.3, z: oz + z,
          vx: u * 0.55, vy: between(0.2, 1.8), vz: w * 0.55,
          age: 0, life: between(5, 9.5) * g.hangs * (1 - 0.45 * moving), size, spread: between(0.8, 1.7),
          matter: between(0.75, 1.5) * size * size * (0.45 + 0.75 * vigour) * g.thick * (1 + moving),
          tone: shaded(g.tone), lift: between(0, 1.6), seed: rand(), floor: y,
        })
      }
      for (let n = due('grains', 190 * vigour * share); n > 0; n--) {
        const r = reach * (0.05 + 0.5 * rand()), a = wrap(rand())
        const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r
        const g = s.groundAt(ox + x, oz + z), y = s.heightAt(ox + x, oz + z)
        if (!Number.isFinite(y) || g === water || !liftable(g, ox + x, oz + z)) continue
        const [u, , w] = air.at([x, y - oy + 0.3, z]), k = between(0.25, 0.8)
        grit.add({
          x: ox + x, y: y + 0.05, z: oz + z,
          vx: u * k, vy: between(0.5, 2 + 0.16 * Math.hypot(u, w)), vz: w * k,
          age: 0, life: between(0.7, 2.4), size: g.grain_m * between(0.4, 1.6) ** 2,
          drag: between(0.5, 2.2), tone: shaded(g.tone, 0.75), hot_k: 0, floor: y, bounce: g.wet ? 0 : 0.28,
        })
      }
    }
    // The exhaust is water vapour. Near cold ground it turns to white steam.
    const power = jet.power ?? Math.min(1, jet.thrust_n / 130000)
    const cold = Math.min(1, Math.max(0, (284 - s.temperature_k) / 20)) + (below.wet ? 0.5 : 0)
    if (h < 55 && !air.thin && (!layer || below.wet)) {
      for (let n = due('steam', 15 * Math.min(1.2, cold) * power * share * (1 - h / 60)); n > 0; n--) {
        const a = wrap(rand()), r = between(5, 11) + h * 0.35
        const x = jet.at[0] + jet.along[0] * h + Math.cos(a) * r, z = jet.at[2] + jet.along[2] * h + Math.sin(a) * r
        const [u, , w] = air.at([x, jet.ground_m + 1, z]), y = jet.ground_m + oy
        puffs.add({
          x: ox + x, y: y + 1, z: oz + z, vx: u * 0.6, vy: 1.5, vz: w * 0.6,
          age: 0, life: between(2.6, 5), size: between(2, 3.4), spread: between(0.9, 1.6), matter: between(6, 13) * Math.min(1, 0.25 + cold),
          tone: [0.86, 0.88, 0.9], lift: between(2.5, 5.5), seed: rand(), floor: y,
        })
      }
    }
  }

  /** Steam out of warm volcanic ground. `aged` parcels fill the columns at once. */
  function fume(s: Surroundings) {
    if (!s.heatAt || air.thin) return
    const eye = scene.activeCamera?.globalPosition
    const east = s.origin_m[0] + (eye?.x ?? 0), south = s.origin_m[2] + (eye?.z ?? 0)
    const altitude = s.origin_m[1] + (eye?.y ?? 0), span = ventRange()
    if (altitude - s.heightAt(east,south) > span + 300) return
    if (!sought || Math.hypot(east-sought[0],south-sought[1],altitude-sought[2])>45 ||
        span>sought[3]*1.12 || span<sought[3]*.88) {
      vents = ventsAround(east,south,s.heatAt,s.heightAt,altitude)
      sought = [east,south,altitude,span]
    }
    if (!vents.length) return
    const stay = lingers(s.temperature_k)
    const breathe = (v: Vent, aged: number, visibility: number) => {
      const size = between(0.5, 1.1) * (0.5 + 1.1 * v.force), life = between(7, 13) * stay, rise = 1.6 + 2.6 * v.force
      const drift = Math.max(0, aged - 0.6), wide = size + 0.42 * aged
      puffs.add({
        x: v.x + between(-0.4, 0.4) + mean[0] * drift * 0.8, y: v.y + 0.2 + rise * Math.min(aged, 2 + 0.35 * aged), z: v.z + between(-0.4, 0.4) + mean[2] * drift * 0.8,
        vx: aged ? mean[0] * 0.8 : 0, vy: aged ? rise * 0.4 : rise, vz: aged ? mean[2] * 0.8 : 0,
        age: aged, life, size: wide, spread: between(0.3, 0.55), matter: between(3.5, 7) * (0.4 + v.force) * stay * visibility,
        tone: shaded(white), lift: rise, seed: rand(), floor: v.y,
      })
    }
    // A vent breathes in slow gusts, each in its own time.
    for (const v of vents) {
      const visible = ventVisibility(v.force,Math.hypot(east-v.x,south-v.z,altitude-v.y))
      if (!visible) continue
      const gust = 0.75 + 0.5 * Math.sin(s.time_s * (0.31 + 0.2 * v.force) + v.x)
      if (rand() < dt * 2.6 * gust * (0.5 + 0.7 * v.force)) breathe(v, 0, visible)
      if (!full) for (let a = 0.4; a < 8 * stay; a += 0.42) breathe(v, a, visible)
    }
    full = true
  }

  /** A fast low pass drags spray, dust or snow up behind the ship. */
  function dragged(s: Surroundings) {
    const [vx, , vz] = s.velocity_m_s, speed = Math.hypot(vx, vz)
    if (air.thin || speed < 30) return
    const [ox, oy, oz] = s.origin_m
    const here = s.heightAt(ox, oz), clear = oy - here
    if (!(clear < 60)) return
    const force = Math.min(1.6, (speed / 95) ** 2 * Math.exp(-Math.max(0, clear - 5) / 13))
    if (force < 0.03) return
    const step = speed * dt
    for (let n = due('wake', Math.min(170, speed * 1.6)); n > 0; n--) {
      // The two vortices behind the wing tips strike the surface beside the track.
      const back = 9 + clear * 0.8 + rand() * step, side = (rand() < 0.5 ? -1 : 1) * (between(2, 7) + clear * 0.25)
      const x = (-vx * back - vz * side) / speed, z = (-vz * back + vx * side) / speed
      const g = s.groundAt(ox + x, oz + z), y = s.heightAt(ox + x, oz + z)
      if (!Number.isFinite(y) || !liftable(g, ox + x, oz + z)) continue
      const out = (between(2, 8) * Math.sign(side) * force) / speed, size = between(1.5, 3.2) * (1 + Math.min(1.4, speed / 130))
      puffs.add({
        x: ox + x, y: y + 0.4, z: oz + z,
        vx: vx * between(0.18, 0.42) - vz * out, vy: between(2, 8.5) * Math.sqrt(force), vz: vz * between(0.18, 0.42) + vx * out,
        age: 0, life: between(3, 6.5) * g.hangs, size, spread: between(0.7, 1.5), matter: between(2.6, 5) * size * size * Math.sqrt(force) * g.thick, most: 0.8,
        tone: shaded(g.tone), lift: between(1, 3), seed: rand(), floor: y,
      })
      for (let i = 0; i < 3; i++)
        grit.add({
          x: ox + x + between(-2, 2), y: y + 0.1, z: oz + z + between(-2, 2),
          vx: vx * between(0.05, 0.3) - vz * out * 1.5, vy: between(3, 12) * Math.sqrt(force), vz: vz * between(0.05, 0.3) + vx * out * 1.5,
          age: 0, life: between(0.8, 2.2), size: g.grain_m * between(0.5, 1.6) ** 2,
          drag: between(0.5, 1.8), tone: shaded(g.tone, 0.85), hot_k: 0, floor: y, bounce: g.wet ? 0 : 0.2,
        })
    }
  }

  /** Burning pieces and smoke that leave a hull in a hot, fast stream. */
  function shed(s: Surroundings) {
    const [ox, oy, oz] = s.origin_m, v = s.velocity_m_s
    // The hull burns through in a few places, and the trails start there. What
    // left during this step is strung out along the way flown in it.
    const place = (loose: number) => {
      const w = wounds[Math.floor(rand() * wounds.length)], late = rand() * dt
      const p = Vector3.TransformCoordinates(
        new Vector3(w[0] + between(-1, 1) * loose, w[1] + between(-0.2, 0.2) * loose, w[2] + between(-0.4, 0.4) * loose),
        ship.getWorldMatrix(),
      )
      return { x: ox + p.x - v[0] * late, y: oy + p.y - v[1] * late, z: oz + p.z - v[2] * late }
    }
    for (let n = due('chips', 280); n > 0; n--)
      grit.add({
        ...place(1.4),
        vx: v[0] + between(-7, 7), vy: v[1] + between(-7, 7), vz: v[2] + between(-7, 7),
        age: 0, life: between(0.3, 1.8), size: 0.008 + 0.05 * rand() ** 5,
        drag: between(0.5, 3.5), tone: [0.06, 0.055, 0.05], hot_k: between(1500, 2600), floor: -1e9, bounce: 0,
      })
    if (s.density_kg_m3 < 1e-3) return
    for (let n = due('smoke', 85); n > 0; n--) {
      const size = between(0.55, 1.15)
      puffs.add({
        ...place(0.6), vx: v[0] * 0.8, vy: v[1] * 0.8, vz: v[2] * 0.8,
        age: 0, life: between(2.4, 4.4), size, spread: between(1.1, 2), matter: between(4, 8),
        tone: shaded([0.09, 0.085, 0.08]), lift: 1.5, seed: rand(), floor: -1e9,
      })
    }
  }

  // No two bodies are quite the same colour.
  function shaded(t: Triple, k = 1): Triple {
    const f = k * between(0.88, 1.1)
    return [t[0] * f, t[1] * f, t[2] * f]
  }

  function draw(shown: boolean) {
    const s = now
    if (!s) return
    if (!dt && shown && s.near && !s.ended && !s.failed && !air.thin) layer?.prepare()
    if (dt > 0) {
      if (s.near) {
        blown(s)
        // The exhaust is water vapour, which turns white over cold ground.
        const cold = Math.min(1, Math.max(0, (284 - s.temperature_k) / 20))
        layer?.step(dt, air, air.burning.some((j) => j.ground_m > -1e5 && !!air.scours(j, 6)), cold, s.heightAt, s.groundAt)
        if (!s.ended) dragged(s)
      }
      fume(s)
      if (s.failed && !s.ended) shed(s)
      puffs.step(dt, air, s.gravity_m_s2, s.near ? s.heightAt : undefined)
      grit.step(dt, air, s.gravity_m_s2)
    } else if (s.ended && !full) {
      // Existing volcanic plumes belong in the very first parked picture.
      // Seed their columns without ageing them behind the launch panel.
      fume(s)
    }
    if (!shown) {
      puffs.hide()
      grit.hide()
      layer?.hide()
      swept?.hide()
      return
    }
    if (s.near) {
      layer?.draw(air, puffs.lighting(), glow.light.x > 0 ? glow : undefined)
      swept?.draw(layer?.marks)
    } else {
      layer?.hide()
      swept?.hide()
    }
    puffs.draw(air, glow.light.x > 0 ? glow : undefined)
    grit.draw(air, s.ended ? [0, 0, 0] : s.velocity_m_s)
  }

  function floorAt(x: number, z: number) {
    const height = now?.near ? now.heightAt(x, z) : NaN
    return Number.isFinite(height) ? height : -1e9
  }

  return {
    feed,
    draw,
    /** A jump can keep both the same timestamp and the same position. */
    restart() {
      last = NaN
      seed = 20431
      air.restart()
    },
    /** For damage: hot chips from a point in scene axes. */
    sparks(at: Triple, velocity: Triple, count: number, { spread = 9, hot_k = 2300, size_m = 0.012 } = {}) {
      const [ox, oy, oz] = air.origin
      for (let i = 0; i < count; i++)
        grit.add({
          x: at[0] + ox, y: at[1] + oy, z: at[2] + oz,
          vx: velocity[0] + between(-spread, spread), vy: velocity[1] + between(-spread, spread), vz: velocity[2] + between(-spread, spread),
          age: 0, life: between(0.3, 1.6), size: size_m * between(0.5, 1.5), drag: between(0.3, 1.5),
          tone: [0.1, 0.09, 0.08], hot_k: hot_k * between(0.75, 1.1),
          floor: floorAt(at[0] + ox, at[2] + oz), bounce: 0.35,
        })
    },
    /** For damage: one body of smoke or steam from a point in scene axes. */
    smoke(at: Triple, velocity: Triple, { size_m = 0.6, tone = [0.09, 0.085, 0.08] as Triple, matter = 3, life_s = 5, lift = 2.5 } = {}) {
      const [ox, oy, oz] = air.origin, x = at[0] + ox, z = at[2] + oz
      puffs.add({
        x, y: at[1] + oy, z, vx: velocity[0], vy: velocity[1], vz: velocity[2],
        age: 0, life: life_s * between(0.7, 1.3), size: size_m * between(0.7, 1.3), spread: between(0.4, 0.9), matter,
        tone: shaded(tone), lift, seed: rand(), floor: floorAt(x, z),
      })
    },
    /** What is in the air now. Read only. */
    loose: { puffs: puffs.live, grains: grit.live },
    dispose() {
      active.delete(scene)
      pipeline?.lamps.delete(flame)
      swept?.dispose()
      layer?.dispose()
      puffs.dispose()
      grit.dispose()
    },
  }
}
export { lay } from './ground'
