import type { PortTheme } from '../berths/reserve'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { QuayFittings } from './quays/fittings'
import { tractor } from './quays/tractor'
import type { Yard, Pose } from '../port/fabrication'
import type { Works } from '../port/kit'
import { fittedTerminal, terminal } from './terminal'
import { apron } from './quays/apron'
import { courier } from './quays/courier'
import { gate, service } from './quays/transfer'
import { fascia, footing } from './quays/quay'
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
    const fit = (
      key: string,
      make: (g: Works, near: boolean) => void,
      radius: number,
      ...places: Pose[]
    ) => {
      yard.order(prefix + key, (g) => make(g, false), ...places)
      yard.detail(prefix + key, (g) => make(g, true), radius)
    }
    const type = role as 0 | 1 | 2, name = prefix + 'terminal ' + role
    yard.order(name, g => terminal(g, theme, type, false), pose())
    yard.detail(name, g => fittedTerminal(g, theme, type), 600,
      fittings && ((d2, required) => fittings.approach(type, d2, required)))
    fit('apron', (g, fine) => apron(g, theme, fine), 510, pose())
    fit(
      'gallery',
      (g, fine) => {
        fascia(g, theme, false)
        if (fine) fascia(g, theme, true)
      },
      499,
      pose(),
    )
    yard.order(prefix + 'vaults', (g) => footing(g, theme), [
      x,
      y - 31,
      z,
      heading,
      1,
      (embed - 31) / 96,
      1,
    ])
    fit(
      'gate house',
      (g, fine) => {
        gate(g, theme, false)
        if (fine) gate(g, theme, true)
      },
      238,
      pose(-125),
      pose(125),
    )
    fit(
      'service head',
      (g, fine) => {
        service(g, theme, false)
        if (fine) service(g, theme, true)
      },
      113,
      pose(-239, 253),
      pose(239, 253),
    )
    const side = (group + ordinal) % 2 === 0 ? 1 : -1
    const docks = role === 2 ? [side, -side] : [side]
    fit(
      'orbital courier',
      (g, fine) => {
        courier(g, theme, false)
        if (fine) courier(g, theme, true)
      },
      305,
      ...docks.map((d) => pose(d * 233, 192)),
    )
    fit(
      'baggage tractor',
      (g, fine) => {
        tractor(g, theme, false)
        if (fine) tractor(g, theme, true)
      },
      98,
      pose(side * 99, 184),
      pose(-side * 99, 244, 2),
    )
    const next = index.get(group + '/' + (ordinal + 1))
    if (next)
      yard.order(prefix + 'transfer ' + group + '-' + ordinal, (g) => link(g, theme, row, next), pose())
  }
}
