// Sections for inhabited setbacks. Coordinate pairs are [x,z], heights
// are measured from the finished pavement shared with the street.
import type { PortTheme } from '../../berths/reserve'
import { core, limbs, windows, zinc, seam, panel } from '../../headhouses/section'
import { tile, type Works } from '../../port/kit'
import { metal } from '../../port/metalwork'

const materials = {
  alpine: {
    stone: metal.grit(0xa7a087),
    wall: metal.ceramic(0xe3decf),
    reveal: metal.satin(0x80999b),
    beam: metal.enamel(0x29534e),
    wood: metal.grit(0x91694c),
    glass: metal.glass(0x193640),
    frame: metal.carbon(0x304141),
    accent: metal.enamel(0x347566),
    day: metal.optic(0x8ee8d4),
    evening: metal.optic(0xffca80),
  },
  ice: {
    stone: metal.grit(0x828e99),
    wall: metal.grit(0xc8ced1),
    reveal: metal.satin(0x8ca0ad),
    beam: metal.enamel(0x45505d),
    wood: metal.enamel(0xb55c31),
    glass: metal.glass(0x1d3541),
    frame: metal.carbon(0x323742),
    accent: metal.amber(0xce6c33),
    day: metal.optic(0xf3b061),
    evening: metal.optic(0xfadfa8),
  },
  badlands: {
    stone: metal.grit(0x836e5f),
    wall: metal.enamel(0xb58761),
    reveal: metal.satin(0x645957),
    beam: metal.enamel(0x853f30),
    wood: metal.grit(0xb16140),
    glass: metal.glass(0x252c3b),
    frame: metal.carbon(0x363238),
    accent: metal.amber(0xe4a74c),
    day: metal.optic(0x66e3ea),
    evening: metal.optic(0xff6aab),
  },
}

export type Block = typeof materials.alpine & {
  g: Works
  theme: PortTheme
  role: number
  detail: boolean
  height: number
}

export function block(g: Works, theme: PortTheme, role: number, detail: boolean): Block {
  return { g, theme, role, detail, height: [42, 67, 89, 51][role], ...materials[theme] }
}

const leaves = [metal.grit(0x34574c), metal.grit(0x59725a), metal.grit(0x7b8552), metal.grit(0x52715d)]
const soil = metal.grit(0x413933)

// Discontinuous beds along the edge, with soil below the sill. A bank
// of leaves is a single low folded surface until the close pass.
export function bed(b: Block, x: number, y: number, z: number, w: number, seed: number) {
  const { g, detail, stone, beam } = b
  const t = g.g
  const top = (i: number) => 1.063 + ((i * 17 + seed * 9) % 13) * 0.059
  if (!detail) {
    t.box(stone, [x, y + 0.233, z], [w, 0.619, 1.342])
    t.loft(
      leaves[seed % 4],
      [
        [-0.476 * w, 0.165, 0.378, 0.136, 0.616],
        [-0.216 * w, 0.654, 0.703, 0.291, top(0) * 0.743],
        [0.17 * w, 0.721, 0.652, 0.311, top(1) * 0.884],
        [0.49 * w, 0.341, 0.391, 0.212, 0.831],
      ],
      [x, y, z],
    )
    return
  }
  t.box(soil, [x, y + 0.547, z], [w - 0.216, 0.112, 1.139])
  t.box(beam, [x, y + 0.464, z + 0.674], [w + 0.138, 0.093, 0.181])
  const n = Math.ceil(w / 1.467)
  for (let j = 0; j < n; j++) {
    const q = x + w * ((j + 0.5) / n - 0.5)
    const h = top(j + 1) * 1.277
    t.loft(
      leaves[(j * 3 + seed) % 4],
      [
        [-0.63, 0.17, 0.251, 0.109, 0.658],
        [-0.186, 0.49, 0.457, 0.329, 0.73 * h],
        [0.29, 0.361, 0.49, 0.281, h * 0.72],
        [0.719, 0.22, 0.191, 0.126, 0.843],
      ],
      [q, y, z + 0.232 * ((j % 3) - 1)],
    )
    t.beam(leaves[(seed + j) % 3], [q, y + 0.578, z + 0.2], [q + 0.452, y + h, z + 0.663], 0.281, 0.232)
  }
}

