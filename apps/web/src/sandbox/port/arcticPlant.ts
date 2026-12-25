import { add, type V } from '../vessel/geometry'
import {
  type Motion,
  type Pose,
  type Yard,
  handrail,
  fan,
  course,
  slab,
  truss,
  aerial,
  conduit,
} from './fabrication'
import type { Outlet } from './vapour'
import { type Works, tau, tile, up, coat } from './kit'
import { alloy as c, pane, point, sides, vertical, umbilical } from './arcticSkin'
import { fieldWorks } from './arcticPlan'

// The engineering islands are outside the two inhabited galleries. Each
// stands on a short pile field with patch storage beneath the working deck.
function workshop(g: Works) {
  course(g, c.blue, [0, 0, 0], [0, 82, 87, 16], [4, 91, 94, 13], [7, 86, 88, 14], [13, 86, 88, 15])
  slab(g, c.slate, [0, 13, 0], [191, 193 * 0.019, 191], 18)
  for (const s of sides) {
    handrail(g, [s * 93, 14.87, -63], [s * 93, 14.87, 63], 18)
    for (let i = -3; i <= 3; i++) {
      const z = i * 20
      g.face(i % 2 ? tile.shutter : tile.vent, 87.8 * s, 9, z, 19.311, 7.78, s)
      g.beam(c.armour, [s * 86, 1, z + 9.8], [s * 94, 13, z + 9.8], 3.18, 2.65)
      g.lamp([89 * s, 10.93, z], c.lamp, 2.414)
    }
    pane(g, [-49, 9, s * 90], [49, 9, s * 90], 6.16, [0, 0, s], tile.offices)
    for (const x of [-63, 62]) {
      slab(g, c.armour, [x, 19, 79 * s], [22, 9.37, 18.25], 2.31)
      fan(g, x, 23.79, 79 * s, 6.517)
      g.lamp([x, 24, 88.1 * s], c.remote, 2.49)
    }
  }
}
function cryogenics(g: Works) {
  for (const y of [25, 41]) {
    for (const s of sides) {
      conduit(
        g,
        [
          [22 * s, 15, -88],
          [22 * s, y, -76],
          [11 * s, y, 4],
          [19 * s, y, 77],
          [19 * s, 15, 86],
        ],
        1.821,
        y === 25 ? c.copper : c.slate,
      )
    }
    truss(g, [-9, y, -75], [-9, y, 75], [0, 5.83, 0], 12, 0.831)
  }
  for (const s of sides)
    for (let j = -1; j <= 1; j++) {
      const a = 47 * s,
        z = 54 * j,
        h = 52 + 14 * ((j * s + 1) % 3)
      vertical(
        g,
        a,
        z,
        1,
        [
          [14, 0, c.shale],
          [14, 24, c.armour],
          [19, 24, c.blue],
          [20, 20, c.zinc],
          [h - 7, 20, c.red],
          [h - 4, 20.3, c.slate],
          [h - 2, 20, c.zinc],
          [h + 4, 18, c.linen],
          [h + 8, 13, c.zinc],
          [h + 11, 0, c.slate],
        ],
        24,
      )
      for (let i = 0; i < 10; i++) {
        const r = (i * tau) / 10
        const q = (d: number, y: number) => point(a + d * Math.cos(r), y, z + d * Math.sin(r))
        g.pipe(c.slate, q(21, 16), q(20.4, h - 7), 0.673, 7)
      }
      for (const y of [h - 21, h - 13, h - 6])
        g.g.band(coat(c.armour), [a, y, z], 0, 1.569, 21.526, 19.11, 0, 24, up)
      g.face(tile.number, s * 67.53, h - 17.6, z, 9.6, 5.38, s)
      g.pipe(c.armour, [a, h + 9, z], [a, h + 13, z], 5.21, 12)
      g.lamp([a, h + 14, z], 0xff431c, 3.45, 1)
      g.pipe(c.blue, [a - 6 * s, 27, z], [9 * s, 24, z], 2.73, 13)
      umbilical(g, [a, 36, z], [15 * s, 38, z + 13], 11, 0.62, c.shadow)
    }
  aerial(g, [8, 20, 63], 61)
}
function radarBase(g: Works) {
  vertical(g, 0, 0, 1, [
    [14, 0, c.shadow],
    [14, 67, c.blue],
    [17, 72, c.zinc],
    [20, 62, c.armour],
    [26, 59, c.glazing],
    [33, 53, c.blue],
    [38, 44, c.zinc],
    [39, 25, c.shadow],
    [40, 25, c.armour],
    [41, 0, c.armour],
  ])
  for (let i = 0; i < 19; i++) {
    const a = (i * tau) / 19,
      b = ((i + 1) * tau) / 19
    const p = (r: number, θ: number, h: number) => point(r * Math.cos(θ), h, r * Math.sin(θ))
    pane(g, p(58, a, 30), p(58, b, 30), 6.89, p(1, a, 0), tile.windows)
    g.beam(c.armour, p(64, a, 15), p(47, a, 37), 4.29, 3.712)
    g.lamp(p(61, a, 25), c.lamp, 3.847)
  }
}
function aerialDish(g: Works) {
  const pivot = point(0, 56, 0)
  const y = Math.cos(0.285),
    s = Math.sin(0.285)
  const axes: [V, V, V] = [
    [s, y, 0],
    [y, -s, 0],
    [0, 0, -1],
  ]
  const pointAt = (a: number, r: number, h: number) => {
    const x = r * Math.cos(a),
      z = r * Math.sin(a)
    return add(pivot, [s * h + y * x, y * h - s * x, z])
  }
  const outer: [number, number][] = [
    [4.1, 0],
    [4.7, 16],
    [6.7, 32],
    [10, 49],
    [14.5, 67],
    [16.1, 67],
    [16.1, 65],
    [11.2, 49],
    [7.78, 32],
    [5.86, 16],
    [5.2, 0],
  ]
  g.g.turn(coat(c.zinc), pivot, outer, 56, axes)
  g.pipe(c.blue, [0, 40, 0], [0, 61, 0], 12, 20, 7)
  for (let i = 0; i < 40; i++) {
    const a = (i * tau) / 40
    const p = pointAt(a, 65, 14)
    g.beam(c.shale, pointAt(a, 13, 3.2), p, 1.247, 1.736)
    if (i % 5 === 0) {
      g.beam(c.slate, pointAt(a, 63, 15), pointAt(a, 3.4, 35), 0.661, 0.792)
      g.lamp(p, c.remote, 3.11)
    }
  }
  g.pipe(c.red, pointAt(0, 0, 31.4), pointAt(0, 0, 38), 4.38, 14, 2.3)
  g.lamp(pointAt(0, 0, 38.5), 0xff4817, 4.71, 1)
}
function splitStacks(g: Works) {
  // Steam exchangers share a zigzag central service stair, alternating
  // room lights and short external catwalks.
  for (const s of sides) {
    course(
      g,
      c.blue,
      [44 * s, 0, 0],
      [14, 33, 77, 9],
      [25, 36, 81, 8],
      [55, 35, 72, 7],
      [62, 29, 73, 6],
    )
    for (let i = -2; i <= 2; i++) {
      const z = 27 * i,
        h = 74 + 8 * ((i + 2) % 3)
      g.face(i % 2 ? tile.vent : tile.ribbon, s * 80, 41, z, 26.13, 29.54, s)
      g.pipe(c.armour, [44 * s, 59, z], [44 * s, 65, z], 11.82, 16)
      g.pipe(c.zinc, [44 * s, 65, z], [44 * s, h, z], 8.67, 24, 6.37)
      g.pipe(c.red, [44 * s, h - 6, z], [44 * s, h - 0.84, z], 7.138, 16)
      g.g.band(coat(c.blue), [44 * s, h, z], 0, 2.24, 8.6, 5.42, 0, 24, up)
      g.lamp([44 * s, h + 2, z], 0xe74b22, 3.031, 1)
      g.beam(c.red, [88 * s, 16, z - 14], [73 * s, 59, z - 14], 4.113, 6.78)
    }
    truss(g, [80 * s, 47, -72], [80 * s, 47, 72], [0, 6.41, 0], 21, 0.773)
    for (const z of [-54, 0, 54]) {
      truss(g, [12 * s, 56, z], [-12 * s, 56, z], [0, 8, 0], 5, 1.521)
      g.lamp([82 * s, 52, z], c.remote, 3.15)
    }
  }
  for (let i = 0; i < 8; i++) {
    const a = 16 + i * 4.6
    g.beam(c.slate, [-7, a, -66], [7, a + 4.6, -40], 2.66, 1.17)
    g.beam(c.slate, [-7, a + 4.6, -66], [7, a, -40], 2.66, 1.17)
  }
}

