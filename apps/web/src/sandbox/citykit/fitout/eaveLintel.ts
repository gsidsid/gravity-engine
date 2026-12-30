import type { Address } from '../../urban/stacks/frame'
import { Z } from '../../vessel/geometry'
import { station } from './ballastKit'
import { hands, steel } from './supportsKit'

// The medium mesh shares the door centres, outer jambs, display layout
// and shutter guides of stacks/street.shop. These flats are drawn first
// and remain visible while the shop's full fittings stream in.
export function eaveLintel(site:Address,x:number,z:number,w:number,service:boolean,bay:number){
  const {p,rock,ice,copper,eaves,index}=site
  const {fold,block}=station(site.g.g,[x,0,z],Z)
  const u=w*.5
  if(service){
    fold(eaves,0,w-.657,[[4.085,-.041],[4.113,.537],[5.164,.578],[5.298,-.041]],true)
    block(p.flank,0,w-2.074,4.33,4.713,.484,.73)
    for(const s of hands){
      const a=s*(u-1.048)
      block(p.frame,a,.652,.017,4.724,-.113,.517)
      block(p.trim,a,.443,.223,1.949,.486,.602)
    }
    return
  }
  const h=ice?.848:copper?.364:.637
  const sign=(index+bay)%2===0?1:-1
  const door=sign*(u-2.617),centre=-sign*1.736
  const run=w-4.415
  if(run<.94)return
  const finish=[p.trim,p.flank,site.accent,p.frame][(index+Math.abs(bay))%4]
  fold(rock,centre,run,[[.016,-.039],[.019,.371],[h-.078,.436],[h,-.032]],true)
  block(p.flank,centre,run+.19,h-.039,h+.17,-.033,.576)
  fold(eaves,0,w-.493,[[3.604,-.038],[3.638,.566],[4.706,.531],[4.724,-.029]],true)
  block(finish,0,w-.943,3.931,4.667,.512,.736)
  // Metallic drip return beneath the canopy. Do not impersonate
  // the close drawing's source or burn a light into the glass.
  fold(ice?steel:p.rib,0,w-1.323,[[3.547,.042],[3.58,1.196],[3.714,1.184],[3.804,.048]],true)
  for(const k of hands)block(p.flank,door+k*1.262,.215,.015,3.489,-.047,.311)
  block(p.frame,door,.156,.027,3.078,-.019,.181)
  block(finish,door,2.657,2.953,3.535,-.033,.456)
  const count=Math.ceil(run/(ice?2.339:3.297))
  for(let j=0;j<=count;j++)
    block(p.frame,centre+run*(j/count-.5),.199,h-.092,3.743,-.046,.348)
}
