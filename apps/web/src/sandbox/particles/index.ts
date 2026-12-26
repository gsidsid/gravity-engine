import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import type { Lamp } from '../light/lamps'
import { pipelineOf } from '../light/pipeline'
import { airflowOf, type Jet, type Triple } from './airflow'
import { createGrit } from './grit'
import { water, type Ground } from './ground'
import { liftNozzles, liftRadius } from './nozzles'
import { expand, mainEngine } from './nozzle'
import { Loose } from './loose'
import { createPuffs, puffLimit } from './puffs'
import { createSwept } from './swept'

// Everything the ship stirs up. `feed` runs before the ship is drawn and tells
// the shared airflow what blows. `draw` runs once the camera is set, moves the
// loose matter and draws it.

export type Surroundings = {
  /** Clock of the simulation, and real seconds since the last frame. */
  time_s: number
  dt_s: number
  /** The ship stands or lies still, so its clock has stopped for good. */
  ended: boolean
  /** Scene origin on the site chart: east, up, south. */
  origin_m: Triple
  /** Wind at the ship. Its gusts are taken out here, as the field adds its own. */
  wind_m_s: Triple
  gust_m_s?: number
  density_kg_m3: number
  pressure_pa: number
  /** Pull of the body below, 9.81 when left out. */
  gravity_m_s2?: number
  temperature_k: number
  /** Velocity over the ground, scene axes. */
  velocity_m_s: Triple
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
}

const exits = { x: -12, radius: 1.57 }
/** Where a failing hull burns through, in body axes. */
const wounds: readonly Triple[] = [[-8.5, 1.1, -2.4], [2.5, 1.2, 1.2], [-3.5, -0.4, 3.4]]
const wrap = (a: number) => a * 2 * Math.PI

type Effects = ReturnType<typeof build>
const active = new WeakMap<Scene, Effects>()
/** The effects of a scene, for damage and other sources of sparks and smoke.
 * Undefined in the old look, which has none. */
export const effectsOf = (scene: Scene): Effects | undefined => active.get(scene)
export function createEffects(scene: Scene, ship: TransformNode) {
  const effects = build(scene, ship)
  active.set(scene, effects)
  return effects
}