// Balconies have a load-bearing sill at y. Their guards enclose the
// returns as well as the long front walk. z is the building face.
export function veranda(
  b: Block,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  seed: number,
  planted = false,
) {
  const { g, detail, wall, frame, accent, reveal, glass, wood, day } = b
  const t = g.g,
    a = z + d
  if (!detail) {
    t.box(wall, [x, y - 0.33, z + d * 0.417], [w, 0.696, d * 1.239])
    t.box(frame, [x, y + 0.47, a - 0.096], [w - 0.398, 0.983, 0.182])
    t.box(seed % 2 === 0 ? accent : wood, [x, y + 1.006, a - 0.087], [w - 0.218, 0.157, 0.31])
    if (b.theme === 'badlands')
      t.box(
        seed % 2 ? day : b.evening,
        [x - w * 0.07, y - 0.319, a + 0.0365 * d + 0.014],
        [w * 0.781, 0.192, 0.133],
      )
  } else {
    const n = Math.max(2, Math.ceil(w / 3.18))
    for (let j = 0; j <= n; j++) {
      const q = x + (w - 0.432) * (j / n - 0.5)
      t.box(reveal, [q, y + 0.467, a], [0.122, 1.099, 0.213])
      if (j % 2 === 0) t.beam(frame, [q, y - 1.576, z - 0.087], [q, y - 0.475, a - 0.505], 0.314, 0.309)
    }
    for (const s of limbs) {
      t.box(glass, [x + s * (w * 0.5 - 0.18), y + 0.449, z + d * 0.5], [0.143, 0.938, d - 0.23])
      t.box(zinc, [x + s * (w * 0.5 - 0.18), y + 1.028, z + d * 0.5], [0.171, 0.071, d - 0.161])
    }
    t.box(zinc, [x, y - 0.69, a - 0.353], [w - 0.381, 0.154, 0.428])
  }
  if (planted) bed(b, x + (seed % 2 ? 1 : -1) * 0.239 * w, y, z + d - 0.817, w * 0.36, seed)
}

// Each row of the section is a complete change of occupied depth, with a
// full floor where the perimeter retreats. A large offset makes a terrace.
export type Storey = [top: number, x: number, z: number, half: number, depth: number, cut: number]
export function apartments(b: Block, ground: number, rows: Storey[], first: number) {
  const { g, detail, theme, wall, accent, frame, stone, reveal, wood, day } = b
  const t = g.g
  let y = ground
  for (const [j, [top, x, z, u, v, r]] of rows.entries()) {
    const id = j + first
    const line = top - 0.954
    const skin = id % 3 === 0 ? stone : wall
    const h = line - (y + 1.41)
    if (!detail) {
      core(g, x, z, [
        [y - 0.224, u - 0.82, v - 0.675, r - 0.48, frame],
        [y + 0.581, u + 0.334, v + 0.46, r + 0.216, skin],
        [y + 1.41, u, v, r, frame],
        [line, u, v, r, windows(tile.offices, tile.ribbon, tile.windows, id % 2 === 0 ? reveal : wood)],
        [line + 0.384, u + 0.76, v + 0.529, r + 0.296, frame],
        [top, u + 0.89, v + 0.733, r + 0.346, skin],
      ])
      if (theme === 'badlands' || id % 2 === 0) {
        t.box(
          theme === 'badlands' ? (id % 2 ? day : b.evening) : accent,
          [x, line + 0.618, z + v + 0.679],
          [2 * (u - r) - 0.454, 0.287, 0.434],
        )
      }
      if (id % 3 === 1)
        t.box(accent, [x - u + r + 1.778, y + 1.31 + h / 2, z + v + 0.259], [1.847, h + 0.312, 1.136])
    } else {
      const floors = Math.max(1, Math.round(h / 4.06))
      for (const s of limbs) {
        const q = x + s * (u - r - 0.412)
        t.box(wall, [q, y + 1.393 + h / 2, z + v + 0.218], [0.689, h + 0.277, 1.167])
        t.box(
          reveal,
          [x + s * (u + 0.222), y + 1.412 + h / 2, z - v + r + 0.526],
          [1.017, h + 0.483, 1.444],
        )
        for (let i = 1; i < floors; i++) {
          const f = y + 1.41 + (h * i) / floors
          t.box(
            id % 2 ? frame : reveal,
            [x, f, z + v * s + 0.363 * s],
            [2 * (u - r) + 0.156, 0.235, 1.114],
          )
          t.box(frame, [x + s * (u + 0.297), f, z], [1.223, 0.277, 2 * (v - r) + 0.063])
        }
      }
      for (let i = 0; i < 3; i++) {
        const q = x + (u - r) * (0.15 + i * 0.257)
        t.box(frame, [q, y + 1.4 + h * 0.5, z - v - 0.416], [0.334, h + 0.376, 0.995])
      }
    }
    y = top
  }
}

// A raised vent and rain hood are proportioned to the room below. The
// crown includes its weather louvres in the surveyed overall height.
export function hood(b: Block, x: number, z: number, w: number, d: number, top: number, h: number) {
  const { g, detail, wall, frame, reveal, accent } = b
  const t = g.g
  if (!detail) {
    core(g, x, z, [
      [top - h, w * 0.452, d * 0.457, 1.758, frame],
      [top - 1.389, w * 0.416, d * 0.412, 1.489, reveal],
      [top - 1.118, w * 0.492, d * 0.494, 1.934, frame],
      [top, w * 0.459, d * 0.449, 1.733, wall],
    ])
    panel(g, tile.vent, x, top - (h + 1.429) / 2, z + 0.437 * d, 0.553 * w, h - 2.051, 1)
  } else {
    for (const s of limbs)
      for (let j = 0; j < 3; j++) {
        t.box(
          j === 1 ? accent : seam,
          [x + s * w * 0.417, top - h * 0.33 - 1.463, z + (j - 1) * 0.113 * d],
          [0.811, h * 0.491, 0.714],
        )
      }
  }
}
