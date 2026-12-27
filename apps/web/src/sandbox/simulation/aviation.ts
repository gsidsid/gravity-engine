import { coordinateIndex, type Elevations } from './relief.ts'
import { structures, type SitePlan, type Envelope } from './sites.ts'

// Pure scenery scheduling, measured in site east/up/south metres. An
// offset from the absolute world clock is the entire state of a flight.
// A replay, pause or a checkpoint restore needs no integration history.
export type AirLane = {
  east: number
  south: number
  dx: number
  dz: number
  length: number
  low: number
  high: number
  lift: number
  bend: number
  dwell: number
  turn: number
  duration: number
  phase: number
  seed: number
  fleet: 'ferry' | 'lighter' | 'tender'
}
export type AirSample = {
  x: number
  y: number
  z: number
  yaw: number
  roll: number
  pitch: number
  speed: number
  climb: number
  transfer: number
}

const reserved = 34,
  approach = 172,
  segment = 26
const clamp = (x: number) => Math.max(0, Math.min(1, x))
const ease = (x: number) => x * x * (3 - 2 * x)
function random(seed: number) {
  let v = seed | 0
  return () => {
    v = (Math.imul(v, 1664525) + 1013904223) | 0
    return (v >>> 0) / 4294967296
  }
}

type Tube = Pick<AirLane, 'east' | 'south' | 'dx' | 'dz' | 'length' | 'bend'>
function separated(a: Tube, b: Tube) {
  // A line segment thickened by the largest lateral excursion on either
  // side bounds each complete curve, including both hover points.
  const radius = 2 * reserved + Math.abs(a.bend) + Math.abs(b.bend)
  const rejects = (p: Tube, q: Tube) => {
    const dx = q.east - p.east,
      dz = q.south - p.south
    const a = (dx * p.dz - dz * p.dx) / p.length
    const b = a + (q.dx * p.dz - q.dz * p.dx) / p.length
    if (Math.min(a, b) > radius || Math.max(a, b) < -radius) return true
    const c = (dx * p.dx + dz * p.dz) / p.length
    const d = c + (q.dx * p.dx + q.dz * p.dz) / p.length
    return Math.max(c, d) < -radius || Math.min(c, d) > p.length + radius
  }
  return rejects(a, b) || rejects(b, a)
}

function ceiling(map: Elevations, solids: Envelope[], x: number, z: number, radius: number) {
  const { east, south, vertices } = map
  const x0 = Math.floor(coordinateIndex(east, x - radius)),
    x1 = Math.ceil(coordinateIndex(east, x + radius))
  const z0 = Math.floor(coordinateIndex(south, z - radius)),
    z1 = Math.ceil(coordinateIndex(south, z + radius))
  if (!Number.isFinite(x0 + x1 + z0 + z1)) return Infinity
  // The contact grid is non-uniform. Maxima at cell corners bound all
  // triangles, even if the nearest sample is on the low side of a ridge.
  let top = -Infinity
  for (let j = z0; j <= z1; j++)
    for (let i = x0; i <= x1; i++) {
      top = Math.max(top, vertices[4 * (j * east.length + i)])
    }
  for (let k = 0; k < solids.length; k++) {
    const box = solids[k]
    if (Math.abs(x - box[0]) <= box[2] + radius && Math.abs(z - box[1]) <= box[3] + radius)
      top = Math.max(top, box[4])
  }
  return top
}

function profile(leg: Tube, map: Elevations, solids: Envelope[], float: number) {
  const { east, south, dx, dz, bend, length } = leg
  const count = Math.ceil((length + 4 * Math.abs(bend)) / segment)
  const margin = reserved + segment * 0.5 + Math.abs(bend)
  const near = solids.filter(
    (b) =>
      Math.abs(b[0] - east - dx * 0.5) <= Math.abs(dx) * 0.5 + margin + b[2] &&
      Math.abs(b[1] - south - dz * 0.5) <= Math.abs(dz) * 0.5 + margin + b[3],
  )
  const over = new Float64Array(count + 1)
  for (let k = 0; k <= count; k++) {
    const s = k / count,
      drift = (4 * s * (1 - s) * bend) / length
    const x = east + s * dx + drift * dz,
      z = south + s * dz - drift * dx
    if (Math.abs(x) < approach + reserved + segment) return
    // At most half a segment to the nearest sample horizontally. The
    // bounded climb below leaves a further 13 m vertical reserve.
    const top = ceiling(map, near, x, z, reserved + segment * 0.5)
    if (!Number.isFinite(top)) return
    over[k] = top + reserved + segment * 0.5
  }
  let low = over[0] + float,
    high = over[count] + float
  // Lift the departure / arrival station near tall machinery instead of
  // demanding an impossible vertical velocity just after departure.
  for (let k = 0; k <= count; k++) {
    low = Math.max(low, over[k] - (0.33 * length * k) / count)
    high = Math.max(high, over[k] - 0.33 * length * (1 - k / count))
  }
  let lift = Math.min(175, length * 0.057) + float
  for (let k = 1; k < count; k++) {
    const u = k / count
    lift = Math.max(lift, (over[k] - low - u * (high - low)) / (4 * u * (1 - u)))
  }
  if ((Math.abs(high - low) + 4 * lift) / length > 0.91) return
  return { low, high, lift }
}