function build(scene: Scene, ship: TransformNode) {
  const air = airflowOf(scene), pipeline = pipelineOf(scene)
  const puffs = createPuffs(scene), grit = createGrit(scene)
  let seed = 20431, last = NaN, clock = 0, dt = 0
  let now: Surroundings | undefined, main: Jet | undefined
  const mean: [number, number, number] = [0, 0, 0]
  let unrest = 0
  const loose = new Loose(), swept = createSwept(scene, loose)
  const owed = { wash: 0, grains: 0, steam: 0, wake: 0, smoke: 0, chips: 0 }
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const between = (a: number, b: number) => a + (b - a) * rand()
  const flame: Lamp = { from: new Vector3(), to: new Vector3(), color: [0, 0, 0], radius: 1.2, reach: 130 }
  const exit = new Vector3(), along = new Vector3()
  // The lift engines burn in a row under the belly and shine as one long lamp.
  const under: Lamp = { from: new Vector3(), to: new Vector3(), color: [0, 0, 0], radius: 1, reach: 70 }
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
    const jump = !(step >= 0 && step < 1.5)
    const k = jump ? 1 : 1 - Math.exp(-step / 8)
    let off = 0
    for (let i = 0; i < 3; i++) {
      off += (s.wind_m_s[i] - mean[i]) ** 2
      mean[i] += (s.wind_m_s[i] - mean[i]) * k
    }
    unrest += (Math.sqrt(off) - unrest) * k
    if (jump) {
      unrest = 0.15 * Math.hypot(...mean)
      puffs.clear()
      grit.clear()
      loose.clear()
      clock = s.time_s
    }
    // Contact stops the clock of the flight. What hangs in the air still settles.
    dt = step > 0 && !jump ? Math.min(0.1, step) : s.ended ? s.dt_s : 0
    clock = s.ended ? clock + dt : s.time_s
    ship.computeWorldMatrix(true)
    Vector3.TransformCoordinatesFromFloatsToRef(exits.x, 0, 0, ship.getWorldMatrix(), exit)
    Vector3.TransformNormalFromFloatsToRef(-1, 0, 0, ship.getWorldMatrix(), along)
    along.normalize()
    const [ox, oy, oz] = s.origin_m
    // Follow the gas down to the surface, so a slope is met where it is.
    const jet = (from: Vector3, way: Vector3, thrust_n: number, speed_m_s: number, radius_m: number): Jet => {
      let ground = -1e6, normal: Triple | undefined
      if (s.near && way.y < -0.17) {
        ground = s.heightAt(ox, oz) - oy
        for (let i = 0; i < 2; i++) {
          const far = Math.max(0, (from.y - ground) / -way.y)
          const h = s.heightAt(ox + from.x + way.x * far, oz + from.z + way.z * far) - oy
          if (Number.isFinite(h)) ground = h
        }
        if (!Number.isFinite(ground)) ground = -1e6
        else {
          // The lie of the land over the width of the jet's foot.
          const far = Math.max(0, (from.y - ground) / -way.y), x = ox + from.x + way.x * far, z = oz + from.z + way.z * far
          const e = (s.heightAt(x + 5, z) - s.heightAt(x - 5, z)) / 10, q = (s.heightAt(x, z + 5) - s.heightAt(x, z - 5)) / 10
          const long = Math.hypot(e, 1, q)
          if (Number.isFinite(long)) normal = [-e / long, 1 / long, -q / long]
        }
      }
      return { at: [from.x, from.y, from.z], along: [way.x, way.y, way.z], thrust_n, speed_m_s, radius_m, ground_m: ground, normal }
    }
    const jets: Jet[] = []
    main = s.throttle > 0.001 && s.thrust_n > 0 ? jet(exit, along, s.thrust_n, 4511, exits.radius) : undefined
    if (main) jets.push(main)
    if (s.lift && s.lift.thrust_n > 0) {
      const body = ship.getWorldMatrix()
      for (const { at, along: way, share } of liftNozzles(s.lift.vanes))
        jets.push(jet(
          Vector3.TransformCoordinates(Vector3.FromArray(at), body),
          Vector3.TransformNormal(Vector3.FromArray(way), body).normalize(),
          s.lift.thrust_n * share, s.lift.speed_m_s, liftRadius,
        ))
    }
    const v: Triple = [s.velocity_m_s[0] - s.wind_m_s[0], s.velocity_m_s[1], s.velocity_m_s[2] - s.wind_m_s[2]]
    const q = 0.5 * s.density_kg_m3 * (v[0] ** 2 + v[2] ** 2)
    air.update({
      time_s: clock,
      origin_m: s.origin_m,
      wind_m_s: [...mean],
      gust_m_s: s.gust_m_s ?? unrest,
      density_kg_m3: s.density_kg_m3,
      pressure_pa: s.pressure_pa,
      jets,
      movers: s.near ? [{ id: 'ship', at: [0, 0, 0], velocity_m_s: v, weight_n: Math.min(s.weight_n, q * 90), span_m: 13, drag_m2: 9 }] : [],
    })
    lightUp(s)
  }

  function lightUp(s: Surroundings) {
    glow.light.setAll(0)
    lightBelly(s)
    if (s.throttle < 0.005) {
      pipeline?.lamps.delete(flame)
      return
    }
    const g = expand(mainEngine, s.throttle, s.pressure_pa)
    const flicker = 1 + 0.05 * Math.sin(clock * 61) + 0.04 * Math.sin(clock * 97 + 1)
    const k = s.throttle * flicker
    const thick = 1 - g.free
    flame.from.copyFrom(exit).addInPlace(along.scale(1.8))
    const hit = main && along.y < -0.17 ? Math.max(0.5, (exit.y - main.ground_m) / -along.y) : 1e6
    along.scaleToRef(Math.min(4 + 12 * s.throttle, Math.max(0.8, hit - 0.4)), flame.to).addInPlace(exit)
    flame.color[0] = k * (8 + 168 * thick)
    flame.color[1] = k * (11 + 117 * thick)
    flame.color[2] = k * (17 + 211 * thick)
    pipeline?.lamps.add(flame)
    shine(flame, Vector3.Lerp(flame.from, flame.to, 0.6), exit, along, Math.min(38, hit))
  }

  function lightBelly(s: Surroundings) {
    const jets = air.burning.filter((j) => j !== main), power = Math.min(1, (s.lift?.thrust_n ?? 0) / 260000)
    if (!jets.length || power < 0.01) return void pipeline?.lamps.delete(under)
    const fore = jets[0], aft = jets[jets.length - 1]
    // The gas shines for a few metres, less far when the ground is closer.
    const deep = Math.min(0.4 + 2 * Math.sqrt(power), Math.max(0.3, 0.5 * (fore.at[1] - fore.ground_m)))
    for (const [end, { at, along: way }] of [[under.from, fore], [under.to, aft]] as const)
      end.set(at[0] + way[0] * deep, at[1] + way[1] * deep, at[2] + way[2] * deep)
    const k = power * (1 + 0.05 * Math.sin(clock * 67) + 0.04 * Math.sin(clock * 103 + 1))
    under.color = [k * 42, k * 64, k * 92]
    pipeline?.lamps.add(under)
    const middle = Vector3.Center(under.from, under.to), way = Vector3.FromArray(fore.along)
    shine(under, middle, middle.subtract(way.scale(deep)), way, 2 * deep)
  }

  /** The brighter engine lights the dust, and parts it into before and behind. */
  function shine(lamp: Lamp, at: Vector3, from: Vector3, way: Vector3, length: number) {
    // Dust scatters the light many times over, and the hot core is nearly white.
    const [red, green, blue] = lamp.color, even = 0.3 * red + 0.59 * green + 0.11 * blue
    if (even <= glow.light.y) return
    glow.light.set(even + 0.12 * (red - even), even + 0.12 * (green - even), even + 0.12 * (blue - even))
    glow.at.copyFrom(at)
    glow.from.copyFrom(from)
    glow.along.copyFrom(way)
    glow.length = length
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
      if (!Number.isFinite(y)) continue
      const v = between(24, 115) * (0.5 + 0.5 * force), size = between(2.6, 5.5)
      puffs.add({
        x, y: y + 0.25, z, vx: c * v, vy: v * up, vz: q * v,
        age: 0, life: between(0.8, 1.8), size, spread: between(1.5, 3.5),
        matter: between(1, 1.9) * size * size * force * below.thick, tone: shaded(below.tone), lift: 0, seed: rand(), floor: y - 1,
      })
    }
    for (let n = due('grains', 420 * force * share); n > 0; n--) {
      const { x, y, z, c, n: q, up } = throwOut(), v = between(25, 170)
      if (!Number.isFinite(y)) continue
      grit.add({
        x, y: y + 0.05, z, vx: c * v, vy: v * up * between(0.6, 2.2), vz: q * v,
        age: 0, life: between(0.8, 2.6), size: below.grain_m * between(0.4, 1.5) ** 2,
        drag: 0, tone: shaded(below.tone, 0.85), hot_k: 0, floor: y, bounce: 0.2,
      })
    }
  }

  function blown(s: Surroundings) {
    // Several jets share the bodies of dust that one would raise.
    const all = air.burning.reduce((sum, j) => sum + j.thrust_n, 0)
    air.burning.forEach((jet, i) => blow(s, jet, i, jet.thrust_n / all))
  }
  function blow(s: Surroundings, jet: Jet, index: number, share: number) {
    if (jet.ground_m < -1e5) return
    const force = air.jets[index * 12 + 3], h = air.jets[index * 12 + 9]
    const [ox, oy, oz] = s.origin_m
    const below = s.groundAt(ox + jet.at[0], oz + jet.at[2])
    // The ocean already scatters the full set of nozzle impacts and
    // retains their foam and spray as the motor winds down.
    if (below === water) return
    if (air.thin) return sheet(s, jet, below, share)
    const wash = air.scours(jet, below.lifts_m_s)
    if (wash) {
      const [cx, , cz] = wash.center
      const reach = Math.min(wash.radius_m, 62)
      // Fastest wind on the ground against the wind that lifts this bed.
      const vigour = Math.min(1, ((3.76 * force) / h / below.lifts_m_s - 1) / 4)
      // A moving jet meets fresh ground all the time, so it throws up more, and
      // leaves it behind sooner.
      const moving = Math.min(1, Math.hypot(s.velocity_m_s[0], s.velocity_m_s[2]) / 50)
      // Leave room in the air for what comes next.
      const room = Math.min(1, 3 * (1 - puffs.live.length / puffLimit))
      for (let n = due('wash', (8 + 122 * vigour) * (1 + 0.8 * moving) * share * room); n > 0; n--) {
        // Most is torn loose close to the foot of the jet, where the wash is
        // fastest, as long as something lies there.
        const r = Math.min(0.2 * h, 0.3 * reach) + 0.75 * reach * rand() ** 1.7, a = wrap(rand())
        const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r
        const g = s.groundAt(ox + x, oz + z)
        if (rand() > g.dust * (1 - loose.gone(ox + x, oz + z))) continue
        const y = s.heightAt(ox + x, oz + z)
        if (!Number.isFinite(y)) continue
        const [u, v, w, rule] = air.at([x, y - oy + 0.3, z])
        if (rule < 0.2) continue
        loose.take(ox + x, oz + z, g.stock ?? Infinity)
        // It leaves the ground as a thin fast sheet and widens on its way out.
        const size = between(0.7, 1.7), full = between(3.5, 7.5) * (0.7 + 0.5 * vigour)
        puffs.add({
          x: ox + x, y: y + size * 0.25, z: oz + z,
          vx: u * 0.7, vy: v * 0.1, vz: w * 0.7, climb: 0, dawn: 0.35,
          age: 0, life: between(8, 17) * g.hangs * (1 - 0.45 * moving), size, spread: between(0.5, 1.5),
          most: 0.42 * Math.min(1, Math.sqrt(g.thick)),
          matter: between(0.25, 0.9) * full * full * (0.45 + 0.75 * vigour) * g.thick * (1 + moving),
          tone: shaded(g.tone), lift: between(0, 1.2), seed: rand(), floor: y,
        })
      }
      for (let n = due('grains', 190 * vigour * share); n > 0; n--) {
        const r = reach * (0.05 + 0.5 * rand()), a = wrap(rand())
        const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r
        const g = s.groundAt(ox + x, oz + z), y = s.heightAt(ox + x, oz + z)
        if (rand() > g.dust * (1 - loose.gone(ox + x, oz + z)) || !Number.isFinite(y)) continue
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
    const power = jet === main ? s.throttle : Math.min(1, jet.thrust_n / 130000)
    const cold = Math.min(1, Math.max(0, (284 - s.temperature_k) / 20)) + (below.wet ? 0.15 : 0)
    if (h < 55 && !air.thin) {
      for (let n = due('steam', 15 * Math.min(1.2, cold) * power * share * (1 - h / 60)); n > 0; n--) {
        const a = wrap(rand()), r = between(5, 11) + h * 0.35
        const x = jet.at[0] + jet.along[0] * h + Math.cos(a) * r, z = jet.at[2] + jet.along[2] * h + Math.sin(a) * r
        const [u, , w] = air.at([x, jet.ground_m + 1, z]), y = jet.ground_m + oy
        puffs.add({
          x: ox + x, y: y + 1, z: oz + z, vx: u * 0.6, vy: 1.5, vz: w * 0.6,
          age: 0, life: between(2.6, 5), size: between(1, 1.8), spread: between(1.4, 2.4), dawn: 0.6, matter: between(6, 13) * Math.min(1, 0.25 + cold), most: 0.4,
          tone: [0.86, 0.88, 0.9], lift: between(2.5, 5.5), seed: rand(), floor: y,
        })
      }
    }
  }

  /** A fast low pass drags spray, dust or snow up behind the ship. */
  function dragged(s: Surroundings) {
    const [vx, , vz] = s.velocity_m_s, speed = Math.hypot(vx, vz)
    if (speed < 30) return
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
      if (!Number.isFinite(y) || rand() > g.dust) continue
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
    if (dt > 0) {
      if (s.near) {
        blown(s)
        if (!s.ended) dragged(s)
      }
      if (s.failed && !s.ended) shed(s)
      puffs.step(dt, air, s.gravity_m_s2, s.near ? s.heightAt : undefined)
      grit.step(dt, air, s.gravity_m_s2)
    }
    if (!shown || !s.near) swept?.hide()
    else swept?.draw(s.origin_m, clock, s.groundAt(s.origin_m[0], s.origin_m[2]).stock === undefined ? 0 : 1, s.heightAt)
    if (!shown) {
      puffs.hide()
      grit.hide()
      return
    }
    puffs.draw(air, glow.light.x > 0 ? glow : undefined)
    grit.draw(air, s.ended ? [0, 0, 0] : s.velocity_m_s)
  }

  return {
    feed,
    draw,
    /** For damage: hot chips from a point in scene axes. */
    sparks(at: Triple, velocity: Triple, count: number, { spread = 9, hot_k = 2300, size_m = 0.012 } = {}) {
      const [ox, oy, oz] = air.origin
      for (let i = 0; i < count; i++)
        grit.add({
          x: at[0] + ox, y: at[1] + oy, z: at[2] + oz,
          vx: velocity[0] + between(-spread, spread), vy: velocity[1] + between(-spread, spread), vz: velocity[2] + between(-spread, spread),
          age: 0, life: between(0.3, 1.6), size: size_m * between(0.5, 1.5), drag: between(0.3, 1.5),
          tone: [0.1, 0.09, 0.08], hot_k: hot_k * between(0.75, 1.1),
          floor: now?.near ? now.heightAt(at[0] + ox, at[2] + oz) : -1e9, bounce: 0.35,
        })
    },
    /** For damage: one body of smoke or steam from a point in scene axes. */
    smoke(at: Triple, velocity: Triple, { size_m = 0.6, tone = [0.09, 0.085, 0.08] as Triple, matter = 3, life_s = 5, lift = 2.5 } = {}) {
      const [ox, oy, oz] = air.origin, x = at[0] + ox, z = at[2] + oz
      puffs.add({
        x, y: at[1] + oy, z, vx: velocity[0], vy: velocity[1], vz: velocity[2],
        age: 0, life: life_s * between(0.7, 1.3), size: size_m * between(0.7, 1.3), spread: between(0.4, 0.9), matter,
        tone: shaded(tone), lift, seed: rand(), floor: now?.near ? now.heightAt(x, z) : -1e9,
      })
    },
    /** What is in the air now. Read only. */
    loose: { puffs: puffs.live, grains: grit.live },
    dispose() {
      active.delete(scene)
      pipeline?.lamps.delete(flame)
      pipeline?.lamps.delete(under)
      swept?.dispose()
      puffs.dispose()
      grit.dispose()
    },
  }
}
export { lay } from './ground'
