import type { Site } from '../../urban/fronts/site'
import { service, telltale } from './skylinePrint'
import { iron, brass, hands, nickel, steel } from './supportsKit'
import { layout } from './traversePlan'
import {
  black, boot, carmine, copper, disconnect, enamel, eye, flex, grey,
  grit, ice, oxide, pale, print, rose, safety, scarlet, warm,
} from './skylineRig'
import { marquee } from './skylineStreet'

// Mid-bay mounting. The existing exit indicator has its own crossbeam at
// the other end. Keep the hot feed and vent housings on separate saddles.
export function sling(b:Site) {
  const {h,span,back,count,mode}=layout(b)
  const {id}=b
  const side=[1,-1,-1,1,-1,1,-1,-1,1,1,-1,1][id]
  const hanging=id===2||id===3||id===5||id===7||id===9||id===11
  const z=back+span*(id===2?2.019:id===9?1.574:Math.min(count-3.43,1.619))
  const cx=side*(id===2?.948:id===9?1.293:1.071)
  const width=id===2?2.359:id===9?1.853:mode==='dust'?1.652:2.068
  const depth=mode==='quiet'?.717:id===9?.674:.809
  const y=Math.max(4.235,Math.min(4.913,h-1.507))
  return {side,h,z,cx,y,width,depth,hanging,mode}
}

function rig(b:Site){
  const {t,box,fine}=b
  const {side,h,z,cx:x,y,width:w,depth:d,hanging,mode}=sling(b)
  const skin=mode==='dust'?oxide:mode==='quiet'?b.ice?steel:grit:b.dry?iron:grey
  const datum=h-.81
  const q=z-.314
  for(const k of hands){
    const u=k*2.714
    box(iron,u,h-.476,q,.231,.814,.293)
    box(black,u,datum,q,.507,.331,.421)
    if(fine) {
      box(steel,u,datum+.079,q,.552,.106,.447)
      t.beam(grey,[u,h-.242,z-.999],[u,datum,z-.332],.092,.081)
      t.beam(grey,[u,h-.213,z+.316],[u,datum,z-.309],.088,.076)
    }
  }
  // The cable-support pipe hangs lower than the feeder, with an
  // independent crooked branch into the switchgear. Both end behind
  // the run of bulkheads to leave a full view of the vent openings.
  t.pipe(skin,[-2.691,datum,q],[2.691,datum,q],.144,fine?10:7)
  box(grey,0,datum+.104,z-.122,5.151,.107,.192)
  const end=-side*2.127
  disconnect(b,end,datum,q)
  if(fine) {
    t.pipe(copper,[-2.536,datum+.094,z-.024],[2.54,datum+.094,z-.024],.052,7)
    for(const k of hands) {
      const u=k*2.311
      t.pipe(nickel,[u-.067,datum,q],[u+.067,datum,q],.168,8)
    }
    flex(b,[end,datum-.292,q],[-side*.362,datum,q],Math.min(.493,h-5),.035,boot)
    box(skin,-side*.367,datum,q,.156,.326,.331)
    safety(b,-side*1.855,datum-.097,q)
    if(b.id===2||b.id===9)telltale(b,side,datum-.513,q)
  }
  if(!hanging)return
  // A deep rectangular spine bears two thin removable sign panels. The
  // steel slides maintain their height when changing a tenant's print.
  const body=mode==='dust'?black:enamel
  const off=w*.287
  const face=side>0?warm:b.dry?warm:pale
  const accent=b.dry?ice:b.ice?warm:rose
  const top=y+.5*d
  const band=side*(w*.5+.103)+x
  box(body,x,y,q,w,d,.213)
  box(skin,x,y-d*.5,q,w+.126,.073,.227)
  box(iron,x,top,q,w+.118,.092,.261)
  for(const k of hands) {
    const u=x+k*off,a=Math.max(top+.042,datum+.032)
    box(black,u,(a+top)*.5,q,.079,a-top+.081,.095)
    box(steel,u,top+.044,q,.198,.124,.306)
    if(fine) {
      box(iron,u,datum,q,.14,.328,.332)
      t.pipe(brass,[u,top+.046,q-.179],[u,top+.046,q+.176],.036,6)
    }
    const f=q+k*.134
    box(black,x,y,q+k*.108,w-.074,d-.114,.031)
    if(b.id===2&&k<0)service(b,side,x,y,q)
    else print(b,true,side,[x,y,f],[0,0,k],w-.238,d-.253,'signature',face,accent)
  }
  box(skin,band,y,q,.241,d+.136,.307)
  box(carmine,band,y+.043,q,.257,.391,.376)
  if(fine){
    for(const k of hands)eye(b,[band,y+.081,q+k*.187],[0,0,k],.082)
    box(scarlet,band,y-.219,q,.221,.035,.321)
    flex(b,[side*2.587,datum,q+.104],[band,y+.172,q+.082],.158,.024)
  }
}

// Only these active streets have an occupied upper bay. The rest carry
// their original lower lifts, small entrances and night shutters.
export function skyline(b:Site) {
  if(!b.mid)return
  rig(b)
  marquee(b)
}
