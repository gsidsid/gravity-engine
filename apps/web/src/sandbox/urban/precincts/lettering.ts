import { type V, type Coating, Z } from '../../vessel/geometry'
import type { Drawing } from './drawing'

// Strokes of the stonecutter's capitals, in tenths of the cap height.
// The eye, bowl and shoulder use arcs. The narrower incisions carry a
// small wedge on the cut end. Enamel letters use a constant stroke.
type Stroke = number[]
type Letter = [width: number, ...strokes: Stroke[]]
const arc = (x: number, y: number, w: number, h: number, start: number, end: number, n: number) => {
  const a: Stroke = []
  for (let i = 0; i <= n; i++) {
    const q = Math.PI * (start + ((end - start) * i) / n)
    a.push(x + w * Math.cos(q), y + h * Math.sin(q))
  }
  return a
}
const capitals: Record<string, Letter> = {
  A: [8, [0, 0, 4, 10, 8, 0], [1.21, 3.33, 6.71, 3.33]],
  B: [
    7,
    [0, 0, 0, 10],
    [0, 10, 3.51, 10, ...arc(3.51, 7.65, 2.71, 2.35, 0.5, -0.5, 8).slice(2), 0.2, 5.3],
    [3.51, 5.3, ...arc(3.51, 2.65, 3.26, 2.65, 0.5, -0.5, 8).slice(2), 0.24, 0],
  ],
  C: [8, arc(4.33, 5, 4.32, 5.08, 0.231, 1.769, 14)],
  D: [8, [0, 0, 0, 10, 2.76, 10, ...arc(2.76, 5, 5.24, 5, 0.5, -0.5, 11).slice(2), 0.217, 0]],
  E: [6, [6, 10, 0, 10, 0, 0, 6, 0], [0.2, 5.27, 4.923, 5.27]],
  F: [6, [6, 10, 0, 10, 0, 0], [0.2, 5.27, 4.923, 5.27]],
  G: [8, [...arc(4.32, 5, 4.32, 5.08, 0.231, 1.819, 14), 7.96, 4.519, 5.272, 4.519]],
  H: [7.5, [0, 0, 0, 10], [7.5, 10, 7.5, 0], [0.181, 5.39, 7.26, 5.39]],
  I: [1, [0.5, 0, 0.5, 10]],
  L: [6.5, [0, 10, 0, 0, 6.5, 0]],
  M: [10, [0, 0, 0, 10, 5, 1.14, 10, 10, 10, 0]],
  N: [8, [0, 0, 0, 10, 8, 0, 8, 10]],
  O: [8.6, arc(4.3, 5, 4.3, 5.08, 0, 2, 18)],
  P: [
    6.6,
    [0, 0, 0, 10, 3.266, 10, ...arc(3.266, 7.21, 3.271, 2.79, 0.5, -0.5, 9).slice(2), 0.216, 4.42],
  ],
  R: [
    7.4,
    [0, 0, 0, 10, 3.266, 10, ...arc(3.266, 7.21, 3.271, 2.79, 0.5, -0.5, 9).slice(2), 0.218, 4.42],
    [3.717, 4.43, 7.4, 0],
  ],
  S: [
    6.7,
    [
      6.128, 8.91, 5.131, 9.74, 3.629, 10.11, 1.827, 9.798, 0.765, 8.914, 0.422, 7.76, 0.768, 6.604,
      2.116, 5.698, 5.25, 4.107, 6.233, 3.226, 6.497, 2.042, 6.122, 0.983, 4.86, 0.178, 3.023, -0.116,
      1.527, 0.155, 0.079, 1.338,
    ],
  ],
  T: [8, [0, 10, 8, 10], [4, 9.834, 4, 0]],
  U: [7.5, [0, 10, 0, 3.51, ...arc(3.75, 3.51, 3.75, 3.59, 1, 2, 10).slice(2), 7.5, 10]],
  V: [8, [0, 10, 4, 0, 8, 10]],
  W: [12, [0, 10, 3.04, 0, 6, 9.51, 9.13, 0, 12, 10]],
  X: [8, [0, 10, 8, 0], [0, 0, 8, 10]],
  Y: [8, [0, 10, 4, 4.67, 8, 10], [4, 4.683, 4, 0]],
}
export type Cut = 'roman' | 'round' | 'narrow'
export function type(
  d: Drawing,
  letters: string,
  x: number,
  y: number,
  z: number,
  height: number,
  m: Coating,
  cut: Cut,
  track = 3,
) {
  const scale = height / 10
  const wide = cut === 'narrow' ? 0.66 : cut === 'round' ? 1.115 : 1
  const advance = (c: string) => (capitals[c]?.[0] ?? 3.7) + track
  const span = Array.from(letters).reduce((n, c) => n + advance(c), -track)
  let offset = -span * 0.5
  const thick = cut === 'roman' ? 0.695 : cut === 'round' ? 0.664 : 0.889
  const point = (u: number, v: number, w: number): V => [
    x + (offset + u) * scale * wide,
    y + (v - 5) * scale,
    z + w,
  ]
  for (const ch of letters) {
    const letter = capitals[ch]
    if (letter) {
      const [, ...strokes] = letter
      for (const [n, a] of strokes.entries()) {
        const closed = ch === 'O',
          last = a.length - 2
        const normal = (j: number) => {
          const x = a[j + 2] - a[j],
            y = a[j + 3] - a[j + 1],
            r = Math.hypot(x, y)
          return [-y / r, x / r]
        }
        const f = n * 0.0023
        const edge = (i: number, dir: number): V => {
          const [p, q] = normal(i ? i - 2 : closed ? last - 2 : 0),
            [l, r] = normal(i < last ? i : closed ? 0 : last - 2)
          const taper = cut === 'roman' ? 0.473 + 0.571 * Math.abs(p + l) * 0.5 : 1
          const radius = (thick * dir * taper) / Math.max(0.142, 1 + p * l + q * r)
          const close = i === last && n === 0 && 'DPR'.includes(ch)
          const u = close ? thick * (cut === 'roman' ? 1.044 : 1) : a[i]
          return point(u + (p + l) * radius, a[i + 1] + (q + r) * radius, f)
        }
        for (let i = 0; i < last; i += 2)
          d.t.face([edge(i, 1), edge(i + 2, 1), edge(i + 2, -1), edge(i, -1)], m, Z)
        if (cut !== 'roman' || closed) continue
        for (const i of [0, last]) {
          const [u] = normal(i ? last - 2 : 0)
          if (Math.abs(u) < 0.86 || (a[i + 1] > 0 && a[i + 1] < 10)) continue
          const b = a[i],
            c = a[i + 1],
            h = c < 5 ? 1 : -1
          const serif = (w: number, y: number) => point(b + w, c + h * y, f + 0.0012)
          d.t.face(
            [serif(-1.486, -0.112), serif(1.486, -0.112), serif(0.294, 0.691), serif(-0.294, 0.691)],
            m,
            Z,
          )
        }
      }
    }
    offset += advance(ch)
  }
}
