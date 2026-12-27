import { type Works, tile, tau, up, steel, aluminium, oxide, carbon } from '../port/kit'
import { arc, handrail, marker, running, shale } from '../port/fabrication'
import { formedTube, gland, metal } from '../port/metalwork'
import { add, mul, sub, unit, cross, type V, type Axes, type Coating } from '../vessel/geometry'
import { here, brass, porcelain, ochre, ember } from './metal'

const step = tau / 48
const origin: V = [0, 0, 0]
const sides = [-1, 1]
const ceramic = metal.ceramic(porcelain)
const copper = metal.satin(brass)
const basalt = metal.grit(shale)
const graphite = metal.carbon(carbon)
const machined = metal.turned(aluminium)

// At either end, the entire section runs inside the bearing. Everything
// along the span, including the conduits, lives in this moving local frame.
function frame(az: number, t: number) {
  const a = az + 0.39 * t * t * (3 - 2 * t)
  const radial = here(a, 1, 0)
  const lateral = here(a + tau / 4, 1, 0)
  const r = 54 + 42 * (1 - t) ** 3 + 20 * t ** 5 - 12 * t * (1 - t)
  const y = 32 + 448 * t
  const w = 7.9 + 5.3 * (1 - t) ** 3 + 4.6 * t ** 5
  const at = (out: number, across: number, dy = 0): V =>
    add(here(a, r + out, y + dy), mul(lateral, across))
  const axes: Axes = [[0, 1, 0], radial, mul(lateral, -1)]
  return { a, y, w, at, axes, radial }
}

// A folded section with a deep central service recess. It is a single
// continuous skin, without a cap or a discontinuity at a change in slope.
// Each row's finish applies to the face from this corner to the next.
const skin: [number, number, Coating][] = [
  [0.71, -0.83, ceramic],
  [0.71, -0.34, machined],
  [0.49, -0.26, graphite],
  [0.49, 0.26, machined],
  [0.71, 0.34, ceramic],
  [0.71, 0.83, ceramic],
  [0.52, 1, ceramic],
  [-0.24, 1, copper],
  [-0.46, 0.77, graphite],
  [-0.46, -0.77, copper],
  [-0.24, -1, ceramic],
  [0.52, -1, ceramic],
]

