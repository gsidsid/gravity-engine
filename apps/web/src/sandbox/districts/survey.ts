import type { District, Envelope } from '../simulation/sites'
import type { WorldKey } from '../simulation/worlds'
import { radius, type Family, type Stage } from './works'

export type Lot = {
  block: Envelope
  base: number
  turn: number
  tint: number
  tile: number
}
export type Batch = { family: Family; alt: number; stage: Stage; lots: Lot[] }

function check(plan: District[]) {
  if (!Array.isArray(plan) || plan.length > 128) throw new RangeError('Invalid settlement chart')
  for (const d of plan) {
    if (
      !['cargo', 'plant', 'array', 'power', 'habitat', 'yards'].includes(d.kind) ||
      ![d.x, d.z, d.halfX, d.halfZ, d.base].every(
        (v) => Number.isFinite(v) && Math.abs(v) <= 100000,
      ) ||
      d.halfX <= 0 ||
      d.halfZ <= 0 ||
      !Array.isArray(d.blocks) ||
      d.blocks.length > 64 ||
      d.seed !== d.seed >>> 0
    )
      throw new RangeError('Invalid district')
    for (const b of d.blocks) {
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
  }
}

// All footprint, elevation and industry choices come from the site chart.
// A stable lot-level finish varies the architecture without changing it.
export function orders(world: WorldKey, plan: District[]) {
  check(plan)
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
  const ice = world.theme === 'ice',
    desert = world.theme === 'badlands'
  for (let i = 0; i < plan.length; i++) {
    const d = plan[i],
      family = d.kind
    add('apron', 0, 'mass', {
      block: [d.x, d.z, d.halfX, d.halfZ, 20],
      base: d.base - 19,
      turn: 0,
      tint: (d.seed % 977) / 977,
      tile: i,
    })
    for (const block of d.blocks) {
      const [x, z, u, v] = block
      let id =
        d.seed ^
        world.seed ^
        Math.imul(Math.round(x * 64), 0x7feb352d) ^
        Math.imul(Math.round(z * 64), 0x846ca68b)
      id = Math.imul(id ^ (id >>> 16), 0x27d4eb2d)
      const tint = ((id ^ (id >>> 15)) >>> 0) / 4294967296
      // Long axes run across loading bays. Habitat cores get freer orientation.
      const wide = family === 'habitat' ? (id >>> 8) & 1 : Number(u < v)
      const turn = (wide + (id & 2)) * Math.PI * 0.5
      // A district shares a purpose. Individual buildings carry distinct
      // production roles and different amounts of tower or deck area.
      const count = family === 'habitat' ? 5 : 3
      const region = ice ? 2 : desert ? 1 : 0
      const alt = ((id >>> 13) + region) % count
      const lot = { block, base: d.base, turn, tint, tile: i }
      add(family, alt, 'mass', lot)
      add(family, alt, 'fittings', lot)
      add(family, 0, 'services', lot)
      if (
        (family === 'power' && alt < 2) ||
        family === 'yards' ||
        family === 'cargo' ||
        (family === 'array' && !alt)
      )
        add(family, 0, 'motion', lot)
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
  const spin = motion === 'array' ? 0.119 : motion === 'power' ? 0.574 : 0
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
  buffer[offset] = (c * sx) / radius
  buffer[offset + 2] = (-s * sz) / radius
  buffer[offset + 5] = h / (2 * radius)
  buffer[offset + 8] = (s * sx) / radius
  buffer[offset + 10] = (c * sz) / radius
  buffer[offset + 12] = x + c * u * trolley
  buffer[offset + 13] = lot.base + 0.5 * h
  buffer[offset + 14] = z - s * v * trolley
  buffer[offset + 15] = 1
}

export const tileSize = 128
// Rasterise roof prisms onto their shared platform. A one-channel atlas
// keeps long occlusion paths independent of the near terminal's shadow map.
// The 1-pixel guard prevents sampling across neighbouring parcels.
export function occlusion(
  plan: District[],
  side: number,
  sun: { x: number; y: number; z: number },
) {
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
