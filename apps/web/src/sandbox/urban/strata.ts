import { arenaAir } from '../citykit/fitout/arenaAir'
import type { PortTheme } from '../berths/reserve'
import type { Works } from '../port/kit'
import { drawing } from './strata/station'
import { districts } from './strata/city'
import { concourse } from './strata/concourse'
import { arenaBlade } from '../citykit/fitout/skylineRise'
import { sponsorRibbon } from '../citykit/fitout/sponsorRibbon'
import { arenaCradle } from '../citykit/fitout/arenaCradle'

// Draw a whole building in one batch. A change of detail replaces the
// fabrication drawing and leaves all the primary bearing lines in place.
export function stratum(g: Works, theme: PortTheme, id: number, lod: number) {
  const b = drawing(g, theme, id, lod)
  concourse(b)
  districts[id](b)
  if (id === 4 && b.fine && theme === 'alpine') arenaCradle(b)
  if(id===4&&lod){
    arenaBlade(b)
    if(theme==='alpine'){
      sponsorRibbon(b)
      arenaAir(b)
    }
  }
}
