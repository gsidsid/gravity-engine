import type { CityAsset } from '../asset.ts'
import { lift } from './lift.ts'
import { truing } from './truing.ts'
import { air } from './air.ts'
import { lathe } from './lathe.ts'
import { swage } from './swage.ts'

export const workshop: CityAsset[] = [lift, truing, air, lathe, swage]
