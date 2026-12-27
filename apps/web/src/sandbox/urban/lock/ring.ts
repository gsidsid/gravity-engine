import { tile } from '../../port/kit'
import { type Coating, type V } from '../../vessel/geometry'
import { type Bank, type Cut, steel, edge, black, iron, rock, cold, warm, red, sides } from './survey'

// The two long retaining walls and both end walls run right out to the
// excavated limit. The inhabited ledges then turn each corner through a
// diagonal section. All eight faces share exactly the same edge vertices.
function ring(banks: Bank[], line: Cut[]) {
  const { g } = banks[0].site
  for (const [j, b] of banks.entries()) {
    const next = banks[(j + 1) % 4]
    b.cut(-b.stop, b.stop, line)
    for (let k = 1; k < line.length; k++) {
      const [h, v, m] = line[k - 1],
        [y, d] = line[k]
      const p = [b.at(b.stop, y, d), next.at(-next.stop, y, d), next.at(-next.stop, h, v), b.at(b.stop, h, v)]
      const normal = b.n(h - y, (v - d) * 0.5, y - h)
      if (typeof m === 'number') g.sheet(m, 0xffffff, p, normal)
      else g.g.face(p, m, normal)
    }
  }
}

// The last bearing in each street sits on the diagonal, with a pair of
// pressurised risers in the gap behind the tram. Their feet stay outside
// the swept path around the lower apron.
function risers(b: Bank, next: Bank) {
  const { depth, interchange, lower, theme, skin, livery, g, detail } = b.site
  const p = (x: number, h: number, v: number): V => {
    const a = b.at(b.stop, h, 1.2),
      c = next.at(-next.stop, h, 1.2)
    const n = b.n((x - v) * Math.SQRT1_2, 0, (x + v) * Math.SQRT1_2)
    return [(a[0] + c[0]) * 0.5 + n[0], a[1], (a[2] + c[2]) * 0.5 + n[2]]
  }
  const t = g.g
  for (const [y, h, v] of [
    [0, lower - 4.2, 3.12],
    [lower, interchange - 4.2, 5.13],
    [interchange, depth - 1.31, 7.67],
  ]) {
    if (!detail) {
      t.beam(iron, p(-6.49, y + 1.31, v * 0.5), p(6.49, y + 1.31, v * 0.5), 2.62, v + 5.48)
      t.beam(livery, p(-6.49, h - 1.04, v * 0.5), p(6.49, h - 1.04, v * 0.5), 2.08, v + 5.48)
    }
    for (const s of sides) {
      const x = s * 3.46
      if (!detail) {
        t.turn(
          s > 0 ? skin : steel,
          p(x, 0, v),
          [
            [y + 2.57, 2.57],
            [h - 2.07, 2.57],
          ],
          10,
          [[0, 1, 0], b.forward, b.right],
        )
        if (y !== 0) t.beam(black, p(x, y + 2.2, v + 2.49), p(x, h - 2.01, v + 2.49), 0.41, 0.41)
      } else {
        for (let k = y + 4.74; k < h - 3; k += 8.39) {
          t.pipe(iron, p(x, k, v), p(x, k + 0.42, v), 2.71, 13)
          t.beam(steel, p(x, k + 0.2, -0.24), p(x, k + 0.2, v), 0.47, 5.03)
        }
      }
    }
    if (y === interchange && !detail) {
      const light = theme === 'badlands' ? red : theme === 'ice' ? warm : cold
      t.beam(light, p(-5.89, h - 0.54, v + 2.81), p(5.89, h - 0.54, v + 2.81), 0.31, 0.45)
      g.lamp(p(0, h - 0.54, v + 3.06), light[0], 4.62, -1)
    }
  }
}

export function retainingWall(banks: Bank[]) {
  const { g, depth, counter, livery, detail, lower, interchange } = banks[0].site
  for (const b of banks) risers(b, banks[(b.index + 1) % 4])
  if (detail) return
  for (const b of banks) {
    const r = b.half
    g.g.face([b.at(-r, 0, 0), b.at(r, 0, 0), b.at(r, depth, 0), b.at(-r, depth, 0)], rock, b.forward)
    // Close the horizontal ledge behind the crown at the outer cut.
    g.g.face(
      [b.at(-r, depth, 0), b.at(r, depth, 0), b.at(b.stop, depth, 1.2), b.at(-b.stop, depth, 1.2)],
      counter,
      [0, 1, 0],
    )
    const next = banks[(b.index + 1) % 4]
    g.g.face([b.at(r, depth, 0), b.at(b.stop, depth, 1.2), next.at(-next.stop, depth, 1.2)], steel, [0, 1, 0])
  }
  // Two connected transport routes. Offices, stations and their crowns
  // belong to the individual landings, never to the shared lining.
  const profile: Cut[] = [
    [0, 2.4, iron],
    [1.42, 2.4, counter],
    [1.82, 1.2, rock],
  ]
  for (const [h, v] of [
    [lower, 22.6],
    [interchange, 26.25],
  ]) {
    const metro = h === interchange
    profile.push(
      [h - 4.2, 1.2, iron],
      [h - 4.2, v - 5.5, counter],
      [h - 2.25, v - 1.48, black],
      [h - 1.67, v - 1.48, iron],
      [h - 1.54, v - 0.23, metro ? livery : counter],
      [h - 0.68, v, steel],
      [h - 0.26, v, edge],
      [h, v - 0.37, rock],
      [h, 1.2, rock],
    )
    if (metro) {
      ring(banks, [
        [h, v - 0.71, iron],
        [h + 0.36, v - 0.67, steel],
        [h + 0.55, v - 0.67, black],
        [h + 0.55, v - 0.78, steel],
        [h + 1.11, v - 0.78, edge],
        [h + 1.17, v - 0.9, steel],
        [h, v - 1.04, iron],
      ])
    }
  }
  profile.push(
    [depth - 1.8, 1.2, iron],
    [depth - 0.71, 2.15, steel],
    [depth - 0.53, 2.15, counter],
    [depth, 1.2, iron],
  )
  ring(banks, profile)
}

