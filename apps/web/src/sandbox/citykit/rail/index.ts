import type { CityAsset } from '../asset.ts'
import { inspection } from './inspection.ts'
import { skip } from './skip.ts'
import { points } from './points.ts'
import { buffer } from './stop.ts'
import { weigh } from './balance.ts'

export const rail: CityAsset[]=[inspection,skip,points,buffer,weigh]
