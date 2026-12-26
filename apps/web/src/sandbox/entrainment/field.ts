import { dockTime } from '../berths/operations.ts'
import { impingement, type Impact } from '../optics/impingement.ts'
import { clamp } from '../simulation/frames.ts'
import { elevation, type Elevations } from '../simulation/relief.ts'
import type { Tick } from '../simulation/schema.ts'
import type { Theme } from '../simulation/worlds.ts'
import { receiver } from './ground.ts'

type Surface = NonNullable<ReturnType<typeof receiver>>
type Parcel = {
  x: number
  z: number
  u: number
  w: number
  age: number
  life: number
  size: number
  mass: number
  curl: number
  heat: number
}
export const resolution = 96
const interval = 1 / 16,
  capacity = 1024
const unit = 1 / resolution
const channels = { jet: 1, drive: 2, lift: 4 }

// Transport compact patches in survey coordinates. Camera rebases, yaw and
// changes in current thrust never move old sediment with the hull. The fixed
// budget is shared by the drive bells, lift motors and attitude valves.
export function dustField(theme: Theme, region?: Elevations) {
  const particles: Parcel[] = []
  const pixels = new Uint8Array(resolution * resolution * 4)
  const density = new Float32Array(pixels.length)
  const site = [0, 0, 0, 0],
    rect = [0, 0, 0, 0],
    tone = [0, 0, 0, 0],
    slope = [0, 0, 0, 0],
    flow = [0, 0, 0, 0]
  let previousX = 0,
    previousZ = 0
  let count = 0,
    sequence = 0,
    oldest = 0,
    clock = -Infinity,
    lastImage = -Infinity
  const next = { jet: 0, drive: 0, lift: 0 }
  let previousMask = 0,
    source = '',
    windX = 0,
    windZ = 0
  function clear() {
    count = sequence = oldest = previousMask = windX = windZ = 0
    lastImage = clock = -Infinity
    site[3] = 0
  }
  function emit(hit: Impact, s: Surface) {
    const jet = hit.kind === 'jet',
      n = jet ? 2 : 3
    const r = hit.radius
    const pressure = Math.sqrt(hit.force) * Math.min(1, 1.6 / r)
    if (!(pressure > 0.001)) return
    // Interleaved launch angles keep successive packets from drawing
    // concentric circles. Oblique jets impart a tangential impulse too.
    const phase = ++sequence * 2.39996323
    for (let i = 0; i < n; i++) {
      const angle = phase + (Math.PI * 2 * i) / n
      const dx = Math.cos(angle),
        dz = Math.sin(angle)
      const variation = 0.5 + 0.5 * Math.sin(phase * 3.12 + 7.93 * i)
      const speed = (jet ? 4.6 : 7.9) * (1 + pressure) * (0.74 + 0.52 * variation)
      const lateral = r * (0.68 + 0.63 * variation)
      const k = count < capacity ? count++ : oldest++ % capacity
      const p = (particles[k] ??= {
        x: 0,
        z: 0,
        u: 0,
        w: 0,
        age: 0,
        life: 0,
        size: 0,
        mass: 0,
        curl: 0,
        heat: 0,
      })
      p.x = s.x + hit.east + dx * lateral
      p.z = s.z + hit.south + dz * lateral
      p.u = speed * (dx + 1.38 * hit.u)
      p.w = speed * (dz + 1.38 * hit.w)
      p.age = 0
      p.life = (jet ? 1.28 : 2.16) * (0.78 + 0.38 * variation)
      p.size = (jet ? 0.63 : 0.86) + r * 0.74
      p.mass = pressure * s.yield * (jet ? 2.15 : 1.81)
      p.curl = (variation - 0.5) * 2.7
      p.heat = jet ? 0.15 : hit.kind === 'drive' ? 1 : 0.65
    }
  }
  function advance(dt: number, s: Surface, x: number, z: number) {
    const q = Math.exp(-dt * 1.8),
      travel = (1 - q) / 1.8
    const walls = s.walls
    for (let j = count - 1; j >= 0; j--) {
      const p = particles[j]
      p.age += dt
      const dx = p.u - x,
        dz = p.w - z
      p.x += x * dt + dx * travel
      p.z += z * dt + dz * travel
      p.u = x + q * (dx - dz * p.curl * dt)
      p.w = z + q * (dz + dx * p.curl * dt)
      if (
        p.age >= p.life ||
        (walls && (Math.abs(p.x - walls.x) > walls.u || Math.abs(p.z - walls.z) > walls.v))
      ) {
        particles[j] = particles[--count]
        particles[count] = p
      }
    }
  }
  // Store three overlapping height bands and a short-lived, illuminated
  // core. Smooth compact kernels cost only the cells each patch reaches.
  function paint(s: Surface, now: number, turbulence: number) {
    let smallest = Infinity,
      left = Infinity,
      right = -Infinity,
      top = Infinity,
      bottom = -Infinity
    for (let i = 0; i < count; i++) {
      const p = particles[i],
        r = p.size + p.age * 1.7
      smallest = Math.min(smallest, p.size)
      left = Math.min(left, p.x - r)
      right = Math.max(right, p.x + r)
      top = Math.min(top, p.z - r)
      bottom = Math.max(bottom, p.z + r)
    }
    if (s.walls) {
      const { x, z, u, v } = s.walls
      left = Math.max(left, x - u)
      right = Math.min(right, x + u)
      top = Math.max(top, z - v)
      bottom = Math.min(bottom, z + v)
    }
    if (!(left < right && top < bottom)) {
      site[3] = 0
      return
    }
    // At altitude the impact footprints spread out. Keep about six
    // texels per radius to bound the work for each broad patch. A single
    // narrow jet retains fine sampling.
    const extent = Math.max(right - left + 4, bottom - top + 4, (smallest * resolution) / 6)
    const span = Math.max(48, 8 * Math.ceil(extent / 8))
    const cell = span * unit
    // Keep the map snapped to the survey even when the vehicle moves.
    const x0 = Math.round(((left + right - span) * 0.5) / cell) * cell
    const z0 = Math.round(((top + bottom - span) * 0.5) / cell) * cell
    density.fill(0)
    for (let i = 0; i < count; i++) {
      const p = particles[i],
        age = p.age / p.life
      const rad = p.size + p.age * 1.7
      const r = rad / cell,
        inv = 1 / (r * r)
      const u = (p.x - x0) / cell - 0.5,
        v = (p.z - z0) / cell - 0.5
      const a = Math.max(0, Math.ceil(u - r)),
        b = Math.min(resolution - 1, u + r)
      const h = Math.min(resolution - 1, v + r)
      const mass = (p.mass * (1 - age) * (1 - age) * p.size) / rad
      if (mass < 0.0015) continue
      const low = clamp(1 - age * 4),
        high = clamp(age * 2.7 - 0.23)
      const mid = 1 - low - high
      const glow = low * low * p.heat
      for (let y = Math.max(0, Math.ceil(v - r)); y <= h; y++) {
        const row = 1 - (y - v) * (y - v) * inv
        let k = (y * resolution + a) * 4
        for (let x = a; x <= b; x++, k += 4) {
          const weight = row - (x - u) * (x - u) * inv
          if (weight <= 0) continue
          const f = mass * weight * weight
          density[k] += f * low
          density[k + 1] += f * mid
          density[k + 2] += f * high
          density[k + 3] += f * glow
        }
      }
    }
    let visible = 0
    for (let i = 0; i < pixels.length; i++) {
      pixels[i] = Math.min(255, density[i] * 255 + 0.5)
      visible |= pixels[i]
    }
    // Use the same terrain triangles as the flight map. Average over the
    // width of a motor pair so small ridges don't jerk the entire sheet.
    slope[0] = s.x
    slope[1] = s.z
    slope[2] = slope[3] = 0
    if (region && !s.sealed) {
      const x = (elevation(region, s.x + 7, s.z) - elevation(region, s.x - 7, s.z)) / 14
      const z = (elevation(region, s.x, s.z + 7) - elevation(region, s.x, s.z - 7)) / 14
      if (Number.isFinite(x + z)) {
        slope[2] = clamp(x, -0.66, 0.66)
        slope[3] = clamp(z, -0.66, 0.66)
      }
    }
    site[0] = x0
    site[1] = s.level
    site[2] = z0
    site[3] = visible ? 1 / span : 0
    rect[0] = left
    rect[1] = top
    rect[2] = right
    rect[3] = bottom
    tone[0] = s.material[0]
    tone[1] = s.material[1]
    tone[2] = s.material[2]
    tone[3] = s.shelter
    flow[0] = windX
    flow[1] = windZ
    flow[2] = now
    flow[3] = turbulence
    lastImage = now
  }
  function update(t: Tick, power: number, seconds: number) {
    const air = t.air,
      env = air?.environment
    const now = seconds + (air?.landed ? dockTime(t) : 0)
    if (!env || !air || !Number.isFinite(now) || env.water || theme === 'ocean') {
      clear()
      return false
    }
    const key = t.setup.mission + ':' + t.setup.seed
    const [east, south] = env.offset_m
    if (
      source !== key ||
      now < clock ||
      now - clock > 0.6 ||
      Math.abs(previousX - east) > 80 ||
      Math.abs(previousZ - south) > 80
    )
      clear()
    previousX = east
    previousZ = south
    source = key
    if (clock === now) return false
    const s = receiver(t, theme)
    if (!s) {
      clear()
      return false
    }
    if (count) {
      const expected = site[1] + (s.x - slope[0]) * slope[2] + (s.z - slope[1]) * slope[3]
      if (Math.abs(s.level - expected) > 2) clear()
    }
    const dt = Number.isFinite(clock) ? now - clock : 0
    clock = now
    const [wx, , wz] = env.wind_m_s
    const wind = 0.69 * (1 - 0.92 * s.shelter)
    const u = clamp(wx, -35, 35) * wind,
      w = clamp(wz, -35, 35) * wind
    if (count) advance(dt, s, u, w)
    windX += u * dt
    windZ += w * dt
    const hits = s.yield > 0.001 ? impingement(t, t.craft.altitude_m - s.level, power) : []
    // An intermittent attitude correction must not trigger another
    // burst from every continuously firing lift motor.
    let mask = 0,
      emitting = 0
    for (const hit of hits) {
      const kind = hit.kind,
        bit = channels[kind]
      if (!(mask & bit)) {
        mask |= bit
        if (!(previousMask & bit)) {
          emitting |= bit
          next[kind] = now + interval
        } else if (now >= next[kind]) {
          emitting |= bit
          next[kind] = Math.max(now, next[kind] + interval)
        }
      }
      if (emitting & bit) emit(hit, s)
    }
    const burst = mask !== 0 && !previousMask
    previousMask = mask
    if (!count) {
      site[3] = 0
      return false
    }
    if (!burst && now - lastImage < 1 / 30 - 1e-6) return false
    paint(s, now, clamp((env.turbulence_m_s ?? 0) * 0.15))
    return site[3] > 0
  }
  return {
    pixels,
    site,
    rect,
    tone,
    slope,
    flow,
    update,
    clear,
    get active() {
      return site[3] > 0
    },
    get count() {
      return count
    },
  }
}
