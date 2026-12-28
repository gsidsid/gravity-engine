import type { Outline } from '../finishing/outline.ts'
import { compensate, iron, soot, tarmac } from '../finishing/outline.ts'
import { streetBed } from './streetBed.ts'
import { sapling } from './cultivars.ts'
import type { Plant } from './wood.ts'

export function promenadeTree(bed:Outline,variant:number,level:0|1|2){
  const p:Plant={bed,variant,level}
  streetBed(p)
  sapling(p)
}

// The distant draw is shared by all surveyed benches of this cultivar.
// The metre-space skeleton and its bench are the same as at arm's length.
export function shadeOutline(bed:Outline,variant:number){
  compensate(bed,[0,0,0],[1/4.57,1/4.636,1/1.84],()=>promenadeTree(bed,variant,0))
}

// Public rain gardens and nursery stock have different measured sizes,
// including square and linear beds. Spread the free crown across the
// surveyed footprint. Keep the soil, water inlet and guard separate.
export function gardenTree(bed:Outline){
  const {bar,pier,g}=bed
  pier(tarmac,0,0,-.011,.862,.107,.811,.082,.91,.863)
  bar(soot,0,.112,-.012,.843,.04,.77)
  for(const s of [-1,1]) {
    bar(iron,0,.105,.399*s-.011,.831,.052,.051)
    bar(bed.wood,s*.402,.121,-.012,.068,.039,.761)
  }
  bar(bed.p.frame,0,.071,.422,.414,.043,.041)
  const start=g.pos.length
  compensate(bed,[0,0,0],[1/3.76,1/4.636,1/1.84],()=>sapling({bed,level:0,variant:1,free:true}))
  for(let i=start;i<g.pos.length;i+=3)g.pos[i]+=.176
}