export function planAirTraffic(plan: SitePlan, map: Elevations, seed: number, maximum = 9) {
  const lanes: AirLane[] = []
  const rnd = random(seed ^ 0x5514)
  const origins = plan.central.filter(
    ([x, , w, d, h]) => Math.abs(x) > 270 && w >= 39 && d >= 42 && h >= 31 && h < 222,
  )
  if(!origins.length)return lanes
  // All tubes start in one of these yards. Bound the entire candidate
  // sweep including lateral bowing and its collision margin. Distant
  // addresses outside it cannot affect even a rejected profile.
  const maxRun=7400
  const bound=origins.reduce((r,[x,z])=>Math.max(r,Math.abs(x),Math.abs(z)),0)
  const radius=bound+maxRun*1.032+reserved+segment
  const solids: Envelope[] = []
  for (const {
    base,
    block: [x, z, w, d, h],
  } of structures(plan,{x:0,z:0,radius,exact:true}))
    solids.push([x, z, w, d, h + base])
  // Prefer nearby yards, then the longer runs into the hills. One vehicle
  // per spoke. No fixed-waypoint miniature airfield in every biome.
  const docks = plan.districts
    .filter((d) => Math.abs(d.x) > 420 && d.blocks.length)
    .map((d) => ({
      d,
      rank: Math.hypot(d.x, d.z) * (0.78 + rnd() * 0.64) + (d.kind === 'power' ? 1500 : 0),
    }))
    .sort((a, b) => a.rank - b.rank)
  for (const { d } of docks) {
    if (lanes.length >= maximum) break
    const [x, z] = d.blocks.reduce((a, b) => (a[2] * a[3] >= b[2] * b[3] ? a : b))
    const side = Math.sign(x)
    if (Math.abs(x) < 318) continue
    const reach = Math.hypot(x, z)
    const u = side * 285 + (x * 600) / reach,
      v = (z * 970) / reach
    const choices = origins
      .filter(([a]) => a * side > 0)
      .map(([east, south]) => ({ east, south, score: Math.hypot(east - u, south - v) + rnd() * 296 }))
      .sort((a, b) => a.score - b.score)
    for (const { east, south } of choices.slice(0, 13)) {
      const dx = x - east,
        dz = z - south,
        length = Math.hypot(dx, dz)
      if (length < 880 || length > maxRun) continue
      const bend = length * (rnd() - 0.5) * 0.064
      const tube = { east, south, dx, dz, bend, length }
      if (lanes.some((lane) => !separated(tube, lane))) continue
      const heights = profile(tube, map, solids, 6 + rnd() * 25)
      if (!heights) continue
      const fleet =
        d.kind === 'habitat' ? 'ferry' : d.kind === 'cargo' || d.kind === 'yards' ? 'lighter' : 'tender'
      const speed = (fleet === 'ferry' ? 82 : fleet === 'lighter' ? 49 : 61) * (1 + 0.23 * rnd())
      const dwell = 8 + rnd() * 6,
        turn = 9 + rnd() * 7
      const duration = Math.max(41, length / (speed * 0.76), Math.sqrt((8 * length) / 6))
      const period = 2 * duration + dwell + turn
      const phase = lanes.length === 0 ? duration * 0.19 : rnd() * period
      lanes.push({ ...tube, ...heights, dwell, turn, duration, phase, fleet, seed: d.seed })
      break
    }
  }
  return lanes
}

// Integral of a smooth acceleration ramp, a coast and a matching braking
// ramp. The function and its first two derivatives meet at each join.
function advance(s: number) {
  const r = 0.24
  const t = Math.min(s, 1 - s),
    a = t / r
  const v = a < 1 ? ease(a) : 1
  const p = a < 1 ? r * a * a * a * (1 - 0.5 * a) : t - 0.5 * r
  return { at: s < 0.5 ? p / (1 - r) : 1 - p / (1 - r), rate: v / (1 - r) }
}
export function airborne(lane: AirLane, seconds: number): AirSample {
  const { east, south, dx, dz, bend, length, low, high, lift, duration, dwell, turn, phase } = lane
  const period = 2 * duration + dwell + turn
  const time = (((seconds + phase) % period) + period) % period
  const returning = time >= duration + turn
  const t = returning ? time - duration - turn : time
  const { at, rate } = advance(clamp(t / duration))
  const u = returning ? 1 - at : at,
    du = ((returning ? -1 : 1) * rate) / duration
  const arc = 4 * u * (1 - u),
    slope = 4 * (1 - 2 * u)
  const tangentX = dx + (slope * bend * dz) / length,
    tangentZ = dz - (slope * bend * dx) / length
  const hover = clamp((t - duration) / (returning ? dwell : turn))
  const yaw = Math.atan2(-tangentZ, tangentX) + Math.PI * ((returning ? 1 : 0) + ease(hover))
  const x = east + u * dx + (arc * bend * dz) / length,
    z = south + u * dz - (arc * bend * dx) / length
  const y = low + u * (high - low) + arc * lift
  const climb = (high - low + slope * lift) * du
  const speed = Math.hypot(tangentX, tangentZ) * Math.abs(du)
  // The craft uses powered lift at low speed, so it can level out during a stationary handoff.
  const pitch = 0.46 * Math.atan2(climb, Math.max(22, speed))
  const roll = Math.atan2(8 * bend * du * Math.abs(du) * length, 9.81 * Math.hypot(tangentX, tangentZ))
  return { x, y, z, yaw, speed, climb, pitch, roll, transfer: Math.sin(hover * Math.PI) ** 2 }
}
