import type { CityAsset } from '../asset.ts'
import { handcart } from './cart.ts'
import { nightMeal } from './supper.ts'
import { dryRack } from './domestic.ts'
import { carousel } from './carousel.ts'
import { refill } from './service.ts'
import { post } from './dispatch.ts'
import { kiln } from './kiln.ts'
import { relay } from './relay.ts'
import { press } from './press.ts'
import { carry } from './carry.ts'
import { canteens } from './canteens.ts'
import { personal } from './personal.ts'
import { queues } from './queues.ts'
import { intake } from './intake.ts'
import { freight } from './freight.ts'
import { toll } from './toll.ts'
import { district } from './district.ts'
import { utility } from './utility.ts'
import { mills } from './mills.ts'
import { provisions } from './provisions.ts'
import { alterations } from './alterations.ts'
import { receivers } from './receivers.ts'
import { armatures } from './armatures.ts'
import { precision } from './precision.ts'
import { ceramics } from './ceramics.ts'
import { brokers } from './brokers.ts'

export const market: CityAsset[] = [
  handcart, nightMeal, dryRack,
  carousel, refill, post,
  kiln, relay, press,
  ...carry,
  ...canteens,
  ...personal,
  ...queues,
  ...intake,
  ...freight,
  ...toll,
  ...district,
  ...utility,
  ...mills,
  ...provisions,
  ...alterations,
  ...receivers,
  ...armatures,
  ...precision,
  ...ceramics,
  ...brokers,
]
