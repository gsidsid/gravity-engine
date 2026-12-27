import { metal } from '../../port/metalwork'
import { add, cross, dot, mul, sub, unit, type Axes, type Coating, type V } from '../../vessel/geometry'
import { brass, carbon, joint, lip, steel, type Vessel } from './exhibit'

type Course = {
  on: readonly number[]
  cuts?: readonly number[]
  lanes?: readonly number[]
  dogs?: readonly number[]
}
type Row = [number, number, number, number, number?, number?]

// Shell's clipped rings start on the starboard upper chine and wind
// around toward the crown. On a transverse extrusion, 7 is the upper
// face and 1 the leading edge. A new row always starts a new panel.
export const crown = [0, 1, 2]
export const shoulders = [0, 2]
export const flanks = [3, 7]
export const wraparound = [0, 1, 2, 3, 7]
export const foil = [6, 7, 0]
export const ridge = [7]
export const leading = [1]

const ash = metal.grit(0x2d2d2a)
const edge = metal.satin(0x555650)
const heat = metal.satin(0x5b4739)
const dust = metal.grit(0x61564b)
const darkGlass = metal.glass(0x101920)
const mix = (a: V, b: V, u: number) => add(a, mul(sub(b, a), u))
const magnitude = (a: V) => Math.sqrt(dot(a, a))

/** Sintered inserts sit in dark beds. Heat affects the exposed leading
 * returns, while the central tile keeps the specified coating. */
function tint(m: Coating, amount: number, warm = 0): Coating {
  const [rgb, gloss, kind] = m
  const r = Math.min(255, Math.round((rgb >> 16) * amount + warm))
  const g = Math.min(255, Math.round(((rgb >> 8) & 255) * amount + warm * .62))
  const b = Math.min(255, Math.round((rgb & 255) * amount + warm * .31))
  return [(r << 16) | (g << 8) | b, Math.min(1, gloss + (1 - amount) * .21), kind]
}

type Corners = [V, V, V, V]
function corners([a, b, c, d]: Corners, cut: number) {
  // Opposing mitres leave space for the release key at the same end
  // of each adjacent panel. The two square corners remain full bearing.
  const trim = (p: V, q: V) => add(p, mul(unit(sub(q, p)), cut))
  return [trim(a, d), trim(a, b), b, trim(c, b), trim(c, d), d]
}

function fold(p: Vessel, skin: V[], center: V, normal: V, height: number, finish: Coating, hot: boolean) {
  const glass = finish[2] === 71
  const seat = glass ? joint : hot ? ash : carbon
  const toe = glass ? steel : hot ? heat : edge
  const top = skin.map(a => add(a, mul(normal, height)))
  const root = skin.map(a => add(a, mul(normal, -.009)))
  const length = skin.length
  const inner = p.detail > 1 && !glass
    ? skin.map(a => add(mix(a, center, .015), mul(normal, height + .016)))
    : undefined
  for (let j = 0; j < length; ++j) {
    const k = (j + 1) % length
    const out = sub(mix(skin[j], skin[k], .5), center)
    p.t.face([root[j], root[k], top[k], top[j]], seat, out)
    if (inner) p.t.face([top[j], top[k], inner[k], inner[j]], j === 1 ? toe : finish, out)
  }
  p.t.face(inner ?? top, finish, normal)
  return inner ? height + .016 : height
}

/** Captured pull handle. The keeper is recessed in a graphite strip and
 * has a short brass witness tab at the positive stop. */
function keeper(p: Vessel, at: V, frame: Axes, size: number) {
  const [u, v, n] = frame
  const center = (a: number, b: number, h: number) =>
    add(at, add(mul(u, a * size), add(mul(v, b * size), mul(n, h))))
  const bar = (m: Coating, a: number, b: number, h: number, w: number, l: number, d: number) =>
    p.t.box(m, center(a, b, h), [w * size, l * size, d], 0, frame)
  bar(joint, 0, 0, .009, .362, .818, .054)
  bar(steel, -.016, 0, .039, .237, .558, .049)
  bar(carbon, -.015, -.037, .062, .136, .326, .032)
  if (p.detail < 2) return
  bar(brass, 0, .341, .0435, .173, .076, .046)
  for (const s of [-1, 1]) {
    bar(lip, s * .146, -.032, .043, .043, .311, .035)
    bar(dust, s * .211, -.07, .007, .052, .513, .022)
  }
}

