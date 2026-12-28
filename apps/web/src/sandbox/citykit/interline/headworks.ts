import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import { type Yard, ink, rib } from '../../urban/admiralty/works'
import { commandYard } from '../fabric/command'
import { returnWall } from '../harbours/reveal'
import { arrow } from '../transfers/approachMarks'
import { jade } from '../transfers/finishes'
import { type Bay, bayFrame, alloy, glow, guide, liftX } from './bayframe'
import { bayRoad } from './bayroad'
import { ash, boot, hands, ochre, steel, tar, tie } from './section'
import { cliffLift } from './headworksRange'
import { snowLift } from './headworksFrost'
import { mineLift } from './headworksCopper'

// A1 uses the same 280 mm moving tray and wheel datum as the intercity
// service. Only these guides, buffers, sill plates and lane symbols are
// common to all three mechanisms. The adjacent cars share a 402 mm slot.
function rails(frame:Bay,d:Yard){
  const {ground,mid,fine,post,block}=frame
  for(const s of hands)for(const rail of frame.uprights){
    const z=rail*s
    for(const q of hands){
      const x=liftX+4.083*q
      post(d.lip,x,z,ground,6.318,.649,.344,.057)
      if(mid)post(steel,x,z,ground+.128,5.987,.329,.398,.033)
      if(fine)post(boot,x-q*.329,z,ground+.625,5.716,.183,.213,.042)
    }
    block(d.service,liftX,ground+.676,z,11.238,1.352,.318)
    block(steel,liftX,5.686,z,11.741,.681,.342)
    const n=Math.max(2,Math.ceil(-ground/(d.ice?25.46:d.dry?37.8:47.7)))
    for(let i=0;i<n;i++){
      const h=ground*(i+.47)/n
      block(alloy,liftX,h,z,9.478,.49,.291)
      if(fine&&i%4===0)for(const q of hands)
        block(d.feature,liftX+4.038*q,h+.059,z,.813,1.191,.366)
    }
  }
  // Transverse stop diaphragm. Its face is beyond the top yoke at rest.
  block(tie,liftX,5.974,0,10.936,1.126,26.811,.341)
  const entry=returnWall(d,-8.432,0)
  const exit=returnWall(d,-19.218,0,-1)
  for(const z of frame.lanes){
    const incoming=z<0
    const token=incoming?guide:glow
    entry.box(ink,-z,5.927,.123,4.612,1.311,.422)
    arrow(entry,-z,5.913,.334,.857,incoming?0:2,incoming?jade:glow)
    if(!mid)continue
    for(const q of hands)
      entry.box(token,-z+q*1.831,5.971,.343,.249,.768,.159)
    // A vehicle waiting in the lower bay has the opposite sight line.
    exit.box(rib,z,ground+5.117,.064,4.407,1.054,.631)
    arrow(exit,z,ground+5.089,.3795,.761,incoming?2:0,token)
  }
}

function lower(frame:Bay,d:Yard,through:boolean){
  const {ground:y,block,lanes,mid,fine}=frame
  // The ends of the apron and gallery tile already carry the adjacent
  // faces. The single pavement sheet runs to the true shutter rebate.
  d.g.heatedFloor(()=>frame.floor(tar,-34,-21,y,-13.78,13.78))
  for(const s of hands){
    block(d.spine,-26.652,y+.477,14.421*s,14.431,.954,1.448,.147)
    block(steel,-26.823,y+1.013,14.569*s,13.956,.217,1.279)
    block(d.hull,-20.191,y+2.558,14.514*s,2.726,5.116,2.962,.267)
  }
  // The city end is open to a real signalised turn. Only the dedicated
  // station-end maintenance yard has a physical shutter on this line.
  if(!through)block(d.service,-33.94,y+2.623,0,.12,5.246,29.72)
  block(d.spine,-20.584,y+5.559,0,3.254,1.112,30.933,.264)
  for(const z of lanes){
    if(!through)block(boot,-33.869,y+2.296,z,.104,4.592,4.897)
    if(!mid)continue
    if(!through){
      block(alloy,-33.821,y+2.284,z,.078,4.456,4.583)
      block(z>0?guide:glow,-33.783,y+3.009,z,.051,.17,4.071)
      if(fine)for(let j=0;j<7;j++)block(tie,-33.786,y+.539+j*.553,z,.042,.083,4.417)
    }
    for(const s of hands)block(z>0?ash:ochre,-27.399,y+.014,z+s*1.964,12.879,.028,.136)
  }
}

export function headworks(g:Works,theme:PortTheme,lod:number,depth:number,through:boolean){
  const d=commandYard(g,theme,lod),frame=bayFrame(d.g,theme,lod,1,depth)
  bayRoad(frame)
  lower(frame,d,through)
  rails(frame,d)
  if(d.ice)snowLift(d,frame)
  else if(d.dry)mineLift(d,frame)
  else cliffLift(d,frame)
}
