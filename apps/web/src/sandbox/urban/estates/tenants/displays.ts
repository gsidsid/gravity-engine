import { metal } from '../../../port/metalwork'
import { type V, Y, X, Z, tau } from '../../../vessel/geometry'
import {
  type Room,
  sides,
  down,
  level,
  ivory,
  warm,
  pewter,
  brass,
  mist,
  bark,
  wood,
  seal,
  latch,
  green,
  saffron,
  indigo,
} from '../returns'
import { inscription } from '../front'

const terracotta = metal.ceramic(0xb15036)
const stoneware = metal.ceramic(0x82969a)
const jade = metal.glass(0x37685b)
const paper = [ivory, terracotta, green, stoneware, saffron, indigo, brass]
const terrarium = [metal.grit(0x426551), metal.grit(0x849557), metal.grit(0x659064)]

// A front-lit vitrine with a brushed metal sill, smoked returns and a
// luminous reflector at the far end. The opening between the corner
// channels stays clear so a pedestrian sees parallax through the display.
function casework(b: Room, x: number, w: number, depth: number, h: number) {
  const { d, z } = b
  const { t, p, box, flat, g, fine } = d
  const edge = z + depth,
    y = b.sill
  const back = z + 0.106
  flat(d.deep, x, h * 0.5 + y, z + 0.026, w, h)
  flat(b.market ? b.band : p.frame, x, h * 0.546, z + 0.05, w - 0.268, h * 0.796)
  t.face(level(x - w * 0.5, x + w * 0.5, h, z, edge), p.rib, Y)
  t.face(level(x - w * 0.5, x + w * 0.5, h - 0.118, z, edge), d.deep, down)
  t.face(level(x - w * 0.387, x + w * 0.387, h - 0.136, back + 0.123, edge - 0.176), warm, down)
  flat(b.band, x, h - 0.047, edge, w, 0.147)
  flat(b.ink, x, h - 0.048, edge + 0.019, w * 0.734, 0.034)
  for (const s of sides) {
    const a = x + s * (w * 0.5 - 0.047)
    const l: V[] = [
      [a, y, back],
      [a, y + h - 0.113, back],
      [a, h - 0.113, edge],
      [a, y, edge],
    ]
    t.face(l, d.ice ? d.p.glass : jade, [s, 0, 0])
    t.face([...l].reverse(), p.rib, [-s, 0, 0])
    flat(latch, a, h * 0.5, edge + 0.024, 0.111, h)
    if (!fine) continue
    box(latch, a, h * 0.5, edge, 0.081, h, 0.084)
    box(pewter, a, h * 0.5, back, 0.117, h, 0.127)
    box(seal, x + s * (w * 0.5 - 0.203), h - 0.232, z + 0.271, 0.251, 0.221, 0.417)
  }
  if (fine) g.lamp([x, h - 0.293, edge - 0.24], warm[0], 1.862, -1)
  return edge
}

// Swept ornamental boughs survive even in the intermediate shop model.
// Close up the floor of the planter gets additional dense foliage.
export function leaves(b: Room, x: number, z: number, w: number, y: number) {
  const { t, dry, fine } = b.d
  const n = Math.min(7, Math.max(3, Math.floor(w / 1.323)))
  for (let k = 0; k < n; k++) {
    const a = x + ((k - (n - 1) * 0.5) * (w - 0.456)) / n
    const tip = 0.814 + 0.273 * Math.sin(k * 1.537)
    const root: V = [a, y, z]
    const crown: V = [a + 0.089, y + tip, z + 0.088]
    for (let r = 0; r < 5; r++) {
      const angle = (r * tau) / 5 + 1.63 * k
      const extent = Math.min(w * 0.276, 0.252 + 0.07 * (r % 2))
      const l = a + Math.cos(angle) * extent,
        v = z + Math.sin(angle) * 0.237
      const edge: V = [l, y + tip * (r % 2 ? 0.711 : 0.427), v]
      const top: V = [l + (r % 2 ? 0.081 : -0.094), y + tip * (r % 2 ? 0.894 : 1.284), v + 0.066]
      const n: V = [0, 0.23, 1]
      t.face([root, edge, top], dry && r % 3 === 0 ? saffron : terrarium[(k + r) % 3], n)
      t.face([edge, crown, top], terrarium[(k + r + 1) % 3], n)
    }
    if (fine) t.pipe(bark, root, crown, 0.035, 5, 0.016)
  }
}

