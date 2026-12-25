import type { MotorRole, Terminal } from './index'

export type Frame = {
  nose: number
  tail: number
  half: number
  wheel: number
  axles: number[]
  paint: number
}
export const frames: Record<MotorRole, Frame> = {
  tanker: {
    nose: 4.65,
    tail: -4.66,
    half: 1.36,
    wheel: 0.581,
    axles: [-3.33, -1.858, 3.09],
    paint: 0xebdfc0,
  },
  cargo: {
    nose: 4.62,
    tail: -4.66,
    half: 1.39,
    wheel: 0.604,
    axles: [-3.28, -1.82, 3.13],
    paint: 0xb75a2d,
  },
  service: {
    nose: 4.43,
    tail: -4.55,
    half: 1.39,
    wheel: 0.567,
    axles: [-3.28, -1.78, 2.93],
    paint: 0xba4530,
  },
  tug: {
    nose: 3.32,
    tail: -3.34,
    half: 1.43,
    wheel: 0.515,
    axles: [-1.99, -0.695, 0.602, 1.89],
    paint: 0xd69237,
  },
  crane: {
    nose: 4.61,
    tail: -4.68,
    half: 1.48,
    wheel: 0.634,
    axles: [-3.41, -1.95, 1.72, 3.16],
    paint: 0xd99d43,
  },
  plow: {
    nose: 2.94,
    tail: -4.65,
    half: 1.42,
    wheel: 0.558,
    axles: [-3.43, -2.104, -0.772, 0.554, 1.882],
    paint: 0xd87127,
  },
  carrier: {
    nose: 6.14,
    tail: -6.15,
    half: 1.813,
    wheel: 0.529,
    axles: [-4.77, -3.37, 3.37, 4.77],
    paint: 0xbe7c33,
  },
}

// Distances to the two rolling planes. Track pitch runs through the
// centre of the shoe, wheels run through their contact patch.
export function belted(role: MotorRole, site: Terminal) {
  return (
    role === 'plow' || role === 'tug' || role === 'cargo' || (role === 'carrier' && site === 'frost')
  )
}
export const rimDepth = (role: MotorRole) => (role === 'carrier' || role === 'tug' ? 0.272 : 0.222)
export const shoeHalfWidth = (role: MotorRole) => (role === 'plow' ? 0.242 : 0.298)
export const offset = (role: MotorRole, site: Terminal) =>
  frames[role].half - (belted(role, site) ? shoeHalfWidth(role) + 0.052 : rimDepth(role) + 0.113)

// The smaller, free-running wheels bear against the inside of the
// cargo belt. Their angular speed differs from that of the drive hubs.
export const idlerRadius = 0.461
export const idlerHeight = 0.519
export const idlerStations = [-0.479, 0.733, 1.895] as const
// Maximum swivel before the inside shoulder reaches its recovery stop.
// The tightest Range taxi loop requires scrub at the inner contact patch.
export const steerLock = 0.48
