import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { PortTheme } from '../../berths/reserve'
import type { Eye } from '../../metropolis/intercity'
import type { Works } from '../../port/kit'
import type { Streets } from '../batches'
import { admiralty } from '../admiralty'
import { royalApron } from './apron'
import { harbours } from '../../citykit/harbours/index'
import { union } from '../../citykit/harbours/plan'
import { commandYard } from '../../citykit/fabric/command'
import { undercity } from './undercity'
import { transfer,span } from './transfer'
import { foundation, supports } from './foundry'
import { wing } from './wing'
import { guideLights } from './optics'
import type { Gate } from './survey'
import foundations from './foundations.json' with { type: 'json' }

type Level = 0 | 1 | 2
type Drawing = (g: Works, theme: PortTheme, lod: Level) => void

/** The terminal is a single operation, but independent jobs stream its
 * concourses, tower and underside. Flying under the plate never orders
 * every model in the headquarters at full interior resolution. */
export function command(root: TransformNode, site: Gate, theme: PortTheme, streets: Streets) {
  const [x, z, y, rise, c, s] = site
  const { feet, wings } = foundations[theme]
  const guides = guideLights(root, site)
  const jobs: ((eye: Eye) => void)[] = []
  function part(
    label: string, a: number, b: number, floor: number, u: number, v: number, lo: number, hi: number, make: Drawing, fx=0, fz=0
  ) {
    const wx=x+c*a+s*b, wz=z-s*a+c*b
    const base=y+floor
    const cx=wx+c*fx+s*fz, cz=wz-s*fx+c*fz
    const key='Terminal '+label
    const distant=streets.part(key,g=>{
      make(g,theme,0)
      guides.record(g.lamps,a,b,floor,make===royalApron)
    })
    const radius=Math.hypot(u,v,(hi-lo)*.5)
    const get=(level:Level)=>streets.part(key+'/'+level,g=>make(g,theme,level),level===2)
    jobs.push((eye)=>{
      if(!streets.visible(cx,base+(hi+lo)*.5,cz,radius))return
      const dx=eye.x-cx,dz=eye.z-cz,dy=eye.y-base
      const d=Math.hypot(Math.max(0,Math.abs(dx*c-dz*s)-u),Math.max(0,Math.abs(dx*s+dz*c)-v),Math.max(0,dy-hi,lo-dy))
      if(d>49000)return
      let model=distant
      if(d<4750){
        const medium=get(1)
        if(streets.request(medium,d*.6-320))model=medium
        if(d<378){
          const full=get(2)
          if(streets.request(full,d-133))model=full
        }
      }
      streets.stand(model,wx,base,wz,c,s)
    })
  }
  part('command',0,0,0,336,160,0,930,admiralty)
  part('apron',0,0,0,336,538,-48,28,royalApron)
  part('spine',0,0,0,986,538,-174,0,(g,site,lod)=>foundation(commandYard(g,site,lod),wings))
  part('bearings',0,0,0,935,508,-rise,-80,(g,site,lod)=>supports(commandYard(g,site,lod),feet,rise))
  for(const [a,b,u,v,h,top] of wings) {
    part(a>0?'exchange':'freight',a,b,h,u,v,0,top,(g,site,lod)=>wing(g,site,a>0?1:-1,lod))
  }
  // The commissioned drawings share the passenger datum. Cull and
  // request fine geometry at the actual mouth, including outlying docks.
  for(const piece of harbours(theme)){
    const [a,b,u,v,lo,hi]=union(piece.solid)
    part('harbour '+piece.name,0,0,0,u,v,lo,hi,
      (g,site,lod)=>piece.draw(commandYard(g,site,lod)),a,b)
  }
  undercity(theme).forEach((row,i)=>{
    const {x,z,u,v,low,high}=span(row)
    part('transfer '+i,0,0,0,u,v,low,high,(g,site,lod)=>transfer(g,site,lod,row,i),x,z)
  })
  return {
    draw(eye: Eye) {
      for(const job of jobs)job(eye)
    },
    lights:guides.mount
  }
}
