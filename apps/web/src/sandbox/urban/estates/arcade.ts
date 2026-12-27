import { counterDisplay, hallDisplay, leaves as leafMass } from './tenants/displays'
import { stockroom } from './tenants/traders'
import { tile } from '../../port/kit'
import { label, legend } from '../../port/legends'
import { metal } from '../../port/metalwork'
import { type V, type Coating, X, Y, Z, add, mul } from '../../vessel/geometry'
import {
  type Room,
  sides,
  pane,
  pewter,
  brass,
  bark,
  wood,
  seal,
  latch,
  ivory,
  warm,
  pale,
} from './returns'
import { entrance } from './directory'

const leaves = [metal.grit(0x48694a), metal.grit(0x78914d), metal.grit(0x2b5343)]
const rushes = [metal.grit(0x847545), metal.grit(0xbd7845), metal.grit(0x596547)]

// Folded leaves with an individual keel. The roots stay in the planted
// tray even in the dry climate, where the blades are long copper spears.
function planter(b: Room, x: number, z: number, w: number) {
  const { d, sill } = b
  const { t, box, ice, dry, stone, fine } = d
  const y = sill + 0.72
  box(stone, x, y - 0.362, z, w, 0.731, 1.13)
  if (!fine) return leafMass(b, x, z, w, y)
  box(seal, x, y, z, w - 0.139, 0.072, 0.982)
  for (const s of sides) box(pewter, x, y + 0.031, z + s * 0.532, w + 0.076, 0.123, 0.136)
  const n = Math.min(7, Math.max(2, Math.floor(w / 0.886)))
  const palette = dry ? rushes : leaves
  for (let i = 0; i < n; i++) {
    const c = x + ((i - (n - 1) * 0.5) * (w - 0.782)) / n
    const q = z + (i % 2 ? 0.084 : -0.069)
    const h = ice ? 0.867 : dry ? 1.201 : 0.969
    for (let j = 0; j < 6; j++) {
      const root: V = [c, y + 0.021, q]
      const a = i * 1.749 + j * 2.4
      const reach = j * 0.047 + 0.085
      const u = h * (1.08 - 0.097 * j + 0.143 * Math.sin(a))
      const v: V = [Math.cos(a), 0, Math.sin(a)],
        side: V = [v[2], 0, -v[0]]
      const tip = add(root, add(mul(v, reach), mul(Y, u)))
      const mid = add(root, add(mul(v, reach * 0.47), mul(Y, u * (dry ? 0.621 : 0.773))))
      const width = dry ? 0.066 : 0.097
      const ridge = add(mid, mul(v, 0.048))
      const m = palette[(j + i) % 3]
      for (const s of sides) {
        const out = add(v, mul(side, s * 0.48)),
          edge = add(mid, mul(side, width * s))
        t.face([root, edge, ridge], m, out)
        t.face([ridge, edge, tip], m, out)
      }
    }
  }
}

function bench(b: Room, x: number, z: number, w: number) {
  const { d, sill } = b
  const { t, p, box, dry } = d
  const y = sill + 0.416
  box(p.frame, x, y - 0.094, z, w, 0.152, 0.658)
  for (const s of sides) {
    const u = x + s * (w * 0.5 - 0.244)
    box(p.rib, u, sill + 0.202, z, 0.221, 0.467, 0.517)
    t.beam(pewter, [u, y - 0.136, z - 0.291], [u, y + 0.536, z - 0.437], 0.102, 0.123)
    t.beam(p.frame, [u, y + 0.318, z - 0.347], [u, y + 0.318, z + 0.179], 0.091, 0.106)
    box(pewter, u, y + 0.168, z + 0.161, 0.084, 0.316, 0.107)
  }
  for (let k = 0; k < 4; k++)
    box(dry ? bark : wood, x, y + 0.027, z + (k - 1.5) * 0.156, w - 0.035, 0.107, 0.138)
  for (let k = 0; k < 3; k++)
    box(dry ? bark : wood, x, y + 0.19 + 0.132 * k, z - 0.261 - 0.026 * k, w - 0.053, 0.106, 0.094)
}

function stall(b: Room, x: number, w: number) {
  const { d, z, band, sill } = b
  const { p, box, dry, g, fine } = d
  if (stockroom(b, x, w)) {
    if (fine && w > 5.1 && b.words) bench(b, x, z + 2.382, Math.min(3.253, w * 0.574))
    return
  }
  const lip = z + 1.034
  box(p.rib, x, sill + 0.471, z + 0.453, w, 0.973, 1.137)
  box(dry ? ivory : wood, x, sill + 1.014, z + 0.579, w + 0.077, 0.154, 1.329)
  counterDisplay(b, x, w)
  if (!fine) return
  const n = Math.max(3, Math.ceil(w / 1.443))
  const u = lip + 0.007
  for (let i = 0; i < n; i++) {
    const q = x + w * ((i + 0.5) / n - 0.5)
    box(i === n - 1 ? band : p.flank, q, sill + 0.47, u, w / n - 0.059, 0.721, 0.11)
    box(pewter, q, sill + 0.719, u + 0.091, 0.323, 0.051, 0.123)
  }
  for (const s of sides) {
    const a = x + s * (w * 0.5 - 0.272)
    box(p.frame, a, 1.998, z + 0.343, 0.163, 2.489, 0.734)
    box(brass, a, 1.836, z + 0.688, 0.094, 1.623, 0.128)
  }
  box(band, x, 2.866, z + 0.271, w - 0.487, 0.536, 0.781)
  box(p.dark, x, 2.841, z + 0.671, w - 0.558, 0.436, 0.139)
  g.sheet(
    tile.glazing,
    0xc2c8be,
    pane(x - w * 0.5 + 0.416, x + w * 0.5 - 0.416, 1.19, 2.492, z + 0.066),
    Z,
  )
  d.lens(warm, x, 2.658, z + 0.747, w - 0.915, 0.062)
  const k = Math.min(8, Math.floor(w / 0.657))
  for (let j = 0; j < k; j++) {
    const a = x + ((j - (k - 1) * 0.5) * (w - 0.968)) / k
    box(wood, a, 2.862, z + 0.752, ((w - 0.964) / k) * 0.738, 0.124, 0.053)
  }
  if (w > 5.1 && b.words) bench(b, x, z + 2.382, Math.min(3.253, w * 0.574))
}

