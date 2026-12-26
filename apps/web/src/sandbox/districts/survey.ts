import { courtyard } from './courtyard.ts'
import { workshops } from './units'
import type { District, Envelope } from '../simulation/sites'
import type { WorldKey } from '../simulation/worlds'
import { catalog, radius, type Family, type Stage } from './works'

export type Lot = {
  block: Envelope
  base: number
  turn: number
  tint: number
  tile: number
  outpost?: boolean
  embedded?: boolean
  parked?: true
  // Local half extents for equipment on a diagonal turnout. The block
  // remains its world-aligned survey envelope, used for culling.
  dimensions?: [number, number]
}
export type Batch = { family: Family; alt: number; stage: Stage; lots: Lot[] }

const validRole = (r: unknown) =>
  typeof r === 'string' && ['cargo', 'plant', 'array', 'power', 'habitat', 'yards'].includes(r)
function surveyedPoint(d: District, p: [number, number], radius = 0) {
  return (
    Array.isArray(p) &&
    p.length === 2 &&
    p.every(Number.isFinite) &&
    Math.abs(p[0] - d.x) + radius <= d.halfX + 0.0001 &&
    Math.abs(p[1] - d.z) + radius <= d.halfZ + 0.0001
  )
}

function check(plan: District[]) {
  if (!Array.isArray(plan) || plan.length > 128) throw new RangeError('Invalid settlement chart')
  for (const d of plan) {
    if (
      !validRole(d.kind) ||
      ![d.x, d.z, d.halfX, d.halfZ, d.base].every((v) => Number.isFinite(v) && Math.abs(v) <= 100000) ||
      d.halfX <= 0 ||
      d.halfZ <= 0 ||
      !Array.isArray(d.blocks) ||
      d.blocks.length > 64 ||
      (d.outpost !== undefined && d.outpost !== true) ||
      (d.openGround !== undefined && d.openGround !== true) ||
      (d.uses !== undefined &&
        (!Array.isArray(d.uses) || d.uses.length !== d.blocks.length || !d.uses.every(validRole))) ||
      (d.core !== undefined && (!Number.isInteger(d.core) || !d.blocks[d.core])) ||
      (d.hub !== undefined && !surveyedPoint(d, d.hub)) ||
      (d.stop !== undefined && !surveyedPoint(d, d.stop)) ||
      (d.pad !== undefined &&
        (!d.hub ||
          !Number.isFinite(d.pad) ||
          d.pad <= 0 ||
          !surveyedPoint(d, d.hub, d.pad) ||
          (d.stop && Math.hypot(d.stop[0] - d.hub[0], d.stop[1] - d.hub[1]) < d.pad))) ||
      (d.bridge !== undefined &&
        (!Array.isArray(d.bridge) || d.bridge.length !== (d.spans?.length ?? 0))) ||
      (d.spans !== undefined && (!Array.isArray(d.spans) || d.spans.length > 128)) ||
      d.seed !== d.seed >>> 0
    )
      throw new RangeError('Invalid district')
    for (const b of [...d.blocks, ...(d.spans ?? [])]) {
      if (!Array.isArray(b) || b.length !== 5 || !b.every(Number.isFinite))
        throw new RangeError('Invalid structure')
      const [x, z, u, v, h] = b
      if (!(
        h > 1 &&
        h < 10000 &&
        u > 0 &&
        v > 0 &&
        Math.abs(x - d.x) + u <= d.halfX + 1e-4 &&
        Math.abs(z - d.z) + v <= d.halfZ + 1e-4
      ))
        throw new RangeError('Structure beyond surveyed bounds')
    }
    for (const [j, link] of (d.bridge ?? []).entries()) {
      if (!Array.isArray(link) || link.length !== 4 || !link.every(Number.isFinite))
        throw new RangeError('Invalid bridge')
      const [a, b, h, w] = link
      if (
        !Number.isInteger(a) ||
        !Number.isInteger(b) ||
        a === b ||
        !d.blocks[a] ||
        !d.blocks[b] ||
        w <= 0 ||
        Math.abs(d.spans![j][4] - h) > 0.0001 ||
        Math.min(d.blocks[a][4], d.blocks[b][4]) < h
      )
        throw new RangeError('Bridge exceeds supporting hall')
    }
  }
}