// A raised harbour relief on a cast stand. The foreground contains
// an actual model of the basin with warehouses and two mooring fingers.
function basin(b: Room, x: number, w: number, edge: number) {
  const { d, z } = b
  const { t, p, box, fine, flat } = d
  const u = w * 0.41,
    k = z + 0.236
  flat(indigo, x, 1.87, k, w - 0.486, 1.964)
  const at = (a: number, y: number): V => [x + a * u, y, k + 0.029]
  const path = [
    [-1, 1.422],
    [-0.626, 1.747],
    [-0.347, 1.662],
    [-0.131, 2.348],
    [0.044, 2.109],
    [0.324, 2.481],
    [0.569, 1.895],
    [1, 1.761],
  ]
  for (let i = 1; i < path.length; i++) {
    const [a, h] = path[i - 1],
      [c, m] = path[i]
    t.face([at(a, 1.186), at(a, h), at(c, m), at(c, 1.186)], i < 5 ? stoneware : green, Z)
  }
  const delta = k + 0.084
  for (const s of sides) flat(ivory, x + u * 0.446 * s, 1.256 + s * 0.061, delta, u * 0.613, 0.033)
  // Recess the model below a broad guard rail so heads and cases on
  // the bench do not appear to pass through it.
  const floor = 0.976
  box(wood, x, floor - 0.111, (k + edge) / 2, w - 0.197, 0.21, edge - k)
  t.face(level(x - u, x + u, floor + 0.019, k + 0.067, edge - 0.074), jade, Y)
  for (const s of sides) {
    box(pewter, x + s * u * 0.584, floor + 0.071, k + 0.348, u * 0.123, 0.113, 0.564)
    box(ivory, x + s * u * 0.612, floor + 0.291, k + 0.13, u * 0.339, 0.49, 0.229)
  }
  box(b.band, x + 0.066, floor + 0.249, k + 0.161, u * 0.324, 0.39, 0.202)
  if (!fine) return
  for (let i = 0; i < 9; i++) {
    const a = x + (i - 4) * u * 0.195
    const h = 0.163 + ((i * 5) % 7) * 0.041
    box(i % 3 === 0 ? brass : stoneware, a, floor + h * 0.5, k + 0.311, 0.092, h, 0.126)
    box(mist, a, floor + h * 0.906, k + 0.382, 0.052, 0.015, 0.021)
  }
  for (const s of sides)
    t.pipe(
      latch,
      [x + s * u * 0.751, floor, edge - 0.095],
      [x + s * u * 0.751, floor + 0.248, edge - 0.095],
      0.018,
      6,
    )
  t.pipe(
    brass,
    [x - u * 0.751, floor + 0.241, edge - 0.095],
    [x + u * 0.751, floor + 0.241, edge - 0.095],
    0.016,
    6,
  )
  inscription(d.g, 'BASIN', [x, 2.614, k + 0.067], w * 0.362, 0.168, ivory)
  box(p.rib, x, 1.278, k + 0.293, 0.283, 0.409, 0.164)
}

