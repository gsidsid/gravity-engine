import type { PortTheme } from '../berths/reserve'
import type { Pose, Yard } from '../port/fabrication'
import type { Road } from '../simulation/sites'
import type { V } from '../vessel/geometry'
import { bazaar } from './bazaars'
import type { Hall } from './chart'
import { arrival } from './arcades/arrival'
import { garden } from './arcades/garden'
import { base, terrace } from './arcades/terrace'
import { skywalk } from './arcades/walk'

// Assemble repeated halls, terraces and shelters at their surveyed positions.
// Only the connecting surfaces depend on individual road and door levels.
// Batch those by neighbourhood so a winding street can share one mesh.
export function arcades(
  yard: Yard,
  halls: readonly Hall[],
  theme: PortTheme,
  roads: readonly Road[] = [],
) {
  const prefix = 'Arcades • ' + theme + ' '
  const groups = new Map<string, { origin: V; plots: Hall[] }>()
  for (const hall of halls) {
    const [x, z, y, d, c, s, role] = hall
    const turn = (Math.atan2(s, c) * 2) / Math.PI
    const pose = (u = 0, v = 0): Pose => [x + c * u + s * v, y, z - s * u + c * v, turn]
    const key = prefix + 'hall ' + role
    yard.order(key, (g) => bazaar(g, theme, role, false), pose())
    yard.skyline.add(key)
    yard.detail(
      key,
      (g) => {
        bazaar(g, theme, role, false)
        bazaar(g, theme, role, true)
      },
      187,
    )
    yard.order(prefix + 'footing', (g) => base(g, theme), [
      x,
      y - 1.589,
      z,
      turn,
      1,
      (d - 1.589) / 12,
      1,
    ])
    yard.order(prefix + 'promenade', (g) => terrace(g, theme, false), pose())
    yard.detail(prefix + 'promenade', (g) => terrace(g, theme, true), 121)
    yard.order(prefix + 'shelter', (g) => garden(g, theme, false), pose(-25, 43.7), pose(25, 43.7))
    yard.detail(
      prefix + 'shelter',
      (g) => {
        garden(g, theme, false)
        garden(g, theme, true)
      },
      64,
    )

    const a = Math.round(x / 1000),
      b = Math.round(z / 1000)
    const name = prefix + 'street ' + a + '/' + b
    let group = groups.get(name)
    if (!group) {
      group = { origin: [x, y, z], plots: [] }
      groups.set(name, group)
    }
    group.plots.push(hall)
  }
  for (const [name, { origin, plots }] of groups) {
    yard.order(
      name,
      (g) => {
        for (const hall of plots) {
          arrival(g, theme, hall, roads, origin)
          const next = halls[hall[10]]
          if (next) skywalk(g, theme, hall, next, origin)
        }
      },
      [...origin, 0],
    )
  }
}
