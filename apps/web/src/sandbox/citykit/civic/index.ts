import type { CityAsset } from '../asset.ts'
import { marketHall } from './marketHall.ts'
import { marketLift } from './marketLift.ts'
import { marketStair } from './marketStair.ts'
import { canteen } from './supper.ts'
import { drawingBench } from './drawingBench.ts'
import { reclaimCounter } from './reclaimCounter.ts'
import { concert } from './event.ts'
import { gardenExamples } from './gardens.ts'
import { edges } from './gardensEdge.ts'
import { verticalGardens } from './habitats.ts'
import { passengerKit } from './passengers.ts'
import { growing } from './plantRooms.ts'
import { publicExamples } from './plazas.ts'
import { reclaimed } from './rewild.ts'
import { stations } from './stations.ts'
import { streetExamples } from './streets.ts'
import { utilityStreet } from './streetServices.ts'
import { highLine } from './terraces.ts'
import { crossings } from './transfers.ts'
import { walks } from './walks.ts'
import { directions } from './wayfinding.ts'

export const civic: CityAsset[] = [
  ...streetExamples, ...gardenExamples, ...publicExamples,
  ...directions, ...concert, ...crossings, ...walks, ...growing,
  ...edges, ...passengerKit, ...verticalGardens, ...reclaimed,
  ...utilityStreet, ...highLine, ...stations, reclaimCounter, drawingBench, canteen, marketStair, marketLift, marketHall,
]
