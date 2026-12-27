import { grand } from './grand'
import { homeowners } from './commons'
import { factory } from './factory'
import { domestic } from './domestic'
import { civic } from './civic-roofs'
import { type House } from '../commons/district'
import { landing, section, type Section } from './sections'
import { loom, vault, water } from './light'
import { extraction, kitchen, thermal } from './plant'
import { lantern, orchard } from './garden'

// One entry per wing on the signed parcel drawings. A dash on the
// drawing (null) is either an upper storey or an occupied skybridge.
// The use follows the tenant even when the whole block turns.
const programs: readonly (readonly (((s: Section) => void) | null)[])[] = [
  // Willow Mews. Open allotments and a rain-collection gallery.
  [orchard, null, null, water, vault, null],
  // Lantern Steps. Retail ventilation, pitched studios, dining and reading rooms.
  [extraction, loom, null, lantern, null, kitchen, orchard],
  // Rill House. Two asymmetric collectors flank the indoor growing hall.
  [null, water, vault, null, kitchen, null, thermal],
  // Spinners. Textile floors, library, market kitchen and covered court.
  [loom, lantern, orchard, null, vault, extraction, null],
  // Alder Terrace. Garden, communal greenhouse and the roastery.
  [water, null, orchard, null, vault, null, kitchen],
  // Hearthside. Bathhouse and boiler, creche, sun terrace and evening hall.
  [vault, null, thermal, orchard, lantern, water, null],
  // Watermill. Machinery houses and drinking-water recovery on the east wing.
  [thermal, null, null, lantern, water, extraction, null],
  // Bell Foundry. North light, ventilation, planting and the music room.
  [extraction, null, loom, orchard, lantern, null, kitchen],
]

const workshop = { orchard, lantern, vault, loom, water, thermal, kitchen, extraction }

export function skyline(b: House, w: number, r: number) {
  const roofs = b.d.plan.roofs,
    use = roofs?.[b.index]
  const build = roofs ? (use ? workshop[use] : null) : programs[b.d.role][b.index]
  if (!build) return
  const s = section(b, w, r)
  build(s)
  landing(s)
  if (b.d.edition === 0) return homeowners(b, w, r)
  if (b.d.role > 5) return grand(s)
  if (b.d.edition === 1) domestic(b, w, r)
  if (b.d.edition === 2) factory(b, w, r)
  if (b.d.edition === 3) civic(b, w, r)
}
