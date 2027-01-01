import { work } from './workbench'
import type { Terminal } from '../motorpool/index'
import { type V, add, along, tau } from '../vessel/geometry'
import { coat, tile, type Works, up, steel, aluminium, carbon, night, cream } from './kit'
import { type Yard, slab, course, facade } from './fabrication'
import { technician } from './crew'

export type Stock = 'lift' | 'pump' | 'cargo' | 'work' | 'gate' | 'crew'
/** +Z is forward. Rotation in quarter-turns. Equipment fits an 8 × 12 m
 * bay, height 5 m. A gate has depth 3 m and a technician fits 3 × 3 × 2 m. */
export type Station = [role: Stock, x: number, y: number, z: number, turn?: number, variant?: number]

const colors = {
  frost: [0xc56537, 0x729499, 0x9c513a, 0xbdc6be],
  range: [0xd0a149, 0x44676b, 0xbbc1a7, 0x925746],
  copper: [0xc08143, 0x496254, 0x69a6a1, 0x9b593c],
}
const stripes = [-1, 1] as const
const axes = along([0, 0, 0], [0, 0, 1])
type Kit = { g: Works; near: boolean; k: number; paint: number; coat2: number; site: Terminal }

function rail(g: Works, a: V, b: V, n: number, paint: number) {
  for (const y of [0.46, 1.033]) g.beam(paint, add(a, [0, y, 0]), add(b, [0, y, 0]), 0.043)
  for (let j = 0; j <= n; j++) {
    const p: V = [a[0] + ((b[0] - a[0]) * j) / n, a[1], a[2] + ((b[2] - a[2]) * j) / n]
    g.beam(steel, p, add(p, [0, 1.035, 0]), 0.049)
  }
}
function pipes(g: Works, color: number, r: number, ...points: V[]) {
  for (let j = 1; j < points.length; j++) {
    g.pipe(color, points[j - 1], points[j], r, 9)
    g.pipe(
      steel,
      add(points[j], [-0.004, -0.027, -0.023]),
      add(points[j], [0.004, 0.027, 0.023]),
      r * 1.43,
      8,
    )
  }
}
function wheel({ g, near, paint }: Kit, x: number, z: number, r: number) {
  const hub: V = [x, r + 0.003, z],
    steps = near ? 20 : 6
  if (!near) {
    g.pipe(night, add(hub, [-r * 0.43, 0, 0]), add(hub, [r * 0.43, 0, 0]), r, 6)
    return
  }
  g.g.band(coat(night), hub, -r * 0.46, r * 0.46, r, 0.46 * r, 0.13 * r, steps)
  g.g.band(coat(steel), hub, -r * 0.48, r * 0.48, 0.68 * r, 0, 0.056, steps)
  g.g.band(coat(paint), hub, -r * 0.52, r * 0.52, 0.29 * r, 0, 0.024, steps)
  for (let j = 0; j < 10; j++) {
    const q = (tau * j) / 10
    const p = add(hub, [0.49 * r * Math.sign(x), 0.488 * r * Math.sin(q), 0.488 * r * Math.cos(q)])
    g.pipe(j % 2 ? aluminium : night, p, add(p, [0.039 * Math.sign(x), 0, 0]), r * 0.084, 6)
  }
}

