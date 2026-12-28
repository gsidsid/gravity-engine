import { airport } from '../citykit/letterpress/airport'
import type { Yard, Pose, Motion } from './fabrication'
import { course, slab, truss, facade, handrail, aerial, fan, conduit } from './fabrication'
import { type Works, tile } from './kit'
import type { V } from '../vessel/geometry'
import { sides, alloy as c, skin, vertical, phase } from './arcticSkin'
import { pockets, links } from './arcticLinks'
import { type Station, outfit } from './groundOps'
import type { Outlet } from './vapour'

// Desalination, departure and freight handling follow independent spokes
// anchored to the actual slabs. The central strip remains open to the sky.
function serviceLink(g: Works, k: number, near: boolean) {
  const liquid = k === 0,
    personnel = k === 1
  const surface = liquid ? c.slate : personnel ? c.linen : c.blue
  slab(g, c.shale, [0, -3.44, 0], [14.21, 2.43, 48.011], 0.631)
  if (personnel) {
    skin(
      g,
      (t, u, v) => [u, v, 48 * t - 24],
      [
        [-6.42, -2.4, c.armour],
        [6.42, -2.4, c.blue],
        [7.49, -0.11, c.zinc],
        [6.31, 5.78, c.slate],
        [4.71, 7, c.blue],
        [-3.87, 7, c.slate],
        [-6.631, 5.338, c.armour],
        [-7.61, 0.31, c.blue],
      ],
      4,
    )
    for (const s of sides) {
      g.face(tile.transit, s * 7.423, 2.617, 0, 46.2, 4.33, s)
      g.face(tile.orange, s * 7.47, 0.739, 0, 44.11, 0.227, s)
      for (let j = -3; j <= 3; j++) {
        const z = j * 7.9
        g.beam(c.armour, [s * 7.71, -2.121, z], [s * 6.227, 5.87, z], 0.671, 0.613)
        g.beam(c.zinc, [s * 6.272, 5.791, z], [s * 4, 7.51, z], 0.511, 0.861)
      }
    }
  } else if (liquid) {
    for (const u of [-4, 0, 4]) {
      const v = u ? 1.719 : 2.242
      g.pipe(u ? c.zinc : c.copper, [u, -0.18, -24.12], [u, -0.18, 24.12], v, near ? 20 : 8)
      if (near) {
        for (const z of [-21, -11, -1, 12, 20])
          g.pipe(c.blue, [u, -0.18, z], [u, -0.18, z + 0.441], v + 0.13, 17)
      }
    }
    for (const s of sides) {
      g.beam(c.blue, [6.32 * s, -2.311, -24], [6.32 * s, -2.311, 24], 0.68, 0.94)
      if (near) handrail(g, [6.1 * s, -1.981, -23.9], [6.1 * s, -1.981, 23.9], 16)
    }
  } else {
    for (const s of sides) {
      truss(g, [6.1 * s, -1.19, -24], [6.1 * s, -1.19, 24], [0, 6.21, 0], 6, 0.613, c.blue)
      g.box(c.zinc, [6.1 * s, 5.131, 0], [1.411, 0.517, 48])
      for (const d of sides) {
        const q = s * 3.217
        slab(g, c.shadow, [q, -0.96, d * 12], [5.21, 1.714, 21.291], 0.4)
        g.face(tile.checker, q + s * 2.641, -0.83, d * 12, 9.41, 0.459, s)
      }
    }
  }
  for (const s of sides) {
    g.beam(c.shale, [7.244 * s, -3.536, -24], [7.244 * s, -3.536, 24], 0.894, 0.772)
    g.beam(surface, [s * 7.43, -2.763, -24], [s * 7.43, -2.763, 24], 0.529, 0.56)
    g.lamp([s * 7.931, -2.48, s * 17], personnel ? c.lamp : c.remote, 3.61)
    if (near) {
      for (let i = -3; i <= 3; i++) {
        const z = 6.81 * i
        g.box(c.armour, [s * 7.459, -4.47, z], [1.362, 1.921, 1.121], 0.111)
        g.face(tile.ice, s * 8.214, -4.17, z, 0.717, 0.331, s)
      }
      g.pipe(c.red, [s * 7.68, -2.331, -24], [s * 7.68, -2.331, 24], 0.211, 9)
    }
  }
}
function pier(g: Works) {
  course(
    g,
    c.armour,
    [0, 0, 0],
    [0, 8, 6, 2.31],
    [5, 7, 6, 1.36],
    [8, 5, 4, 1.75],
    [46, 3, 3, 1.3],
    [55, 8, 4, 1.71],
  )
  slab(g, c.zinc, [0, 55, 0], [17.7, 1.97, 10.119], 1.367)
  for (const s of sides) {
    g.beam(c.blue, [5.4 * s, 7.12, 0], [7.11 * s, 54.23, 0], 2.49, 3.21)
    g.beam(c.red, [5.7 * s, 11.18, 0], [6 * s, 16.31, 0], 2.714, 3.691)
    g.face(tile.grid, 7.113 * s, 9.183, 0, 3.262, 3.42, s)
    g.face(tile.orange, 9.017 * s, 55, 0, 6.889, 0.461, s)
  }
}
function transferCell(g: Works) {
  slab(g, c.shale, [0, 0.711, 0], [5.17, 1.41, 18.721], 0.219)
  slab(g, c.blue, [0, 2.211, 0], [5.113, 3.817, 17.48], 0.48)
  for (const s of sides) {
    g.face(tile.container, 2.611 * s, 2.41, 0, 16.817, 3.441, s)
    facade(g, tile.equipment, [0, 2.572, s * 8.77], 3.711, 2.446, 'z', s)
    g.lamp([s * 2.718, 3.617, 7], c.lamp, 2.314)
  }
}
function demand(y: Yard) {
  const stands: Station[] = [],
    transfers: Motion[] = []
  for (const [index, [x, z, a, b, h, k]] of links.entries()) {
    const delta = Math.hypot(a - x, b - z)
    const turn = phase(Math.atan2(a - x, b - z))
    const n = Math.max(2, Math.ceil(delta / 51)),
      name = 'Frost • transfer ' + k
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n,
        u = x + t * (a - x),
        v = z + t * (b - z)
      y.order(name, (g) => serviceLink(g, k, false), [u, h, v, turn, 1, 1, delta / n / 48])
      if (i % 2 !== 1 || n < 3) continue
      y.order('Frost • transfer supports', pier, [u, 0, v, turn, 1, (h - 5.37) / 55, 1])
      if (k === 1 && i % 3)
        stands.push([
          'crew',
          u + Math.cos(turn * Math.PI * 0.5) * 8.97,
          0.091,
          v - Math.sin(turn * Math.PI * 0.5) * 8.97,
          turn,
          i,
        ])
    }
    if (k === 2) {
      const drift = (t: number) => 0.5 + (0.5 - 16 / delta) * Math.sin(0.077 * t + index * 1.213)
      const get = (t: number): Pose => [
        x + drift(t) * (a - x) + Math.cos(turn * Math.PI * 0.5) * 3.21,
        h + 0.071,
        z + drift(t) * (b - z) - Math.sin(turn * Math.PI * 0.5) * 3.21,
        turn,
      ]
      transfers.push(get)
    }
  }
  y.motion('Frost • transfer car', transferCell, ...transfers)
  for (let k = 0; k < 3; k++) y.detail('Frost • transfer ' + k, (g) => serviceLink(g, k, true), 228)
  outfit(y, 'frost', stands)
}

