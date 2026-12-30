import { setLine } from './measure'
import { transfer } from './transfer'

/**
 * Read a pavement stencil along a signed traffic direction in the surveyed
 * east/south frame. A southbound pilot sees west on the right. Its geometric
 * height is the ground distance reserved along the sightline, independent
 * of the width of the type. Retain the authority's horizontal proportions,
 * kerning and counter shapes in both the vector stamp and its far atlas.
 */
export function thresholdPrint(
  ctx: CanvasRenderingContext2D, words: string, x: number, z: number,
  forward: -1 | 1, width: number, length: number, color: string, typeHeight = length,
) {
  const line = setLine('flight', words, width, typeHeight, true)
  if (!(line.width > 0)) return
  // Fit the actual outlines, including the optical overshoot of a round
  // digit. A base line alone moves a different number at each threshold.
  let low = Infinity, high = -Infinity
  for (const { form: [, xy] } of line.sorts)
    for (let i = 1; i < xy.length; i += 2) {
      low = Math.min(low, xy[i])
      high = Math.max(high, xy[i])
    }
  if (!(high > low)) return
  ctx.save()
  ctx.translate(x, z)
  if (forward > 0) ctx.rotate(Math.PI)
  ctx.scale(1, length / ((high - low) * line.scale))
  ctx.fillStyle = color
  transfer(ctx, words, 0, (low + high) * .5 * line.scale, width, typeHeight, 'centre', true, 'flight')
  ctx.restore()
}
