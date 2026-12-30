import { station } from '../fabric/local.ts'
import { explorer } from '../products/explorers.ts'
import { lounge } from './lounge.ts'
import { instrument } from './instrument.ts'
import type { Drawing } from './stock.ts'
import { soundings } from './soundings.ts'
import { paving, level, dais, layout } from './paving.ts'
import { exposure, luminaires } from './lights.ts'

export function installation(d:Drawing){
  const {g,t,h,theme,lod}=d
  const {bay,instrumentZ,loungeZ}=layout(d)
  g.heatedFloor(()=>{
    let first=t.pos.length/3
    paving(d)
    exposure(d,first,'floor')
    first=t.pos.length/3
    luminaires(d)
    exposure(d,first,'structure')
    first=t.pos.length/3
    station(g,0,h.floor+dais,0,h.turn,()=>{
      explorer(g,theme,h.id,lod)
      if(d.pg)soundings(d)
    })
    exposure(d,first,'article')
    first=t.pos.length/3
    station(g,bay,h.floor+level,loungeZ,0,()=>lounge(g,theme,h.id,lod))
    exposure(d,first,'lounge')
    first=t.pos.length/3
    station(g,-bay,h.floor+level,instrumentZ,0,()=>instrument(g,theme,h.id,lod))
    exposure(d,first,'cutaway')
  })
}