// Authored groups have a single focal structure. Coordinate the wings
// and the piers across an entire court. Repetition along an axis reads as
// a gallery. Avoid scattering monumental towers among those galleries.
function joined(world: WorldKey, d: District) {
  const h = d.hub ?? [d.x, d.z]
  const key = Math.imul(d.seed ^ world.seed, 0x7feb352d) >>> 0
  const main = key % 3,
    accent = (key >>> 5) % 3
  const datum = d.blocks[d.core ?? 0]
  return d.blocks.map((block, i) => {
    const role = d.uses?.[i] ?? d.kind
    const [x, z, u, v] = block
    const focus = i === (d.core ?? 0)
    const flank = Math.abs(x - h[0]) > Math.abs(z - h[1])
    const axis =
      Math.max(u, v) > Math.min(u, v) * 1.19
        ? Number(u < v)
        : focus
          ? Number(datum[2] < datum[3])
          : Number(flank)
    // Follow the internal boulevard. Principal doors face the court.
    const facing = axis ? x < h[0] : z < h[1]
    const turn = (axis + 2 * Number(facing)) * Math.PI * 0.5
    const wing = Number((axis === 1) !== Boolean(main % 2))
    let alt = focus ? main : (accent + wing) % 3
    if (role === 'habitat' && !focus) {
      const ratio = block[4] / datum[4]
      const bearing = d.halfX >= d.halfZ ? 1 : 0
      const sideWing =
        Math.abs(block[bearing] - datum[bearing]) < datum[bearing + 2] + 0.18 * block[bearing + 2]
      // Tall paired wings form the main facade. Lower branches become
      // crew accommodation, or a covered interchange at the court.
      alt =
        sideWing && ratio > 0.42
          ? 3
          : block[4] < 54 || ratio < 0.23
            ? 5
            : sideWing || ratio < 0.41
              ? 6
              : 4
    }
    if (role === 'plant' && !focus) alt = (main + wing) % 3
    const tide = (Math.imul(i + 1, 0x7feb352d) >>> 0) / 4294967296
    const tint = 0.13 + 0.61 * ((key >>> 10) / 4194304) + 0.21 * tide
    return { block, alt, tint, turn, role }
  })
}

// The original independent industrial plots remain supported. Process in
// a canonical order so reordering a survey never relocates any variant.
function assignments(world: WorldKey, d: District, count: number) {
  if (d.openGround || d.uses) return joined(world, d)
  count = Math.min(count, 5)
  const used: Envelope[][] = Array.from({ length: count }, () => [])
  const blocks = [...d.blocks].sort((a, b) => b[2] * b[3] - a[2] * a[3] || a[0] - b[0] || a[1] - b[1])
  return blocks.map((block) => {
    const [x, z, u, v] = block
    let id =
      d.seed ^
      world.seed ^
      Math.imul(Math.round(x * 64), 0x7feb352d) ^
      Math.imul(Math.round(z * 64), 0x846ca68b)
    id = Math.imul(id ^ (id >>> 16), 0x27d4eb2d)
    const tint = ((id ^ (id >>> 15)) >>> 0) / 4294967296
    const wide = d.kind === 'habitat' ? (id >>> 8) & 1 : Number(u < v)
    const turn = (wide + (id & 2)) * Math.PI * 0.5
    let alt = 0,
      best = Infinity
    const salt = world.theme === 'ice' ? 0x56cac761 : world.theme === 'badlands' ? 0x173c996f : 0
    for (let k = 0; k < count; k++) {
      const hash = Math.imul((id ^ salt) + k * 0x51bbb283, 0x846ca68b)
      const noise = Math.imul(hash ^ (hash >>> 13), 0x85ebca6b)
      const group = used[k]
      let score = ((noise ^ (noise >>> 16)) >>> 0) / 4294967296 + 0.34 * group.length
      for (const [px, pz, w, h] of group) {
        const dx = (px - x) / (w + u),
          dz = (pz - z) / (h + v)
        score += Math.max(0, 1.95 - 0.91 * (dx * dx + dz * dz))
      }
      if (score < best) {
        best = score
        alt = k
      }
    }
    used[alt].push(block)
    return { block, tint, turn, alt, role: d.kind }
  })
}

