import {cell, quads} from './tile.ts'

type Point = { x:number; z:number }

/** Aim the second temporary grid through a boundary on the flight path.
 * A low-speed launch can receive the pilot's first fast input just after
 * the first draw. Also protect the approaching edge within half a tile. */
export function nextPreview(tile:Point & {size:number}, eye:Point, course:Point, horizon:number) {
  if (!horizon) return
  const { size } = tile
  const x = eye.x + horizon * course.x, z = eye.z + horizon * course.z
  if (Math.floor(x / size) !== tile.x || Math.floor(z / size) !== tile.z) return [x, z] as const
  const edge = (index:number, at:number, speed:number) =>
    speed ? (index + Number(speed > 0)) * size - at : Infinity
  const dx = edge(tile.x, eye.x, course.x), dz = edge(tile.z, eye.z, course.z)
  if (Math.min(Math.abs(dx), Math.abs(dz)) >= quads * cell / 2) return
  return Math.abs(dx) < Math.abs(dz)
    ? [eye.x + dx + cell * Math.sign(course.x), z] as const
    : [x, eye.z + dz + cell * Math.sign(course.z)] as const
}
