// The survey supplies two sill centres in metres ASL. The span is a continuous
// extrusion. Bearings, cable seats and threshold joints are stock, metre-sized
// parts, independent of the distance between the two sills.
import type { PortTheme } from '../berths/reserve'
import type { Pose, Yard } from '../port/fabrication'
import type { Works } from '../port/kit'
import { section, crossing, silhouette } from './viaducts/sections'
import { bearing } from './viaducts/bearings'

export function viaductPose(row: readonly number[]): Pose {
  const [x, y, z, bx, by, bz, , kind] = row
  const dx = bx - x,
    dy = by - y,
    dz = bz - z
  const run = Math.hypot(dx, dz)
  const length = Math.hypot(run, dy)
  const turn = (Math.atan2(dx, dz) * 2) / Math.PI
  // A funicular's hood recedes 7.5% of the run per metre of rise. At an
  // unusually short, near-vertical slot, limit its horizontal projection to
  // 95 cm beyond the sill. The track centreline remains exactly on survey.
  const sy = kind === 2 && dy !== 0 ? Math.min(1, ((0.95 / 4.4 + 0.075 * run) * length) / Math.abs(dy)) : 1
  return [(x + bx) / 2, (y + by) / 2, (z + bz) / 2, turn, 1, sy, length / 100, 0, run > 0 ? dy / run : 0]
}

/** Far batch. Local z = -50 to +50, centre of travel at y = 0. */
export function viaductProxy(g: Works, halfWidth: number, kind: number, theme: PortTheme): void {
  silhouette(g, section(halfWidth, kind, theme))
}

export function viaductBody(
  g: Works,
  halfWidth: number,
  kind: number,
  theme: PortTheme,
  detail: boolean,
): void {
  crossing(g, section(halfWidth, kind, theme), detail)
}

export function viaductBearing(
  g: Works,
  halfWidth: number,
  kind: number,
  theme: PortTheme,
  detail: boolean,
): void {
  bearing(g, section(halfWidth, kind, theme), detail)
}

export function viaduct(yard: Yard, row: readonly number[], theme: PortTheme): void {
  const [x, y, z, bx, by, bz, w, kind] = row
  if (x === bx && z === bz) return
  const pose = viaductPose(row)
  const [, , , turn = 0, , sy = 1, , , grade = 0] = pose
  const spec = section(w, kind, theme)
  const name = 'Interdeck • ' + theme + ' ' + ['causeway', 'gallery', 'incline'][kind] + ' ' + w * 2
  yard.order(name, (g) => crossing(g, spec, false), pose)
  yard.detail(name, (g) => crossing(g, spec, true), 60)
  // Both bearings look into the span. Negating grade as well as heading
  // keeps their seats coplanar on the uphill and downhill banks.
  const ends = name + ' • saddles'
  yard.order(
    ends,
    (g) => bearing(g, spec, false),
    [x, y, z, turn, 1, sy, 1, 0, grade],
    [bx, by, bz, turn + 2, 1, sy, 1, 0, -grade],
  )
  yard.detail(ends, (g) => bearing(g, spec, true), 60)
}
