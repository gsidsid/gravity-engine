import type { CityAsset } from '../asset.ts'
import { tractor } from './tractor.ts'
import { brake } from './brake.ts'
import { apron } from './apron.ts'
import { punt } from './punt.ts'
import { mono } from './mono.ts'
import { exchange } from './exchange.ts'

import { gallery } from './gallery.ts'
import { rescue } from './rescue.ts'
import { shore } from './shore.ts'
import { tug } from './tug.ts'
export const mobility: CityAsset[] = [exchange, mono, punt, apron, tractor, brake, gallery, rescue, shore, tug]
