import { recreation } from '../citykit/courtyards/recreation'
import { forecourt } from '../citykit/courtyards/walk'
import type { PortTheme } from '../berths/reserve'
import type { Works } from '../port/kit'
import { district, house, wall, install } from './commons/district'
import { street } from './commons/street'
import { elevation } from './commons/loggias'
import { roof } from './commons/roof'
import { garden } from './commons/garden'
import { approach } from '../citykit/courtyards/approach'

// Each level replaces the complete block, including the lanes shared by
// adjacent homes. The survey origin is the centre of the signed parcel.
export function commons(g: Works, theme: PortTheme, role: number, lod: number, edition = 0) {
  const d = district(g, theme, role, lod, edition)
  for (const [index, row] of d.plan.houses.entries()) {
    const b = house(d, row, index)
    for (let j = 0; j < b.outline.length; j++) {
      const e = wall(b, j)
      install(d, e.x, e.z, e.cos, e.sin, () => {
        street(e)
        elevation(e)
      })
    }
    roof(b)
  }
  for (const c of d.plan.courts) garden(d, c)
  approach(d)
  forecourt(d)
  recreation(d)
}
