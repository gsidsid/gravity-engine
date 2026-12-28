import { across, way } from '../../urban/pavement/surface'
import type { GroundLot, Rect } from './routes'

export type WinterLot = GroundLot & { readonly landings?: readonly Rect[] }
export type Strip = [left: number, right: number, rear: number, front: number]
export const walkWidth = 1.83

// The inlay draws each quadrant in positive ward metres, with both
// mirrors applied at upload. Paths and seats are signed in the survey.
export function sweptWalks(
  lots: readonly WinterLot[], dx: number, dz: number, u: number, v: number,
  street: number, cross: number,
) {
  const bands: Strip[] = []
  function strip(l: number, r: number, b: number, f: number) {
    if (r > across && f > way && l < u && b < v && r > l && f > b)
      bands.push([l, r, b, f])
  }
  // The reserved through-walk behind the furniture. Follow both
  // measured lease lines and the actual tactile return at the crossing.
  strip(across, u - 1.43, Math.max(way + .13, street - walkWidth), street)
  strip(Math.max(across, cross - walkWidth), cross, way + .13, v - 2)
  strip(across, cross, way + 1.97 - .915, way + 1.97 + .915)

  for (const { x, z, u: a, v: b } of lots[0]?.landings ?? [])
    strip(dx * x - a, dx * x + a, dz * z - b, dz * z + b)

  for (const lot of lots) for (const path of lot.paths ?? []) {
    const { kind, source, steps } = path
    if (kind === 'drive' && source !== 'post' && source !== 'garage') continue
    const r = path.half
    for (let i = 1; i < steps.length; i++) {
      const x = dx * steps[i - 1][0], z = dz * steps[i - 1][1]
      const a = dx * steps[i][0], b = dz * steps[i][1]
      // The public drawing stops against the lease boundary. Most of
      // the house doors stand behind that boundary, under a colonnade.
      const behind = i > 1 ? r : source === 'door' ? 2.85 : .16
      const tail = i + 1 < steps.length ? r : kind === 'drive' ? 0 : r * .61
      if (x === a) {
        const k = Math.sign(b - z), lo = z - k * behind, hi = b + k * tail
        strip(x - r, x + r, Math.min(lo, hi), Math.max(lo, hi))
      } else {
        const k = Math.sign(a - x), lo = x - k * behind, hi = a + k * tail
        strip(Math.min(lo, hi), Math.max(lo, hi), z - r, z + r)
      }
    }
  }
  return bands
}