function lift(kit: Kit) {
  const { g, k, near, paint } = kit
  const y = 1.625 + k * 0.584
  slab(g, carbon, [0, 0.502, 0], [2.67, 0.715, 5.471], 0.37)
  slab(g, paint, [0, 0.817, 0], [2.621, 0.456, 5.307], 0.331)
  slab(g, steel, [0, y, 0], [2.972, 0.271, 5.183], 0.154)
  g.roof(tile.grating, 0, y + 0.146, 0, 2.714, 5.114)
  for (const s of stripes) {
    for (const d of stripes) {
      const a: V = [s * 0.874, 1.016, d * 2.142],
        b: V = [s * 0.874, y, -d * 2.142]
      g.beam(d < 0 ? aluminium : paint, a, b, 0.169, 0.152)
      if (near) {
        g.pipe(steel, [s * 0.89, 1.05, 0.2], [s * 0.927, y - 0.17, d * 1.64], 0.117, 10)
        g.pipe(carbon, [s * 0.89, 1.05, 0.2], [s * 0.91, y * 0.69 + 0.19, d * 1.22], 0.166, 10)
        g.pipe(carbon, [s * 0.76, y * 0.5 + 0.531, 0], [s * 1.028, y * 0.5 + 0.531, 0], 0.17, 12)
        g.pipe(aluminium, [s * 0.91, y * 0.5 + 0.531, 0], [s * 1.072, y * 0.5 + 0.531, 0], 0.118, 12)
        const foot: V = [s * 2.199, 0.121, d * 2.59]
        g.pipe(steel, [s * 1, 0.662, d * 1.541], foot, 0.127, 9)
        g.pipe(night, add(foot, [0, -0.084, 0]), add(foot, [0, 0.103, 0]), 0.231, 10)
        g.pipe(paint, foot, add(foot, [0, 0.512, 0]), 0.083, 10)
      }
      wheel(kit, s * 1.393, d * 1.819, 0.42)
    }
    g.face(tile.checker, s * 1.491, y, 0, 4.811, 0.161, s)
    g.box(paint, [s * 1.427, y + 1.179, 0], [0.064, 0.069, 5.1])
    g.beam(steel, [s * 1.404, y + 0.2, -2.31], [s * 1.404, y + 1.179, -2.31], 0.067)
    g.beam(steel, [s * 1.404, y + 0.2, 2.31], [s * 1.404, y + 1.179, 2.31], 0.067)
    if (near) {
      rail(g, [s * 1.378, y + 0.14, -2.1], [s * 1.378, y + 0.14, 2.1], 5, paint)
      g.face(tile.equipment, s * 1.374, 0.653, 0, 1.72, 0.41, s)
      g.beam(steel, [s * 1.404, 0.541, 2.295], [s * 1.404, 1.009, 2.295], 0.064)
      g.lamp([s * 1.467, 0.765, 2.317], 0xff964d, 0.82, 1)
    }
  }
  facade(g, tile.vent, [0, 0.521, 2.769], 1.91, 0.573, 'z', 1)
  g.lamp([1.439, y + 1.277, 2.31], 0xff7b28, 1.51, 1)
  if (near) {
    for (const s of stripes)
      rail(g, [-1.42, y + 0.14, s * 2.329], [1.42, y + 0.14, s * 2.329], 3, paint)
    g.box(carbon, [0.679, y + 1.15, 2.29], [0.72, 0.34, 0.278], 0.038)
    facade(g, tile.equipment, [0.679, y + 1.196, 2.131], 0.68, 0.251, 'z', -1)
    for (let i = 0; i < 5; i++)
      g.beam(
        i % 2 ? steel : paint,
        [-1.302, 1 + (i * (y - 0.91)) / 4, -2.534],
        [-0.367, 1 + (i * (y - 0.91)) / 4, -2.534],
        0.053,
      )
    for (const x of [-1.291, -0.381]) g.beam(steel, [x, 0.824, -2.52], [x, y, -2.52], 0.067)
  }
}
function pump({ g, k, near, paint, coat2 }: Kit) {
  const n = near ? 24 : 8,
    twins = (k & 1) === 0
  slab(g, steel, [0, 0.211, 0], [4.509, 0.379, 8.027], 0.259)
  const r = twins ? 0.891 : 1.43
  for (const s of twins ? stripes : [0]) {
    const centre: V = [1.04 * s, 0.644 + r, -0.334]
    const m = coat(s < 0 ? coat2 : cream)
    g.g.turn(
      m,
      centre,
      [
        [-3.228, 0],
        [-3.09, 0.61 * r],
        [-2.775, 0.914 * r],
        [-2.33, r],
        [1.842, r],
        [2.28, 0.927 * r],
        [2.67, 0.61 * r],
        [2.863, 0],
      ],
      n,
      axes,
    )
    for (const d of stripes) {
      const v = d * 1.739
      g.g.band(coat(paint), centre, v - 0.136, v + 0.163, r * 1.064, r * 0.94, 0, n, axes)
      g.box(carbon, [centre[0], 0.592, v - 0.337], [r * 1.56, 0.471, 0.512])
      if (near) {
        g.g.band(coat(steel), centre, v - 0.052, v + 0.031, r * 1.078, r * 1.02, 0.014, n, axes)
        for (const a of stripes) {
          const u = centre[0] + a * r * 0.713
          g.beam(steel, [u, 0.41, v - 0.332], [u, 0.741 + r * 0.429, v - 0.332], 0.175, 0.194)
          g.face(tile.checker, u + a * 0.102, 0.681, v - 0.332, 0.156, 0.411, a)
        }
      }
    }
    const axis = add(centre, [0, 0, 2.807])
    g.pipe(steel, axis, add(axis, [0, 0, 0.492]), 0.193, 8)
    g.box(paint, add(axis, [0, 0, 0.447]), [0.431, 0.417, 0.209], near ? 0.041 : 0)
    if (near) {
      for (const v of [-2.037, -0.611, 0.037, 1.164])
        g.g.band(coat(aluminium), centre, v, v + 0.048, r * 1.012, r * 0.981, 0, n, axes)
      for (const offset of stripes) {
        const x = centre[0] + offset * r * 0.51
        pipes(
          g,
          steel,
          0.054,
          [x, centre[1] + r * 0.86, -1.881],
          [x, centre[1] + r * 1.061, -1.738],
          [x, centre[1] + r * 1.061, 0.817],
          [x, centre[1] + r * 0.86, 0.992],
        )
      }
      pipes(g, paint, 0.09, add(axis, [0, 0, 0.49]), add(axis, [0, -0.581, 0.612]), [
        centre[0],
        0.456,
        3.138,
      ])
      g.g.band(coat(0xc76439), add(axis, [0.076, 0.338, 0.423]), -0.024, 0.017, 0.168, 0.142, 0, 18, up)
    }
  }
  for (const s of stripes) {
    const p: V = [1.583 * s, 1.228, 3.119]
    g.box(s < 0 ? steel : paint, p, [1.212, 1.731, 1.367], near ? 0.112 : 0)
    g.face(tile.equipment, s * 2.207, 1.154, 3.151, 1.22, 1.37, s)
    facade(g, tile.vent, add(p, [0, -0.284, 0.691]), 1.034, 0.861, 'z', 1)
    g.lamp(add(p, [0.464, 1.014, 0.45]), s < 0 ? 0x9dd6ed : 0xffb059, 1.161)
    if (near) {
      facade(g, tile.equipment, add(p, [0, 0.39, 0.699]), 1.121, 0.48, 'z', 1)
      for (let j = 0; j < 5; j++)
        g.g.band(
          coat(j === 3 ? carbon : night),
          [s * 2.257, 0.927, 1.621],
          0.073 * j,
          0.073 * j + 0.069,
          0.655,
          0.572,
          0.019,
          27,
          axes,
        )
      for (const z of [-3.57, 3.817]) g.box(paint, [s * 2.062, 0.557, z], [0.178, 0.908, 0.178], 0.027)
      g.beam(aluminium, [s * 2.162, 0.553, -3.568], [s * 2.162, 0.553, 3.625], 0.071)
    }
  }
}
function cargo({ g, k, near, paint, coat2 }: Kit) {
  const n = near ? 18 : 6
  for (const d of stripes) {
    const z = 2.44 * d
    const wide = (k % 2 === 1 && d === -1) || k === 3
    const h = (wide ? 1.11 : 1.831) + (d === 1 ? 0.76 : 0.139)
    const color = d > 0 ? coat2 : paint
    slab(g, carbon, [0, 0.191, z], [4.583, 0.293, 4.512], 0.093)
    if (wide) {
      for (let j = -1; j <= 1; j++) {
        const p: V = [j * 1.31, 0.39, z]
        g.g.turn(
          coat(j === 1 ? color : aluminium),
          p,
          [
            [0, 0],
            [0, 0.563],
            [h, 0.563],
            [h + 0.151, 0.383],
            [h + 0.196, 0],
          ],
          n,
          up,
        )
        if (near)
          for (const t of [0.18, h - 0.18])
            g.g.band(coat(steel), p, t, t + 0.093, 0.587, 0.499, 0.021, n, up)
      }
      for (const s of stripes) {
        const q = z + s * 0.971
        g.beam(color, [-2.116, h - 0.146, q], [2.115, h - 0.146, q], 0.167)
        if (near) g.beam(steel, [-2.023, h - 0.061, q], [-2.023, 0.253, q], 0.117)
      }
    } else {
      slab(g, color, [0, 0.357 + h * 0.5, z], [4.146, h, 4.067], 0.157)
      for (const s of stripes) {
        g.face(tile.container, 2.09 * s, 0.36 + h * 0.5, z, 3.831, h - 0.154, s, color)
        facade(g, tile.container, [0, 0.368 + h * 0.5, z + 2.051 * s], 3.927, h - 0.1, 'z', s, color)
        if (near) {
          for (const t of stripes) {
            g.box(carbon, [s * 1.982, 0.39 + h * 0.5, z + t * 1.957], [0.223, h + 0.177, 0.246], 0.021)
            g.beam(steel, [1.69 * s, 0.374, z + 2.08 * t], [1.69 * s, h + 0.322, z + 2.08 * t], 0.088)
          }
          g.face(tile.number, s * 2.119, h - 0.053, z - 1.205, 0.687, 0.413, s)
        }
      }
      if (near) {
        g.roof(tile.rib, 0, h + 0.372, z, 3.917, 3.85, color)
        for (const s of stripes) g.box(night, [s * 1.226, h + 0.427, z], [0.082, 0.049, 4.17])
      }
    }
    if (near) {
      for (const x of [-2.089, -0.331, 0.322, 2.091])
        g.box(steel, [x, 0.174, z], [0.195, 0.314, 4.618], 0.026)
      for (const s of stripes) g.face(tile.checker, s * 2.307, 0.219, z, 0.711, 0.129, s)
    }
  }
}

