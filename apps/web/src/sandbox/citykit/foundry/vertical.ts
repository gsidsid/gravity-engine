import type { CityAsset } from '../asset.ts'
import { ballast } from './vertical/ballast.ts'
import { guide } from './vertical/guide.ts'

/** Passenger links between adjoining elevations of a residential block. */
export const vertical: CityAsset[] = [ballast, guide]
