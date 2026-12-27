import { metal } from '../../port/metalwork'
import type { Coating } from '../../vessel/geometry'
import type { PortTheme } from '../../berths/reserve'

type Entry = 'court' | 'walk' | 'hoist' | 'lobby'
type Course = [rock: Coating, cheek: Coating, chalk: Coating, accent: Coating]
const { ceramic, carbon, enamel, grit, satin, amber } = metal

// Read the civic ceramics, rough housing, workshop fretting strips and
// thin metal office jackets at the scale of whole bays. Salt, abrasive
// grit and repeated rain each call for different facing materials.
const stock: Record<PortTheme, Record<Entry, Course>> = {
  alpine: {
    walk:  [grit(0xa39e89), enamel(0x576758), ceramic(0xd2c4aa), enamel(0x416452)],
    court: [ceramic(0xc4c5b5), grit(0x85897d), ceramic(0xe1daca), enamel(0x36635d)],
    hoist: [grit(0x656b63), carbon(0x374246), satin(0x979e94), amber(0xa8703e)],
    lobby: [enamel(0x546866), satin(0x859394), ceramic(0xb9c6c5), enamel(0x315357)],
  },
  ice: {
    walk:  [grit(0xb7bfbd), ceramic(0x838f99), ceramic(0xd4d4cf), enamel(0xa35b39)],
    court: [ceramic(0xc6ced1), enamel(0x637888), ceramic(0xdadbd4), enamel(0x3c6679)],
    hoist: [enamel(0x465b66), carbon(0x313b40), satin(0x9fa9ae), amber(0xb66c33)],
    lobby: [satin(0x838d95), enamel(0x384852), ceramic(0xc3c6c7), enamel(0x4d6679)],
  },
  badlands: {
    walk:  [grit(0x976f54), ceramic(0xbf9267), grit(0xc8ac86), enamel(0x7d4839)],
    court: [ceramic(0xb4a18a), grit(0x826653), ceramic(0xc8b394), enamel(0x74544a)],
    hoist: [grit(0x665148), carbon(0x403b39), satin(0x947a60), amber(0xa65d32)],
    lobby: [enamel(0x774f40), satin(0x958771), ceramic(0xbfa384), enamel(0x523832)],
  },
}

// Each opening sits between a pair of unequal jambs. Pairs on a walk
// leave one wide service chase for two apartments. Deep workshop piers
// carry vertical freight runs. Keep the glass centred on the office core.
export function courses(theme: PortTheme, entry: Entry) {
  const [rock, cheek, chalk, accent] = stock[theme][entry]
  const pair = entry === 'walk' ? .242 : entry === 'hoist' ? -.185 : entry === 'court' ? .118 : 0
  const arris = entry === 'court' ? .174 : entry === 'hoist' ? .133 : entry === 'walk' ? .09 : .064
  return { rock, cheek, chalk, accent, pair, arris }
}
export type Courses = ReturnType<typeof courses>
