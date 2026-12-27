// Secondary roofs are part of the tenant's floor plan. These are signed
// bearing rectangles, measured between the slanted walls of adjacent wings.
// The sheltered space underneath belongs to the room immediately below.
import { sweep } from '../terminal/profiles'
import { tile } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type V, type Coating, X, Z } from '../../vessel/geometry'
import { type Site, turn, sides, left, rear, face, nickel, rubber } from './site'

type Use = 'nursery' | 'loom' | 'vent' | 'recovery' | 'studio' | 'cistern' | 'drying'
type Lantern = [
  use: Use,
  x: number,
  z: number,
  seat: number,
  run: number,
  halfDepth: number,
  quarter?: number,
]
const wards: Lantern[][] = [
  // Cress Yard. Seeds above the nursery, propagation house behind the flats.
  [
    ['nursery', -9, 5.3, 20, 7, 2.5],
    ['nursery', 12, 4.3, 21, 5, 1.84, 2],
  ],
  // Treadle. North lights for the cutting room, conservatory on the link.
  [
    ['loom', -0.4, -11, 21, 5.1, 2.61],
    ['studio', 0, 6.8, 33, 5, 3.4],
  ],
  // Apricot Court. Breakfast terrace, and extraction plant for the kitchen.
  [
    ['nursery', -21.7, 2.6, 37, 5.5, 4.33],
    ['vent', -1, -7, 69, 6.26, 3.55, 1],
  ],
  // Spindle. The dye rooms have their own extract plenum.
  [['vent', -15, 6.75, 26, 4.1, 2.33]],
  // Coda. Silenced air intake and diffuse light over the dress circle.
  [
    ['recovery', 21, -6, 26, 5.8, 4.76],
    ['studio', -6, 10.7, 24, 6.33, 2.29],
  ],
  // Rill Baths. Paired drying ducts, with a skylight over the long gallery.
  [
    ['recovery', 30, -3.15, 32, 8.2, 6.6, 1],
    ['loom', -6, 12, 28, 14.72, 2.66],
  ],
  // Folio. Cool light on the reading tables.
  [['loom', 9, -8, 52, 8, 4]],
  // Rue Clinic. Sheltered recovery garden, hospital-grade filters.
  [
    ['nursery', 6, 9, 47, 10, 4],
    ['vent', -24, 8.6, 55, 4.51, 3],
  ],
  // Weir Studios. Blackout blinds face away from the cutting rooms.
  [['studio', -10.6, -3.2, 82, 8.6, 4.22, 1]],
  // Slipware. Heat from the kiln drives a roof-height drying gallery.
  [['drying', 16, 5, 16, 5.8, 4]],
  // Blue Run. Two rain screens discharge into separate catchment sumps.
  [
    ['cistern', -13, 3.6, 32, 10.2, 5.6],
    ['cistern', 14, 0.8, 32, 9, 3, 2],
  ],
  // Chain Ferry. Dispatch overlooks the work bays below.
  [
    ['studio', 22.6, -9, 44, 7.22, 4.81],
    ['loom', 9.3, 13, 35, 16.7, 4.4],
  ],
]

// One length of extrusion through all the ridges and valleys. Neighbouring
// runs terminate in a common vertical cut instead of two overlapping ends.
export function rafter(b: Site, path: V[], width: number, rise: number, skin: Coating) {
  // Return the ends past the glazing plane, avoiding coincident end caps.
  sweep(
    b.g,
    path.map(([x, y, point], i): V[] => {
      const z = point + (i === 0 ? -0.024 : i === path.length - 1 ? 0.024 : 0)
      return [
        [x - width * 0.5, y - rise * 0.4, z],
        [x - width * 0.5, y + rise * 0.76, z],
        [x + width * 0.5, y + rise * 0.76, z],
        [x + width * 0.5, y - rise * 0.4, z],
      ]
    }),
    [b.p.frame, skin, b.p.frame, rubber],
    b.p.frame,
  )
}

