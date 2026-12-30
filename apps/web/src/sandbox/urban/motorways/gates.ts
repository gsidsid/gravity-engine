import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { cross, sub, type V } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { label, legend } from '../../port/legends'
import { letters, outlines } from '../../frontage/sign'
import type { Board } from '../../citykit/mobility/guideBoards'
import { signCassette } from '../../citykit/mobility/signCassette'
import { stock } from '../terminal/profiles'
import { first, pitch, door } from './timetable'

const black = metal.elastic(0x15191b),
  seal = metal.cord(0x252b2c)
const steel = metal.satin(0x777f81),
  green = metal.optic(0x8defcd)
const amber = metal.optic(0xffac45)
const red = metal.optic(0xe65539)
const laneMark = metal.stripe(0xe2ddca)
const dark = metal.carbon(0x1e292e)

// The backplane is set 21 mm behind a cast diffuser. Divide the front
// into convex panes and return only its outer perimeter into the seal.
function laneSignal(g: Works, x: number, y: number, z: number, a: number,
  inward: boolean, close: boolean) {
  const q = g.g
  const point = (u: number, v: number, recess = 0): V => [x - a * recess, y + v, z + u]
  q.box(seal, point(0, -.032, .047), [.052, .712, .831], close ? .017 : 0)
  const lens = inward ? green : red
  const pane = (...uv: [number, number][]) =>
    q.face(uv.map(([u, v]) => point(u, v)), lens, [a, 0, 0])
  const wall = (...uv: [number, number][]) => {
    for (let i = 1; i < uv.length; i++) {
      const [u, v] = uv[i - 1], [r, h] = uv[i]
      q.face([point(u, v), point(r, h), point(r, h, .024), point(u, v, .024)],
        lens, [0, r - u, v - h])
    }
  }
  if (inward) {
    pane([-.061, .265], [.061, .265], [.061, -.075], [-.061, -.075])
    pane([-.264, -.075], [.264, -.075], [0, -.334])
    wall([-.061, .265], [.061, .265], [.061, -.075], [.264, -.075],
      [0, -.334], [-.264, -.075], [-.061, -.075], [-.061, .265])
  } else {
    const mid = -.032, half = .077
    pane([-half, mid], [0, mid + half], [half, mid], [0, mid - half])
    for (const u of [-1, 1]) for (const v of [-1, 1]) {
      const p: [number, number][] = [[0, mid + v * half], [u * .208, mid + v * .285],
        [u * .285, mid + v * .208], [u * half, mid]]
      if (u !== v) p.reverse()
      pane(...p)
      wall(...p)
    }
  }
  if (!close) return
  q.box(steel, point(0, .329, .024), [.146, .042, .912], .012)
  for (const side of [-1, 1]) {
    q.box(black, point(side * .389, -.008, .014), [.091, .638, .074], .021)
    for (const v of [-.256, .214])
      q.pipe(steel, point(side * .389, v, -.019), point(side * .389, v, -.043), .026, 6)
  }
}

// Return each raised label to the actual steel behind it. Keep the
// atlas and the solid type on the same edge datum when seen edge-on.
function returns(g: Works, front: V[], rear: number) {
  const cy = front.reduce((n, p) => n + p[1], 0) / front.length
  const cz = front.reduce((n, p) => n + p[2], 0) / front.length
  for (let i = 0; i < front.length; i++) {
    const a = front[i], b = front[(i + 1) % front.length]
    g.g.face([a, b, [rear, b[1], b[2]], [rear, a[1], a[2]]],
      dark, [0, a[1] + b[1] - 2 * cy, a[2] + b[2] - 2 * cz])
  }
}

function plate(g: Works, at: V, width: number, height: number, rear: number) {
  const [x, y, z] = at, d = width / 2, h = height / 2
  returns(g, [[x, y - h, z - d], [x, y + h, z - d], [x, y + h, z + d], [x, y - h, z + d]], rear)
}

function serial(g: Works, theme: PortTheme, code: string, center: V, height: number, ink: number, hand: number, rear: number) {
  const [x, y, z] = center
  letters(g, code, center, [0, 0, -hand], [0, -1, 0], height, ink, true, theme)
  // A single return per external or counter edge. Interior diagonals are
  // not edges of the casting, even at a junction between three stems.
  for (const ring of outlines(code, theme).contours) {
    const front = ring.map(([u, v]): V => [x, y - v * height, z - hand * u * height])
    for (let i = 0; i < front.length; i++) {
      const a = front[i], b = front[(i + 1) % front.length]
      g.g.face([a, b, [rear, b[1], b[2]], [rear, a[1], a[2]]], dark, cross(sub(b,a), [hand,0,0]))
    }
  }
}

