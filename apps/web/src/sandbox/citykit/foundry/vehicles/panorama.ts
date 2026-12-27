import { strand } from './street.ts'
import { add, type Shell, type V, type Coating } from '../../../vessel/geometry'
import { shade, sides, skin } from '../form.ts'
import { black, lead, type Fleet } from './coachwork.ts'

/** Half of a panoramic shell. A station is the height, beam, distance to
 * the door jamb, extreme overhang and superellipse power. Angular stations
 * at the sides and on the centreline stay fixed when the mesh is reduced. */
export type Chord = [number, number, number, number, number]
export function survey(t: number, station: Chord, u: number, setback = 0): V {
  const [y, b, j, d, e] = station,
    a = u * Math.PI * 0.5
  const s = Math.sin(a),
    c = Math.cos(a),
    scale = (Math.abs(s) ** e + Math.abs(c) ** e) ** (-1 / e)
  return [t * (b - setback) * s * scale, y, t * (j + (d - setback - j) * c * scale)]
}

/** The returns at the jamb and inner shell are part of each layer.
 * Adjacent layers use the same station at their joint. */
export function canopy(
  g: Shell,
  p: Fleet,
  t: number,
  m: Coating,
  back: Coating,
  stations: Chord[],
  thickness: number,
) {
  const count = p.fine ? 52 : 14,
    end = stations.length - 1
  const row = (station: Chord, d: number) =>
    Array.from({ length: count + 1 }, (_, j) => survey(t, station, (j * 2) / count - 1, d))
  const out = stations.map((c) => row(c, 0)),
    inside = stations.map((c) => row(c, thickness))
  skin(g, out, (i, k, pos) =>
    shade(
      m,
      m[2] === 71
        ? 0.726 + (0.348 * i) / end + 0.024 * Math.cos(8 * pos[0])
        : 0.97 + 0.036 * Math.sin(k * 0.782 + i * 0.273) - 0.176 * Math.max(0, 0.91 - pos[1]),
    ),
  )
  skin(g, inside, back, false, true)
  skin(g, [out[0], inside[0]], back, false, true)
  skin(g, [out[end], inside[end]], back)
  for (const s of sides) {
    const j = s > 0 ? count : 0
    skin(
      g,
      stations.map((_, i) => [out[i][j], inside[i][j]]),
      black,
      false,
      s < 0,
    )
  }
  return out
}

export function glasshouse(
  g: Shell,
  p: Fleet,
  t: number,
  glass: Chord[],
  dividers: number[],
  seal = 0.025,
) {
  const rows = canopy(g, p, t, p.glass, p.glass, glass, 0.037)
  for (const a of [rows[0], rows[rows.length - 1]]) {
    strand(g, black, a, seal, p.nut)
    if (p.fine)
      strand(
        g,
        p.cast,
        a.map((v) => add(v, [0, seal * 0.69, 0])),
        0.009,
        p.nut,
      )
  }
  for (const s of sides) {
    for (const u of dividers) {
      const edge = glass.map((c) => survey(t, c, s * u))
      const brace = glass.map((c) => survey(t, c, s * u, 0.037))
      if (p.fine) strand(g, lead, brace, 0.038, p.nut)
      strand(g, black, edge, 0.029, p.nut)
      const skin = glass.map((c) => survey(t, c, s * u, -0.022))
      strand(g, p.trim, skin, 0.014, p.nut)
    }
  }
}
