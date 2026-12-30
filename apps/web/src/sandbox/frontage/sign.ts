import type { Inlay } from './inlay'
import { coat, type Works } from '../port/kit'
import { type V, add, mul, unit, cross } from '../vessel/geometry'
import { finish, clad } from './stock'

import { setLine, standardOf, type Standard } from '../citykit/letterpress/measure'

type Point = [number, number]

// Clearances under existing inspection lamps and between tie-downs are
// specified in cap heights. Preserve that physical envelope, while using
// the master's natural spacing inside it. No independent scaling of axes.
const allowance: Record<string, number> = {
  R: .774, A: .771, B: .745, C: .735, '0': .735, '1': .521, '2': .745, '3': .746,
  L: .623, I: .163, F: .635, T: .71,
}

export function outlines(text: string, standard: Standard = 'flight') {
  const width = Math.max(0, [...text].reduce((sum,c) => sum + (allowance[c] ?? .86) + .153, -.153))
  const { sorts, baseline, scale } = setLine(standard, text, width, 1, true)
  const paths: Point[][] = []
  const contours: Point[][] = []
  for (const { x, form: [, xy, ends, lid] } of sorts) {
    const points: Point[] = []
    for (let i=0; i<xy.length; i+=2)
      points.push([(xy[i]+x)*scale, -baseline - xy[i+1]*scale])
    let first = 0
    for (const end of ends) {
      contours.push(points.slice(first,end))
      first = end
    }
    for (let k=0; k<lid.length; k+=3)
      paths.push([points[lid[k]], points[lid[k+1]], points[lid[k+2]]])
  }
  return { width, paths, contours }
}

export function letters(
  g: Works,
  text: string,
  center: V,
  side: V,
  down: V,
  height: number,
  color: number,
  illuminated = false,
  standard: Standard = standardOf(g),
) {
  const n = unit(cross(down, side))
  const { paths, width } = outlines(text, standard)
  const v = ([a, b]: Point) => add(center, add(mul(side, a * height), mul(down, b * height)))
  clad(g, illuminated ? finish.guide : finish.paint, () => {
    for (const path of paths) g.g.face(path.map(v), coat(color), n)
  })
  return width * height
}

export function write(
  d: Inlay,
  text: string,
  x: number,
  z: number,
  h: number,
  color: number,
  treatment = finish.paint,
  standard: Standard = 'flight',
) {
  // Paint is part of the load-bearing mesh. Inlay cuts the footprint out
  // of the slab, preserving the negative space inside numbers and letters.
  for (const stroke of outlines(text, standard).paths)
    d.cut(stroke.map(([u, v]) => [x + h * u, z + h * v]), color, treatment)
}