function manifold(g: Works) {
  for (let j = 0; j < 3; j++) {
    const z = (j - 1) * 57
    const axis: [V, V, V] = [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ]
    const q: V = [0, 37, z]
    g.g.turn(
      coat(c.slate),
      q,
      [
        [-81, 0],
        [-78, 9],
        [-67, 17],
        [-58, 19.19],
        [55, 19.19],
        [71, 17],
        [82, 10],
        [86, 0],
      ],
      32,
      axis,
    )
    for (let k = 0; k < 7; k++) {
      const x = -58 + 19 * k
      g.g.band(coat(k === 1 ? c.red : c.shale), q, x - 1.2, x + 1.2, 20.4, 18.1, 0.52, 24)
      g.beam(c.blue, [x, 15, z - 21], [x, 15, z + 21], 4.67, 8.976)
      g.beam(c.armour, [x, 16, z - 21], [x, 31, z - 13], 4.11, 4.983)
      g.beam(c.armour, [x, 16, z + 21], [x, 31, z + 13], 4.11, 4.983)
    }
    g.pipe(c.copper, [-44, 55, z], [47, 55, z], 3.761, 12)
    g.face(tile.service, -81.211, 37, z, 8.15, 8.51, -1)
    g.lamp([-81.7, 37, z], c.remote, 3.481)
    g.lamp([83.41, 38, z], c.lamp, 3.243)
  }
  for (const side of sides) {
    truss(g, [side * 34, 62, -79], [side * 34, 62, 79], [0, 8.67, 0], 21, 0.917)
    g.pipe(c.copper, [side * 34, 66, -74], [side * 34, 66, 74], 2.622, 11)
    for (let j = -2; j <= 2; j++)
      g.beam(c.blue, [34 * side, 16, 29 * j + 13], [34 * side, 62, 29 * j + 13], 1.812)
  }
}

