import { tile } from '../../port/kit'
import { metal, press } from '../../port/metalwork'
import { legend, label } from '../../port/legends'
import { type V, Z, Y } from '../../vessel/geometry'
import { inscription } from '../estates/front'
import { type Drawing, sides, zinc, seal, light } from './drawing'
import { sealOf, styleOf } from './marquees'

const brass = metal.turned(0xb89259)
const umber = metal.grit(0x6b4633)
const sand = metal.grit(0xc0ab87)
const cream = metal.ceramic(0xe3dac7)
const green = metal.enamel(0x286657)
const lamp = metal.optic(0xceaa79)
const rubber = metal.elastic(0x303234)
const grate = metal.carbon(0x444849)
const white = metal.optic(0xacc3bd)
const contrast = metal.enamel(0x3c4046)
export const panel = (x: number, y: number, z: number, w: number, h: number): V[] => [
  [x - w / 2, y + h / 2, z],
  [x + w / 2, y + h / 2, z],
  [x + w / 2, y - h / 2, z],
  [x - w / 2, y - h / 2, z],
]
const onFloor = (x: number, y: number, z: number, w: number, v: number): V[] => [
  [x - w / 2, y, z - v / 2],
  [x + w / 2, y, z - v / 2],
  [x + w / 2, y, z + v / 2],
  [x - w / 2, y, z + v / 2],
]

function approach(d: Drawing, z: number, pairs: number) {
  const { g, t, box, ice, dry, fine } = d
  const width = pairs === 3 ? 16.164 : 12.1
  const stone = ice ? d.rib : dry ? sand : d.deck
  const style = styleOf(d)
  const trim = style === 'grove' || style === 'hotel' || style === 'civic' ? brass : zinc
  // A clear, step-free run with a drain inside the drip line. Keep the
  // sill very slightly above the adjoining pavement, including under snow.
  box(stone, 0, 0.019, z + 2.615, width, 0.038, 5.43)
  if (!fine) return
  t.face(onFloor(0, 0.045, z + 4.99, width - 0.361, 0.14), grate, Y)
  for (const s of sides) {
    const x = s * (width * 0.5 - 0.49)
    box(trim, x, 0.037, z + 2.483, 0.101, 0.037, 4.921)
    box(rubber, x - s * 0.158, 0.035, z + 2.49, 0.122, 0.029, 4.943)
    for (let j = 0; j < 7; j++)
      box(j === 3 ? d.signal : trim, x - s * 0.158, 0.052, z + 0.511 + j * 0.667, 0.068, 0.019, 0.357)
  }
  for (let j = 0; j < pairs; j++) {
    const x = (j - (pairs - 1) * 0.5) * 4.778
    g.sheet(tile.grating, 0x737d7e, onFloor(x, 0.052, z + 2.437, 3.83, 1.393), Y)
    for (const s of sides) box(trim, x, 0.048, z + 2.436 + s * 0.709, 3.886, 0.04, 0.056)
    // Pairs of raised bronze ribs form a tactile path to the central lobby.
    for (const s of sides) {
      const u = x + s * 1.104
      for (let k = 0; k < 3; k++) box(trim, u + 0.122 * (k - 1), 0.057, z + 4.016, 0.069, 0.042, 1.481)
      t.face(onFloor(x, 0.049, z + 4.881 + s * 0.267, 3.817, 0.041), d.p.dark, Y)
    }
  }
}

