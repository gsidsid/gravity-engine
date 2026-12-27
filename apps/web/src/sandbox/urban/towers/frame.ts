import type { PortTheme } from '../../berths/reserve'
import { type Course, course, facade, shale, zinc, deck } from '../../port/fabrication'
import {
  type Works,
  coat,
  concrete,
  steel,
  aluminium,
  cream,
  oxide,
  carbon,
  night,
  glass,
  tile,
} from '../../port/kit'
import type { V } from '../../vessel/geometry'
import { label, legend } from '../../port/legends'
import { metal } from '../../port/metalwork'

export type Building = {
  g: Works
  u: number
  v: number
  h: number
  family: number
  variant: number
  theme: PortTheme
  detail: boolean
  podium: number
}

// The deeper shades in the dry port double as maintenance walks. At the
// ice port the exposed sill is narrow and the weather skin wraps the ends.
export const finishes = {
  alpine: { wall: concrete, frame: cream, trim: 0x466b66, light: tile.light, shade: 1.45 },
  badlands: { wall: 0xaf8863, frame: 0xe2c398, trim: oxide, light: tile.orange, shade: 2.15 },
  ice: { wall: 0x899699, frame: 0xd1d9d8, trim: 0xc25e37, light: tile.ice, shade: 0.98 },
}

type Point = [number, number]

// Extrude a convex section. The ends of each folded roof and pier follow
// the profile exactly, including when mirrored across the entrance.
export function fold(
  g: Works,
  colour: number,
  section: Point[],
  back: number,
  front: number,
  across = false,
) {
  function point([a, b]: Point, d: number): V {
    return across ? [d, b, a] : [a, b, d]
  }
  const low = section.map((p) => point(p, back))
  const high = section.map((p) => point(p, front))
  const paint = coat(colour)
  g.g.face(low, paint, point([0, 0], -1))
  g.g.face(high, paint, point([0, 0], 1))
  const centre = section.reduce(
    ([x, y], [a, b]) => [x + a / section.length, y + b / section.length],
    [0, 0],
  )
  for (let i = 0; i < section.length; i++) {
    const j = (i + 1) % section.length
    const [x, y] = section[i]
    const [a, b] = section[j]
    if (y === 0 && b === 0) continue // The foundation closes the foot.
    g.g.face(
      [low[i], low[j], high[j], high[i]],
      paint,
      point([x + a - 2 * centre[0], y + b - 2 * centre[1]], 0),
    )
  }
}

// The glass is the envelope. Keep the openings rectangular and in metres
// so the port can fit the visible mullions and resolve the rooms behind them.
// The slabs above and below each run supply the soffit and roof closures.
export function curtain(
  g: Works,
  x: number,
  z: number,
  u: number,
  v: number,
  foot: number,
  head: number,
  cut: number,
  corner: number,
  pane = tile.glazing,
  tint = 0xffffff,
) {
  const plan: Point[] = [
    [-u + cut, v],
    [u - cut, v],
    [u, v - cut],
    [u, -v + cut],
    [u - cut, -v],
    [-u + cut, -v],
    [-u, -v + cut],
    [-u, v - cut],
  ]
  for (let i = 0; i < 8; i++) {
    const [a, b] = plan[i]
    const [c, d] = plan[(i + 1) % 8]
    const p: V[] = [
      [x + a, head, z + b],
      [x + c, head, z + d],
      [x + c, foot, z + d],
      [x + a, foot, z + b],
    ]
    const out: V = [b - d, 0, c - a]
    if (i % 2) g.g.face(p, coat(corner), out)
    else g.sheet(pane, tint, p, out)
  }
}

// Suppress the concealed underside of fittings cast into the pavement.
function shoe(g: Works, c: number, x: number, z: number, w: number, h: number, d: number) {
  fold(
    g,
    c,
    [
      [x - w / 2, 0],
      [x + w / 2, 0],
      [x + w / 2, h],
      [x - w / 2, h],
    ],
    z - d / 2,
    z + d / 2,
  )
}

