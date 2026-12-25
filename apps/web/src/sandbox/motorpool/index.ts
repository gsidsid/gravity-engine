import type { Works } from '../port/kit'
import { Rig } from './shop'
import { running } from './running'
import { fieldKit } from './terminal'
import { cab } from './cab'
import { crane, freight } from './freight'
import { tanker, plow, tug, service } from './equipment'

export const roles = ['tanker', 'cargo', 'tug', 'service', 'crane', 'plow', 'carrier'] as const
export type MotorRole = (typeof roles)[number]
export type Terminal = 'range' | 'frost' | 'copper'
export type MotorOptions = {
  /** Terminal-specific shell, environment kit and operator livery. */
  site?: Terminal
  x?: number
  z?: number
  /** +1 faces the positive Z road tangent, -1 faces the reverse. */
  s?: number
  /** Cab enamel as 0xRRGGBB. */
  paint?: number
  /** Deterministic choice of fleet markings, body, fittings and payload. */
  variant?: number
  detail?: 'near' | 'road'
  /** Maximum envelope under an existing gantry, measured from the road. */
  heightLimit?: number
}

/** Append one reusable prototype, with no mesh, material, texture or
 * per-frame allocations of its own. Use Yard.order or Yard.motion to place
 * fleets. A parking bay can rotate an already designed prototype by π. */
export function motor(g: Works, role: MotorRole, options: MotorOptions = {}) {
  const { x = 0, z = 0, s = 1, heightLimit } = options
  if (
    !roles.includes(role) ||
    !Number.isFinite(x + z) ||
    Math.abs(s) !== 1 ||
    (heightLimit !== undefined && (!Number.isFinite(heightLimit) || heightLimit < 2.7))
  )
    throw RangeError('Invalid ground vehicle placement')
  const { pos, norm } = g.g,
    start = pos.length,
    first = g.lamps.length
  const rig = new Rig(g, role, options)
  running(rig)
  cab(rig)
  switch (role) {
    case 'crane':
      crane(rig)
      break
    case 'tanker':
      tanker(rig)
      break
    case 'service':
      service(rig)
      break
    case 'plow':
      plow(rig)
      break
    case 'tug':
      tug(rig)
      break
    case 'cargo':
    case 'carrier':
      freight(rig)
      break
  }
  fieldKit(rig)
  let scale = 1
  const floor = 1.29
  if (heightLimit !== undefined) {
    let top = 0
    for (let i = start + 1; i < pos.length; i += 3) top = Math.max(top, pos[i])
    scale = Math.min(1, (heightLimit - floor) / (top - floor))
  }
  if (!x && !z && s === 1 && scale === 1) return
  const y = (v: number) => (v > floor ? floor + (v - floor) * scale : v)
  for (let i = start; i < pos.length; i += 3) {
    pos[i] = x + s * pos[i]
    pos[i + 2] = z + s * pos[i + 2]
    norm[i] *= s
    norm[i + 2] *= s
    if (scale < 1 && pos[i + 1] > floor) {
      pos[i + 1] = y(pos[i + 1])
      norm[i + 1] /= scale
      const length = Math.hypot(norm[i], norm[i + 1], norm[i + 2])
      norm[i] /= length
      norm[i + 1] /= length
      norm[i + 2] /= length
    }
  }
  for (let i = first; i < g.lamps.length; i++) {
    const a = g.lamps[i].at
    a[0] = x + s * a[0]
    a[1] = y(a[1])
    a[2] = z + s * a[2]
  }
}

// Select stock for one reusable prototype. Share its livery between every
// placement and LOD, independently of production order and simulation time.
export function fleet(site: Terminal, index: number, role?: MotorRole) {
  const serial = index >>> 0
  const order: Record<Terminal, MotorRole[]> = {
    range: ['carrier', 'tanker', 'crane', 'service', 'cargo', 'tug', 'cargo', 'carrier', 'service'],
    frost: ['plow', 'service', 'crane', 'tanker', 'tug', 'carrier', 'cargo', 'plow', 'tug'],
    copper: ['cargo', 'carrier', 'tanker', 'crane', 'tug', 'service', 'carrier', 'cargo', 'crane'],
  }
  const finish = {
    range: [
      0xc5c1ad, 0x617b83, 0xad8641, 0x4c616e, 0x924829, 0x99a5a1, 0x465459, 0xc98349, 0x857a60,
      0x437381, 0xb04730,
    ],
    frost: [
      0xc5662a, 0x647787, 0xb1472c, 0xbcc8c3, 0xbb8326, 0x3b4c57, 0x8b9ea9, 0xd4d2b7, 0x874427,
      0x5b8589, 0xc99449,
    ],
    copper: [
      0xb09977, 0x985336, 0x4f5d58, 0x8a7866, 0x506975, 0xd9c6a4, 0x955c34, 0xba8c54, 0xa34130,
      0x407573, 0xc1b094,
    ],
  }[site]
  const plan = order[site]
  const slot = serial % plan.length
  const kind = role ?? plan[slot]
  // Keep each platform's first issue and rotate through every livery,
  // load and service module before repeating any of them. Count prior
  // occurrences arithmetically so out-of-order lookups also reproduce it.
  const first = role ? 0 : plan.indexOf(kind)
  let rank = role ? serial : 0
  if (!role) {
    for (let i = 0; i < plan.length; i++)
      if (plan[i] === kind) rank += Math.floor(serial / plan.length) + Number(i < slot)
  }
  const salt = site === 'frost' ? 17 : site === 'copper' ? 29 : 0
  const variant = (Math.imul(first, 0x9e3779b1) + salt + rank) >>> 0
  return {
    role: kind,
    site,
    variant,
    paint: finish[variant % finish.length],
  }
}