function portal(d: Drawing, x: number, z: number, k: number) {
  const { g, t, p, box, fine, ice } = d
  const style = styleOf(d)
  const formal = style === 'hotel' || style === 'civic' || style === 'theatre'
  const garden = style === 'grove'
  const transit = style === 'transit'
  const edge = formal ? brass : garden ? umber : ice ? cream : zinc
  const base = transit ? p.frame : formal ? d.accent : garden ? green : d.shell
  const dark = ice ? contrast : seal
  const height = transit ? 3.781 : formal ? 3.587 : 3.448
  const width = ice ? 4.301 : 4.169
  const reach = ice ? 1.54 : formal ? 1.111 : 1.316
  const lip = z + reach,
    glass = lip - 0.274
  const leaf = 3.562
  const head = height - 0.388,
    sill = 0.214
  const tint = ice ? 0xffe1b7 : garden ? 0xc4e7dc : formal ? 0xffdcc2 : 0xe0f0ef
  // Pose the seams of both leaves on a single continuous room. The view
  // and reflections continue behind the centre latch and the pull rails.
  g.sheet(tile.glazing, tint, panel(x, (sill + head) * 0.5, glass, leaf, head - sill), Z)
  box(zinc, x, 0.083, z + reach * 0.636, 4.107, 0.092, reach * 0.876)
  box(base, x, height - 0.165, z + reach * 0.46, width - 0.058, 0.412, reach + 0.102)
  box(edge, x, sill - 0.067, glass - 0.179, leaf + 0.065, 0.156, 0.531)
  box(edge, x, (head + sill) * 0.5, glass + 0.009, 0.091, head - sill + 0.014, 0.114)
  for (const s of sides) {
    const u = x + s * (width + leaf) * 0.25
    box(
      base,
      u,
      height * 0.5 + 0.012,
      z + reach * 0.459,
      (width - leaf) * 0.5,
      height - 0.02,
      reach + 0.143,
    )
    box(dark, x + s * (leaf / 2 - 0.007), height * 0.51, glass - 0.054, 0.143, height * 0.959, 0.261)
  }
  if (!fine) return
  // The folded head and jamb profile has a dark return into the glass.
  press(
    t,
    edge,
    [x, height * 0.5, lip - 0.134],
    [
      [0, width + 0.016, height, 0.126],
      [0.11, width - 0.063, height - 0.073, 0.131],
      [0.115, leaf + 0.214, height - 0.331, 0.088, edge],
      [0.034, leaf + 0.126, height - 0.403, 0.068, d.rib],
      [-0.173, leaf + 0.019, height - 0.433, 0.041, dark],
    ],
    1,
  )
  const h = height - 0.178
  box(rubber, x, h, lip + 0.014, 2.49, 0.148, 0.146)
  t.face(panel(x, h, lip + 0.092, 1.866, 0.049), formal ? lamp : white, Z)
  const rail = transit ? 1.09 : 1.166
  for (const s of sides) {
    const u = x + s * 0.891
    const span = leaf * 0.5 - 0.111
    box(base, u, 0.344, glass + 0.042, span, 0.273, 0.137)
    box(edge, u, 0.494, glass + 0.114, span - 0.021, 0.042, 0.048)
    // A frosted safety band and two maker's marks sit on the glass itself.
    t.face(panel(u, 1.491, glass + 0.009, span, 0.075), cream, Z)
    for (let j = 0; j < 4; j++)
      t.face(panel(u + (j - 1.5) * 0.317, 1.578, glass + 0.008, 0.244, 0.029), base, Z)
    const handle = x + s * 0.235
    if (transit) {
      box(edge, u, rail, glass + 0.176, span - 0.126, 0.097, 0.089)
      for (const q of sides) box(p.frame, u + q * 0.62, rail, glass + 0.069, 0.087, 0.145, 0.184)
    } else {
      for (const y of [0.921, 1.685])
        t.pipe(contrast, [handle, y, glass - 0.022], [handle, y, glass + 0.239], 0.071, 6, 0.056)
      t.pipe(edge, [handle, 0.808, glass + 0.208], [handle, 1.819, glass + 0.208], 0.047, 7)
      if (garden || formal)
        t.pipe(umber, [handle, 1.026, glass + 0.208], [handle, 1.584, glass + 0.208], 0.054, 7)
    }
    const sign = u + s * 0.158
    sealOf(d, sign, 2.037, glass + 0.008, 0.202, cream, edge)
    for (const y of [0.685, head - 0.347]) {
      const h = x + s * (leaf * 0.5 - 0.061)
      t.pipe(zinc, [h, y - 0.084, glass + 0.063], [h, y + 0.084, glass + 0.063], 0.043, 5)
    }
  }
  if (ice || transit)
    legend(t, ice ? label.pressure : label.door, [x + 1.065, 1.271, glass + 0.01], 0.553, 0.138, 0.237)
  if (formal) {
    for (const s of sides) t.face(panel(x + s * 1.995, 1.706, lip - 0.007, 0.085, 2.057), brass, Z)
  }
  g.lamp([x, h - 0.138, lip + 0.106], k === 1 ? 0xffe6c1 : 0xf9ce96, 1.806, -1)
}

