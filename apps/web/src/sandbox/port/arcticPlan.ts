import { additionalBounds } from './arcticLinks'
import type { Footprint } from './layout'
import type { V } from '../vessel/geometry'

// Frost. Site-local metres, +Y up, +X east, +Z south. This description is
// deliberately free of Babylon, the DOM and the render loop. The headless
// worker includes layout-ice.json, a tested snapshot of these obstacles.
export const frost = {
  pavement: [2150, 1810],
  grade: [2190, 1860],
  clear: [80, 1550],
  massDriver: { x: -1150, z: -145, yaw: 0.391, deck: 82 },
  concourse: { x: 455, z: 30, radius: 1078, turn: 1.33, arcCount: 42, deck: 97 },
  railway: { x: 2040, z: 1660, r: 322, h: 61 },
} as const

// Shared Cartesian construction frame for the runway-independent launch
// structure. u runs between the two feet and v increases up the guideway.
export function sled(u: number, y: number, v: number): V {
  const { x, z, yaw } = frost.massDriver
  return [x + u * Math.cos(yaw) + v * Math.sin(yaw), y, z + v * Math.cos(yaw) - u * Math.sin(yaw)]
}
export function polar(radius: number, y: number, angle: number): V {
  const { x, z } = frost.concourse
  return [x + radius * Math.cos(angle), y, z + radius * Math.sin(angle)]
}
export const rails = [
  [-1370, 144],
  [-1260, 194],
  [-1100, 209],
  [-969, 301],
  [-741, 333],
  [-601, 449],
  [-184, 449],
  [159, 398],
  [306, 315],
  [693, 312],
  [837, 339],
  [1085, 272],
  [1210, 195],
  [1350, 156],
] as const
// clear span station, transverse radius, arch rise, width in station
export const bows = [
  [-383, 368, 425, 114],
  [789, 243, 245, 74],
] as const
// Position and elevation of each distinct crown on the observation gallery.
export const watch = [
  [-1.166, 1083, 308],
  [-0.463, 1125, 486],
  [0.312, 1098, 361],
  [1.069, 1095, 417],
] as const

// Pairs of docks with a heated vestibule, pressure dome, or deicing stand.
export const docks = [
  [1, -1238, 0],
  [1, -835, 1],
  [1, -417, 1],
  [1, 0, 2],
  [1, 414, 0],
  [1, 823, 1],
  [1, 1220, 2],
  [-1, -1232, 2],
  [-1, -834, 0],
  [-1, -418, 2],
  [-1, 0, 0],
  [-1, 407, 1],
  [-1, 818, 0],
  [-1, 1219, 2],
] as const
// Outside the two primary structures. Each array entry holds half-sizes
// as well as the maximum vertical clearance above the physical apron.
export const fieldWorks: Footprint[] = [
  [-1765, 246, 163, 237, 152],
  [-1621, 800, 252, 234, 213],
  [-1641, 1262, 217, 158, 106],
  [-1028, 1361, 340, 119, 82],
  [-1138, 951, 101, 271, 128],
  [-989, -1320, 224, 181, 137],
  [-704, -986, 134, 204, 134],
  [-652, -396, 106, 282, 99],
  [-564, 27, 69, 144, 76],
  [829, -185, 237, 243, 172],
  [751, 390, 184, 203, 96],
  [649, -703, 118, 163, 112],
  [587, 742, 93, 154, 114],
  [1621, 1184, 219, 266, 158],
  [1555, -1168, 238, 272, 189],
  [1110, 1436, 182, 94, 106],
  [977, -1404, 232, 106, 85],
]
export const railStops: Footprint[] = [
  [-2040, -416, 65, 148, 111],
  [2040, 193, 65, 148, 111],
  [-708, -1660, 148, 65, 103],
  [735, 1660, 148, 65, 107],
]

function shadow(points: V[], top: number, reserve: number): Footprint {
  const xs = points.map((p) => p[0]),
    zs = points.map((p) => p[2])
  const left = Math.floor(Math.min(...xs) - reserve),
    right = Math.ceil(Math.max(...xs) + reserve)
  const near = Math.floor(Math.min(...zs) - reserve),
    far = Math.ceil(Math.max(...zs) + reserve)
  return [(left + right) * 0.5, (near + far) * 0.5, (right - left) * 0.5, (far - near) * 0.5, top]
}

function rectangles() {
  const parts: Footprint[] = []
  const { x, z, r } = frost.railway
  const { turn, arcCount } = frost.concourse
  // Keep the overhead portions of the express clear of the approach.
  for (const s of [-1, 1]) {
    parts.push([0, s * z, x - r + 3, 24, 80], [s * x, 0, 24, z - r + 3, 80])
    for (const d of [-1, 1]) {
      const p = (i: number): V => [
        s * (x - r + r * Math.cos((i * Math.PI) / 16)),
        0,
        d * (z - r + r * Math.sin((i * Math.PI) / 16)),
      ]
      for (let j = 0; j < 8; j++) parts.push(shadow([p(j), p(j + 1)], 80, 26))
    }
  }
  parts.push(...railStops)
  for (let i = 1; i < rails.length; i++) {
    const pair = rails.slice(i - 1, i + 1)
    parts.push(
      shadow(
        pair.flatMap(([v, r]) => [sled(-r, 0, v), sled(r, 0, v)]),
        171,
        19,
      ),
    )
  }
  for (const [v, r, h, span] of bows) {
    const sides = (u: number) => [sled(u, 0, v - span * 0.55), sled(u, 0, v + span * 0.55)]
    parts.push(shadow([...sides(r + 49), ...sides(-r - 49)], h + 175, 13))
  }
  for (let i = 0; i < arcCount; i++) {
    const points = [i, i + 0.5, i + 1].flatMap((j) => {
      const a = ((2 * j) / arcCount - 1) * turn
      return [polar(731, 0, a), polar(1395, 0, a)]
    })
    parts.push(shadow(points, 240, 13))
  }
  for (const [a, r, h] of watch) parts.push(shadow([polar(r, 0, a)], h + 3, 177))
  for (const [s, z, kind] of docks) parts.push([s * 319, z, 164, 189, [123, 162, 98][kind]])
  parts.push(...fieldWorks)
  for (const s of [-1, 1]) {
    parts.push([s * 117, 0, 34, 1498, 5.6])
    for (let i = -9; i <= 9; i++) parts.push([s * 85, i * 158, 3.8, 3.8, 26])
  }
  return parts
}
export const arcticBounds = [...rectangles(), ...additionalBounds]
