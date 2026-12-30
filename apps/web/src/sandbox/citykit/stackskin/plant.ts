import type { Block } from '../../urban/stacks/frame'
import { discharge } from '../../urban/stacks/discharge'
import { headlight, leeward } from '../../urban/stacks/intakes'
import { type Point, type Workshop, workshop, sides, seal, soot, steel, bronze } from './workshop.ts'

type Lot = [left: number, right: number, rear: number, front: number]

// Downstream of the roof opening each climate needs different treatment.
// Keep all moving parts inside the outer edges of the transfer plenum.
function treatment(r: Workshop, x: number, z: number, w: number, depth: number, y: number, h: number, bay: number) {
  const { block, cast, site, p, ice, copper, lod, fine, alloy, jacket, ink }=r
  const tall=h-y
  const left=x-w*.382, right=x+w*.382
  if (ice) {
    // An insulated pair of thermal accumulators. Split off an access slot
    // between the jackets and hide the recirculation pipe behind the curb.
    const length=w*.343, d=depth*.701
    for(const sign of sides){
      const q=x+sign*w*.215
      const top=y+tall*(sign===site.hand?.646:.459)
      cast(jacket,q,z,length,d,y-.047,top,.172,.067)
      if(!lod)continue
      block(p.frame,q,z+d*.499,length*.78,.145,y+.094,top-.081)
      block(ink,q,z,length*.396,d*1.041,top-.19,top+.04)
      if(fine)for(const s of sides)
        block(steel,q+s*length*.342,z+d*.511,.11,.17,y+.047,top-.052)
    }
    if(lod)block(p.flank,x,z,w*.206,d*.561,y+.066,y+tall*.284)
  } else if (copper) {
    // Dust settling sill and parallel return paths with no exposed intake
    // facing the prevailing wind. The removable baffles sit in the sill.
    const d=depth*.689, top=y+tall*.386
    cast(soot,x,z,w*.836,d,y-.065,top,.196,.059)
    if(!lod)return
    for(const sign of sides)
      block(sign<0 ? p.rib : site.style.rail,x,z+sign*d*.37,w*.776,d*.193,top-.034,top+tall*.222)
    if (fine) {
      for(let i=0;i<4;i++){
        const q=left+(right-left)*(i+.5)/4
        block(alloy,q,z,.114,d*.801,top-.019,top+tall*.244)
      }
    }
  } else {
    // The rain strainer discharges into a transverse sump. The clean-out
    // head alternates to meet the same walk on adjacent modules.
    const hand = (bay+site.index)%2===0 ? 1 : -1
    const top=y+tall*.271
    const d=depth*.628
    block(seal,x,z,w*.816,d,y-.039,top)
    if(!lod)return
    cast(site.accent,x+hand*w*.31,z,w*.19,d*1.196,y-.078,top+tall*.264,.13,.046)
    block(bronze,x-hand*w*.09,z,w*.683,d*.22,top-.047,top+.101)
    if(fine)for(const sign of sides)
      block(alloy,x,z+sign*d*.426,w*.773,d*.086,top-.041,top+.172)
  }
}

// The optical survey registers the centres of the original drive lands.
// Keep their module pitch and fore/aft offsets at every level of detail.
// Only the empty space above the horizontal plenum is allocated here.
export function plant(b: Block, [x,X,z,Z]: Lot, h: number) {
  const { head, site, crown }=b
  const { lod, copper, ice, hand, p, fine }=site
  const turn=Z-z > X-x
  const depth=turn ? X-x : Z-z, width=turn ? Z-z : X-x
  const n=Math.min(copper ? 3 : 2,Math.max(1,Math.floor(width/(ice ? 23.173 : 16.223))))
  const run=width/n
  const pitch=Math.min(depth*(crown ? .677 : .57),ice ? 13.736 : 9.521)
  const lane=depth-pitch
  const start=lane*(hand===1 ? .081 : .751)
  const at:Point = turn ? (u,y,v)=>[x+v,head+y,z+u] : (u,y,v)=>[x+u,head+y,z+v]
  const r=workshop(site,at)
  const store=ice || b.garden
  const l=store ? .134 : copper ? .089 : .221
  const end=store ? .49 : copper ? .709 : .587
  const rear=start+l*pitch-.106
  const front=start+end*pitch+.106
  const sill=h*(ice ? .526 : copper ? .402 : .444)
  for(let i=0;i<n;i++){
    const q=(i+.505)*run, span=.884*run
    const w=span-2*Math.min(.952,run*.109)
    r.cast(b.work ? p.frame : site.cheek,q,start+pitch*.5,span,pitch,-.074,sill,.216,.066)
    headlight(r,q,(rear+front)*.5,w,front-rear,sill,h,i)
    const free=pitch+start-front
    if(free>1.085 && h>1.82 && w>4.5)
      treatment(r,q,front+free*.527,w,free,sill,h,i)
    if(!lod)continue
    leeward(r,q,front,w,sill,h)
    // A flush wear band protects the delivery side of each service bay.
    r.block(site.style.rail,q,start+pitch-.011,span-.592,.167,sill-.295,sill-.12)
    if(fine){
      const edge=span*.5-.487
      for(const sign of sides) {
        r.block(p.frame,q+sign*edge,start+pitch-.037,.416,.261,.037,sill-.067)
        r.block(r.alloy,q+sign*edge,start+pitch+.061,.246,.103,sill*.19,sill*.656)
      }
    }
  }
  if(!lod || lane<4.124)return
  const rack=hand===1 ? pitch+lane*.56 : lane*.36
  discharge(b,at,n,run,rack,start+pitch*.5,h)
}
