// A cutting tool shared by the valley factories and the upper city.
// The four points are the actual section: a swept, battered roof need
// not be rectangular or level. Cut down from the finished weather plane
// so the flashings and the daylights never change the surveyed height.
import { type V, type Shell, type Coating, Y, add, sub, mul } from '../../vessel/geometry'

type Panel = [V, V, V, V]
type Metal = [Coating, Coating, Coating, Coating]
type Point = (s: number, r: number, below?: number) => V

function across(a: V, b: V, s: number): V {
  return [a[0] + s * (b[0] - a[0]), a[1] + s * (b[1] - a[1]), a[2] + s * (b[2] - a[2])]
}
export function panel(at: Point, l: number, r: number, a: number, c: number, h = 0, k = h): Panel {
  return [at(l, a, h), at(r, a, h), at(r, c, k), at(l, c, k)]
}

// Close the perimeter and the four cheeks. The caller owns the bottom,
// which may be a folded series of vents or several tilted glazing bars.
export function rebate(
  t: Shell,
  q: Panel,
  edges: Metal,
  cheek: Coating,
  cut: number,
  l: number,
  r: number,
  a: number,
  c: number,
) {
  const raw = (u: number, v: number): V => across(across(q[0], q[1], u), across(q[3], q[2], u), v)
  const at = (u: number, v: number, below = 0): V =>
    add(raw(l + (r - l) * u, a + (c - a) * v), [0, -below, 0])
  const X = sub(q[1], q[0]),
    Z = sub(q[3], q[0])
  const lead: V = [X[0], 0, X[2]],
    deep: V = [Z[0], 0, Z[2]]
  const facing = [deep, mul(lead, -1), mul(deep, -1), lead]
  const lip = panel(at, 0, 1, 0, 1),
    floor = panel(at, 0, 1, 0, 1, cut)
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4
    t.face([q[i], q[j], lip[j], lip[i]], edges[i], Y)
    t.face([lip[i], lip[j], floor[j], floor[i]], cheek, facing[i])
  }
  return at
}

// A broken roof light in section. Turn the vertical side to the south
// for a high latitude house or to the north for a hot laundry. Each fold
// finishes against the existing cheeks, without an overlapping cap.
export function louvers(
  t: Shell,
  at: Point,
  depth: number,
  count: number,
  reverse: boolean,
  screen: Coating,
  returning: Coating,
) {
  const l = reverse ? 0.274 : 0.736
  for (let i = 0; i < count; i++) {
    const a = i / count,
      b = (i + l) / count,
      c = (i + 1) / count
    const m = depth * 0.281
    t.face(panel(at, 0, 1, a, b, depth, m), reverse ? returning : screen, Y)
    t.face(panel(at, 0, 1, b, c, m, depth), reverse ? screen : returning, Y)
  }
}
