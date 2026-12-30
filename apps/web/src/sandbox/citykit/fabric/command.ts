import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type Yard, yard } from '../../urban/admiralty/works'
import { buildingWorks } from './surfaces.ts'

/** Structural coatings. Keep bay markings and colour-coded apron lamps
 * separate from the weathered steel on the terminal itself. */
export function commandYard(w:Works, theme:PortTheme, lod:number, displayGlass=false): Yard {
  // A raw glass panel on a vehicle, rail or elevated bridge is a windscreen.
  // Occupied port rooms use surveyed sheets. Only street buildings with
  // uncharted architectural windows request the extra display treatment.
  const d = yard(buildingWorks(w,theme,displayGlass),theme,lod)
  if (d.dry) {
    // Copper district. Rammed basalt piers, nickel drip edges and
    // manganese conversion coat. Oxide enamel is the replaceable skin.
    d.hull = metal.enamel(0x6b473a)
    d.spine = metal.grit(0x57534f)
    d.lip = metal.satin(0x81776b)
    d.alum = metal.grit(0x968571)
    d.service = metal.carbon(0x39393b)
    d.feature = metal.amber(0xb2793b)
    d.dim = metal.optic(0x986949)
    d.sheen = metal.glass(0x30444d)
  } else if (d.ice) {
    d.hull = metal.ceramic(0x9aa5ae)
    d.spine = metal.grit(0x616b73)
    d.service = metal.enamel(0x394750)
    d.lip = metal.satin(0x697680)
    d.alum = metal.ceramic(0xb4b6af)
    d.feature = metal.amber(0xab6037)
    d.sheen = metal.glass(0x374854)
  } else {
    d.hull = metal.grit(0x909690)
    d.alum = metal.ceramic(0xb6b9ad)
    d.spine = metal.enamel(0x475454)
    d.service = metal.enamel(0x324640)
    d.lip = metal.satin(0x788683)
    d.feature = metal.enamel(0x31645e)
    d.sheen = metal.glass(0x32474c)
  }
  return d
}

// Airside procedures belong to the port authority. An ordinary street
// or a metro that happens to serve the port retains its local standard.
export function flightYard(w:Works, theme:PortTheme, lod:number): Yard {
  const d = commandYard(w,theme,lod)
  d.standard = 'flight'
  return d
}
