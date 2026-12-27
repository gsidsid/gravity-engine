import type { PortTheme } from '../../berths/reserve'
import type { Piece } from '../fittings'
import { pavilions } from './pavilions'
import { additions } from './parcels'

type Group = Piece[]
export type Scene = [anchor: Group, companion: Group, finish: Group]

// The library also contains standalone tools, tableware, wall equipment
// and rail components. They require a compatible carrier or foundation.
// Form a small list of street uses once per climate, outside the ward loop.
export function districts(theme: PortTheme, entries: Map<string, Piece>) {
  additions(theme, entries)
  pavilions(theme, entries)
  const all = [...entries.values()]
  const stock = (re: RegExp) => all.filter((p) => re.test(p.id))
  const floor = all.filter((p) => p.floor)
  const kit = (re: RegExp) => floor.filter((p) => re.test(p.id))
  const shops = floor.filter((p) => p.shop && !p.stock && p.height > 1.74)
  const traders = (re: RegExp) => shops.filter((p) => re.test(p.id))
  const green = kit(
    /garden-(pollinator|reed-filter|junction-verge|wire-espalier|hydroponic|mist-harp|fracture-bed|parapet-seam|bracket-log|retaining-lifts|foundry-gale)/,
  )
  const nursery = kit(
    /garden-(seed|nursery|propagation|feed|pruning|stratification|compost|runoff|open-rill)/,
  )
  const grove = stock(/^shade bench/)
  const trees = kit(/garden-(stormwater|foundry-|vine-gate|nursery-rootball)/)
  const rest = kit(/concourse-bench|finch-perch|reading-bar|calyx-fountain/)
  const wet =
    theme === 'ice'
      ? kit(/storm-post|relief-locker|boot-scraper|umbrella|storm-wardrobe|thermal-reeds/)
      : theme === 'badlands'
        ? kit(/calyx-fountain|dew-still|scrubber-swap|mist-harp|flask-credit|reed-filter/)
        : kit(/orchard|seed-exchange|meadow|night-post|perch|vine-gate|espalier/)
  const calls = kit(
    /letters-box|kiosk-(key-depot|night-post|cell-carousel|index-drum)|medical-beacon|tactile-district-map|notice-drum|parcel-sling/,
  )
  const changes = kit(
    /rail-schedule|cycle-service|luggage-scale|kiosk-(take-number|porters-bench|relief-locker|key-depot)|street-furniture-shift-clock/,
  )
  const meals = traders(/flatbread|malt-window|grain-mill|wake-broth|brine-window|leaf-press/).concat(
    kit(/night-canteen/),
  )
  const repairs = traders(
    /service|gasket|lamp-|wire-|chain-|works|arc-|sole-|mender|shard|kiln|survey|chute|collimator/,
  )
  const merchants = shops.filter((p) => !repairs.includes(p) && !meals.includes(p))
  const benches = stock(/^cafe /)
  const counters = stock(/^counter /)
  const bins = stock(/^(litter bin|return bin|street-furniture-(glass-hoppers|ash-trap))$/)
  const street = kit(
    /tiffin-rail|mill-cart|letters-box|night-canteen|kiosk-(flask-credit|dew-still|storm-post)|glass-hoppers|calyx-fountain/,
  )
  const boxes = kit(
    /sling-crate|mill-sack|porters-trolley|courier-pannier|laundry-sling|water-holster|chart-quiver|lockout-kit|extension-line/,
  )
  const household = kit(
    /life-foundry-(washstand|vented-pantry|press-table|ledger-desk)|shop-foundry-(clog-rack|linen-bank|reclaim-case)/,
  )
  const bikes = kit(/foldbike|plover-trike|monowheel|cycle-staples|cycle-court|foldcycle-lift/)
  const repairsBay = kit(/truing-stand|tyre-patch-cart|rotor-lathe|hose-swager|cycle-service/)
  const transit = kit(/plover-trike|kneeling-pod|platform-tug|foldbike|monowheel|rope-tractor/)
  const trades = kit(
    /reclaim-counter|drawing-bench|night-canteen|kiosk-(tether-hire|shift-call|freight-tare|shift-wash|metered-oil|scrubber-swap|foundry-)/,
  )
  const utilities = kit(
    /power-festoon|stay-siphon|shore-rectifier|generator-set|cable-payout|bushing-cart|micro-transit-cut-rescue/,
  )
  const power = stock(/^transformer pair$/)
  const tools = kit(
    /construction-(impact|diamond|generator|cutting|sump|injection|conduit-bender|toe-jack|grout|floodlight|steering)/,
  )
  const construction = kit(
    /construction-(foundry|laminate|twin-drum|scissor|facade|trench|rubble|spreader)/,
  )
  const civic = kit(
    /waiting-pavilion|performance-forum|astronomical-court|switch-court|sky-archive|public-foundry-tide-stairs|ALLOCATION WALK|OVERLOOK|cycle-court|propagation-yard/,
  )
  const laundries = stock(/pavilion (BATHS|STEAM PRESS)/)
  const hot = stock(/pavilion (BROTH|STEAM PRESS)/)
  const outlets = stock(/pavilion (CHARGE|BATHS)/)
  const service = stock(/pavilion (TOOL HIRE|CHARGE)/)
  const freight = stock(/pavilion (FLEET WASH|TOOL HIRE)/)
  const terminals = kit(/tinwing-rail-cabin/).concat(outlets)
  const corners: Scene[] = [
    [laundries, household, wet],
    [hot, benches, bins],
    [outlets, changes.concat(kit(/lookout-viewer/)), bikes],
    [service, repairsBay, boxes],
  ]
  const music = kit(
    /keyboard-rehearsal|mixing-desk|locking-amplifier|microphone|speaker-tower|aimable-spotlight|monitor-pair/,
  )
  const scenes: Scene[][] = [
    [
      [grove, rest, green],
      [green, calls, wet],
      [wet, grove, rest],
      [merchants, household, boxes],
      [bikes, repairsBay, bins],
      [meals, benches, street],
      [calls, rest, bins],
      [trees, nursery, grove],
    ],
    [
      [meals, benches, bins],
      [merchants, counters, street],
      [meals, benches, grove],
      [trades, boxes, counters],
      [merchants, wet, calls],
      [repairs, counters, boxes],
      [grove, rest, bins],
      [bikes, repairsBay, green],
    ],
    [
      [changes, rest, calls],
      [bikes, repairsBay, bins],
      [trades, counters, boxes],
      [grove, wet, rest],
      [meals, benches, street],
      [transit, changes, calls],
      [merchants, household, wet],
      [calls, rest, bins],
    ],
    [
      [power, utilities, tools],
      [repairs, counters, boxes],
      [construction, tools, utilities],
      [meals, benches, street],
      [trades, tools, bins],
      [bikes, repairsBay, boxes],
      [transit, utilities, calls],
      [wet, grove, rest],
    ],
  ]
  const courts: Scene[][] = [
    [
      [trees, nursery, rest],
      [laundries, household, rest],
      [civic, green, grove],
      [merchants, household, boxes],
      [meals, benches, street],
    ],
    [
      [meals, benches, street],
      [merchants, counters, wet],
      [civic, music, rest],
      [hot, benches, bins],
      [repairs, boxes, tools],
    ],
    [
      [civic, wet, music],
      [terminals, changes, bikes],
      [transit, bikes, repairsBay],
      [merchants, changes, rest],
      [meals, benches, bins],
    ],
    [
      [construction, tools, boxes],
      [freight, tools, boxes],
      [utilities, power, tools],
      [repairs, transit, boxes],
      [trades, counters, bins],
    ],
  ]
  return {
    dependent: new Set([...benches, ...counters, ...tools, ...boxes, ...music, ...household]),
    scenes,
    courts,
    corners,
    bins,
    utility: power,
    small: [rest, calls, street, changes],
    trees,
    grove,
  }
}
