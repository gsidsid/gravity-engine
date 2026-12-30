import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { yoke } from './yoke'
import { crosshead } from './mastArm'
import { tower } from './mastTower'
import { zincChart } from './zincChart'
import { headChart } from './headChart'
import { works } from './mastShop'

// The six optical faces are always complete downward quads. The
// Expressway night switch turns the installed lenses into dark glass
// and withdraws their real sources from the atmosphere at dawn.
export function spanLight(g: Works, theme: PortTheme, lod: number, underpass: boolean) {
  const a=works(g,theme,lod,underpass)
  const first=g.g.pos.length/3,flat=g.g.flats.length
  tower(a)
  if(lod)zincChart(g,theme,true,first,flat)
  const arms=g.g.flats.length
  crosshead(a)
  const lamps=g.g.flats.length
  for(const s of [-1,1])for(let i=0;i<3;i++)yoke(a,s,i)
  headChart(g,theme,lod,arms,lamps)
}
