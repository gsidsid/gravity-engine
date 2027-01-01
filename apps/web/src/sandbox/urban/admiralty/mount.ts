import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { PortTheme } from '../../berths/reserve'
import type { Eye } from '../../metropolis/intercity'
import type { Streets } from '../batches'
import type { Lamp } from '../../port/kit'
import { grain } from '../../view/detail'
import { terminalLibrary } from '../../../raysynapse/terminal.ts'
import { union } from '../../citykit/harbours/plan'
import { undercity } from './undercity'
import { span } from './transfer'
import { drawSection, harbourLots, type Section } from './drawing'
import { terminalLevel, type TerminalLevel } from './detail'
import { guideLights } from './optics'
import type { Gate } from './survey'
import foundations from './foundations.json' with { type: 'json' }

/** The terminal is a single operation, but independent jobs stream its
 * concourses, tower and underside. Flying under the plate never orders
 * every model in the headquarters at full interior resolution. */
export function command(root: TransformNode, site: Gate, theme: PortTheme, streets: Streets) {
  const [x, z, y, rise, c, s] = site
  const { wings } = foundations[theme]
  const guides = guideLights(root, site)
  const library = terminalLibrary(root, theme)
  const jobs: ((eye: Eye) => void)[] = []
  function part(
    section: Section, a: number, b: number, floor: number, u: number, v: number, lo: number, hi: number, fx=0, fz=0
  ) {
    const wx=x+c*a+s*b, wz=z-s*a+c*b
    const base=y+floor
    const cx=wx+c*fx+s*fz, cz=wz-s*fx+c*fz
    const name=typeof section==='number'?'transfer '+section:
      typeof section==='object'?'harbour '+section.harbour:section
    const key='Terminal '+name
    const record=(lamps:Lamp[])=>guides.record(lamps,a,b,floor,section==='apron')
    const distant=streets.part(key,function* (g){
      yield* drawSection(g,{section,theme,level:0,rise})
      record(g.lamps)
    })
    distant.approach=library?.(name)
    if(section==='command'||section==='apron'){
      distant.early={section,theme}
      distant.record=record
    }
    const radius=Math.hypot(u,v,(hi-lo)*.5)
    const get=(level:TerminalLevel)=>{
      const drawing={section,theme,level,rise}
      const model=streets.part(key+'/'+level,g=>drawSection(g,drawing),level===2)
      model.drawing??=drawing
      return model
    }
    let level: TerminalLevel = 0
    const distance=(eye:Eye)=>{
      const dx=eye.x-cx,dz=eye.z-cz,dy=eye.y-base
      return Math.hypot(Math.max(0,Math.abs(dx*c-dz*s)-u),Math.max(0,Math.abs(dx*s+dz*c)-v),Math.max(0,dy-hi,lo-dy))
    }
    jobs.push((eye)=>{
      if(!streets.visible(cx,base+(hi+lo)*.5,cz,radius))return
      const d=distance(eye)
      if(d>49000){level=0;return}
      const next=terminalLevel(d,grain(),level)
      level=0
      let model=distant
      if(next){
        const medium=get(1)
        if(streets.request(medium,d*.6-320)){
          model=medium
          level=1
        }
        if(next===2){
          const full=get(2)
          if(streets.request(full,d-133)){
            model=full
            level=2
          }
        }
      }else if(streets.terminalEye&&terminalLevel(distance(streets.terminalEye),grain(),0)){
        const drawing={section,theme,level:1 as const,rise}
        streets.reserveTerminal(key+'/1',drawing,g=>drawSection(g,drawing),d)
      }
      streets.stand(model,wx,base,wz,c,s)
    })
  }
  part('command',0,0,0,336,160,0,930)
  part('apron',0,0,0,336,538,-48,28)
  part('spine',0,0,0,986,538,-174,0)
  part('bearings',0,0,0,935,508,-rise,-80)
  for(const [a,b,u,v,h,top] of wings) {
    part(a>0?'exchange':'freight',a,b,h,u,v,0,top)
  }
  // The commissioned drawings share the passenger datum. Cull and
  // request fine geometry at the actual mouth, including outlying docks.
  for(const piece of harbourLots(theme)){
    const [a,b,u,v,lo,hi]=union(piece.solid)
    part({harbour:piece.name},0,0,0,u,v,lo,hi,a,b)
  }
  undercity(theme).forEach((row,i)=>{
    const {x,z,u,v,low,high}=span(row)
    part(i,0,0,0,u,v,low,high,x,z)
  })
  return {
    draw(eye: Eye) {
      for(const job of jobs)job(eye)
    },
    lights:guides.mount
  }
}