/** A real folded shell over the pressure vessel. Read the planar faces of
 * the actual loft, including its offsets, mitres and reversed wing axes.
 * Every plate has two short returns into the seal on each end. Material
 * and geometry stop for an open expansion joint between neighbouring
 * tiles. A canopy uses the same seats and a thinner, unbroken glass edge. */
export function clad(p: Vessel, stock: Coating, rows: Row[], center: V, axes: Axes, schedule: Course[], hot = false) {
  const t = p.t
  const first = t.flats.length + 2
  const glass = stock[2] === 71
  t.loft(!p.detail ? stock : glass ? joint : tint(stock, .49, hot ? 6 : 0), rows, center, axes)
  if (!p.detail) return
  const point = (i: number): V => [t.pos[i * 3], t.pos[i * 3 + 1], t.pos[i * 3 + 2]]
  for (let i = 0; i < schedule.length; ++i) {
    const course = schedule[i]
    const cuts = [0, ...(course.cuts ?? []), 1]
    const lanes = [0, ...(course.lanes ?? []), 1]
    for (const side of course.on) {
      const [start] = t.flats[first + i * 8 + side]
      const a = point(start), b = point(start + 1), c = point(start + 2), d = point(start + 3)
      const n: V = [t.norm[start * 3], t.norm[start * 3 + 1], t.norm[start * 3 + 2]]
      const u = unit(sub(b, a))
      const v = unit(cross(n, u))
      const span = Math.abs(dot(sub(d, a), v))
      const mouth = glass ? .067 : hot ? .042 : .038
      const gap = Math.min(mouth, span * .051)
      for (let j = 1; j < cuts.length; ++j) {
        const l = cuts[j - 1] + gap / span, r = cuts[j] - gap / span
        const left = mix(a, d, l), right = mix(a, d, r)
        const leftEdge = mix(b, c, l), rightEdge = mix(b, c, r)
        const w = magnitude(sub(leftEdge, left)), h = magnitude(sub(rightEdge, right))
        for (let k = 1; k < lanes.length; ++k) {
          const lo = lanes[k - 1], hi = lanes[k]
          const length = (r - l) * span, width = Math.min(w, h) * (hi - lo) - 2 * gap
          if (length < .124 || width < .112) continue
          const rims: Corners = [
            mix(left, leftEdge, lo + gap / w), mix(left, leftEdge, hi - gap / w),
            mix(right, rightEdge, hi - gap / h), mix(right, rightEdge, lo + gap / h),
          ]
          const mid = mix(mix(rims[0], rims[1], .5), mix(rims[2], rims[3], .5), .5)
          const mitre = Math.min(glass ? .19 : hot ? .092 : .132, width * .177, length * .174)
          const border = corners(rims, mitre)
          // Heat shadows collect at the heel of a row. The zenith tile
          // keeps its ceramic face while the chine carries a darker edge.
          const amount = (j === 1 ? .912 : 1) * (k === 2 ? .94 : 1) * (side % 2 ? 1 : .882)
          const m = glass ? side % 2 ? stock : darkGlass : tint(stock, amount, hot && j === 1 ? 5 : 0)
          const height = fold(p, border, mid, n, glass ? .034 : hot ? .039 : .043, m, hot)
          if (course.dogs?.includes(side) && j === 1 && k === 1 && length > 1.28 && width > .722) {
            const at = add(mid, mul(n, height))
            keeper(p, at, [u, v, n], Math.min(1, width * .763))
          }
        }
      }
    }
  }
}