function gate({ g, k, near, paint }: Kit) {
  const h = 4.271 + 0.167 * k
  for (const s of stripes) {
    const x = s * 3.292
    course(
      g,
      steel,
      [x, 0, 0],
      [0.01, 0.633, 0.713, 0.103],
      [0.691, 0.603, 0.684, 0.131],
      [1.261, 0.377, 0.416, 0.091],
      [h - 0.43, 0.241, 0.317, 0.081],
    )
    g.box(paint, [x, 1.342, 0.441], [0.571, 1.14, 0.282], near ? 0.053 : 0)
    g.box(cream, [x, h - 0.39, 0], [0.786, 0.426, 0.854], near ? 0.072 : 0)
    facade(g, tile.checker, [x, 0.619, 0.791], 0.787, 0.411, 'z', 1)
    g.lamp([x, h - 0.441, 0.502], k === 1 ? 0xf16334 : 0x89e5ce, 1.611, k === 1 ? 1 : 0)
    if (near) {
      facade(g, tile.equipment, [x, 1.427, 0.599], 0.499, 0.698, 'z', 1)
      for (let i = 0; i < 3; i++)
        g.box(i === 1 ? cream : carbon, [x, 1.967 + i * 0.161, 0], [0.788, 0.121, 0.804], 0.02)
      g.box(night, [x, h - 0.422, 0.491], [0.691, 0.261, 0.119], 0.027)
      facade(g, k === 1 ? tile.orange : tile.ice, [x, h - 0.41, 0.566], 0.521, 0.129, 'z', 1)
      for (const t of stripes) {
        g.pipe(steel, [x + 0.44 * t, 0.032, 1.139], [x + 0.44 * t, 1.193, 1.139], 0.09, 10)
        g.pipe(paint, [x + 0.44 * t, 0.861, 1.139], [x + 0.44 * t, 1.121, 1.139], 0.099, 10)
      }
    }
  }
  g.box(steel, [0, h - 0.213, 0], [7.343, 0.429, 0.639], near ? 0.076 : 0)
  g.box(carbon, [0, h - 0.491, 0], [5.916, 0.377, 0.597])
  facade(g, k % 2 ? tile.sector : tile.terminal, [0, h - 0.309, 0.327], 3.249, 0.591, 'z', 1)
  if (near)
    for (const sign of stripes) {
      g.beam(paint, [sign * 3.271, h - 1.161, 0], [sign * 2.15, h - 0.299, 0], 0.156)
      for (let i = 0; i < 3; i++)
        g.pipe(
          carbon,
          [sign * (2 + 0.299 * i), h - 0.497, 0.127],
          [sign * (2 + 0.299 * i), h - 0.497, 0.412],
          0.104,
          12,
        )
    }
}

