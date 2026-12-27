import type { PortTheme } from '../berths/reserve'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { QuayFittings } from './quays/fittings'
import type { Yard, Pose } from '../port/fabrication'
import { quayModel, type Role } from './quays/models'
import { footing } from './quays/quay'
import { link } from './quays/link'

// x, z, deck ASL, depth to bedrock, cosine, sine, role, group and ordinal.
// Repeated modules share their entire shell and fitted near prototype.
// Only an inclined connector depends on a specific pair of surveys.
export function quays(yard: Yard, rows: readonly number[][], theme: PortTheme, root?: TransformNode) {
  const fittings = root && new QuayFittings(theme)
  if (fittings) root.onDisposeObservable.addOnce(() => fittings.dispose())
  const prefix = 'Quays • ' + theme + ' '
  const index = new Map(rows.map((row) => [row[7] + '/' + row[8], row]))
  for (const row of rows) {
    const [x, z, y, embed, c, s, role, group, ordinal] = row
    const heading = (Math.atan2(s, c) * 2) / Math.PI
    const pose = (u = 0, v = 0, turn = 0): Pose => [
      x + c * u + s * v,
      y,
      z - s * u + c * v,
      heading + turn,
    ]
    const fit = (key: Role, radius: number, ...places: Pose[]) => {
      const name = prefix + (typeof key === 'number' ? 'terminal ' + key : key)
      yard.order(name, g => quayModel(g, theme, key, false), ...places)
      yard.detail(name, g => quayModel(g, theme, key, true), radius,
        fittings && ((d2, required) => fittings.approach(key, d2, required)))
    }
    fit(role as 0 | 1 | 2, 600, pose())
    fit('apron', 510, pose())
    fit('gallery', 499, pose())
    yard.order(prefix + 'vaults', (g) => footing(g, theme), [
      x,
      y - 31,
      z,
      heading,
      1,
      (embed - 31) / 96,
      1,
    ])
    fit('gate house', 238, pose(-125), pose(125))
    fit('service head', 113, pose(-239, 253), pose(239, 253))
    const side = (group + ordinal) % 2 === 0 ? 1 : -1
    const docks = role === 2 ? [side, -side] : [side]
    fit('orbital courier', 305, ...docks.map((d) => pose(d * 233, 192)))
    fit('baggage tractor', 98, pose(side * 99, 184), pose(-side * 99, 244, 2))
    const next = index.get(group + '/' + (ordinal + 1))
    if (next)
      yard.order(prefix + 'transfer ' + group + '-' + ordinal, (g) => link(g, theme, row, next), pose())
  }
}