// All footprint, elevation and industry choices come from the site chart.
// A stable lot-level finish varies the architecture without changing it.
export function orders(world: WorldKey, plan: District[]) {
  check(plan)
  const library = catalog(world)
  const batches = new Map<string, Batch>()
  const add = (family: Family, alt: number, stage: Stage, lot: Lot) => {
    const key = family + alt + stage
    let b = batches.get(key)
    if (!b) {
      b = { family, alt, stage, lots: [] }
      batches.set(key, b)
    }
    b.lots.push(lot)
  }
  const workshop = workshops(world, add)
  for (let i = 0; i < plan.length; i++) {
    const d = plan[i],
      dominant = d.kind,
      outpost = d.outpost
    workshop.pad(d, i)
    if (!d.openGround)
      add('apron', 0, 'mass', {
        block: [d.x, d.z, d.halfX, d.halfZ, 20],
        base: d.base - 19,
        turn: 0,
        tint: (d.seed % 977) / 977,
        tile: i,
        outpost,
      })
    const placed = new Map<Envelope, { lot: Lot; family: District['kind']; alt: number }>()
    for (const { block, tint, turn, alt, role: family } of assignments(
      world,
      d,
      library[dominant].length,
    )) {
      let lot: Lot = { block, base: d.base, turn, tint, tile: i, outpost, embedded: d.openGround }
      if (d.openGround && family === 'array') {
        placed.set(block, { lot, family, alt })
        workshop.bank(lot)
        continue
      }
      if (d.openGround)
        lot = workshop.forecourt(lot, courtyard(d).door.get(block) ?? lot.turn, family, alt)
      placed.set(block, { lot, family, alt })
      add(family, alt, 'mass', lot)
      add(family, alt, 'fittings', lot)
      if (d.openGround) workshop.mount(lot, family, alt)
      else add(family, 0, 'services', lot)
      if (!(d.openGround && family === 'power') && library[family][alt].motion)
        add(family, 0, 'motion', lot)
    }
    for (const [j, b] of (d.spans ?? []).entries()) {
      const bridge = d.bridge?.[j]
      const a = bridge && d.blocks[bridge[0]],
        e = bridge && d.blocks[bridge[1]]
      // The nominal span covers the gap. Extend both ends just into
      // the measured receiving walls within the two surveyed volumes.
      const north = a && e ? Math.abs(a[1] - e[1]) >= a[3] + e[3] : b[2] < b[3]
      const k = north ? 1 : 0
      const block: Envelope = [...b]
      if (a && e) {
        const anchor = (hall: Envelope) => {
          const { lot, alt, family } = placed.get(hall)!
          const edge = b[k] + Math.sign(hall[k] - b[k]) * b[k + 2]
          return workshop.bearing(lot, family, alt, k, edge, b[1 - k], b[3 - k], b[4])
        }
        const start = anchor(a),
          end = anchor(e)
        block[k] = 0.5 * (start + end)
        block[k + 2] = 0.5 * Math.abs(start - end)
      }
      add('apron', 1, 'mass', {
        block,
        base: d.base,
        turn: north ? Math.PI * 0.5 : 0,
        tint: (d.seed % 977) / 977,
        tile: i,
        outpost,
        embedded: true,
      })
    }
  }
  return batches.values()
}

// Rotor and dish have one physical radius on both axes, even in a narrow
// parcel. Rebuilding the transforms from absolute time also
// handles jumps, reverse playback and resuming a previously hidden district.
export function place(
  buffer: Float32Array,
  offset: number,
  lot: Lot,
  motion: Family | undefined,
  time: number,
) {
  const [x, z, u, v, h] = lot.block
  const spin = motion === 'array' ? 0.119 : motion === 'power' || motion === 'equipment' ? 0.574 : 0
  const phase = lot.tint * 6.283185
  const a = lot.turn + (spin ? time * spin + phase : 0)
  const c = Math.cos(a),
    s = Math.sin(a)
  const trolley =
    motion === 'yards'
      ? 0.6 * Math.sin(time * 0.092 + phase)
      : motion === 'cargo'
        ? 0.72 * Math.sin(time * 0.326 + phase)
        : 0
  const sx = spin ? Math.min(u, v) : u,
    sz = spin ? Math.min(u, v) : v
  buffer[offset] = (c * (lot.dimensions?.[0] ?? sx)) / radius
  buffer[offset + 2] = (-s * (lot.dimensions?.[0] ?? sz)) / radius
  // The native floor is three metres below the district datum. Sink the
  // bearing course a little further into it. The top remains at the exact
  // flight ceiling even on open ground where there is no shared slab.
  const below = lot.embedded ? 3.42 : 0
  buffer[offset + 5] = (h + below) / (2 * radius)
  buffer[offset + 8] = (s * (lot.dimensions?.[1] ?? sx)) / radius
  buffer[offset + 10] = (c * (lot.dimensions?.[1] ?? sz)) / radius
  buffer[offset + 12] = x + c * u * trolley
  buffer[offset + 13] = lot.base + 0.5 * (h - below)
  buffer[offset + 14] = z - s * v * trolley
  buffer[offset + 15] = 1
}