function shelves(b: Room, x: number, w: number, edge: number, seed: number) {
  const { d, z, market } = b
  const { box, t, p, fine, flat } = d
  const count = fine ? Math.max(4, Math.min(13, Math.ceil(w / 0.365))) : 4
  for (let k = 0; k < (fine ? 3 : 2); k++) {
    const y = 1.151 + 0.581 * k
    const depth = Math.min(edge - z - 0.082, 0.608)
    const u = w - 0.312
    // Solid edge, horizontal return and underside LED.
    flat(k === 0 ? b.band : pewter, x, y, z + depth, u, 0.105)
    t.face(level(x - u * 0.5, x + u * 0.5, y + 0.05, z + 0.024, z + depth), d.ice ? ivory : wood, Y)
    if (fine) {
      box(p.rib, x, y - 0.043, z + depth * 0.481, u, 0.123, depth * 0.969)
      flat(warm, x, y - 0.061, z + depth + 0.014, u - 0.33, 0.023)
    }
    for (let i = 0; i < count; i++) {
      const q = (seed + k * 4 + i * 7) % 11
      const a = x + u * ((i + 0.5) / count - 0.5),
        h = 0.193 + q * 0.024
      const m = paper[(i + 2 * k + q) % paper.length]
      const width = Math.min(0.683, (u * 0.763) / count)
      if (fine) {
        box(m, a, y + h / 2 + 0.05, z + depth * 0.584, width, h, 0.231)
        flat(q % 3 ? ivory : seal, a, y + h * 0.613, z + depth * 0.584 + 0.122, width * 0.667, 0.062)
        if (market) box(brass, a, y + h + 0.066, z + depth * 0.581, width * 0.878, 0.038, 0.246)
      } else {
        const u = width * 0.5
        const r = z + depth * 0.803
        flat(m, a, y + h * 0.5 + 0.05, r, width, h)
        const s = i % 2 === 0 ? -1 : 1
        const e = a + s * u
        t.face(
          [
            [e, y + 0.05, r],
            [e, y + 0.05, r - 0.173],
            [e, y + h + 0.05, r - 0.173],
            [e, y + h + 0.05, r],
          ],
          m,
          [s, 0, 0],
        )
      }
    }
  }
}

// A suspended kinetic sculpture of interleaved radial vanes. The
// concourse and cinema versions use a propped, book-lined case instead.
function mobile(b: Room, x: number, w: number, edge: number) {
  const { t, fine, box } = b.d
  const v = (edge + b.z) / 2
  const n = fine ? 13 : 7
  const r = Math.min(0.918, w * 0.386)
  t.beam(brass, [x, 1.187, v], [x, 3.041, v], 0.073, 0.064)
  const axle: V = [x, 1.934, v]
  if (fine) t.pipe(pewter, [x, 1.934, v - 0.039], [x, 1.934, v + 0.031], 0.127, 9)
  for (let i = 0; i < n; i++) {
    const theta = (i * tau) / n
    const p = (angle: number, h: number, k: number): V => [
      x + Math.cos(angle) * r * k,
      1.934 + h + r * Math.sin(angle) * k,
      v + 0.184 * Math.sin(angle * 2),
    ]
    const A = p(theta, 0, 0.232),
      B = p(theta + 0.213, 0, 0.951),
      C = p(theta + 0.719, 0, 0.817),
      D = p(theta + 0.398, 0, 0.301)
    const m = i % 3 === 1 ? b.ink : i % 2 ? brass : ivory
    t.face([A, B, C], m, Z)
    t.face([A, C, D], m, Z)
    if (fine) t.beam(pewter, axle, A, 0.023, 0.037)
    else t.face([axle, A, D], brass, Z)
    if (fine) t.beam(pewter, A, B, 0.046, 0.079)
  }
  box(seal, x, 0.978, v, 0.853, 0.267, 0.347)
  box(b.band, x, 1.167, v, 0.471, 0.241, 0.25)
}

