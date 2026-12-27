import { chain } from '../../view/detail'
import { gather, lump, paintOf } from '../../light/coarse'
import type { Parts, Piece } from './workshop'

/** Street furniture from near to far. The size is the height of a venue. */
export const furniture = chain(
  'Street furniture',
  [
    { name: 'everything', until: 24 },
    { name: 'tables, rails and plants as lumps', until: 6 },
    { name: 'roof, deck and planters', until: 2 },
  ],
  'the pavement, it has shrunk away',
)
/** Metres. The bar stands under the roof of a garden and goes with it. */
export const tall: Record<Piece, number> = { garden: 7.2, porch: 3.8, bar: 7.2 }

/** A form of the chain after the first. Its cells are two pixels wide where it
 * takes over, by the default setting. */
export function reduce(parts: Parts, form: number): Parts {
  const cell = (2 * tall[parts.venue]) / (3 * furniture.forms[form - 1].until)
  const { pos, norm, color, uv, uv2, idx } = parts
  const soup = topped(norm, lump(pos, norm, idx, cell))
  // The kind of a surface and its colour go together.
  const paint = paintOf(pos, idx, soup, cell, (v) =>
    [uv2[v * 2 + 1], ...[0, 1, 2].map((k) => Math.round(color[v * 4 + k] * 16))].join(),
  )
  return {
    venue: parts.venue,
    pos: gather(pos, 3, soup.place),
    norm: gather(norm, 3, soup.source),
    color: gather(color, 4, paint),
    uv: gather(uv, 2, paint),
    uv2: gather(uv2, 2, paint),
    idx: new Uint32Array(soup.index),
  }
}
/** Roof and deck are thinner than a cell, so their undersides end up in the
 * same place as their tops. The material shows both sides, so these go. */
function topped(norm: Float32Array, { source, place }: ReturnType<typeof lump>) {
  const top = new Set<number>(),
    kept: number[] = []
  const up = (i: number) => norm[source[i] * 3 + 1]
  for (let i = 0; i < place.length; i++) if (up(i - (i % 3)) > 0.3) top.add(place[i])
  for (let i = 0; i < place.length; i += 3)
    if (up(i) > -0.3 || ![0, 1, 2].every((k) => top.has(place[i + k]))) kept.push(i, i + 1, i + 2)
  return {
    index: Uint32Array.from(kept.keys()),
    source: Uint32Array.from(kept, (i) => source[i]),
    place: Uint32Array.from(kept, (i) => place[i]),
  }
}
/** A finished form on its way to the renderer. */
export type Delivery = { form: number; parts: Parts }