/** Each side faces the drivers approaching the gate. The lower strip
 * sits above the centre of each lane, even on the reverse approach. */
export function gantry(g: Works, theme: PortTheme, lod: number, plate: Board = ['LIFT','EXIT']) {
  const t = stock[theme],
    b = g.g
  b.box(t.frame, [0, 8.367, 0], [1.473, 0.86, 36.54])
  for (const a of [-1, 1]) {
    const view = plate[a < 0 ? 0 : 1]
    signCassette(g, theme, lod, a < 0 ? -1 : 1, view)
    if (lod) {
      b.box(t.frame, [0, 6.315, a * 14.57], [1.204, 0.484, 6.85], 0.088)
      b.beam(t.rib, [0, 6.24, a * 12.026], [0, 8.23, a * 16.4], 0.494, 0.627)
    }
    for (let k = 0; k < 3; k++) {
      const z = -a * (first + k * pitch)
      b.box(black, [a * 0.532, 6.119, z], [0.127, 0.853, 1.32], 0.063)
      laneSignal(g, .629 * a, 6.154, z, a, true, lod > 1)
      if (!lod) continue
      b.box(steel, [-a * 0.349, 5.578, z], [1.16, 0.248, 2.337], 0.087)
      b.box(t.light, [-a * 0.422, 5.455, z], [0.812, 0.051, 2.038])
      if (lod > 1) {
        b.box(t.rib, [a * .891, 8.33, z], [1.08, 0.14, 3.666], 0.045)
        for (const q of [-1, 1]) {
          b.box(black, [-a * .637, 7.17, z + q * 1.69], [.246, 1.192, .067])
        }
      }
    }
    // Keep the lighting model on the centre cartridge's lower glass,
    // with a downward beam instead of a second, omnidirectional halo.
    if (lod) g.lamp([-.422*a,5.433,-a*(first+pitch)], t.light[0],2.3,-1)
    if (lod > 1) {
      for (let i = 0; i < 9; i++) {
        const z = a * (1.45 + 1.79 * i)
        b.pipe(steel, [-1.081, 8.236, z], [-1.081, 8.84, z], 0.04, 7)
        b.box(t.frame, [-0.913, 8.31, z], [0.439, 0.338, 0.2], 0.052)
      }
    }
  }
  if (lod > 1) b.pipe(steel, [-1.081, 8.84, -16], [-1.081, 8.84, 16], .052, 8)
}

/** Operator's deck, lift engines, screening fins and six separated
 * roll-on lanes. +X points out towards the opposite transfer building. */
