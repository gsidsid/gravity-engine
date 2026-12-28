import { alpine } from './alpine.ts'
import { badlands } from './badlands.ts'
import { ice } from './ice.ts'
import { flight } from './flight.ts'
import type { Outline, Standard } from './measure.ts'

// The industrial atlas also serves the CPU-only district survey. Keep
// this flat path independent of the vector ink shader and WebGL uploads.
const masters = { alpine, badlands, ice, flight }
// A kilowatt is kW. The flight alphabet carries a lowercase a for MPa
// but no lowercase k. Add it here at the instrument panel's x-height.
const kilo: Outline = [
  735, [66,0, 66,1024, 239,1024, 239,432, 489,736, 705,736, 425,412,
    719,0, 508,0, 308,292, 239,212, 239,0], [12], [],
]
const dot: Outline = [
  461, [123,512, 154,586, 230,620, 306,586, 337,512, 306,438, 230,404, 154,438], [8], [],
]

/** Physical placards use one cap height for a line and a measured sight
 * rectangle with true side bearings. Mounts pre-compensate for their
 * physical aspect ratio. Never condense one axis inside the lettering. */
export function enamelLine(
  ctx: CanvasRenderingContext2D, standard: Standard, copy: string, x: number, y: number,
  size: number, width: number, centered = false,
) {
  const { forms, pairs } = masters[standard][1]
  const sorts: { at: number; form: Outline }[] = []
  let left = Infinity, right = -Infinity, pen = 0, previous = ''
  for (const c of copy.replace(/[–—]/g, '-')) {
    const form = c === 'k' ? kilo : c === '•' ? dot : forms[c] ?? forms['?']
    if (previous) pen += (pairs[previous + c] ?? 0) + 53
    const [advance, xy] = form
    if (xy.length) sorts.push({ at: pen, form })
    for (let j = 0; j < xy.length; j += 2) {
      left = Math.min(left, pen + xy[j])
      right = Math.max(right, pen + xy[j])
    }
    pen += advance
    previous = c
  }
  if (!(right > left)) return
  const scale = Math.min(size * .745 / 1024, width / (right - left))
  const origin = x - left * scale + (centered ? .5 * (width - (right - left) * scale) : 0)
  ctx.beginPath()
  for (const { at, form: [, xy, ends] } of sorts) {
    let j = 0
    for (const end of ends) {
      ctx.moveTo(origin + scale * (at + xy[2*j]), y - scale * xy[2*j + 1])
      for (j++; j < end; j++)
        ctx.lineTo(origin + scale * (at + xy[2*j]), y - scale * xy[2*j + 1])
      ctx.closePath()
    }
  }
  ctx.fill()
}
