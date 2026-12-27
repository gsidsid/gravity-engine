// Drawings are in metres from the finished quay. Cross sections may run
// either way along the wing, with each course a different size and rake.
import type { PortTheme } from '../../berths/reserve'
import { core, limbs, zinc, seam, cool, warm } from '../../headhouses/section'
import { type Works, tile } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type V, type Coating, sub, add, mul, dot, cross } from '../../vessel/geometry'

export const stock = {
  alpine: {
    shell: metal.ceramic(0xe0dfcf),
    flank: metal.satin(0x93a8a8),
    rib: metal.ceramic(0xb7bcaf),
    frame: metal.enamel(0x42565b),
    trim: metal.enamel(0x266d60),
    glass: metal.glass(0x152d39),
    dark: metal.carbon(0x29363c),
    light: cool,
  },
  ice: {
    shell: metal.grit(0xbec4c7),
    flank: metal.satin(0x89949d),
    rib: metal.grit(0x8c9197),
    frame: metal.carbon(0x485663),
    trim: metal.amber(0xd6782e),
    glass: metal.glass(0x493122),
    dark: metal.carbon(0x232c35),
    light: warm,
  },
  badlands: {
    shell: metal.grit(0x967359),
    flank: metal.enamel(0x945139),
    rib: metal.grit(0x625247),
    frame: metal.carbon(0x4a4541),
    trim: metal.amber(0xd39837),
    glass: metal.glass(0x28363b),
    dark: metal.carbon(0x272b2e),
    light: warm,
  },
}
export type Terminal = typeof stock.alpine & {
  g: Works
  theme: PortTheme
  role: 0 | 1 | 2
  height: number
  detail: boolean
}

// A strip of a swept wing is generally twisted. Split it along the
// diagonal so both of its facets have the right illumination and winding.
export function surface(g: Works, m: Coating, a: V, b: V, c: V, d: V, out: V) {
  const n = cross(sub(b, a), sub(c, a))
  const offset = dot(n, sub(d, a))
  if (offset * offset < 0.0001 * dot(n, n)) g.g.face([a, b, c, d], m, out)
  else {
    g.g.face([a, b, c], m, out)
    g.g.face([a, c, d], m, out)
  }
}

export function sweep(g: Works, rings: V[][], m: Coating[], ends: Coating) {
  const centers = rings.map((r) => mul(r.reduce(add), 1 / r.length))
  const last = rings.length - 1
  g.g.face(rings[0], ends, sub(centers[0], centers[1]))
  g.g.face(rings[last], ends, sub(centers[last], centers[last - 1]))
  for (let i = 1; i < rings.length; i++) {
    const a = rings[i - 1],
      b = rings[i],
      mid = add(centers[i - 1], centers[i])
    for (let k = 0; k < a.length; k++) {
      const j = (k + 1) % a.length
      const out = sub(mul(add(add(a[k], b[k]), add(a[j], b[j])), 0.5), mid)
      surface(g, m[k % m.length], a[k], a[j], b[j], b[k], out)
    }
  }
}

// A transverse foil has a crease at the high point and a deep return at
// the leading edge. Its rake rotates the section in elevation, while the
// fore and aft stations determine sweep in the plan.
export type Chord = [x: number, y: number, back: number, front: number, depth: number, rake?: number]
export function at([x, y, a, b, d, r = 0]: Chord, q: number, k: number): V {
  return [x, y + k * d + (q - 0.5) * r, a + (b - a) * q]
}
export function foil(
  g: Works,
  rows: Chord[],
  upper: Coating,
  edge: Coating,
  under: Coating,
  cheek = upper,
) {
  sweep(
    g,
    rows.map((p): V[] => [
      at(p, 0, -0.081),
      at(p, 0.037, 0.265),
      at(p, 0.214, 0.466),
      at(p, 0.704, 0.514),
      at(p, 0.969, 0.266),
      at(p, 1, 0.113),
      at(p, 0.977, -0.072),
      at(p, 0.758, -0.362),
      at(p, 0.215, -0.437),
      at(p, 0.033, -0.222),
    ]),
    [edge, cheek, upper, upper, cheek, edge, cheek, under, under, cheek],
    cheek,
  )
}

