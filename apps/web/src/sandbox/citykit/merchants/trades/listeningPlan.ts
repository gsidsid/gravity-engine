import type { Shop } from './plan'

// Measurements from the public side jamb. Keep the two spools in one
// uninterrupted pane, including on the short two-bay Galvanic lease.
export function listeningPlan(p:Shop){
  const h=p.hand
  const w=p.right-p.left,a=h>0?p.left:p.right
  const bay=w/p.bays.length
  const at=(distance:number)=>a+distance*h
  const near=at(bay*.5),far=at(w-bay*.5)
  const throwToTape=Math.min(2.334,Math.max(1.89,bay*.5+.358))
  const tape=at(w-throwToTape)
  const deck=2*Math.min(1.392,throwToTape-.987)
  const library=w-throwToTape-deck*.5-1.101
  const sleeves=at(.996+library*.5)
  const sample=at(Math.min(bay*.5,1.862))
  const bench=Math.min(bay-.29,3.471)
  return {w,h,bay,near,far,at,tape,deck,library,sleeves,sample,bench}
}
