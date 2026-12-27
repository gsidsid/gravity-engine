import type { Works } from '../../port/kit'
import type { Coating, V } from '../../vessel/geometry'

// Stamped strokes on an eight by ten pitch. The diagonal cuts in the counters
// follow the folds of the sign boxes. Coordinates are in the front elevation.
type Quad = [number, number, number, number, number, number, number, number]
const bar = (x: number, y: number, w: number, h: number): Quad => [
  x,
  y,
  x + w,
  y,
  x + w,
  y + h,
  x,
  y + h,
]
const stem = bar(0, 0, 1.8, 10)
const crown: Quad[] = [
  [0, 8, 1.8, 7.3, 2.7, 8.2, 2, 10],
  [2, 10, 2.7, 8.2, 5.3, 8.2, 6, 10],
  [6, 10, 5.3, 8.2, 6.2, 7.3, 8, 8],
]
const lower: Quad[] = crown.map(([a, b, c, d, e, f, h, i]) => [
  h,
  10 - i,
  e,
  10 - f,
  c,
  10 - d,
  a,
  10 - b,
])
const flanks: Quad[] = [
  [0, 2, 1.8, 2.7, 1.8, 7.3, 0, 8],
  [6.2, 2.7, 8, 2, 8, 8, 6.2, 7.3],
]
const type = {
  W: [
    [0, 10, 1.55, 10, 2.45, 3.4, 1.3, 0],
    [1.3, 0, 2.45, 3.4, 4, 7.2, 4, 3.5],
    [4, 3.5, 4, 7.2, 5.55, 3.4, 6.7, 0],
    [5.55, 3.4, 6.45, 10, 8, 10, 6.7, 0],
  ],
  A: [
    ...crown,
    [0, 0, 1.8, 0, 1.8, 7.3, 0, 8],
    [6.2, 0, 8, 0, 8, 8, 6.2, 7.3],
    bar(1.8, 3.2, 4.4, 1.8),
  ],
  K: [stem, [1.8, 4, 1.8, 6, 5.8, 10, 7.8, 10], [2.8, 5, 4.1, 6.3, 8, 0, 5.9, 0]],
  E: [stem, bar(1.8, 8.2, 6.2, 1.8), bar(1.8, 4.1, 4.9, 1.8), bar(1.8, 0, 6.2, 1.8)],
  R: [
    stem,
    [1.8, 10, 1.8, 8.2, 5.3, 8.2, 6, 10],
    crown[2],
    [6.2, 6.5, 8, 5.8, 8, 8, 6.2, 7.3],
    [5.3, 5.6, 6, 3.8, 8, 5.8, 6.2, 6.5],
    [1.8, 3.8, 6, 3.8, 5.3, 5.6, 1.8, 5.6],
    [3.1, 3.8, 5.2, 3.8, 8, 0, 5.8, 0],
  ],
  C: [
    ...crown,
    flanks[0],
    ...lower,
    [6.2, 6.4, 8, 6.4, 8, 8, 6.2, 7.3],
    [6.2, 2.7, 8, 2, 8, 3.6, 6.2, 3.6],
  ],
  M: [
    [0, 0, 1.65, 0, 1.65, 6.968125, 0, 10],
    [0, 10, 1.8, 10, 4, 6.12, 4, 2.65],
    [4, 2.65, 4, 6.12, 6.2, 10, 8, 10],
    [6.35, 6.968125, 6.35, 0, 8, 0, 8, 10],
  ],
  O: [...crown, ...flanks, ...lower],
  T: [bar(0, 8.2, 8, 1.8), bar(3.1, 0, 1.8, 8.2)],
} satisfies Record<string, Quad[]>

export function word(w: Works, text: string, at: V, height: number, m: Coating, fine: boolean) {
  const [x, y, z] = at
  const pitch = height / 10
  for (let i = 0; i < text.length; i++) {
    const left = x + (10.5 * (i - (text.length - 1) / 2) - 4) * pitch
    const point = (u: number, v: number, depth: number): V => [
      left + u * pitch,
      y + (v - 5) * pitch,
      z + depth,
    ]
    const glyph = type[text[i] as keyof typeof type]
    for (const q of glyph) {
      const points: V[] = []
      let twiceArea = 0
      for (let j = 0; j < 8; j += 2) {
        twiceArea += q[j] * q[(j + 3) % 8] - q[j + 1] * q[(j + 2) % 8]
        points.push(point(q[j], q[j + 1], fine ? 0.018 : 0.004))
      }
      w.g.face(points, m, [0, 0, 1])
      if (!fine && q !== glyph[0]) continue
      for (let a = 0; a < (fine ? 4 : 1); a++) {
        const p = points[a],
          b = points[(a + 1) % 4]
        w.g.face([p, b, [b[0], b[1], z], [p[0], p[1], z]], m, [
          twiceArea * (b[1] - p[1]),
          twiceArea * (p[0] - b[0]),
          0,
        ])
      }
    }
  }
}