export function gate(g: Works, theme: PortTheme, lod: number, lifting = false) {
  const t = stock[theme],
    b = g.g
  // Solid steel diaphragm closes the longitudinal girder ends at the
  // lift, including the triangular haunches over each end bearing.
  b.loft(
    t.dark,
    [
      [0.012, 1.456, 13.091, 0.37],
      [0.511, 1.456, 13.091, 0.34],
    ],
    [0, -1.306, 0],
  )
  b.loft(
    t.frame,
    [
      [0.019, 5.824, 8.419, 0.614],
      [0.603, 5.811, 8.392, 0.618],
    ],
    [0, -6.979, 0],
  )
  b.box(t.frame, [0.63, 6.58, 0], [1.043, 13.298, 26.895])
  // The control room and the drive house have separate horizontal
  // floors. Deep rebates under the outboard cornice carry the main
  // return lines and keep them accessible from the roof of the booth.
  b.box(t.rib, [8.961, 9.898, 0], [17.64, 3.294, 25.824], lod ? .318 : .232)
  b.box(t.frame, [5.485, 12.276, 0], [10.548, 1.972, 22.162], lod ? .16 : 0)
  b.box(t.flank, [5.498, 13.166, 0], [10.561, .428, 26.768], .143)
  b.box(t.frame, [24.428, 7.173, 0], [20.466, 1.298, 26.36], .198)
  // Deep longitudinal girders tie the nose back to the control room.
  // None of the work under the canopy reduces the signed headroom.
  for (const z of [-12.517, -8.06, -4.3, 0, 4.3, 8.06, 12.517]) {
    b.box(t.rib, [19.208, 8.062, z], [11.73, .792, .755], lod ? .152 : 0)
    if (lod) {
      b.box(steel, [21.336, 8.454, z], [7.542, .123, .841], .046)
      b.box(t.flank, [27.796, 7.928, z], [7.295, .328, .521], .109)
    }
  }
  for (const a of [-1, 1]) {
    b.box(t.frame, [11.162, 4.256, 13.069 * a], [21.431, 8.779, 0.727])
    b.box(t.frame, [1.642, 6.209, 16.426 * a], [3.466, 4.594, 7.948], lod ? 0.364 : 0)
    b.box(t.frame, [22.751, .692, 13.064 * a], [4.09, .858, .578], lod ? .183 : 0)
    b.beam(t.flank, [24.486, .692, 13.064 * a], [30.719, 6.925, 13.064 * a], .625, .53)
    b.box(t.dark, [5.76, 10.384, 13.009 * a], [8.693, 1.859, .332])
    b.box(t.glass, [5.76, 10.384, 13.146 * a], [8.425, 1.6, .131])
    b.box(t.flank, [5.747, 11.399, 13.119 * a], [9.192, .413, .623])
    b.box(t.trim, [5.75, 9.483, 13.146 * a], [9.337, .174, .572])
    if (!lod) continue
    for (const u of [1.492, 10.034])
      b.box(t.frame, [u, 10.377, 13.089 * a], [.331, 1.865, .613], .053)
    for (let i = 0; i < 6; i++) {
      const x = 2.16 + i * 1.45
      b.box(t.dark, [x, 10.362, 13.251 * a], [.119, 1.882, .253])
      b.box(t.frame, [x, 13.513, 7.82 * a], [0.947, 0.429, 6.331], 0.127)
    }
    b.box(black, [21.546, 4.123, 13.076 * a], [0.98, 8.461, 0.682], 0.119)
    b.box(t.trim, [21.998, 4.145, 13.069 * a], [0.245, 7.679, 0.51])
    b.box(seal, [25.898, 5.842, a * 12.539], [9.936, 0.19, 0.388])
    b.box(t.light, [25.919, 5.739, a * 12.541], [8.316, 0.048, 0.17])
    b.beam(t.frame, [21.528, 3.094, 13.027 * a], [21.528, 6.99, 12.548 * a], 0.33, 0.389)
    b.beam(t.frame, [30.237, 6.449, 13.034 * a], [30.237, 6.13, 12.593 * a], 0.33, 0.389)
    // Deep underslung ties fix the de-icing strip to the beam, with a
    // bolted heel and a replaceable toe at the far end of each strut.
    for (const x of [21.528, 25.897, 30.237])
      b.box(t.frame, [x, 6.245, a * 12.527], [.181, .786, .285], .043)
    b.box(t.frame, [24.531, .863, a * 13.058], [.802, .743, .708], .112)
    b.box(steel, [30.643, 6.804, a * 13.072], [.945, .829, .673], .137)
    for (const u of [1.838, 5.736, 9.736])
      b.box(t.frame, [u, 12.256, 12.085 * a], [.217, 1.591, 2.117], .086)
    for (const z of [11.824, 12.623])
      b.pipe(steel, [1.748, 12.349, a * z], [9.861, 12.349, a * z], .173, lod > 1 ? 12 : 7)
    if (lod > 1) {
      g.face(9, 22.141, 3, 13.073 * a, .319, 1.246, 1)
      plate(g, [22.141, 3, 13.073 * a], .319, 1.246, 22.113)
      for (const k of [-1, 1]) {
        b.pipe(steel, [24.545 + k * .226, .86, a * 13.346], [24.545 + k * .226, .86, a * 13.444], .078, 6)
        b.box(t.frame, [3.401, 6.217, 14.44 * a + 1.027 * k], [0.256, 2.47, 0.54], 0.079)
      }
    }
  }
  b.box(t.frame, [6.62, 2.349, 0], [11.677, 4.896, 0.847])
  b.box(t.frame, [door, 6.428, 0], [1.66, 4.505, 25.43])
  b.box(t.frame, [6.366, 8.18, 0], [11.433, 0.67, 24.51])
  if (!lod) return
  b.box(t.trim, [34.668, 7.261, 0], [0.214, 0.925, 25.039], 0.094)
  b.box(t.dark, [34.783, 7.26, 0], [0.062, 0.74, 24.711])
  // The outgoing half faces arriving drivers too. Mark it explicitly as
  // oncoming traffic, even when the active lane behind it is empty.
  for (const a of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const z = a * (first + pitch * i)
      for (const s of [-1, 1]) b.box(t.light, [34.822, 7.287, z + 0.943 * s], [0.048, 0.097, 0.882])
      laneSignal(g, 34.842, 7.289, z, 1, a < 0, lod > 1)
    }
  }
  // A continuous detector sill spans the fixed floor in front of the
  // doors. All six removable covers and their lane inlays seat on it.
  if (lod > 1) b.box(t.rib, [12.678, -.0122, 0], [.692, .026, 23.224])
  b.box(t.frame, [14.374, 7.989, 0], [1.255, 1.14, 25.603])
  b.box(t.frame, [10.951, 11.992, 0], [1.348, 2.297, 13.578], 0.244)
  // Air intakes remain in shadow behind the folded lips. Polar return
  // screens face downward, quarry filters sit behind coarse vertical bars.
  for (const a of [-1, 1]) {
    const z = 5.926 * a
    b.box(black, [17.804, 9.936, z], [.207, 1.807, 10.596], .073)
    const polar = theme === 'ice'
    const quarry = theme === 'badlands'
    const bars = quarry ? 13 : polar ? 3 : 5
    for (let i = 0; i < bars; i++) {
      const f = (i + .5) / bars - .5
      if (quarry) b.box(t.flank, [17.966, 9.937, z + f * 10.318], [.313, 1.647, .269], .055)
      else b.box(t.flank, [17.971, 9.937 + 1.65 * f, z], [polar ? .602 : .347, .149, 10.282], .039)
    }
    if (polar) b.box(t.trim, [18.056, 10.861, z], [.719, .168, 10.736], .048)
  }
  for (const a of [-1, 1]) {
    const panel: V = [12.457, 5.592, a * 6.179]
    legend(b, a === 1 ? label.wayOut : label.lift, panel, 8.594, 1.569, .65, [0, 0, -1])
    plate(g, panel, 8.594, 1.569, 12.42)
    for (let i = 0; i < 3; i++) {
      const z = a * (first + pitch * i)
      const post = z + pitch * a * 0.5
      b.box(t.rib, [6.557, 2.132, post], [11.417, 4.371, 0.338])
      b.box(steel, [door, 2.119, post], [1.32, 4.294, 0.432], 0.084)
      b.box(seal, [door + 0.671, 2.281, post], [0.063, 3.488, 0.275])
      b.box(amber, [door + 0.72, 2.607, post], [0.055, 2.215, 0.118])
      b.box(t.dark, [21.298, 6.543, z], [17.64, 0.38, 2.272], 0.117)
      b.box(t.light, [21.356, 6.352, z], [16.821, 0.067, 0.177])
      if (lod > 1) {
        b.box(black, [door + 0.86, 4.534, z], [0.093, 0.503, 3.272])
        serial(g, theme, (a > 0 ? 'A' : 'B') + (i + 1), [door + .943, 4.55, z], .313, 0xffdf93, 1, door + .897)
        // Recess the ground loop into the running course. Only the 1.8 mm
        // gasket and its shallow steel serrations stand above the asphalt.
        b.box(black, [door + 1.338, -.0042, z], [.642, .012, 2.683])
        for (let j = -7; j <= 7; j++)
          b.box(steel, [door + 1.342, .0025, z + j * 0.169], [.498, .0022, .082])
        for (const q of [-1, 1]) {
          const start = lifting && i === 2 ? 10.87 : 6.3545
          b.box(laneMark, [(start + 16.1355) * .5, .0085, z + q * 1.463], [16.1355 - start, .032, .073])
          b.pipe(steel, [13.852, 5.873, z + q * 1.259], [30.134, 5.873, z + q * 1.259], 0.057, 9)
          for (let j = 0; j < 4; j++)
            b.box(t.frame, [14 + j * 5.335, 6.197, z + q * 1.259], [0.108, 0.785, 0.134], 0.026)
        }
      }
    }
    g.lamp([23.149, 6.315, a * 6.178], t.light[0], 2.03)
  }
}
export function leaf(g: Works, theme: PortTheme) {
  const t = stock[theme],
    b = g.g
  b.box(t.frame, [0, 2.04, 0], [0.263, 4.092, 3.41], 0.071)
  // The lamp and crush rail travel with the shutter. A pair of corner
  // slicks stops the seal dragging across the fixed threshold.
  for (let k = 0; k < 7; k++) {
    const y = .534 + k * .473
    b.box(t.flank, [.137, y, 0], [.053, .434, 3.302])
    b.box(steel, [.162, y - .167, 0], [.018, .042, 3.186])
  }
  for (const s of [-1, 1]) {
    b.box(black, [.158, 2.045, s * 1.54], [.056, 3.428, .104])
    b.box(steel, [.174, .329, s * 1.547], [.073, .443, .221], .021)
  }
  b.box(black, [.164, .184, 0], [.094, .277, 3.384])
  for (let i = -2; i <= 2; i++) {
    b.box(amber, [.213, .183, i * .559], [.025, .094, .476])
    b.box(steel, [.209, .267, i * .559], [.031, .028, .532])
  }
}