function compressionLeg(g: Works, az: number, fine: boolean) {
  const sections = Array.from({ length: 25 }, (_, j) => frame(az, j / 24))
  const rings = sections.map(({ w, at }) => skin.map(([u, v]) => at(u * w, v * w)))
  for (let i = 0; i < skin.length; i++) {
    const k = (i + 1) % skin.length
    // Interpolate only along the load path. Preserve each crease across it.
    const normals = rings.map((ring, j) => {
      const chord = sub(rings[Math.min(j + 1, 24)][i], rings[Math.max(0, j - 1)][i])
      return unit(cross(chord, sub(ring[k], ring[i])))
    })
    for (let j = 1; j < rings.length; j++) {
      const p = rings[j - 1],
        q = rings[j],
        n = normals[j - 1],
        m = normals[j]
      g.g.face([p[i], p[k], q[k], q[i]], skin[i][2], n, [n, n, m, m])
    }
  }
  const socket = sections[0]
  g.g.loft(
    basalt,
    [
      [-31.8, 30, 29, 8],
      [-15, 29, 27, 8],
      [9, 22, 23, 7],
      [17, 20, 21, 6],
    ],
    socket.at(0, 0),
    socket.axes,
  )
  g.g.loft(
    graphite,
    [
      [15, 19, 19, 6],
      [21, 19, 19, 6],
      [26, 13, 16, 4, -4],
    ],
    socket.at(0, 0),
    socket.axes,
  )
  g.g.loft(
    copper,
    [
      [16, 20.8, 21.6, 6],
      [18.3, 20.8, 21.6, 6],
      [19, 18.7, 19, 6],
    ],
    socket.at(0, 0),
    socket.axes,
  )
  const head = sections[24]
  g.g.loft(
    graphite,
    [
      [-22, 14.3, 16, 6, -4],
      [-12, 18.2, 20, 6],
      [9, 19, 21, 6],
    ],
    head.at(0, 0),
    head.axes,
  )
  g.g.loft(
    copper,
    [
      [-21, 15, 17, 6, -4],
      [-18, 16.2, 18.3, 6, -3],
    ],
    head.at(0, 0),
    head.axes,
  )

  const bends = sections.filter((_, i) => i % (fine ? 2 : 3) === 0)
  const wire = bends.map(({ at, w }) => at(0.56 * w, 0))
  formedTube(g.g, metal.enamel(ochre), wire, 1.25, 12, fine ? 12 : 7)
  for (const s of sides) {
    const pipe = sections.map(({ at, w }) => at(-w * 0.5 - 4, s * (w + 1)))
    formedTube(
      g.g,
      s > 0 ? copper : machined,
      pipe.filter((_, i) => i % (fine ? 2 : 3) === 0),
      2.18,
      17,
      fine ? 14 : 8,
    )
    for (let j = 2; j < 24; j += 2) {
      const { at, w } = sections[j]
      const mount = at(-w * 0.17, s * w * 0.85)
      g.g.beam(graphite, mount, pipe[j], 2.6, 2.7, fine ? 0.32 : 0)
      if (j % 4 === 2) {
        g.g.pipe(graphite, add(pipe[j], [0, -1.55, 0]), add(pipe[j], [0, 1.55, 0]), 2.86, 10)
        g.lamp(at(-w * 0.5 - 4, s * (w + 4)), arc, 3)
      } else if (fine && j % 8 === 4) {
        gland(g.g, pipe[j], sub(pipe[j + 1], pipe[j - 1]), 2.18, 12)
      }
    }
    if (fine) {
      // Twin feed elbows and the walking surface at the base of the ram.
      const p = (r: number, y: number) => socket.at(r, 12.2 * s, y)
      formedTube(g.g, machined, [p(22, 3), p(29, 3), p(29, -24), p(23, -24)], 0.83, 2.25)
      gland(g.g, p(29, -6), [0, 1, 0], 0.83, 12)
      g.g.beam(metal.satin(steel), p(19, 15.7), p(24, 15.7), 0.8, 8, 0.26)
      handrail(g, socket.at(23.45, 8.3 * s, 16.05), socket.at(23.45, 16.1 * s, 16.05), 4)
    }
  }
  for (const j of [2, 8, 14, 20]) {
    const { at, w, axes } = sections[j]
    g.g.loft(
      graphite,
      [
        [-2.12, w * 0.71, w + 0.8, 3, w * 0.1],
        [2.12, w * 0.71, w + 0.8, 3, w * 0.1],
      ],
      at(0, 0),
      axes,
    )
    g.g.beam(copper, at(w * 0.82, -w * 0.65), at(w * 0.82, w * 0.65), 1.23, 0.69, 0.22)
    g.lamp(at(w * 0.82 + 0.5, 0), marker, 4.8, 1)
  }
  // A fixed bearing on the lower deck and a sliding bearing above allow
  // the hot shaft to expand. The forks seat in the same bands as the legs.
  for (const j of [8, 14]) {
    const { a, y, at, w } = sections[j]
    for (const s of sides)
      g.g.beam(metal.satin(steel), here(a + s * 0.28, 25, y), at(-w * 0.34, s * w * 0.5), 3.8, 4.6, 0.76)
    g.g.beam(graphite, here(a, 18, y - 21), at(-w * 0.34, 0), 3.6, 3.8, 0.71)
  }
}

// Broad shadow gaps under the base gallery and the crown galleries are real
// changes of section. Set each window on one chord, behind the projecting lip.
function gallery(g: Works, y: number, r: number, fine: boolean) {
  g.g.turn(
    graphite,
    origin,
    [
      [y - 2, r - 9],
      [y, r + 4],
      [y + 2, r + 4],
      [y + 2.4, r],
      [y + 11, r],
      [y + 11.4, r + 4],
      [y + 13, r + 4],
      [y + 14, r - 8],
    ],
    48,
    up,
  )
  for (let j = 0; j < 48; j++) {
    const a = step * j,
      b = step * (j + 1)
    g.sheet(
      j % 4 === 0 ? tile.vent : tile.glazing,
      0xc3c9c4,
      [
        here(a, r + 0.13, y + 10.76),
        here(b, r + 0.13, y + 10.76),
        here(b, r + 0.13, y + 2.78),
        here(a, r + 0.13, y + 2.78),
      ],
      here((a + b) * 0.5, 1, 0),
    )
    if (j % 3 === 1) {
      g.g.beam(copper, here(a, r + 3.12, y + 1), here(a, r + 3.12, y + 12), 1.31, 1.82, fine ? 0.3 : 0)
      g.lamp(here(a, r + 4.24, y + 2.33), running, 2.92)
    } else if (fine) {
      handrail(
        g,
        here(a + step * 0.013, r + 3.4, y + 1.98),
        here(b - step * 0.013, r + 3.4, y + 1.98),
        6,
      )
    }
  }
}

