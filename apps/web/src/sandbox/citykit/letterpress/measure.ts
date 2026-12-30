import type { PortTheme } from '../../berths/reserve'
import { alpine } from './alpine'
import { ice } from './ice'
import { badlands } from './badlands'
import { flight } from './flight'

// One set of masters serves cast metal, the atlas and high-contrast
// signs. Glyph X bearings, optical overshoot and pair spacing survive
// conversion to metres. Vertices are indexed once, off the render thread.
export type Standard = PortTheme | 'flight'
export type Outline = [advance: number, xy: number[], ends: number[], lid: number[]]
type Weight = { forms: Record<string, Outline>; pairs: Record<string, number> }
export type Typeface = [regular: Weight, bold: Weight]
const editions: Record<Standard, Typeface> = { alpine, ice, badlands, flight }

// A sheet can be folded through a number of local coordinate systems.
// Each derived Works inherits its parent's type until explicitly changed.
// The selector is per drawing. Interleaved generator calls cannot leak it.
const commissions = new WeakMap<object, Standard>()
export function specify<T extends object>(drawing: T, standard: Standard): T {
  commissions.set(drawing, standard)
  return drawing
}
export function standardOf(drawing: object): Standard {
  for (let d: object | null = drawing; d; d = Object.getPrototypeOf(d)) {
    const chosen = commissions.get(d)
    if (chosen) return chosen
  }
  // Unthemed airfield fixtures always get the flight authority master.
  return 'flight'
}

const cap = 1024
type Sort = { x: number; form: Outline }
type Line = { sorts: Sort[]; width: number; lower: number; upper: number }
const masters = new Map<string, Line>()
function measure(standard: Standard, words: string, bold: boolean) {
  const key = standard + (bold ? '+' : '-') + words
  const cached = masters.get(key)
  if (cached) return cached
  const { forms, pairs } = editions[standard][bold ? 1 : 0]
  const sorts: Sort[] = []
  let x = 0, left = Infinity, right = -Infinity, lower = 0, upper = cap, last = ''
  // Leave a little extra air for bloom and distant, oblique reading.
  const space = bold ? 53 : 40
  const reading = words.toUpperCase()
  const title = standard === 'flight' && words === 'bar' ? words :
    standard === 'flight' && words.endsWith(' MPa') ? reading.slice(0,-1)+'a' : reading
  const text = title.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[‐‑–—]/g, '-').replace(/[·•]/g, '.').replace(/[‘’]/g, "'").trim()
  for (const ch of text) {
    const form = forms[ch] ?? forms['?']
    if (last) x += (pairs[last + ch] ?? 0) + space
    const [advance, xy] = form
    if (xy.length) sorts.push({ x, form })
    for (let j = 0; j < xy.length; j += 2) {
      left = Math.min(left, x + xy[j])
      right = Math.max(right, x + xy[j])
      lower = Math.min(lower, xy[j + 1])
      upper = Math.max(upper, xy[j + 1])
    }
    last = ch
    x += advance
  }
  const width = Math.max(0, right - left)
  for (const sort of sorts) sort.x -= left + width * .5
  const line = { sorts, width, lower, upper }
  // The general-purpose library can also be asked for unique fleet codes.
  if (masters.size < 1536) masters.set(key, line)
  return line
}

/** Fit a single unwarped cap line into a clear rectangle. Keep the
 * baseline fixed even if this particular word contains no round letters.
 * In a run of one-digit badges, 1 and 8 therefore share one cap size. */
export function setLine(standard: Standard, words: string, width: number, height: number, bold = false) {
  const { sorts, width: run, lower, upper } = measure(standard, words, bold)
  const vertical = Math.max(1100, upper * 2 - cap, cap - lower * 2)
  const scale = Math.min(height / vertical, width / (run + 48))
  return { sorts, scale, width: run * scale, baseline: -cap * .5 * scale }
}