export function buildPlant(y: Yard) {
  const recipes = [
    cryogenics,
    splitStacks,
    manifold,
    cryogenics,
    radarBase,
    splitStacks,
    manifold,
    radarBase,
    manifold,
    radarBase,
    splitStacks,
    cryogenics,
    manifold,
    cryogenics,
    radarBase,
    splitStacks,
    manifold,
  ]
  const mobile: Motion[] = [],
    steam: Outlet[] = []
  for (const [i, [x, z, u, v, h]] of fieldWorks.entries()) {
    const work = recipes[i]
    const sx = (u - 3) / 100,
      sy = h / 100,
      sz = (v - 3) / 100
    const pose: Pose = [x, 0, z, 0, sx, sy, sz]
    y.order('Frost • bulkheads', workshop, pose)
    y.order('Frost • utility ' + recipes.indexOf(work), work, pose)
    if (work === radarBase) {
      const r = Math.min(sx, sz)
      mobile.push((t) => [x, 0, z, (i % 5) * 0.3 + t * 0.024, r, sy, r])
    } else if (work === splitStacks) {
      for (const s of sides) steam.push([x + 44 * s * sx, 92 * sy, z, 2.237 * sx])
    } else if (work === cryogenics) steam.push([x + 47 * sx, 92 * sy, z + 54 * sz, 2.84])
  }
  y.motion('Frost • telemetry dishes', aerialDish, ...mobile)
  return steam
}
