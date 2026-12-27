import { type Coating, type Shell, type V, Y } from '../../vessel/geometry'

type Frame = {
  point(x: number, y: number, depth: number): V
  normal: V
  right: V
}

// A pressed channel with two planar 45-degree breaks. Follow the bearing
// line through the raked wall, including at the inside of the two webs.
export function formedChannel(
  t: Shell,
  frame: Frame,
  x: number,
  foot: number,
  head: number,
  width: number,
  front: number,
  rear: number,
  shift: number,
  coat: Coating,
  web: Coating,
  ends: boolean,
) {
  const { normal, right, point } = frame
  const cut = Math.min(0.128, width * 0.179, (rear - front) * 0.372)
  const l = x - width * 0.5,
    r = x + width * 0.5
  const section = [
    [l, rear], [l, front + cut], [l + cut, front],
    [r - cut, front], [r, front + cut], [r, rear],
  ]
  const lo = section.map(([u, z]) => point(u, foot, z)),
    hi = section.map(([u, z]) => point(u + shift, head, z))
  for (let i = 1; i < lo.length; i++) {
    const j = i - 1
    const side = i === 1 || i === lo.length - 1
    const out: V = i === 1 ? [-right[0], 0, -right[2]] : side ? right : normal
    t.face([lo[j], hi[j], hi[i], lo[i]], side ? web : coat, out)
  }
  if (ends) {
    t.face(lo, web, [0, -1, 0])
    t.face(hi, coat, Y)
  }
}
