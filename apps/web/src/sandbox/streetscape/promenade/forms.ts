import { forms } from '../../view/forms'
import { finish } from '../../view/slices'
import { gather, lump, paintOf } from '../../light/coarse'
import type { Parts, Piece } from './workshop'

/** Street furniture from near to far. The size is the height of a venue. */
export const furniture = forms.furniture
/** Metres. The bar stands under the roof of a garden and goes with it. */
export const tall: Record<Piece, number> = { garden: 7.2, porch: 3.8, bar: 7.2 }

/** A form of the chain after the first. Its cells are two pixels wide where it
 * takes over, by the default setting. */
export function selection(parts: Parts, form: number) {
  const cell = (2 * tall[parts.venue]) / (3 * furniture.forms[form - 1].until)
  const { pos, norm, color, uv2, idx } = parts
  const soup = topped(pos, norm, lump(pos, norm, idx, cell), cell)
  // The kind of a surface and its colour go together.
  const paint = finish(
    paintOf(pos, idx, soup, cell, (v) =>
      [uv2[v * 2 + 1], ...[0, 1, 2].map((k) => Math.round(color[v * 4 + k] * 16))].join(),
    ),
  )
  return { place: soup.place, source: soup.source, paint, index: soup.index }
}

export function reduce(parts: Parts, form: number, selected = selection(parts, form)): Parts {
  const { pos, norm, color, uv, uv2 } = parts
  const { place, source, paint, index } = selected
  return {
    venue: parts.venue,
    pos: gather(pos, 3, place),
    norm: gather(norm, 3, source),
    color: gather(color, 4, paint),
    uv: gather(uv, 2, paint),
    uv2: gather(uv2, 2, paint),
    idx: new Uint32Array(index),
  }
}
/** Roof and deck are thinner than a cell, so their undersides may end up in the
 * same place as their tops, or above. The material shows both sides, so an
 * underside goes where a top lies within a cell of it. */
function topped(pos: Float32Array, norm: Float32Array, soup: ReturnType<typeof lump>, cell: number) {
  const { source, place } = soup
  const tops: number[] = [],
    kept: number[] = []
  const up = (i: number) => norm[source[i] * 3 + 1]
  const at = (i: number, a: number) => pos[place[i] * 3 + a]
  for (let i = 0; i < place.length; i += 3) if (up(i) > 0.3) tops.push(i)
  // Bounds of the tops on the ground, to skip most of them at once.
  const box = Float32Array.from(
    tops.flatMap((i) =>
      [0, 2].flatMap((a) => {
        const v = [at(i, a), at(i + 1, a), at(i + 2, a)]
        return [Math.min(...v), Math.max(...v)]
      }),
    ),
  )
  const covered = (i: number) => {
    const [x, y, z] = [0, 1, 2].map((a) => (at(i, a) + at(i + 1, a) + at(i + 2, a)) / 3)
    return tops.some((t, n) => {
      if (x < box[n * 4] || x > box[n * 4 + 1] || z < box[n * 4 + 2] || z > box[n * 4 + 3]) return false
      const across = (p: number, q: number) =>
        (at(q, 0) - at(p, 0)) * (z - at(p, 2)) - (at(q, 2) - at(p, 2)) * (x - at(p, 0))
      const w = [across(t + 1, t + 2), across(t + 2, t), across(t, t + 1)],
        sum = w[0] + w[1] + w[2]
      if (!sum || w.some((v) => v * sum < 0)) return false
      const height = w.reduce((h, v, k) => h + (v / sum) * at(t + k, 1), 0)
      return Math.abs(height - y) < cell
    })
  }
  for (let i = 0; i < place.length; i += 3) if (up(i) > -0.3 || !covered(i)) kept.push(i, i + 1, i + 2)
  return {
    index: Uint32Array.from(kept.keys()),
    source: Uint32Array.from(kept, (i) => source[i]),
    place: Uint32Array.from(kept, (i) => place[i]),
  }
}
/** A finished form on its way to the renderer. */
export type Delivery = { form: number; parts: Parts }