export const tileSize = 128
// Rasterise roof prisms onto their shared platform. A one-channel atlas
// keeps long occlusion paths independent of the near terminal's shadow map.
// The 1-pixel guard prevents sampling across neighbouring parcels.
export function occlusion(plan: District[], side: number, sun: { x: number; y: number; z: number }) {
  const n = tileSize,
    width = side * n
  const pixels = new Uint8Array(width ** 2).fill(255)
  const up = Math.max(0.055, sun.y)
  for (let i = 0; i < plan.length; i++) {
    const d = plan[i],
      kx = (n - 2) / (2 * d.halfX),
      kz = (n - 2) / (2 * d.halfZ)
    const start = (i % side) * n + Math.floor(i / side) * n * width
    for (const [x, z, u, v, height] of d.blocks) {
      const cx = (x - d.x) * kx + n / 2,
        cz = (z - d.z) * kz + n / 2
      const rx = u * kx * 0.93,
        rz = v * kz * 0.93
      const dx = (-sun.x / up) * (height - 1) * kx,
        dz = (-sun.z / up) * (height - 1) * kz
      const end = Math.min(n - 1, Math.ceil(cz + rz + Math.max(0, dz)))
      for (let j = Math.max(1, Math.floor(cz - rz + Math.min(0, dz))); j < end; j++) {
        const lo = dz ? (j + 0.5 - cz - rz) / dz : 0,
          hi = dz ? (j + 0.5 - cz + rz) / dz : 1
        const a = dx * Math.max(0, Math.min(lo, hi)),
          b = dx * Math.min(1, Math.max(lo, hi))
        const left = Math.max(1, Math.floor(cx - rx + Math.min(a, b)))
        const right = Math.min(n - 1, Math.ceil(cx + rx + Math.max(a, b)))
        const row = start + j * width
        if (right > left) pixels.fill(44, row + left, row + right)
      }
    }
  }
  return pixels
}

// R is dynamic sunlight. G records distance from the closest actual
// building in quarter metres. This static field follows surveyed lots,
// rather than prescribing a second grid across the whole settlement.
export function platformMap(plan: District[], side: number) {
  const n = tileSize,
    width = n * side
  const pixels = new Uint8Array(width * width * 2).fill(255)
  for (let i = 0; i < plan.length; i++) {
    const d = plan[i],
      dx = (d.halfX * 2) / (n - 2),
      dz = (d.halfZ * 2) / (n - 2)
    const start = (i % side) * n + Math.floor(i / side) * n * width
    for (const [x, z, u, v] of d.blocks) {
      const cx = (x - d.x) / dx + n * 0.5,
        cz = (z - d.z) / dz + n * 0.5
      const left = Math.max(1, Math.floor(cx - (u + 64) / dx)),
        right = Math.min(n - 1, Math.ceil(cx + (u + 64) / dx))
      const top = Math.max(1, Math.floor(cz - (v + 64) / dz)),
        bottom = Math.min(n - 1, Math.ceil(cz + (v + 64) / dz))
      for (let j = top; j < bottom; j++) {
        const vz = Math.max(0, Math.abs(j + 0.5 - cz) * dz - v)
        for (let k = left; k < right; k++) {
          const ux = Math.max(0, Math.abs(k + 0.5 - cx) * dx - u)
          const slot = (start + j * width + k) * 2 + 1
          pixels[slot] = Math.min(pixels[slot], Math.round(4 * Math.sqrt(ux * ux + vz * vz)))
        }
      }
    }
  }
  return (sun: { x: number; y: number; z: number }) => {
    const shade = occlusion(plan, side, sun)
    for (let i = 0; i < shade.length; i++) pixels[i * 2] = shade[i]
    return pixels
  }
}