// A separate card reader and call station at hand height. No controls
// lie on the walking line between a door and the edge of the pavement.
function reader(d: Drawing, x: number, z: number) {
  const { box, t } = d
  box(contrast, x, 1.178, z, 0.426, 1.14, 0.241)
  box(zinc, x, 1.163, z + 0.137, 0.377, 1.055, 0.086)
  box(seal, x, 1.288, z + 0.187, 0.309, 0.657, 0.034)
  t.face(panel(x, 1.437, z + 0.208, 0.232, 0.132), white, Z)
  for (let k = 0; k < 4; k++) t.face(panel(x, 1.193 - k * 0.053, z + 0.209, 0.18, 0.018), d.rib, Z)
  t.pipe(brass, [x, 0.857, z + 0.181], [x, 0.857, z + 0.226], 0.081, 8)
}

export function arrivals(d: Drawing, z: number, m: number) {
  const { g, t, p, box, fine, id } = d
  const style = styleOf(d)
  const triple = style === 'civic' || style === 'transit'
  const pairs = triple ? 3 : 2
  const hotel = style === 'hotel'
  const panelLine = hotel || style === 'grove' ? umber : style === 'civic' ? sand : d.shell
  const mould = hotel || style === 'theatre' ? brass : d.rib
  approach(d, z, pairs)
  g.sheet(tile.glazing, 0xdcd7c9, panel(0, 3.025, z, 2 * m, 6.05), Z)
  for (let k = 0; k < pairs; k++) portal(d, (k - (pairs - 1) * 0.5) * 4.778, z, k)
  for (const s of sides) {
    const x = s * m
    box(p.frame, x, 3.157, z + 0.416, 1.621, 6.273, 1.114)
    box(panelLine, x, 3.066, z + 0.98, 1.392, 6.122, 0.677)
    box(d.accent, x, 3.237, z + 1.348, 0.397, 6.408, 0.226)
    const u = s * (pairs === 2 ? 5.851 : 7.957)
    box(mould, u, 2.111, z + 0.729, 0.577, 4.196, 1.538)
    if (!fine) continue
    reader(d, u, z + 1.566)
    box(seal, x, 2.714, z + 1.444, 0.289, 3.517, 0.133)
    t.face(panel(x, 2.871, z + 1.517, 0.113, 2.731), light, Z)
    box(mould, x, 0.287, z + 0.847, 1.654, 0.549, 1.557)
    if (!triple) {
      const name =
        s < 0 ? (id === 1 || id === 6 || id === 10 ? 'TICKETS' : hotel ? 'DESK' : 'ENTRY') : 'LIFT'
      const j = s * 7.741
      box(p.frame, j, 3.113, z + 0.26, 2.142, 0.591, 0.651)
      inscription(g, name, [j, 3.13, z + 0.593], 1.76, 0.286, white)
      for (let k = 0; k < 4; k++)
        box(mould, j + (k - 1.5) * 0.496, 1.263, z + 0.147, 0.091, 2.48, 0.362)
    }
  }
}
