// A cliffside public terrace. +Z is landward and +X follows the signed road
// grade. The only obstruction over 1.32 m is inside the surveyed shelter
// (-9..9, 5..13). All coordinates including planted beds are in metres.
import type { Yard, Pose } from '../port/fabrication'
import type { Works } from '../port/kit'
import type { PortTheme } from '../berths/reserve'
import { deck, glass } from './overlook/platform'
import { frame, saddle } from './overlook/structure'
import { staircase, landing } from './overlook/approach'
import { canopy, terrace } from './overlook/shelter'
import { garden, table, atlas } from './overlook/garden'
import { scope } from './overlook/scope'

export function overlook(
  yard: Yard,
  x: number,
  y: number,
  z: number,
  turn: number,
  theme: PortTheme,
  depth: number,
  roadHeight: number,
  grade = 0,
) {
  const rise = y - roadHeight
  if (
    ![x, y, z, turn, depth, rise, grade].every(Number.isFinite) ||
    depth < Math.max(1.25, rise) ||
    rise <= 0 ||
    rise > 2.5
  )
    throw RangeError('Invalid public overlook survey')
  const a = turn * Math.PI * 0.5,
    c = Math.cos(a),
    s = Math.sin(a)
  const point = (u = 0, h = 0, v = 0): [number, number, number] => [
    x + c * u + s * v,
    y + h,
    z - s * u + c * v,
  ]
  const place = (u = 0, h = 0, v = 0, t = 0): Pose => [...point(u, h, v), turn + t]
  const name = 'Lookout • ' + theme + ' • '
  const batch = (
    title: string,
    draw: (g: Works, close: boolean) => void,
    radius: number,
    ...poses: Pose[]
  ) => {
    yard.order(name + title, (g) => draw(g, false), ...poses)
    yard.detail(name + title, (g) => draw(g, true), radius)
  }
  batch('veranda', (g, fine) => deck(g, theme, fine), 78, place())
  batch('weather shelter', (g, fine) => canopy(g, theme, fine), 88, place())
  batch('laminated glass', (g, fine) => glass(g, theme, fine), 65, place())
  // The room opens into a picnic court. Back-to-back benches look either
  // across the card tables or out over the cut. Keep the sightline from
  // the street through the glass walk clear for its full length.
  batch(
    'seating',
    (g, fine) => terrace(g, theme, fine),
    34,
    place(-5.02, 0, 9.54),
    place(5.02, 0, 9.54),
    place(-9.89, 0, -1.67),
    place(-9.89, 0, -4.05, 2),
    place(9.89, 0, -1.67),
    place(9.89, 0, -4.05, 2),
  )
  batch(
    'picnic tables',
    (g, fine) => table(g, theme, fine),
    37,
    place(-9.89, 0, -2.86),
    place(9.89, 0, -2.86),
  )
  batch(
    'winter garden',
    (g, fine) => garden(g, theme, fine),
    44,
    place(-9.89, 0, -0.47),
    place(9.89, 0, -0.47),
    place(-9.89, 0, -5.25, 2),
    place(9.89, 0, -5.25, 2),
    place(-6.7, 0, 16.68),
    place(6.7, 0, 16.68),
  )
  batch(
    'orientation',
    (g, fine) => atlas(g, theme, fine),
    46,
    place(-5.57, 0, -11.29, 0.05),
    place(5.57, 0, -11.29, -0.05),
  )
  batch(
    'viewers',
    (g, fine) => scope(g, theme, fine),
    27,
    place(-8.94, 0, -20.66, -0.243),
    place(3.813, 0, -20.617, 0.031),
    place(14.564, 0, -9.721, -0.954),
  )
  batch('cliff frame', (g, fine) => frame(g, theme, fine), 156, [
    x,
    y - 1.04,
    z,
    turn,
    1,
    (depth - 1.04) / 10,
    1,
  ])
  batch('anchors', (g, fine) => saddle(g, theme, fine), 51, place(0, -depth, 0))
  batch('stair ' + rise.toFixed(5), (g, fine) => staircase(g, theme, rise, fine), 52, place())
  // The final landing twists from the horizontal stair to the road. Scale
  // a signed canonical sheet in Y, preserving the width, flare and exact
  // shoulder grade. A flat drawing avoids a singular instance matrix.
  const sign = Math.sign(grade)
  yard.order(name + 'threshold ' + sign, (g) => landing(g, theme, sign), [
    x,
    roadHeight,
    z,
    turn,
    1,
    grade ? Math.abs(grade) / 0.072 : 1,
    1,
  ])
  return { point, edge: point(0, -rise, 27), base: y - depth, top: y + 5.5 }
}