const construction = { work, lift, pump, gate, cargo }
export function furnish(g: Works, site: Terminal, role: Stock, variant: number, near: boolean) {
  const k = (variant >>> 0) % (role === 'crew' ? 3 : 4)
  if (role === 'crew') technician(g, site, k, near)
  else {
    g.smallEquipment = true
    construction[role]({ g, near, site, k, paint: colors[site][k], coat2: colors[site][(k + 1) % 4] })
  }
}

/** All positions on the same equipment contract reuse one paired prototype.
 * Keep lamps on the distance model so approaching a bay adds geometry
 * without changing the practical lighting or the cost of the shadow atlas. */
export function outfit(yard: Yard, site: Terminal, placements: readonly Station[]) {
  const areas: Record<Stock, [number, number]> = {
    lift: [3.8, 6.2],
    pump: [5.7, 9.4],
    work: [7.6, 6.84],
    gate: [1.38, 1.87],
    crew: [0.739, 0.586],
    cargo: [5.43, 11.1],
  }
  for (const [role, x, y, z, turn = 0, variant = 0] of placements) {
    const k = (variant >>> 0) % (role === 'crew' ? 3 : 4)
    const name = site + ' • ' + role + ' bay ' + k
    const [w, h] = areas[role]
    const a = turn * Math.PI * 0.5,
      c = Math.cos(a),
      s = Math.sin(a)
    // A weak, broad contact sits below the equipment. Narrower, firmer
    // patches belong to the actual soles, feet and individual tyres.
    const contact = (u: number, v: number, width: number, length: number, strength: number) =>
      yard.imprints.push([x + c * u + s * v, y, z - s * u + c * v, turn, width, length, strength])
    if (role === 'gate') {
      for (const sign of stripes) contact(sign * 3.3, 0, w, h, 0.42)
    } else contact(0, 0, w, h, role === 'crew' ? 0.461 : 0.533)
    if (role === 'crew')
      for (const sign of stripes) {
        contact(sign * (k === 1 ? 0.136 : 0.202), sign * 0.102 + 0.019, 0.183, 0.339, 0.884)
      }
    if (role === 'work') {
      const u = k % 2 ? 1.711 : -1.711
      contact(u, 2.624, 1.427, 1.579, 0.46)
      for (const side of stripes)
        for (const d of stripes) {
          contact(u + side * 0.557, 2.624 + 0.413 * d, 0.253, 0.319, 0.814)
        }
    }
    if (role === 'lift')
      for (const side of stripes)
        for (const d of stripes) {
          contact(side * 1.393, d * 1.819, 0.474, 0.63, 0.717)
          contact(side * 2.199, d * 2.59, 0.591, 0.58, 0.593)
        }
    yard.order(name, (g) => furnish(g, site, role, k, false), [x, y, z, turn])
    yard.detail(name, {
      model: { bay: role, site, variant: k },
      create: (g) => furnish(g, site, role, k, true),
    }, role === 'crew' ? 74 : 127)
  }
}