function sledStation(g: Works, k: number) {
  // Nominal unit [-100,100]². The nearest two piers carry a glazed
  // passenger interchange; the open side receives uncoupled freight.
  const tall = k === 0
  const left = tall ? -95 : -83,
    right = k === 2 ? 91 : 79
  course(g, c.shale, [0, 0, 0], [0, 94, 97, 24], [9, 91, 92, 13], [17, 87, 87, 11], [24, 88, 91, 12])
  slab(g, c.zinc, [0, 25, 0], [183, 3.8, 185], 14)
  g.roof(tile.deck, 0, 27.1, 0, 162.77, 169.4)
  for (const s of sides) {
    for (let i = -3; i <= 3; i++) {
      const z = i * 19.321
      g.beam(c.blue, [s * 92, 1, z], [s * 86, 24, z], 6.361, 6.17)
      g.beam(c.slate, [s * 94, 2, z], [s * 88, 19, z], 2.316, 4.03)
      g.face(tile.grid, s * 92.37, 11, z, 14, 13.317, s)
      if (i % 3 === 0) g.lamp([s * 92.131, 19.53, z], c.lamp, 4.287)
    }
    g.face(tile.ice, s * 91.619, 24.131, 0, 123.461, 0.714, s)
    const u = s < 0 ? left : right
    // Inspection plates above the gate seals. A removable half of each
    // snow hood exposes its fins, latches and lifting track.
    for (const j of [-1, 0, 1]) {
      const z = 71 * j,
        x = u * 0.71,
        y = 29.25
      slab(g, c.shadow, [x, 28, z], [16.311, 2.33, 12.417], 1.13)
      g.roof(tile.grating, x, y, z, 14.61, 11.61)
      const open = (k + j + s + 5) % 3
      for (const t of sides) {
        const a = x + 3.712 * t
        if (open === 1 && s === t) {
          fan(g, a, y + 0.04, z, 2.781)
          for (const dir of sides)
            g.pipe(c.copper, [a, 29.48, z + dir * 2.723], [a, 29.48, z + dir * 5.221], 0.223, 8)
        } else {
          g.roof(tile.armour, a, y + 0.084, z, 7.186, 10.718, open === 2 ? 0xbcb8ad : 0x8a929c)
        }
        for (const dir of sides) {
          const v = z + dir * 5.528
          g.beam(c.slate, [a - 3.51, 29.529, v], [a + 3.51, 29.529, v], 0.363, 0.391)
          g.box(c.red, [a + 2.67 * t, 29.76, v], [0.661, 0.261, 0.413])
        }
        const v = z + t * 7.31
        g.roof(tile.checker, x, 27.14, v, 17.347, 0.862, 0xd3c9b9)
      }
    }
    // Inset edge guidance sits above the 27.1 m paving and stays below
    // the feet and wheels of service equipment at 27.17 m.
    for (let j = -3; j <= 3; j++) {
      const z = 18.17 * j
      g.box(c.shadow, [84 * s, 27.019, z], [1.33, 0.208, 17.83])
      g.roof(j % 4 === 0 ? tile.orange : tile.ice, 84 * s, 27.146, z, 0.27, j === 0 ? 6.43 : 12.61)
      if (j % 3 === 0) g.lamp([84 * s, 27.158, z], j === 0 ? c.remote : c.lamp, 2.137)
    }
  }
}