// Offset ridges, false eaves and deep return vents keep the roof readable
// at street distance. Use real pitches down to the channels in the gutter.
type Cut = [depth: number, rise: number, finish: Coating]
function cover(b: Site, use: Use, y: number, u: number, v: number) {
  const { p, t, g, fine, mid, ice, dry } = b
  const clear = use === 'studio' || use === 'loom' || use === 'nursery'
  const toe = ice ? 0.457 : 0.32
  const plate = ice ? p.rib : dry ? b.woodwork : p.shell
  const rail = dry ? b.woodwork : p.frame
  const film = metal.glass(
    ice ? 0x647985 : dry ? 0x714833 : use === 'nursery' ? 0x375e50 : 0x335664,
  )
  const skin = use === 'nursery' && !dry ? film : plate
  const end = use === 'studio' ? b.ink : p.flank
  const shoulder = ice ? 0.48 : dry ? 0.18 : 0
  const h = toe + shoulder
  let slope: Cut[]
  switch (use) {
    case 'studio':
      slope = [
        [-1, h + 0.54, rail],
        [-0.71, h + 2.79, plate],
        [0.36, h + 3.11, film],
        [0.67, h + 1.02, end],
        [1, h + 0.69, p.dark],
      ]
      break
    case 'loom':
      slope = [
        [-1, h + 0.53, p.rib],
        [-0.73, h + 1.08, plate],
        [0.22, h + 2.33, film],
        [0.317, h + 0.65, rail],
        [1, h + 0.469, p.dark],
      ]
      break
    case 'nursery':
      slope = [
        [-1, h + 0.797, skin],
        [-0.55, h + 2.18, skin],
        [0.05, h + 2.55, film],
        [0.81, h + 1.57, plate],
        [1, h + 0.566, p.dark],
      ]
      break
    case 'drying':
      slope = [
        [-1, h + 0.642, p.flank],
        [-0.63, h + 2.06, plate],
        [0.38, h + 2.263, b.ink],
        [0.77, h + 1.117, rail],
        [1, h + 1.064, p.dark],
      ]
      break
    case 'recovery':
      slope = [
        [-1, h + 1.48, b.ink],
        [-0.69, h + 1.933, p.rib],
        [-0.183, h + 1.861, rail],
        [-0.01, h + 1.12, p.dark],
        [0.312, h + 1.12, plate],
        [0.491, h + 2.153, rail],
        [1, h + 1.99, p.dark],
      ]
      break
    case 'vent':
      slope = [
        [-1, h + 1.192, end],
        [-0.688, h + 1.611, p.rib],
        [0.253, h + 1.534, p.dark],
        [0.637, h + 0.819, rail],
        [1, h + 0.684, p.dark],
      ]
      break
    case 'cistern':
      slope = [
        [-1, h + 1.032, p.frame],
        [-0.75, h + 1.141, p.rib],
        [-0.12, h + 0.146, p.dark],
        [0.19, h + 0.146, plate],
        [0.906, h + 1.442, b.ink],
        [1, h + 1.15, p.dark],
      ]
      break
  }

  // Every pane and bearer attaches to the same signed section. Eaves
  // run to the far end even when the inspection hardware is unloaded.
  const at = (x: number, k: number): V => [x, y + slope[k][1], v * slope[k][0]]
  const last = slope.length - 1
  for (const s of sides) {
    const j = s < 0 ? 0 : last,
      alt = y + slope[j][1]
    const q = face(-u, u, y, alt, s * v)
    if (!mid) t.face(q, clear ? rail : p.frame, s < 0 ? rear : Z)
    else {
      t.face(face(-u, u, y, y + toe, s * v), p.dark, s < 0 ? rear : Z)
      g.sheet(
        clear ? tile.glazing : tile.vent,
        clear ? 0xc4d5d0 : 0x939590,
        face(-u, u, y + toe, alt, s * v),
        s < 0 ? rear : Z,
      )
    }
  }
  for (let j = 1; j <= last; j++) {
    const cover = slope[j - 1][2]
    const a = at(-u, j - 1),
      c = at(-u, j)
    const q = [a, at(u, j - 1), at(u, j), c]
    const dx = c[2] - a[2],
      dy = c[1] - a[1]
    const normal: V = [0, dx, -dy]
    if (mid && cover === film) g.sheet(tile.glazing, ice ? 0xccd3dc : 0xb4c6c2, q, normal)
    else t.face(q, cover, normal)
    for (const s of sides) {
      const x = u * s
      const cheek: V[] = [at(x, j - 1), at(x, j), [x, y, c[2]], [x, y, a[2]]]
      t.face(cheek, j === 1 ? end : cover === film ? rail : p.flank, s < 0 ? left : X)
    }
  }
  if (!mid) return
  const bays = Math.max(3, Math.ceil((2 * u) / (clear ? 3.82 : 4.93)))
  // Outside knees and contraction strips. Every slope receives a
  // perpendicular foot, so the seam changes pitch with the actual roof.
  for (let i = 0; i <= bays; i++) {
    if (!fine && i > 0 && i < bays && i % 2) continue
    const x = ((2 * i) / bays - 1) * (u - 0.068)
    const depth = fine ? 0.082 : 0.111
    if (fine || clear || i === 0 || i === bays) {
      rafter(
        b,
        slope.map((_, k) => at(x, k)),
        depth,
        depth,
        i === 0 || i === bays ? p.frame : rail,
      )
    }
    if (fine)
      for (const j of [0, last]) {
        const end = at(x, j)
        t.beam(rail, [x, y + 0.024, end[2]], end, 0.078, 0.098)
      }
  }
  const sill = y + slope[last][1] - 0.092
  b.box(b.ink, 0, sill, v + 0.033, 2 * u + 0.118, 0.149, 0.154)
  if (!fine) return
  for (const j of [0, last]) {
    const edge = at(0, j)
    // A forged kick flashing rises in front of the wall gasket.
    b.box(rubber, 0, y + toe - 0.024, edge[2], 2 * u + 0.044, 0.141, 0.116)
    b.box(nickel, 0, y + toe + 0.025, edge[2], 2 * u + 0.072, 0.038, 0.145)
    for (const side of sides) {
      const x = (u - 0.217) * side
      const lower: V = [x, y + 0.096, edge[2]],
        upper: V = [x, edge[1] - 0.114, edge[2]]
      t.pipe(rail, lower, upper, 0.059, 9)
      t.pipe(p.rib, [x, y + 0.038, edge[2]], [x, y + 0.165, edge[2]], 0.086, 10)
    }
  }
  for (let j = 1; j < last; j++) {
    const [k, alt, m] = slope[j],
      z = k * v
    // Standing ridge cap, independently coloured heat strip in the snow.
    t.beam(
      ice ? b.ink : m === p.dark ? rubber : nickel,
      [-u - 0.021, y + alt + 0.019, z],
      [u + 0.021, y + alt + 0.019, z],
      0.088,
      0.121,
    )
  }
  if (!clear) {
    // A louvred inlet has a reveal on both ends. Each vane is angled
    // over the one below it to shed dust or rain onto the flashing.
    const count = Math.floor((sill - y - toe - 0.171) / 0.189)
    for (let k = 0; k < count; k++) {
      const q = y + toe + 0.103 + 0.189 * k
      t.face(
        [
          [-u + 0.186, q, v + 0.113],
          [u - 0.186, q, v + 0.113],
          [u - 0.186, q + 0.112, v + 0.018],
          [-u + 0.186, q + 0.112, v + 0.018],
        ],
        p.flank,
        [0, 0.095, 0.112],
      )
    }
  } else {
    for (let i = 0; i < bays; i++) {
      const x = ((2 * i + 1 - bays) * (u - 0.068)) / bays
      const w = (u - 0.068) / bays
      const q = sill - 0.167
      if (q > y + toe + 0.124) {
        b.box(p.dark, x, q, v + 0.042, w * 1.45, 0.134, 0.134)
        b.box(b.light, x, q - 0.005, v + 0.111, w * 1.34, 0.035, 0.021)
      }
    }
  }
}
export function secondary(b: Site) {
  for (const [use, x, z, y, u, v, j = 0] of wards[b.id]) {
    turn(b, x, z, j === 0 ? 1 : j === 2 ? -1 : 0, j === 1 ? 1 : 0, () => cover(b, use, y, u, v))
  }
}
