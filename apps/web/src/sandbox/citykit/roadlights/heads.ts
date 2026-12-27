import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import { metal } from '../../port/metalwork'
import { X, Y, Z, type Coating, type V } from '../../vessel/geometry'
import { stock } from '../../urban/terminal/profiles'

const dark = metal.carbon(0x282e32)
const aluminium = metal.satin(0x717b7c)
const gasket = metal.elastic(0x152025)
const down: V = [0, -1, 0]
const sides: V[] = [[0, 0, -1], X, Z, [-1, 0, 0]]

/** A surveyed source is exactly one rectangular downward quad. Flanges,
 * drip edges and driver boxes remain passive, including at dusk. */
export function cartridge(g: Works, lod: number, x: number, y: number, z: number,
  w: number, depth: number, height: number, lens: Coating, body: Coating) {
  const t = g.g
  const rect = (a: number, b: number, h: number): V[] => [
    [x - a, h, z - b], [x + a, h, z - b], [x + a, h, z + b], [x - a, h, z + b],
  ]
  const face = rect(w * .381, depth * .362, y)
  t.face(face, lens, down)
  if (!lod) {
    const top = rect(w * .452, depth * .451, y + height)
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      t.face([face[i], face[j], top[j], top[i]], body, sides[i])
    }
    t.face(top, dark, Y)
    return
  }
  const shear = Math.min(w, depth) * .132
  const bevel = Math.min(shear * .418, height * .32)
  const flange = (inset: number, h: number): V[] => {
    const l = x - w * .5 + inset, r = x + w * .5 - inset
    const a = z - depth * .5 + inset, b = z + depth * .5 - inset
    const cut = shear - (2 - Math.SQRT2) * inset
    return [[l + cut, h, a], [r - cut, h, a], [r, h, a + cut], [r, h, b - cut],
      [r - cut, h, b], [l + cut, h, b], [l, h, b - cut], [l, h, a + cut]]
  }
  const lip = flange(0, y - bevel * .627)
  const top = flange(bevel, y + height)
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4
    t.face([face[i], face[j], lip[2 * i + 1], lip[2 * i]], gasket, down)
    t.face([face[j], lip[2 * i + 1], lip[2 * j]], aluminium, down)
  }
  const seam = lod === 2 ? flange(0, y + height - bevel) : top
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8
    const n: V = [lip[i][0] + lip[j][0] - 2 * x, 0, lip[i][2] + lip[j][2] - 2 * z]
    t.face([lip[i], lip[j], seam[j], seam[i]], i % 2 === 0 ? body : dark, n)
    if (seam !== top) t.face([seam[i], seam[j], top[j], top[i]], aluminium, n)
  }
  t.face(top, dark, Y)
  if (lod < 2) return
  // Removable pressure clips hold the glass between two passive outer
  // rails. Counterbored screws sit outside the entire optical aperture.
  // Keep the emitting plate continuous for the daylight switch.
  const throwDepth = Math.min(.056, .074 * depth)
  const rail = Math.min(.073, .051 * w)
  for (const side of [-1, 1]) {
    const u = x + w * .432 * side
    t.box(aluminium, [u, y - throwDepth * .348, z], [rail, throwDepth * 1.824, depth * .608],
      throwDepth * .271)
    t.box(gasket, [u, y - throwDepth * 1.243, z], [rail * .67, throwDepth * .346, depth * .304])
    for (const end of [-1, 1]) {
      const dz = z + end * depth * .217
      t.pipe(dark, [u, y - throwDepth * 1.148, dz], [u, y - throwDepth * 1.527, dz], rail * .284, 6)
    }
  }
  // The driver sits on the spine. Narrow folded cooling ribs stand on
  // either side clear of the crown mounting.
  const width = Math.min(w * .071, .073)
  for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
    const u = x + side * w * (.195 + .077 * i)
    const v = y + height
    t.loft(i === 1 ? aluminium : body, [
      [-.012, width * .5, depth * .268, width * .121],
      [.074, width * .5, depth * .268, width * .121],
      [.087, width * .29, depth * .228, width * .087],
    ], [u, v, z], [Y, X, Z])
  }
}

/** The motorway approach pylon has its own flight beacon. This is a
 * separate set of road-facing floodlights under the highest shoulder.
 * Local +Z always points towards traffic. Stay inside the existing
 * 6.8 × 6.4 m bearing envelope, including the upper service returns. */
export function flood(g: Works, theme: PortTheme, lod: number) {
  const p = stock[theme], t = g.g
  const light = metal.optic(theme === 'badlands' ? 0xffdda5 : theme === 'ice' ? 0xffdaa2 : 0xd8eeea)
  t.box(p.frame, [0, 12.351, 2.427], [4.636, .337, 1.393], lod ? .132 : 0)
  for (const q of [-1, 0, 1]) {
    const x = q * 1.54
    cartridge(g, lod, x, 11.84, 2.913, 1.438, .528, .38, light, p.rib)
    if (!lod) continue
    t.beam(p.flank, [x, 12.433, 2.472], [x, 11.48, 1.519], .177, .183)
    if (lod === 2) {
      // A suspended service conduit crosses each hinge. The outboard
      // lug meets both the tilted return arm and the shoulder girder.
      t.box(aluminium, [x, 12.147, 2.142], [.414, .364, .298], .065)
      t.pipe(dark, [x - .242, 12.144, 2.142], [x + .242, 12.144, 2.142], .118, 12)
      t.pipe(aluminium, [x - .275, 12.144, 2.142], [x + .275, 12.144, 2.142], .071, 6)
      t.box(aluminium, [x + .481, 12.549, 2.564], [.242, .087, .469], .032)
      t.box(dark, [x - .523, 12.565, 2.74], [.187, .122, .251], .026)
    }
  }
}