// A double guideway continues through the corner cuts without a single
// cantilever over the flight well. Trains stand on the outer guideway at
// the passenger transfer, leaving both walkways clear.
export function guideway(banks: Bank[]) {
  const { interchange: h, detail, theme, skin, livery, edge: accent } = banks[0].site
  if (!detail) {
    for (const z of [19.38, 22.64]) {
      ring(banks, [
        [h, z + 0.42, iron],
        [h + 0.41, z + 0.38, edge],
        [h + 0.46, z - 0.37, iron],
        [h, z - 0.42, iron],
      ])
    }
  }
  for (const b of banks) {
    // One stopping train and one set of doors on the returning track.
    // Both consist lengths fit on the straight section before the curve.
    if (b.index % 2 !== 0) continue
    const cars = b.index === 0 ? 5 : 3
    const centre = b.stop * (b.index === 0 ? -0.38 : 0.53)
    for (let j = 0; j < cars; j++) {
      const u = centre + (j - (cars - 1) / 2) * 20.6
      if (!detail) {
        const body: Cut[] = [
          [h + 0.46, 22.88, steel],
          [h + 0.78, 23.13, livery],
          [h + 1.61, 23.13, accent],
          [h + 1.79, 23.13, tile.transit],
          [h + 3.36, 23.13, skin],
          [h + 3.98, 22.66, skin],
          [h + 4.23, 22.07, steel],
          [h + 4.23, 19.66, iron],
          [h + 3.83, 18.99, black],
          [h + 0.81, 18.99, steel],
          [h + 0.46, 19.32, iron],
          [h + 0.46, 22.88, iron],
        ]
        b.cut(u - 9.92, u + 9.92, body)
        for (const s of sides) {
          const cap = body.slice(0, -1).map(([y, z]) => b.at(u + s * 9.92, y, z))
          b.site.g.g.face(cap, livery, b.n(s, 0, 0))
        }
        if (j < cars - 1) b.beam(black, [u + 9.83, h + 2.31, 21.01], [u + 10.78, h + 2.31, 21.01], 2.89, 2.61)
        for (const s of sides) {
          const x = u + s * 6.72
          b.panel(tile.door, x - 0.837, x + 0.837, h + 0.83, h + 3.63, 23.187)
        }
        if (j === 0 || j === cars - 1) {
          const s = j === 0 ? -1 : 1
          const color = j === 0 ? red : theme === 'ice' ? warm : cold
          for (const z of [19.87, 22.19]) {
            b.pipe(color, [u + s * 9.88, h + 1.55, z], [u + s * 10, h + 1.55, z], 0.184, 6)
            b.lamp(u + s * 10, h + 1.55, z, color, 1.9)
          }
        }
      } else {
        for (const s of sides) {
          const x = u + s * 6.72
          b.beam(steel, [x - 0.95, h + 0.824, 23.208], [x + 0.95, h + 0.824, 23.208], 0.113, 0.268)
          for (const dx of [-0.873, 0, 0.873])
            b.beam(steel, [x + dx, h + 0.85, 23.183], [x + dx, h + 3.62, 23.183], 0.067, 0.091)
          b.beam(cold, [x - 0.81, h + 3.65, 23.08], [x + 0.81, h + 3.65, 23.08], 0.059, 0.079)
          b.beam(iron, [u + s * 3.86, h + 4.301, 20.81], [u + s * 7.31, h + 4.301, 20.81], 0.219, 1.28, 0.081)
        }
      }
    }
  }
}

export function railing(b: Bank, l: number, r: number, h: number, v: number, coat: Coating) {
  if (r - l < 0.2) return
  if (!b.site.detail) {
    b.beam(coat, [l, h + 0.31, v], [r, h + 0.31, v], 0.63, 0.31)
    b.beam(edge, [l, h + 0.901, v], [r, h + 0.901, v], 0.57, 0.154)
  } else {
    const n = Math.ceil((r - l) / 5.4)
    for (let i = 0; i <= n; i++) {
      const x = l + ((r - l) * i) / n
      b.beam(steel, [x, h, v], [x, h + 1.246, v], 0.196, 0.203)
    }
    b.pipe(edge, [l, h + 1.241, v], [r, h + 1.241, v], 0.068, 7)
  }
}
