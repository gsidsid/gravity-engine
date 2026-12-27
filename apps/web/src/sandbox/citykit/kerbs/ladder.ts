import type { Lines } from '../../urban/pavement/lines'
import { course } from '../../urban/pavement/finish'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import {
  across,
  fill,
  hands,
  mix,
  palette,
  stop,
  strip,
  way,
  type Paint,
} from '../../urban/pavement/surface'

// The road authority paints one crossing on a reversible street. Both banks
// use the same 940 mm pitch. The gutter and the split are load-bearing
// inserts, so none of the paint is superimposed on the surface below it.
const rung = 0.405
const pitch = 0.94
const centre = 0.238
const throat = way - 0.31
const at = (i: number) => i * pitch
const edge = (i: number) => at(i) - rung * 0.5

/** Approaching a block, the lane markers are narrower than a pixel. Retain
 * every stripe and the asphalt between it and its neighbours. Give the line
 * and its surroundings a little of the other's average exposure. */
export function ladderProfile(g: Works, p: Paint) {
  const weather = mix(p.paint, p.track, 0.43)
  const tar = mix(p.track, p.paint, 0.103)
  let z = -way
  for (let i = -5; i <= 5; i++) {
    strip(g, -across, across, z, edge(i), tar, metal.asphalt)
    z = edge(i) + rung
    strip(g, -across, across, edge(i), z, weather, metal.stripe)
  }
  strip(g, -across, across, z, way, tar, metal.asphalt)
}

function threshold(g: Works, p: Paint, bank: number) {
  const sealed = mix(p.seam, p.shade, 0.32)
  const rail = mix(p.walk, p.shade, 0.5)
  const u = bank * throat,
    v = bank * way
  const a = u + 0.043 * bank,
    b = v - 0.046 * bank
  strip(g, -across, across, u, a, rail, metal.satin)
  strip(g, -across, across, b, v, rail, metal.satin)
  strip(g, -3.51, 3.51, a, b, sealed, metal.grate)
  for (const hand of hands) {
    const lamp = (start: number, end: number) =>
      strip(g, start * hand, end * hand, a, b, p.lamp, metal.optic)
    // Split lens protects the lugs at the centre bolt and isolates both
    // optical circuits. Width and centre match the existing survey.
    lamp(3.51, 3.791)
    strip(g, 3.791 * hand, 3.879 * hand, a, b, p.shade, metal.carbon)
    lamp(3.879, 4.16)
    strip(g, 4.16 * hand, across * hand, a, b, sealed, metal.grate)
  }
}

// The wheel ruts out on the carriageway measure 570 mm. At the stop
// line, braking widens each contact patch. Do not carry the polish over
// paint or across the transverse joint in front of the waiting vehicles.
export function stopWear(d: Lines, p: Paint) {
  const x0 = across + 0.283
  for (const lane of hands) {
    const x1 = lane < 0 ? 11.718 : stop
    for (const wheel of hands) {
      const z = lane * 2.35 + wheel * 0.849
      const width = lane < 0 ? (wheel < 0 ? 0.354 : 0.32) : 0.285
      d.cut(
        [
          [x0, z - 0.252],
          [x1, z - width],
          [x1, z + width],
          [x0, z + 0.252],
        ],
        mix(p.asphalt, p.track, lane < 0 ? 0.48 : 0.32),
        course.polish,
      )
    }
  }
}

// A service joint runs along the centre of the pedestrian path.
// All strips replace the underlying slab. The four split lenses remain
// in the original gutter at either landing.
function seam(g: Works, p: Paint, ice: boolean, dust: boolean) {
  const casing = ice ? .143 : dust ? .179 : .159
  const k = casing - .035
  const bed = ice ? metal.satin : metal.grate
  const cap = ice ? metal.enamel : dust ? metal.grate : metal.satin
  for (const s of hands) {
    strip(g, s * centre, s * casing, -throat, throat, mix(p.seam, p.walk, .31), metal.satin)
    strip(g, s * casing, s * k, -throat, throat, p.seam, metal.elastic)
  }
  let from = -throat
  for (const i of [-4, -2, 0, 2, 4]) {
    const a = at(i) - .159, b = at(i) + .159
    strip(g, -k, k, from, a, ice ? p.shade : p.seam, bed)
    strip(g, -k, k, a, a + .038, p.shade, metal.carbon)
    strip(g, -k, k, a + .038, b - .038, ice ? p.trim : dust ? p.seam : p.walk, cap)
    strip(g, -k, k, b - .038, b, p.shade, metal.carbon)
    from = b
  }
  strip(g, -k, k, from, throat, ice ? p.shade : p.seam, bed)
}

export function ladder(g: Works, p: Paint) {
  const ice = p === palette('ice'),
    dust = p === palette('badlands')
  const white = mix(p.paint, p.track, ice ? 0.139 : dust ? 0.21 : 0.184)
  seam(g, p, ice, dust)
  for (const s of hands) {
    threshold(g, p, s)
    // Each edge is shared by adjacent pieces. Snow lanes direct melt
    // water with chevrons. The silty crossing leaves a narrow raking slot
    // across each bar. The rain district has diagonal end cuts.
    const step = (x: number) => (ice ? 0.267 * (1 - (x - centre) / (across - centre)) * s : 0)
    const shape = (i: number, x: number) => {
      const abrasion = Math.abs(i) === 2 || Math.abs(i) === 3
      const notch = !ice && (x === centre || x === across)
      const wear = ((i + 7) * (s < 0 ? 5 : 3)) % 11
      const cut = notch
        ? dust
          ? 0.056
          : 0.139
        : abrasion && x === 2.82
          ? 0.016 + (0.031 * wear) / 10
          : 0
      const z = edge(i) + step(x)
      return [z + (s > 0 ? cut : 0), z + rung - (s < 0 ? cut : 0)]
    }
    const stations = dust
      ? [centre, 2.706, 2.82, across]
      : ice
        ? [centre, 2.82, across]
        : [centre, 0.647, 4.58, across]
    for (let j = 1; j < stations.length; j++) {
      const x = stations[j - 1],
        dx = stations[j]
      let u = -throat,
        v = -throat
      for (let i = -5; i <= 5; i++) {
        const [a, b] = shape(i, x),
          [c, d] = shape(i, dx)
        const polished = Math.abs(i) === 2 || Math.abs(i) === 3
        const tint = (((15 + i) * (s > 0 ? 7 : 11)) % 13) / 13
        const road = mix(p.track, p.asphalt, polished ? 0.166 : 0.43 + tint * 0.22)
        const drain = dust && j === 2
        const paint = drain
          ? p.seam
          : mix(white, p.track, (polished ? 0.135 : 0.004) + 0.067 * tint)
        fill(
          g,
          [
            [x * s, u],
            [dx * s, v],
            [dx * s, c],
            [x * s, a],
          ],
          road,
          polished ? metal.wheelpath : metal.asphalt,
        )
        fill(
          g,
          [
            [x * s, a],
            [dx * s, c],
            [dx * s, d],
            [x * s, b],
          ],
          paint,
          drain ? metal.grate : metal.stripe,
        )
        u = b
        v = d
      }
      fill(
        g,
        [
          [x * s, u],
          [dx * s, v],
          [dx * s, throat],
          [x * s, throat],
        ],
        p.track,
        metal.asphalt,
      )
    }
  }
}
