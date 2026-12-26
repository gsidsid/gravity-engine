import type { Lot } from '../survey'
import type { Region } from '../engineering'
import { boxHeight, head } from './load'
import { deck, railAxis, runway, transfer } from './yard'

// One drive prescription per surveyed lot. The end trucks ride the physical
// rail, the trolley crosses the bridge, and only the hanging line changes
// length. Playback uses absolute time, including negative replay and jumps.
export const railHeight = 0.251
export const cordX = 0.815
export const cordZ = 1.069
export const cabX = -2.917

export function chart(lot: Lot, alt: number, region: Region) {
  const [x, z, u, v, h] = lot.block
  const c = Math.cos(lot.turn),
    s = Math.sin(lot.turn)
  const turned = Math.abs(s) > 0.5
  const width = (turned ? v : u) * 2,
    depth = (turned ? u : v) * 2
  const height = h + 3.42,
    y = lot.base - 3.42
  const floor = (deck / 20) * height,
    top = (runway / 20) * height,
    shoulder = (railAxis / 20) * depth
  // Position, parcel tint and crew determine duty cycle. Adjacent yards
  // with the same manufacturer must not start or reverse in lockstep.
  const v0 = Math.sin(x * 0.27 + z * 11.61 + lot.tint * 14.2) * 43758.5453
  const shift = v0 - Math.floor(v0)
  // Cast-iron bumper stops need space beyond the travelling end trucks.
  const motion = Math.max(0, Math.min(width * 0.271, width * 0.429 - 4.627))
  const axis = (transfer / 20) * depth
  const hall =
    region === 'alpine'
      ? 2.0055
      : region === 'ice'
        ? alt === 2
          ? 2.13
          : 2.11
        : alt === 0
          ? 2.12
          : 2.17
  // The far return walls of the hot-weather screen and ore hall stand
  // farther out. Shorten the run at each blunt end of the chamfered slab.
  const length = width * (region === 'alpine' ? 0.887 : region === 'ice' ? 0.772 : 0.852)
  const shuttleDeck = (hall / 20) * height
  const offset =
    region === 'badlands' ? (alt === 0 ? -0.004 : -0.0035) : region === 'ice' && alt !== 2 ? 0.007 : 0
  const rail = axis + offset * depth
  const wall =
    region === 'alpine' ? 9.4 : region === 'ice' ? (alt === 2 ? 9.45 : 9.01) : alt === 0 ? 9.617 : 9.585
  const room = Math.min(0.5 * depth + rail, (-wall / 20) * depth - rail)
  // This is a standard pallet carrier. Never squash a drive, cab door or
  // running gauge just to make it fit an undersized service ledge.
  const cabZ = -shoulder + 0.036 * depth + 2.21
  const usable = length > 16.38 && room >= 0.604 && height > 11
  return {
    lot,
    alt,
    region,
    x,
    y,
    z,
    c,
    s,
    width,
    depth,
    height,
    floor,
    top,
    shoulder,
    cabZ,
    shift,
    motion,
    length,
    rail,
    shuttleDeck,
    usable,
  }
}
export type Rig = ReturnType<typeof chart>

function ease(t: number) {
  return t * t * t * (10 + t * (-15 + 6 * t))
}

// Transit legs and hold times are independent. At the peak of this
// minimum-jerk curve, velocity is 1.875 times its mean.
export function delivery(q: Rig, time: number) {
  const reach = q.length * 0.5 - 3.713
  const v = 2.75 + 0.614 * q.shift
  const run = (1.875 * reach * 2) / v
  const dock = 5.1 + 4.82 * q.shift
  const intake = 7.5 + 6.61 * q.shift
  const period = 2 * run + dock + intake
  let t = (time / period + q.shift - Math.floor(time / period + q.shift)) * period
  if (t < run) return reach * (2 * ease(t / run) - 1)
  t -= run + dock
  if (t < 0) return reach
  if (t < run) return reach * (1 - 2 * ease(t / run))
  return -reach
}

export function stations(q: Rig) {
  const a = -q.motion,
    b = q.motion * (0.69 + 0.28 * q.shift)
  const near = -q.depth * 0.159
  const far = q.depth * 0.056
  return { a, b, near, far }
}

export function cycle(q: Rig, time: number) {
  const high = q.top - Math.max(2.7, (q.top - q.floor) * 0.241, q.depth * 0.023 + 1.07)
  const low = Math.min(high, q.floor + head + boxHeight)
  // Stay in the two unobstructed lanes. Local containers line the other
  // edge. Approach either docking station before paying out the ropes.
  const { a, b, near, far } = stations(q)
  const run = Math.max(9, (1.875 * (b - a)) / 3.32)
  const traverse = Math.max(7, (1.875 * (far - near)) / 1.83)
  const lift = (1.875 * (high - low)) / 1.48
  const dwell = 4.2 + q.shift * 7.1
  const duty = 2 * lift + dwell + Math.max(run, traverse) + 1.22
  let t = (time / (2 * duty) + q.shift - Math.floor(time / (2 * duty) + q.shift)) * (2 * duty)
  const reverse = t >= duty
  if (reverse) t -= duty
  const feed = t - 2 * lift - dwell - 0.61
  const x = ease(Math.min(1, Math.max(0, feed / run)))
  const z = ease(Math.min(1, Math.max(0, feed / traverse)))
  const load =
    t < lift
      ? ease(t / lift)
      : t < lift + dwell
        ? 1
        : t < 2 * lift + dwell
          ? 1 - ease((t - lift - dwell) / lift)
          : 0
  return {
    x: a + (b - a) * (reverse ? 1 - x : x),
    z: near + (far - near) * (reverse ? 1 - z : z),
    y: high + (low - high) * load,
  }
}
