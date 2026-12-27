import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import type { V } from '../../vessel/geometry'
import { shell } from './metroBody'
import { gear } from './metroGear'
import { roof } from './metroRoof'
import { drawing } from './metroStock'
import { cab, truck } from './servicePath'

// The stock shop, coupler and platform drawings all run along X. The
// vehicle material traces passenger interiors in the local Z/Y plane,
// with X providing the side of the carriage. Turn just the stored body
// a quarter turn on upload. Its instance transform restores the original
// gauge and heading without rotating or scaling the room projection.
export function railStock(g:Works,theme:PortTheme,level:0|1|2,model:number) {
  const first=g.g.pos.length, rings=g.g.rounds.length, faces=g.faces.length, lamps=g.lamps.length
  const m=drawing(g,theme,level,model===cab)
  if(model===truck) {
    gear(m,'bogie')
    return
  }
  gear(m,'body')
  shell(m)
  roof(m)
  for (const data of [g.g.pos,g.g.norm]) {
    for(let j=first;j<data.length;j+=3) {
      const x=data[j]
      data[j]=-data[j+2]
      data[j+2]=x
    }
  }
  const turn=([x,y,z]:V):V=>[-z,y,x]
  for (let i=rings;i<g.g.rounds.length;i++) g.g.rounds[i].at=turn(g.g.rounds[i].at)
  for(let i=faces;i<g.faces.length;i++) {
    const face=g.faces[i]
    face.p=face.p.map(turn)
    face.normal=turn(face.normal)
  }
  for(let i=lamps;i<g.lamps.length;i++) g.lamps[i].at=turn(g.lamps[i].at)
}