// On a stair frontage the side displays occupy both sides of the
// landing. Keep every part beyond the physical handrail return.
export function exhibits(b: Room, stairWidth: number) {
  const { d, x, sill, w, z, words } = b
  if (!words) return
  const span = Math.min(5.69, (w - stairWidth) * 0.5 - 0.612)
  if (span < 1.8) return
  for (const s of sides) {
    const a = x + s * (stairWidth * 0.5 + 0.318 + span / 2)
    const edge = casework(b, a, span, 2.004, 3.114)
    d.box(d.deep, a, sill + 0.348, z + 1.009, span - 0.073, 0.696, 1.974)
    d.flat(b.band, a, 0.684, edge + 0.018, span - 0.192, 0.145)
    d.box(brass, a, 0.812, z + 1.024, span - 0.095, 0.157, 1.971)
    if (s < 0 && span > 2.26) mobile(b, a, span, edge)
    else shelves(b, a, span, edge, words.length + s)
    if (!d.fine) continue
    const v = edge + 0.022
    d.box(seal, a, 0.486, v, span * 0.716, 0.242, 0.074)
    inscription(d.g, s < 0 ? 'EXHIBIT' : 'ARCHIVE', [a, 0.479, v + 0.049], span * 0.598, 0.127, ivory)
    d.lens(warm, a, 0.313, v + 0.018, span * 0.661, 0.034)
  }
}

export function hallDisplay(b: Room, x: number, w: number) {
  if (w < 2.51) return
  const { d, words, z } = b
  const span = Math.min(6.226, w - 0.242)
  const edge = casework(b, x, span, 1.149, 3.041)
  d.box(d.p.frame, x, 0.826, z + 0.607, span - 0.165, 0.102, 1.092)
  if (words === 'UPPER BASIN' || words === 'FERRY') basin(b, x, span, edge)
  else if (words === 'COUNCIL' || words === 'STUDIO' || words === 'RESIDENTS') mobile(b, x, span, edge)
  else shelves(b, x, span, edge, words.length + Math.floor(w))
  d.flat(wood, x, 0.668, z + 0.691, span - 0.138, 0.161)
  if (!d.fine) return
  for (const s of sides) {
    const q = x + (span * 0.5 - 0.243) * s
    d.t.pipe(zincTone, [q, 0.812, edge], [q, 2.984, edge], 0.037, 6)
    d.box(d.p.frame, q, 0.881, edge, 0.196, 0.268, 0.25)
  }
}
const zincTone = metal.turned(0xadada3)

// Individually turned coffee tins, preserves and service vessels on
// the open counter. Different leases stock different assortments.
export function counterDisplay(b: Room, x: number, w: number) {
  if (w < 1.01) return
  const { d, z, words, sill } = b
  const { t, p, box, fine } = d
  const seed = (words.charCodeAt(0) || Math.floor(w * 3)) % 7
  const y = sill + 1.091
  const count = Math.min(fine ? 9 : 5, Math.max(2, Math.floor(w / 0.742)))
  for (let i = 0; i < count; i++) {
    const a = x + ((i - (count - 1) * 0.5) * (w - 0.773)) / count
    const h = 0.244 + ((i + seed * 3) % 4) * 0.067
    const m = paper[(i + seed) % paper.length]
    if (!fine) {
      box(m, a, y + h * 0.5, z + 0.828, 0.213, h, 0.258)
      continue
    }
    const profile: [number, number][] = [
      [0, 0.141],
      [h * 0.066, 0.156],
      [h * 0.787, 0.155],
      [h * 0.904, 0.113],
      [h, 0.097],
      [h, 0],
    ]
    t.turn(m, [a, y, z + 0.828], profile, 7, [Y, Z, X])
    t.pipe(brass, [a, y + h, z + 0.828], [a, y + h + 0.043, z + 0.828], 0.111, 8)
    box(ivory, a, y + h * 0.451, z + 0.978, 0.146, 0.092, 0.024)
  }
  if (fine || words) {
    const a = x + w * 0.293
    box(p.rib, a, 1.352, z + 0.263, 0.257, 0.511, 0.261)
    box(p.frame, a, 1.624, z + 0.291, 0.717, 0.157, 0.38)
    box(brass, a, 1.893, z + 0.237, 0.213, 0.427, 0.221)
    box(b.band, a, 2.121, z + 0.27, 0.726, 0.238, 0.446)
    box(seal, a, 2.17, z + 0.507, 0.512, 0.091, 0.033)
  }
}