// The section through a tower leg is a long chisel. Its narrow front
// facet catches glancing light on the shaded side of the tower.
export type Riser = [level: number, x: number, z: number, halfWidth: number, halfDepth: number]
export function spire(
  g: Works,
  rows: Riser[],
  body: Coating,
  edge: Coating,
  lip: Coating,
  back = body,
) {
  sweep(
    g,
    rows.map(([y, x, z, u, v]): V[] => [
      [x - u * 0.74, y, z - v],
      [x + u * 0.74, y, z - v],
      [x + u, y, z - v * 0.47],
      [x + u * 0.8, y, z + v * 0.545],
      [x + u * 0.38, y, z + v],
      [x - u * 0.38, y, z + v],
      [x - u * 0.8, y, z + v * 0.545],
      [x - u, y, z - v * 0.47],
    ]),
    [back, edge, body, edge, lip, edge, body, edge],
    body,
  )
}

// Anti-collision optics stay on the distant drawing. A close replacement
// can add mounts but cannot change the flash pattern or surveyed height.
const lens = metal.optic(0xff3927)
export function beacon(p: Terminal, x: number, top: number, z: number, length: number) {
  const { g, detail, frame } = p
  const t = g.g,
    y = top - length
  if (!detail) {
    t.pipe(frame, [x, y, z], [x, top - 1.56, z], 1.256, 6, 0.562)
    t.pipe(zinc, [x, top - 2.34, z], [x, top - 0.743, z], 1.038, 6)
    t.pipe(lens, [x, top - 0.797, z], [x, top, z], 0.904, 6, 0.661)
    g.lamp([x, top - 0.398, z], 0xff4832, 6.4, 1)
  } else {
    t.box(seam, [x, y + 0.782, z], [3.186, 1.896, 3.311])
    t.pipe(zinc, [x + 0.867, y + 0.643, z], [x + 0.483, top - 1.964, z], 0.103, 7)
    for (let i = y + 3.12; i < top - 3; i += 3.31) {
      const r = 1.795 - (0.693 * (i - y)) / length
      t.pipe(frame, [x, i, z], [x, i + 0.28, z], r, 8)
    }
  }
}

export function runwayLight(p: Terminal, at: V, r: number) {
  if (!p.detail) p.g.lamp(at, p.theme === 'alpine' ? 0xb9e8fa : 0xffc281, r, -1)
}

