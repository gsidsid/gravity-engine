import { metal } from '../../port/metalwork'
import { stock } from '../terminal/profiles'

export const avenue = {
  alpine: {
    ...stock.alpine,
    road: metal.grit(0x5c6160),
    walk: metal.grit(0xa39f92),
    verge: metal.grit(0x697152),
    paint: metal.grit(0xe4dec7),
  },
  ice: {
    ...stock.ice,
    road: metal.grit(0x535d66),
    walk: metal.grit(0x91999c),
    verge: metal.grit(0xbbc4c8),
    paint: metal.grit(0xe9b768),
  },
  badlands: {
    ...stock.badlands,
    road: metal.grit(0x605850),
    walk: metal.grit(0xa58e79),
    verge: metal.grit(0xa27558),
    paint: metal.grit(0xe3bd73),
  },
}
export type Palette = typeof avenue.alpine