// A swept-wing study in riveted aluminium on two welded feet. The
// neighbouring steps and label rail carry the exhibition around the corner.
function exhibit(b: Room, x: number, w: number) {
  const { d, z, sill } = b
  const { p, t, box, fine, stone } = d
  const u = Math.min(7.47, w - 0.251)
  const at = z + 1.166
  const h = sill + 0.812
  box(stone, x, h - 0.417, at, u, 0.847, 1.214)
  box(p.frame, x, h, at, u + 0.079, 0.113, 1.305)
  if (!fine) return hallDisplay(b, x, w)
  d.lens(pale, x, h + 0.013, at + 0.659, u - 0.33, 0.064)
  const span = Math.min(2.418, w * 0.373)
  for (const s of sides) {
    const q = x + s * span * 0.246
    t.beam(pewter, [q, h - 0.029, at], [x + s * span * 0.117, 1.822, at + 0.114], 0.116, 0.127)
    t.loft(
      s > 0 ? ivory : b.band,
      [
        [0, 0.131, 0.724, 0, 0.077, -0.073],
        [span * 0.334, 0.183, 0.681, 0, 0.246, 0.026],
        [span * 0.938, 0.074, 0.296, 0, 0.613, 0.517],
        [span, 0.026, 0.176, 0, 0.76, 0.62],
      ],
      [x, 1.73 + s * 0.033, at],
      [[s, 0, 0], Y, Z],
    )
  }
  t.loft(
    latch,
    [
      [-1.012, 0.092, 0.124, 0, 0.363],
      [-0.613, 0.219, 0.201, 0, 0.067],
      [0.467, 0.173, 0.177, 0, 0.056],
      [1.176, 0.043, 0.059, 0, 0.021],
    ],
    [x, 1.823, at],
    [Z, Y, X],
  )
  box(brass, x, h + 0.203, at + 0.373, 0.647, 0.381, 0.113)
  box(p.dark, x, h + 0.228, at + 0.436, 0.587, 0.247, 0.047)
  for (const q of [-1, 0, 1])
    box(ivory, x, h + 0.232 + q * 0.063, at + 0.462, q === 1 ? 0.41 : 0.321, 0.019, 0.022)
}

export function arcade(b: Room) {
  const { d, x, z, l, r, w, s, sill, garden, market, role, hot, cap } = b
  const { t, p, g, fine, ice, dry, box } = d
  const door = s > 0 ? l + 2.539 : r - 2.539
  const span = w - 5.117
  const center = x + s * 2.368
  entrance(b, door, sill)
  if (garden) {
    planter(b, center, z + 0.978, Math.min(span, 8.534))
    if (fine && b.words) bench(b, center, z + 1.979, Math.min(span - 0.112, 4.883))
  } else if (market) stall(b, center, span)
  else if (role === 'gallery') exhibit(b, center, span)
  else {
    box(p.flank, center, 0.412, z + 0.293, span, 0.818, 0.773)
    if (b.words || fine) hallDisplay(b, center, span)
    if (fine) {
      bench(b, center, z + 1.64, Math.min(span - 0.152, 5.443))
      if (span > 8.717) planter(b, center + s * (span * 0.5 - 1.227), z + 1.521, 1.991)
    }
  }
  if (!fine) return
  const bays = Math.max(2, Math.ceil(span / (market ? 1.521 : 2.071)))
  for (let i = 0; i <= bays; i++) {
    const u = center + span * (i / bays - 0.5)
    t.beam(p.frame, [u, sill - 0.012, z + 0.073], [u, cap + 0.026, z + 0.073], 0.136, 0.267)
  }
  box(p.flank, x, 3.132, z + 0.081, w - 0.254, 0.187, 0.361)
  if (garden || role === 'gallery') {
    box(p.rib, center, 3.171, z + 0.626, span - 0.033, 0.259, 1.379)
    const n = Math.ceil(span / 2.046)
    for (let k = 0; k < n; k++) {
      const q = center + span * ((k + 0.5) / n - 0.5)
      const m: Coating = garden && ice ? warm : pale
      box(p.frame, q, 3.086, z + 1.06, 0.431, 0.231, 0.369)
      if (b.words) t.pipe(m, [q, 3.016, z + 1.085], [q, 2.943, z + 1.129], 0.131, 7, 0.177)
      else box(m, q, 2.975, z + 1.088, 0.269, 0.067, 0.232)
    }
  }
  if (!ice && !hot && role === 'hall' && span > 3.5) {
    const u = center + s * (span * 0.5 - 0.834)
    box(dry ? b.band : p.frame, u, 1.622, z + 0.184, 0.883, 1.233, 0.421)
    box(p.dark, u, 1.684, z + 0.384, 0.813, 1.077, 0.149)
    legend(t, label.transit, [u, 1.913, z + 0.467], 0.712, 0.183, 0.227)
    g.sheet(tile.transit, 0xd5cabe, pane(u - 0.321, u + 0.321, 1.286, 1.723, z + 0.466), Z)
  }
}