function heatSink(g: Works, fine: boolean) {
  g.g.turn(
    metal.satin(steel),
    origin,
    [
      [403, 18],
      [427, 31],
      [454, 57],
      [467, 79],
      [472, 86],
      [495, 83],
      [502, 77],
      [504, 71],
      [538, 43],
      [548, 42],
    ],
    48,
    up,
  )
  gallery(g, 478, 89, fine)
  g.g.turn(
    copper,
    origin,
    [
      [545, 40],
      [549, 44],
      [589, 54],
      [591, 56],
      [594, 56],
      [596, 54],
      [596, 34],
      [592, 32],
    ],
    48,
    up,
  )
  g.g.turn(
    graphite,
    origin,
    [
      [596, 34],
      [603, 37],
      [604, 37],
      [604, 29],
      [599, 27],
      [546, 27],
      [546, 0],
    ],
    48,
    up,
  )
  for (let i = 0; i < 24; i++) {
    const a = (i + 0.025) * step * 2,
      b = (i + 0.975) * step * 2
    const angle = (a + b) / 2
    const r = i % 8 === 1 ? 109 : 122,
      y = i % 8 === 1 ? 534 : 564
    const p = here(a, 82, 494),
      q = here(b, 82, 494),
      u = here(a, r, y),
      v = here(b, r, y)
    // A folded radiator panel has two different skins and a solid rim.
    const n = unit(here(angle, y - 494, 82 - r))
    const inset = (pt: V) => add(pt, mul(n, -2.35))
    g.sheet(tile.rib, i % 8 === 1 ? 0x63442e : 0x957754, [u, v, q, p], n)
    g.sheet(tile.grid, 0x514940, [inset(v), inset(u), inset(p), inset(q)], mul(n, -1))
    for (const [top, bottom] of [
      [u, p],
      [v, q],
    ]) {
      g.g.face([top, bottom, inset(bottom), inset(top)], graphite, sub(top, here(angle, r, y)))
      g.g.beam(ceramic, bottom, top, 1.38, 1.83, fine ? 0.22 : 0)
    }
    g.g.beam(copper, add(u, mul(n, -1.06)), add(v, mul(n, -1.06)), 2.98, 3.1, 0.54)
    const fork = here(angle, 77, 496)
    const hinge = mul(add(u, v), 0.5)
    g.g.beam(graphite, fork, hinge, 2.2, 2.61, fine ? 0.52 : 0)
    if (fine) {
      const elbow = add(mul(fork, 0.41), mul(hinge, 0.59))
      g.g.pipe(machined, fork, elbow, 1.89, 12)
      gland(g.g, elbow, sub(hinge, fork), 1.89, 10)
    }
    if (i % 3 === 1) g.lamp(u, marker, 4.5, 1)
    g.sheet(
      i % 6 === 0 ? tile.grating : tile.orange,
      0xffca87,
      [here(a, 54.6, 589), here(b, 54.6, 589), here(b, 44.6, 549), here(a, 44.6, 549)],
      here(angle, 1, -0.25),
    )
    if (i % 2) g.lamp(here(angle, 53, 581), ember, 8)
    if (i % 4 === 0) {
      const h = i === 0 ? 637 : 615
      g.g.pipe(graphite, here(angle, 44, 594), here(angle, 44, h), 1.04, 10, 0.3)
      g.lamp(here(angle, 44, h), marker, 4.8, 1)
    }
  }
}

// Field receiver. The same datums drive silhouette and close inspection.
export function receiver(g: Works, fine = false) {
  g.g.turn(
    basalt,
    origin,
    [
      [0, 0],
      [0, 119],
      [3, 119],
      [20, 108],
      [25, 102],
      [37, 98],
      [45, 90],
      [82, 60],
      [93, 57],
      [98, 53],
    ],
    48,
    up,
  )
  gallery(g, 24, 104, fine)
  g.g.turn(
    metal.enamel(oxide),
    origin,
    [
      [94, 51],
      [97, 54],
      [100, 54],
      [102, 49],
      [109, 48],
      [161, 33],
      [166, 33],
      [169, 27],
      [169, 0],
    ],
    48,
    up,
  )
  g.g.turn(
    graphite,
    origin,
    [
      [99, 51],
      [100, 56],
      [104, 56],
      [107, 53],
      [108, 47],
    ],
    48,
    up,
  )
  g.g.pipe(graphite, [0, 159, 0], [0, 419, 0], 15, 24, 20)
  for (let i = 0; i < 21; i++) {
    const a = (i * tau) / 21
    g.g.pipe(i % 3 ? copper : machined, here(a, 17, 165), here(a, 22, 422), 1.96, fine ? 15 : 9)
  }
  for (const j of [8, 14]) {
    const { y } = frame(0, j / 24)
    g.g.turn(
      graphite,
      origin,
      [
        [y - 7, 18],
        [y - 4.5, 28],
        [y - 3, 29],
        [y + 3, 29],
        [y + 5, 27],
        [y + 6, 18],
      ],
      32,
      up,
    )
    g.g.turn(
      copper,
      origin,
      [
        [y - 1, 28],
        [y - 1, 29.45],
        [y + 1, 29.45],
        [y + 1, 28],
      ],
      32,
      up,
    )
  }
  for (let s = 0; s < 3; s++) compressionLeg(g, (s * tau) / 3 - 2 * step, fine)
  heatSink(g, fine)
}