export function hall({ g, u, v, podium: y, theme, detail, family, variant }: Building) {
  const { wall, frame, trim, light } = finishes[theme]
  const face = v - 3.9,
    back = -v + 2.21,
    side = u - 2.25,
    shoulder = side - 2.5
  const door = face - 0.78
  const service = (variant === 1 ? -1 : 1) * u * 0.39
  const housing = family === 6 ? 3.26 : 2.81
  const canopy = family === 7 ? 6.72 : family === 5 ? 5.35 : 3.68
  if (!detail) {
    // A returned glass front folds in to a pair of sliding pressure doors.
    // The transfer floor bears on two cast end walls.
    for (const s of [-1, 1]) {
      facade(g, tile.glazing, [s * (shoulder + 2.45) * 0.5, y * 0.5, face], shoulder - 2.45, y, 'z', 1)
      g.face(tile.ribbon, s * side, y * 0.5, (face + back) * 0.5, face - back - 5, y, s)
      for (const end of [-1, 1]) {
        const z = end > 0 ? face : back
        const q = z - 2.5 * end
        g.g.face(
          [
            [s * shoulder, 0, z],
            [s * shoulder, y, z],
            [s * side, y, q],
            [s * side, 0, q],
          ],
          coat(wall),
          [s, 0, end],
        )
      }
      g.g.face(
        [
          [s * 2.45, 0, face],
          [s * 2.45, y, face],
          [s * 1.82, y, door],
          [s * 1.82, 0, door],
        ],
        coat(steel),
        [-s, 0, 1],
      )
      fold(
        g,
        wall,
        [
          [s * (shoulder - 0.75), 0],
          [s * (shoulder + 1.38), 0],
          [s * (shoulder + 1.38), y - 0.45],
          [s * (shoulder - 0.75), y - 0.45],
        ],
        face - 3.1,
        face + 1.14,
      )
      shoe(g, trim, s * 1.84, door + 0.25, 0.35, 3.3, 0.63)
      const z = door + 0.115
      g.g.face(
        [
          [s * 0.03, 0.05, z],
          [s * 1.65, 0.05, z],
          [s * 1.65, 2.63, z],
          [s * 0.03, 2.63, z],
        ],
        metal.glass(glass),
        [0, 0, 1],
      )
    }
    // The equipment entrance breaks the rear glazing into two runs.
    for (const s of [-1, 1]) {
      const stop = service + s * housing
      facade(
        g,
        tile.windows,
        [(s * shoulder + stop) * 0.5, y * 0.5, back],
        shoulder - s * stop,
        y,
        'z',
        -1,
      )
    }
    shoe(g, wall, service, back - 0.28, 2 * housing, y - 0.35, 1.07)
    facade(g, tile.door, [service, 1.67, back - 0.86], housing * 1.32, 3.34, 'z', -1)
    facade(g, tile.glazing, [0, (y + 3.12) * 0.5, door], 3.64, y - 3.12, 'z', 1)
    shoe(g, night, 0, door - 0.08, 3.68, 2.96, 0.344)
    g.box(frame, [0, 3.05, face + 1.24], [canopy * 2, 0.63, 4.46])
    for (const s of [-1, 1]) facade(g, light, [s * 1.87, 3.01, face + 3.48], 1.53, 0.135, 'z', 1)
    // A beveled transfer floor, with the lower facet left in shadow.
    const section: Course[] = [[y - 1.12, u - 1.32, v - 1.75, 2.85]]
    if (family !== 6) section.push([y - 0.76, u - 0.16, v - 0.19, 3.27])
    course(g, frame, [0, 0, 0], ...section, [y, u - 0.16, v - 0.19, 3.27])
    return
  }

  g.box(steel, [service, 3.49, back - 0.98], [housing * 1.84, 0.19, 1.24])
  facade(g, light, [service, 3.49, back - 1.612], 2.71, 0.083, 'z', -1)
  for (const s of [-1, 1]) {
    g.box(trim, [service + s * (housing - 0.42), 1.85, back - 0.864], [0.274, 3.45, 0.24])
    facade(g, tile.checker, [service + s * (housing - 0.42), 1.17, back - 0.997], 0.215, 0.76, 'z', -1)
  }

  // Captive slider rails, safety markings and a recessed request station.
  for (const s of [-1, 1]) {
    g.box(aluminium, [s * 0.057, 1.35, door + 0.15], [0.087, 2.61, 0.153])
    g.box(zinc, [s * 0.863, 0.18, door + 0.124], [1.56, 0.23, 0.056])
    g.box(frame, [s * 0.83, 1.215, door + 0.133], [1.48, 0.082, 0.058])
    for (const level of [0.87, 1.46])
      g.box(carbon, [s * 0.187, level, door + 0.222], [0.072, 0.082, 0.225])
    g.pipe(aluminium, [s * 0.187, 0.794, door + 0.323], [s * 0.187, 1.532, door + 0.323], 0.032, 8)
    g.box(steel, [s * 1.824, 1.54, door + 0.573], [0.164, 2.96, 0.069])
    facade(g, light, [s * 1.82, 2.43, door + 0.617], 0.088, 0.48, 'z', 1)
    const x = s * (canopy - 0.45)
    g.beam(steel, [x, 3.31, face + 2.96], [x, y - 0.94, face + 0.21], 0.099, 0.176)
    g.box(carbon, [x, 2.73, face + 1.62], [0.22, 0.096, 3.57])
    g.roof(tile.roof, x * 0.5, 3.38, face + 1.22, canopy - 0.55, 4.19)
    shoe(g, shale, s * (shoulder + 0.64), face + 1.13, 2.84, 0.612, 0.23)
    const width = shoulder - 2.7
    shoe(g, deck, s * (width * 0.5 + 2.54), face + 0.32, width, 0.49, 0.92)
    g.box(zinc, [s * (width * 0.5 + 2.54), 0.512, face + 0.28], [width - 0.034, 0.088, 1.12])
    // Access hatches on the service side of each pier.
    g.box(steel, [s * (side + 0.089), 1.52, back + 4], [0.32, 2.63, 2.91])
    g.face(tile.equipment, s * (side + 0.272), 1.49, back + 4, 2.61, 2.32, s)
  }
  // The inner pressure seal is independent of the outer rain hood.
  const warning = theme === 'ice' ? label.pressure : label.warning
  g.g.box(metal.carbon(), [0, 2.965, face + 3.491], [1.84, 0.407, 0.059])
  legend(g.g, warning, [0, 2.963, face + 3.528], 1.76, 0.339, 0.21)
  g.box(steel, [0, 2.64, door + 0.171], [3.38, 0.184, 0.397])
  g.box(night, [0, 2.692, face + 3.01], [5.44, 0.12, 0.258])
  g.sheet(
    tile.light,
    0xffffff,
    [
      [-2.55, 2.622, face + 2.93],
      [2.55, 2.622, face + 2.93],
      [2.55, 2.622, face + 3.09],
      [-2.55, 2.622, face + 3.09],
    ],
    [0, -1, 0],
  )
  g.box(aluminium, [1.83, 1.38, door + 0.647], [0.31, 0.59, 0.12])
  g.box(carbon, [1.83, 1.43, door + 0.701], [0.275, 0.39, 0.049])
  facade(g, light, [1.83, 1.531, door + 0.731], 0.173, 0.038, 'z', 1)
  for (const key of [-1, 0, 1]) {
    g.g.box(metal.satin(), [1.83 + key * 0.068, 1.325, door + 0.737], [0.047, 0.046, 0.032])
    g.g.box(metal.satin(), [1.83 + key * 0.068, 1.398, door + 0.737], [0.047, 0.046, 0.032])
  }
  g.box(trim, [1.83, 1.248, door + 0.737], [0.173, 0.053, 0.046])
  shoe(g, steel, 0, door + 0.563, 3.37, 0.088, 1.127)
  g.roof(tile.grating, 0, 0.103, face + 0.13, 3.1, 0.37)
}
