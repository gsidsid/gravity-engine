import type { CityAsset } from '../asset.ts'
import { spans } from './spans.ts'
import { plant } from './plant.ts'
import { rigs } from './rigs.ts'
import { manifolds } from './manifolds.ts'
import { road } from './yard/road.ts'
import { mix } from './yard/mix.ts'
import { radioRoof } from './roofs/radio.ts'
import { gridRoof } from './roofs/grid.ts'
import { service } from './overhead/service.ts'
import { air } from './overhead/air.ts'
import { safety } from './overhead/safety.ts'
import { material } from './overhead/material.ts'
import { site } from './yard/site.ts'
import { ventilation } from './roofs/vent.ts'
import { handling } from './yard/handling.ts'
import { water } from './roofs/water.ts'
import { trench } from './yard/trench.ts'
import { lifting } from './yard/lifting.ts'
import { drainage } from './roofs/drainage.ts'
import { access } from './roofs/access.ts'

export const infrastructure: CityAsset[] = [
  ...spans, ...plant, ...rigs,
  ...manifolds,
  ...road,
  ...mix,
  ...radioRoof,
  ...gridRoof,
  ...service,
  ...air,
  ...safety,
  ...material,
  ...site,
  ...ventilation,
  ...handling,
  ...water,
  ...trench,
  ...lifting,
  ...drainage,
  ...access,
]
