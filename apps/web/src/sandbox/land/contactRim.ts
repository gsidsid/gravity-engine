import { finest, quads, spacing } from './tile.ts'
import { smooth } from './field.ts'

const step = spacing(finest), width = quads * step
type Tile = { heights?: Float32Array; drawn?: { heights: Float32Array } }

/** At the end of the chase range the worker stops moving the survey
 * with the ship. Blend its relief into the tiles through the wide view
 * before the craft can leave the old square. */
export function contactView(range: number) {
  return 1 - smooth((range - 780) / (4100 - 780))
}

/** The first worker packet can arrive while zooming back towards a low
 * flight. Admit it over ten draws. Within one landing height, or ten
 * steps of descent, advance faster to meet the exact surface by 22 m.
 * Retain the previous 48 m reserve for dives and sudden rises in ground. */
export function contactWeight(previous: number, clearance: number, drop: number, view = 1) {
  const landing = 22, increment = 0.1
  const target = 1 - smooth((clearance - landing) / (185 - landing))
  const reserve = Math.min(48, Math.max(landing, drop / increment))
  const required = 1 - smooth((clearance - landing) / reserve)
  return Math.min(target, Math.max(previous + increment, required), Math.max(previous - increment, view))
}

function regular(axis: Float64Array) {
  const middle = axis[128]
  if (axis.length !== 257 || middle % 4 !== 0) return false
  for (let i = 0; i <= 12; i++) {
    const edge = 128 - 4 * i
    if (axis[i] !== middle - edge || axis[256 - i] !== middle + edge) return false
  }
  return true
}

/** The nested contact mesh ends with twelve 4 m strips on each side.
 * Let the 2 m terrain show through there only if it already covers the
 * entire original window. A survey in flight or a finer tile in memory
 * cannot substitute for a surface currently on screen. */
export function contactInset(
  { east, south, nested }: { east: Float64Array; south: Float64Array; nested: boolean },
  shown: (x: number, z: number) => Tile | undefined,
) {
  if (!nested || !regular(east) || !regular(south)) return 0
  const x = Math.floor(east[0] / width), z = Math.floor(south[0] / width)
  const right = Math.ceil(east[256] / width), bottom = Math.ceil(south[256] / width)
  for (let j = z; j < bottom; j++) {
    for (let i = x; i < right; i++) {
      const tile = shown(i, j)
      const target = tile?.heights, live = tile?.drawn?.heights
      if (!target || !live) return 0
      if (target === live) continue
      // During a refinement the new 2 m lattice can still carry a much
      // coarser hill. Require all shared 4 m knots inside the footprint
      // to have reached their survey heights before handing it the rim.
      const left = Math.max(0, (east[0] - i * width) / step)
      const top = Math.max(0, (south[0] - j * width) / step)
      const last = Math.min(quads, (east[256] - i * width) / step)
      const end = Math.min(quads, (south[256] - j * width) / step)
      for (let row = top; row <= end; row += 2)
        for (let k = row * (quads + 1) + left, stop = k + last - left; k <= stop; k += 2)
          if (live[k] !== target[k]) return 0
    }
  }
  return 12
}