function annex(g: Works, k: number) {
  // All dimensions are relative to the 27 m transfer deck. Place the
  // tall service wall on one side only and orient it towards the railway.
  if (k === 2) {
    for (let j = -1; j <= 1; j++) {
      const z = 46.11 * j
      const jacket = j === -1 ? c.armour : j === 1 ? c.blue : c.slate
      const high = j === 0 ? 36 : j > 0 ? 32 : 34
      vertical(
        g,
        -0.5,
        z,
        1,
        [
          [0, 0, c.shadow],
          [0, 22, c.armour],
          [3, 21, c.slate],
          [4, 21, c.zinc],
          [5, 20, c.shale],
          [9, 19.6, c.shadow],
          [10, 19.7, c.slate],
          [19, 19, jacket],
          [20, 21.232, c.zinc],
          [21, 22, jacket],
          [24, 21.5, j === 0 ? c.copper : c.slate],
          [25, 21.36, jacket],
          [high - 3, 20.4, j === 0 ? c.copper : c.zinc],
          [high - 1.7, 20.23, c.armour],
          [high, 19, c.slate],
          [high, 12, c.shadow],
          [high - 7, 10, c.shadow],
          [high - 7, 0, c.shadow],
        ],
        32,
      )
      // Different cooling duties share one footing. A separator cowl,
      // straight radiator and maintenance head each face the track.
      for (let i = 0; i < 18; i++) {
        const radius = (i: number, h: number, r: number): V => [
          -0.5 + r * Math.cos((i * Math.PI) / 9),
          h,
          z + r * Math.sin((i * Math.PI) / 9),
        ]
        const face = (h: number, w: number, r: number, id: number) => {
          const a = radius(i + 0.027, h, r),
            b = radius(i + 0.974, h, r)
          g.sheet(
            id,
            0xc9cbcb,
            [[a[0], h + w, a[2]], [b[0], h + w, b[2]], b, a],
            [a[0] + 0.5, 0, a[2] - z],
          )
        }
        const k = (i + 19 + j) % 6
        face(10, 8.86, 20.311, k === 1 ? tile.grid : k === 2 || j < 0 ? tile.vent : tile.armour)
        face(21.318, 2.23, 22.391, k === 4 ? tile.checker : tile.rib)
        g.beam(c.armour, radius(i, 5, 20.3), radius(i, 19, 19.61), 0.489, 0.47)
        if (k === 2 || k === 5) g.pipe(c.zinc, radius(i, 21.1, 21.9), radius(i, high, 20.1), 0.33, 7)
      }
      if (j < 0) fan(g, -0.5, high - 6.4, z, 8.713)
      if (j > 0) {
        truss(g, [-18, high + 1.13, z], [17, high + 1.13, z], [0, 2.33, 0], 9, 0.322, c.zinc)
        g.beam(c.slate, [-18, high, z], [17, high, z], 2.4, 3.33)
      }
      for (const s of sides) {
        g.beam(c.shale, [s * 22, 3, z], [s * 17, 31, z], 3.76, 5.29)
        g.pipe(c.red, [s * 21, 7, z + 4], [s * 18, 24, z + 4], 0.96, 8)
        g.lamp([-17, high, z + 9 * s], c.lamp, 3.98)
      }
    }
    for (const x of [-28.5, -24.6])
      conduit(
        g,
        [
          [0, 12, -62],
          [x, 12, -63],
          [x, 12, 62],
          [0, 12, 62],
        ],
        1.81,
        x < -25 ? c.red : c.zinc,
      )
  } else if (k === 1) {
    course(g, c.armour, [0, 0, 0], [0, 25, 65, 12], [6, 22, 67, 11], [36, 16, 52, 5], [43, 19, 49, 5])
    slab(g, c.shadow, [0, 45, 0], [48, 4.32, 119], 13)
    for (const s of sides) {
      truss(g, [s * 20, 44.54, -50], [s * 20, 44.54, 49], [0, 7.13, 0], 11, 1.413, c.blue)
      for (let j = -3; j <= 3; j++) {
        const z = j * 14.1
        g.face(j % 3 === 2 ? tile.ribbon : tile.grid, s * 22, 21.6, z, 13.93, 22.7, s)
        g.beam(c.zinc, [s * 24, 6, z - 6.61], [s * 19, 44, z - 6.61], 1.481)
        g.lamp([s * 21, 36, z], c.remote, 4.21)
      }
    }
    for (const j of [-1, 0, 1]) fan(g, 0, 47.367, j * 31.7, 8.11)
  } else if (k === 0) {
    course(
      g,
      c.blue,
      [0, 0, 0],
      [0, 26, 61, 9],
      [11, 25, 61, 8],
      [33, 17, 53, 7],
      [49, 19, 44, 8],
      [54, 28, 56, 8],
      [59, 28, 61, 11],
      [61, 26, 58, 13],
      [81, 14, 51, 11],
    )
    slab(g, c.zinc, [0, 58, 0], [59, 3.93, 121], 13)
    for (const s of sides) {
      for (let i = -2; i <= 2; i++) {
        const z = i * 20.141
        g.face(tile.windows, s * 28.271, 54.41, z, 19.63, 4.461, s)
        if (i !== 0) g.face(
          i % 2 ? tile.grid : tile.windows,
          s * 20.211,
          37.221,
          z,
          15.619,
          6.261,
          s,
        )
        g.beam(c.blue, [s * 19, 27, z - 9], [s * 28, 53, z - 9], 2.71, 4.31)
        g.lamp([s * 28.14, 53.211, z], c.lamp, 3.912)
      }
      aerial(g, [s * 7, 81, 32.619], s < 0 ? 14.3 : 8.6)
      g.face(tile.orange, 29.712 * s, 58, 0, 88.13, 0.941, s)
    }
    slab(g, c.blue, [0, 81.471, 0], [31.817, 2.121, 107.219], 9)
    for (let j = -1; j <= 1; j++) g.roof(tile.turbine, 1, 82.621, j * 27.7, 24.5, 24.5)
  } else {
    const cap = [
      [-26, 0, c.blue],
      [26, 0, c.slate],
      [27, 12, c.zinc],
      [17, 24, c.armour],
      [14, 26, c.blue],
      [-19, 26, c.slate],
      [-26, 21, c.shale],
    ] as const
    skin(
      g,
      (t, u, v) => [u, v, (t - 0.5) * 122],
      cap.map(([x, y, m]) => [x, y, m]),
      7,
    )
    for (const s of sides) {
      for (let i = -3; i <= 3; i++) {
        const z = i * 17
        g.face(i % 2 === 1 ? tile.hangar : tile.windows, 27.21 * s, 7, z, 15.03, 9.62, s)
        g.beam(c.slate, [28 * s, 11, z - 8], [19 * s, 24, z - 8], 1.523, 2.281)
        g.lamp([28 * s, 11, z - 6], c.lamp, 3.54)
      }
      g.pipe(c.blue, [11 * s, 25, -53], [11 * s, 25, 59], 1.43)
      truss(g, [13 * s, 26, -52], [13 * s, 26, 48], [0, 8.4, 0], 9, 0.787, c.blue)
    }
  }
}
function breakwater(g: Works, mode: number) {
  // Dense duct spans, bulkheads and insulated feed-through joints link
  // the annex to the inner quay below the guideway.
  for (const s of sides) {
    const z = 44 * s
    truss(g, [-65, 8.72, z], [62, 8.72, z], [0, 6.814, 0], 14, 0.791, mode === 3 ? c.red : c.blue)
    g.beam(c.slate, [-67, 16.543, z], [57, 16.543, z], 2.12, 7.15)
    // Web from the lower interchange to the elevated induction path.
    for (const u of [-1, 1]) {
      g.beam(c.armour, [u * 11.3, 17, z], [u * 5, 26, z], 2.491, 3.481)
      g.beam(c.zinc, [u * 13.1, 17, z], [u * 8, 26, z], 1.233, 2.361)
    }
    slab(g, c.blue, [0, 25, z], [19.83, 1.55, 9.817], 1.232)
    for (const x of [-49, -21, 21, 49]) {
      g.beam(c.blue, [x, 16, z], [x, 0, z], 2.73)
      g.lamp([x, 9.12, z + 3.431 * s], c.lamp, 3.67)
    }
    handrail(g, [-64, 17.682, z], [53, 17.682, z], 25)
    for (const x of [-42, -22, -2, 18, 38])
      facade(g, tile.transit, [x, 13, z + 3.661 * s], 19.6, 5.16, 'z', s)
  }
}
export function buildSpurs(y: Yard) {
  demand(y)
  const vents: Outlet[] = [],
    stands: Station[] = []
  function bearing(p: Pose, u: number, v: number, h: number): V {
    const a = (p[3] ?? 0) * Math.PI * 0.5
    return [p[0] + u * Math.cos(a) + v * Math.sin(a), h, p[2] - u * Math.sin(a) + v * Math.cos(a)]
  }
  for (const [i, [x, z, a, w, d, l, h, k]] of pockets.entries()) {
    const bay: Pose = [x, 0, z, a]
    const sx = (w + d) / 200,
      sz = l / 100
    const mid = (d - w) * 0.5
    y.order('Frost • spur quay ' + k, (g) => sledStation(g, k), [
      ...bearing(bay, mid, 0, 0),
      a,
      sx,
      1,
      sz,
    ])
    const direction = i % 3 === 1 ? -1 : 1
    const radius = direction > 0 ? d : w
    const b = (radius - 18) / 87
    const offset = direction * (18 + 36 * b)
    const scale = [96, 54, 37, 38][k]
    const sy = Math.min(1.34, (h - 29) / scale)
    const span = Math.min(2.42, sz)
    const outer: Pose = [
      ...bearing(bay, offset, 0, 27),
      a + (direction > 0 ? 0 : 2),
      b,
      sy,
      span,
    ]
    y.order('Frost • outer annex ' + k, (g) => annex(g, k), outer)
    // The inclined brackets sit nine metres off the window centres.
    // Set the cabinet on their true mid-line after stretching the annex.
    if (k === 0) for (const s of sides)
      airport(y.lights, 'spur', [s * 20.211, 37.221, 1.07], 'x', s, 13.94, 6.261, outer)
    y.order('Frost • transshipment tube ' + k, (g) => breakwater(g, k), [
      ...bearing(bay, 0, 0, 27),
      a,
      Math.min(w, d) / 70,
      1,
      sz,
    ])
    const reserve = direction > 0 ? w : d
    const pos = -direction * (reserve - 19)
    // Platforms carry only plant appropriate to their function. Some
    // partially unloaded stands preserve access for the return vehicle.
    const work = [
      ['gate', 'cargo', 'crew', 'work', 'gate'],
      ['lift', 'cargo', 'cargo', 'cargo', 'work', 'cargo', 'lift'],
      ['pump', 'work', 'pump', 'lift', 'pump', 'work'],
      ['cargo', 'lift', 'gate', 'work', 'pump', 'cargo'],
    ] as const
    const line = work[k]
    for (const [j, role] of line.entries()) {
      const v = sz * (j - (line.length - 1) * 0.5) * 19
      const shift = 4.7 * Math.sin(i * 2.781 + j * 1.97)
      const u = pos + shift * direction
      stands.push([role, ...bearing(bay, u, v, 27.17), a + (j % 3 === 0 ? direction : 0), i + j])
      if (role === 'work' || role === 'lift' || (j + i) % 4 === 1)
        stands.push([
          'crew',
          ...bearing(bay, u + 6 * direction, v + 3.7, 27.17),
          a - 0.92 * direction,
          i + j,
        ])
    }
    if (k === 2)
      for (const j of [-1, 1])
        vents.push([...bearing(bay, offset, j * 46.11 * span, 27 + 36 * sy), 1.43])
  }
  outfit(y, 'frost', stands)
  return vents
}
