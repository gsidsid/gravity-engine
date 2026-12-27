import { type Shell, type Coating, type V, dot, sub, unit } from '../../../vessel/geometry'
import { formedTube as fullTube, route } from '../../../port/metalwork'
import { strand as fullStrand } from '../form.ts'

const reduced = Symbol('street')
type Street = Shell & { [reduced]?: boolean }
export function streetDetail(g: Street) {
  return g[reduced] === true
}

/** A draw-local view of the same Works buffer. Keep the actual stations,
 * bores and contact radii. At street scale, an edge break on a length of
 * bar stock and both bevels of a small fastener can collapse into the wall.
 * Only geometry is appended. The caller retains its methods and settings. */
export function coachShell(source: Shell, fine: boolean): Shell {
  if (fine) return source
  const g: Street = Object.create(source)
  g[reduced] = true
  g.box = function (m, at, size, cut = 0, axes) {
    const [l, h, w] = size
    const k = cut > 0.014 && Math.min(h, w) > 0.074 ? cut : 0
    source.loft.call(
      this,
      m,
      [
        [-l * 0.5, h * 0.5, w * 0.5, k],
        [l * 0.5, h * 0.5, w * 0.5, k],
      ],
      at,
      axes,
    )
  }
  g.band = function (m, at, a, b, r, bore = 0, _cut, n = 32, frame) {
    const steps = Math.min(n, r < 0.024 ? 5 : r < 0.06 ? 6 : r < 0.155 ? 8 : 12)
    source.band.call(this, m, at, a, b, r, bore, 0, steps, frame)
  }
  return g
}

// Retain the endpoints and all sharp bends. A long smooth cubic can use
// half its samples and an inscribed section for street-scale hose runs.
export function strand(g: Shell, m: Coating, path: V[], r: number, n = 8) {
  if (!streetDetail(g)) return fullStrand(g, m, path, r, n)
  const points =
    path.length < 9
      ? path
      : path.filter((v, i) => {
          if (i === 0 || i === path.length - 1 || i % 2 === 0) return true
          const a = unit(sub(v, path[i - 1])),
            b = unit(sub(path[i + 1], v))
          return dot(a, b) < 0.951
        })
  fullStrand(g, m, points, r, Math.min(n, r > 0.023 ? 5 : 4))
}

export function formedTube(g: Shell, m: Coating, path: V[], r: number, bend: number, n = 16) {
  if (!streetDetail(g)) return fullTube(g, m, path, r, bend, n)
  const points = route(path, bend, 2).map((item) => item.p)
  fullStrand(g, m, points, r, r > 0.022 ? 5 : 4)
}
