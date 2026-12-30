import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { shop, type Shop } from './servicesKit.ts'
import { cabinetLights } from './servicesHoods.ts'
import { sorting, weir, wharf } from './servicesRange.ts'
import { glycol, mailbox, pulper } from './servicesFrost.ts'
import { baler, dispatch, rotor } from './servicesCopper.ts'

export type Service={
  id:string
  category:'power'|'post'|'waste'
  width:number
  depth:number
  height:number
  build:(g:Works,fine:boolean)=>void
}
type Pattern=[string,Service['category'],number,number,number,(a:Shop)=>void]
const patterns:Record<PortTheme,Pattern[]>={
  alpine:[
    ['weir-transformer','power',3.38,1.68,2.49,weir],
    ['wharf-parcels','post',3.36,1.78,2.38,wharf],
    ['sorting-carts','waste',3.42,1.74,1.92,sorting],
  ],
  ice:[
    ['glycol-rectifier','power',2.48,1.68,3.38,glycol],
    ['roller-post','post',2.18,1.74,2.81,mailbox],
    ['fibre-pulper','waste',2.31,1.77,2.55,pulper],
  ],
  badlands:[
    ['rotary-converter','power',3.46,1.70,2.16,rotor],
    ['dispatch-rack','post',3.54,1.78,2.36,dispatch],
    ['scrap-baler','waste',3.54,1.76,2.68,baler],
  ],
}

// Footprint centred on X/Z, anchors at Y=0. All customer controls
// face +Z. Street furniture needs no dedicated draw material or lights.
export function services(theme:PortTheme):Service[] {
  return patterns[theme].map(([id,category,width,depth,height,make])=>({
    id,category,width,depth,height,
    build:(g,fine)=>{
      const begin=g.g.content().uv.length
      const a=shop(g,theme,id,fine)
      make(a)
      cabinetLights(a,id,begin)
    },
  }))
}
