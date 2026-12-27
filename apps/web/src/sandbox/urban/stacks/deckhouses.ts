import { Y } from '../../vessel/geometry'
import { tile } from '../../port/kit'
import { formedTube } from '../../port/metalwork'
import { legend, label } from '../../port/legends'
import { type Rig, seal, sides, zinc, charcoal, amber } from './rooftop'
import { court } from './riverside'
import { lanterns, condenser } from './ridge'

// The upper landing is covered by a standing-seam stair enclosure. Windward
// end is folded under, the long eave carries the exit lamp at the door.
function stair(f: Rig, x: number, z: number) {
  const { site, p, t, g, at, press, front, box, u, v, roof } = f
  const end = z + 1.02
  const color = site.ice ? site.rock : p.rib
  press(
    x - 1.72,
    x + 1.72,
    [
      [z - 1, -0.07],
      [z - 1, 2.24],
      [z - 0.68, 2.62],
      [end, 2.61],
      [end, -0.07],
    ],
    [color, p.frame, roof, color],
    site.cheek,
  )
  if (!site.lod) return
  const door = x + 0.35
  box(p.frame, x, 2.632, z + 0.115, 3.642, 0.196, 2.616, 0.057)
  press(
    x - 1.836,
    x + 1.836,
    [
      [z - 1.194, 2.705],
      [z - 1.194, 2.781],
      [z - 0.723, 2.916],
      [z + 1.422, 2.803],
      [z + 1.422, 2.705],
    ],
    [zinc, p.rib, roof, zinc],
    p.rib,
    true,
  )
  box(seal, door, 1.128, end + 0.045, 1.355, 2.32, 0.184)
  g.sheet(tile.door, site.ice ? 0xd49562 : 0x91a09a, front(door, 1.136, end + 0.147, 1.15, 2.144), v)
  t.face(front(door, 2.457, end + 0.371, 0.91, 0.085), site.paper, v)
  box(p.dark, door, 2.484, end + 0.14, 1.184, 0.164, 0.444)
  if (!site.fine) return
  for (const side of sides) {
    box(zinc, door + side * 0.676, 1.135, end + 0.083, 0.091, 2.344, 0.239, 0.02)
    box(p.rib, door - 0.515, 1.13 + side * 0.784, end + 0.166, 0.073, 0.127, 0.064, 0.009)
  }
  box(site.accent, door + 0.932, 1.375, end + 0.032, 0.194, 0.384, 0.128, 0.027)
  t.face(front(door + 0.932, 1.481, end + 0.103, 0.12, 0.047), amber, v)
  legend(t, label.stairs, at(x - 1.082, 1.716, end + 0.009), 0.921, 0.23, 0.08, u, Y)
  g.sheet(tile.vent, 0xa7a8a2, front(x - 1.077, 0.576, end + 0.013, 0.793, 0.615), v)
  box(zinc, door, 0.034, end + 0.206, 1.547, 0.121, 0.478, 0.036)
  formedTube(
    t,
    zinc,
    [
      at(door + 0.41, 0.943, end + 0.119),
      at(door + 0.41, 0.943, end + 0.26),
      at(door + 0.41, 1.329, end + 0.26),
      at(door + 0.41, 1.329, end + 0.119),
    ],
    0.02,
    0.05,
    6,
  )
}

// Insulated supply and return lines between two sunken utility shafts.
// Only the inspection side of the plinth needs to open.
function manifold(f: Rig) {
  const { site, g, t, p, u, v, at, front, box, plane, press, a, d, trim } = f
  const left = -a + 0.18,
    right = a - 0.18,
    k = -d + 0.212
  press(
    left,
    right,
    [
      [k, -0.051],
      [k, 0.384],
      [k + 1.48, 0.384],
      [k + 1.48, -0.051],
    ],
    [p.frame, charcoal],
    p.rib,
  )
  for (const s of sides) {
    const x = s * (right - 0.916)
    press(
      x - 0.94,
      x + 0.94,
      [
        [k - 0.07, 0.315],
        [k - 0.07, 1.548],
        [k + 0.198, 1.827],
        [k + 1.44, 1.757],
        [k + 1.548, 0.315],
      ],
      [p.flank, trim, f.roof, p.rib],
      p.frame,
      true,
    )
    if (!site.lod) continue
    box(p.frame, x, 1.795, k + 0.925, 1.426, 0.098, 0.955, 0.025)
    g.sheet(tile.service, 0xc3c8bd, plane(x, 1.854, k + 0.925, 1.335, 0.872), Y)
    if (site.fine) {
      // The switch showing pressure state is protected by the sloped shield.
      box(p.dark, x, 1.04, k + 1.508, 1.646, 0.908, 0.195, 0.045)
      legend(t, label.pressure, at(x - 0.12, 1.316, k + 1.614), 1.084, 0.271, 0.18, u, Y)
      box(amber, x + 0.583, 1.317, k + 1.61, 0.112, 0.107, 0.029)
      g.sheet(tile.vent, 0x96908b, front(x, 0.873, k + 1.614, 1.338, 0.362), v)
    }
  }
  if (!site.lod) return
  const line = right - 1.734
  const count = Math.ceil((line * 2) / 6.5)
  const pitch = (2 * line) / count
  for (const s of sides) {
    const z = k + 0.739 + s * 0.325
    const jacket = s === 1 ? site.accent : zinc
    t.pipe(jacket, at(-line, 0.933, z), at(line, 0.933, z), 0.25, site.fine ? 10 : 6)
    if (!site.fine) continue
    for (const x of [-line + 0.435, line - 0.435])
      t.pipe(seal, at(x - 0.081, 0.933, z), at(x + 0.081, 0.933, z), 0.288, 9)
  }
  // Hold-downs have a continuous saddle and replaceable strap.
  for (let i = 0; i < count; i++) {
    const x = -line + (i + 0.5) * pitch
    box(p.flank, x, 0.494, k + 0.739, 0.373, 0.391, 1.334)
    if (!site.fine) continue
    box(zinc, x, 1.202, k + 0.739, 0.197, 0.067, 1.464)
    for (const side of sides) box(p.frame, x, 0.81, k + 0.739 + side * 0.685, 0.166, 0.892, 0.091)
  }
}

export function terrace(f: Rig) {
  const { use, a, d } = f
  if (use === 'steps') {
    if (f.site.lod) stair(f, 0, 1.243 - d)
    return
  }
  if (use === 'cable') return manifold(f)
  // Wider terraces have their own stair core. A narrow plant room is
  // reached through the building, leaving its whole length for the plant.
  const separate = a >= 9.45
  if (separate) stair(f, 2.044 - a, 1.263 - d)
  const left = -a + (separate ? 5.13 : 0.22),
    right = a - 0.22
  if (use === 'cooling') condenser(f, left, right)
  else if (use === 'northlight' || use === 'glass') lanterns(f, left, right)
  else court(f, left, right)
}