// A cantilevered operations room with a faceted, raked windscreen.
// Each mullion follows the same batter as its glass. The bottom and top
// aprons hide the pressure frame, with room for a second control level.
export function watch(p: Terminal, x: number, y: number, z: number, u: number, v: number, h: number) {
  const { g, detail, shell, trim, frame, flank, glass, dark, light } = p
  const t = g.g,
    ice = p.theme === 'ice',
    dry = p.theme === 'badlands'
  const skin = dry ? flank : shell
  const a = y + 0.34 * h,
    b = y + 0.666 * h
  const width = 0.82 * u - v * 0.323,
    top = 0.926 * u - v * 0.371
  if (!detail) {
    core(g, x, z, [
      [y, 0.55 * u, 0.534 * v, 0.239 * v, dark, 0, -0.169 * v],
      [y + h * 0.204, 0.89 * u, 0.851 * v, 0.286 * v, frame, 0, -0.044 * v],
      [y + h * 0.242, 0.967 * u, 0.961 * v, 0.379 * v, skin],
      [y + h * 0.288, 0.976 * u, 0.978 * v, 0.378 * v, trim],
      [a, 0.82 * u, 0.747 * v, 0.323 * v, dark],
      [b, 0.926 * u, 0.854 * v, 0.371 * v, glass, 0, 0.103 * v],
      [y + h * 0.696, 0.997 * u, v, 0.446 * v, dark, 0, 0.058 * v],
      [y + h * 0.785, u, v, 0.447 * v, skin, 0, 0.058 * v],
      [y + h * 0.927, 0.854 * u, 0.864 * v, 0.369 * v, skin, 0, 0.016 * v],
      [y + h, 0.71 * u, 0.632 * v, 0.229 * v, flank, 0, -0.07 * v],
    ])
    // The underside of a light shelf reflects a narrow band of sky.
    // Its recess reads as another storey below the control floor.
    t.box(frame, [x, y + h * 0.154, z + 0.7 * v], [1.245 * u, 0.038 * h, 0.067 * v])
    const span = 0.956 * u - 0.38 * v
    for (const s of limbs) {
      const back = s * 0.314 * u
      t.box(frame, [x + back, y + h * 0.763, z - 0.943 * v], [0.545 * u, h * 0.049, 1.16])
      t.box(
        ice ? trim : flank,
        [x + s * 0.621 * span, y + h * 0.262, z + 0.973 * v],
        [0.681 * span, 0.021 * h, 0.052 * v],
      )
      // A chamfered brow, with separate equipment wells over each wing.
      t.box(dark, [x + s * 0.398 * u, y + h + 0.496, z - 0.132 * v], [0.28 * u, 1.473, 0.588 * v])
      g.roof(tile.grating, x + s * 0.398 * u, y + h + 1.278, z - 0.132 * v, 0.261 * u, 0.555 * v)
    }
    // Each tilted band is a single unbroken control line. Z runs towards
    // the launch desk, the underside is visible from its entire forecourt.
    const n = Math.max(5, Math.round((2 * width) / (ice ? 10 : 13)))
    for (let j = 0; j <= n; j++) {
      const f = (2 * j) / n - 1
      t.beam(
        j === 0 || j === n ? flank : frame,
        [x + width * f, a - 0.189, z + v * 0.747],
        [x + top * f, b + 0.186, z + 0.957 * v],
        ice ? 0.943 : 0.671,
        j % 3 === 0 ? 1.14 : 0.611,
      )
    }
    for (const s of limbs) {
      const point = (f: number, k: number): V => [
        x + s * (width + (top - width) * k) * f,
        a + (b - a) * k,
        z + v * (0.747 + 0.21 * k) + 0.123,
      ]
      g.sheet(
        ice ? tile.orange : tile.ribbon,
        ice ? 0xcc6d24 : 0xa39e8d,
        [point(0.12, 0.286), point(0.939, 0.286), point(0.939, 0.141), point(0.12, 0.141)],
        [0, 0, 1],
      )
      t.box(light, [x + s * 0.398 * u, y + 0.739 * h, z + 1.058 * v + 0.07], [0.526 * u, 0.516, 0.291])
      runwayLight(p, [x + s * 0.639 * u, y + 0.739 * h, z + 1.058 * v + 0.312], 3.63)
    }
    return
  }
  // Upper machinery has raised upstands and its own maintenance gallery.
  for (const s of limbs) {
    const q = x + s * u * 0.398
    for (let j = -2; j <= 2; j++) {
      const pz = z - 0.132 * v + 0.107 * v * j
      t.box(zinc, [q, y + h + 1.399, pz], [0.246 * u, 0.506, 1.035])
    }
    for (const end of limbs) {
      t.box(
        zinc,
        [q + s * 0.117 * u, y + h + 1.115, z - 0.13 * v + end * 0.288 * v],
        [1.021, 1.057, 1.197],
      )
    }
    t.beam(seam, [q, y + 0.39 * h, z - 0.753 * v], [q, y + 0.617 * h, z - 0.759 * v], 0.912, 0.784)
    // Finer pressure bars wrap around the ends of the control room.
    for (const end of limbs) {
      const bot = (q: number): V => [
        x + s * (width + 0.323 * v * q),
        a,
        z + end * v * (0.747 - 0.323 * q),
      ]
      const high = (q: number): V => [
        x + s * (top + 0.371 * v * q),
        b,
        z + 0.103 * v + end * v * (0.854 - 0.371 * q),
      ]
      for (const n of [0.02, 0.333, 0.666, 0.98]) t.beam(frame, bot(n), high(n), 0.659, 0.534)
      for (const n of [0.05, 0.4, 0.75]) {
        t.beam(
          zinc,
          [x + s * 0.82 * u, a, z + end * v * 0.424 * n],
          [x + s * 0.926 * u, b, z + v * (0.103 + end * n * 0.483)],
          0.727,
          0.59,
        )
      }
      t.beam(
        dark,
        [x + s * 0.957 * u, y + 0.816 * h, z + end * v * 0.53],
        [x + s * 0.796 * u, y + 0.974 * h, z + end * v * 0.374],
        1.101,
        0.836,
      )
    }
    for (let j = 0; j < 7; j++) {
      const offset = (j + 0.5) / 7
      t.beam(
        zinc,
        [x + s * (width * 0.87 * offset), a - 0.078, z + v * 0.747 + 0.143],
        [x + s * (top * 0.87 * offset), b + 0.029, z + 0.957 * v + 0.143],
        0.193,
        0.21,
      )
      t.beam(
        frame,
        [x + s * u * offset * 0.68, y + h * 0.184, z + 0.648 * v],
        [x + s * u * offset * 0.76, y + h * 0.239, z + 0.946 * v],
        0.602,
        0.712,
      )
    }
  }
}
