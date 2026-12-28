import type { District } from '../../urban/estates/returns'
import type { Coating } from '../../vessel/geometry'
import { bench, brass, felt, gun, iron, nickel, seal, steel } from './supportsKit.ts'

// Cross-street returns, 948 to 1826 mm wide. Keep all of the extra
// fittings behind the 209.5 mm clearance set by the projecting sill.
export function crossStreet(d:District,x:number,w:number,corner:boolean,lamp:Coating) {
  const {h,p,dry,ice}=d
  const {box,t,at,shoe}=bench(d.t,d.theme,'cross street '+d.side+' '+Math.floor(x),x,0,true)
  const hand=(x>0?1:-1)*d.side
  const lead=hand*w*(dry?.269:ice?.228:.293),post=-hand*w*.084
  const start=ice?.756:dry?.628:.583
  const cap=h-(ice?.614:dry?.311:.432)
  // Broad replaceable curb block at the ends, thinner channels
  // between bays. The corner lens has two retaining lips and keeps
  // the measured source 52 mm in front of the diffuser.
  shoe(d.deep,0,.049,w*(corner?.887:.818),.212,0,start,.056)
  box(p.rib,0,start-.014,.118,w*.861,.136,.183)
  if(corner){
    d.lens(lamp,x,.343,.163,w*.491,.073)
    for(const y of [.297,.389])box(steel,0,y,.155,w*.534,.032,.047)
  }
  const width=w*(ice?.712:dry?.371:.52)
  box(d.cladding,post,(start+cap)*.5,.038,width,cap-start+.136,.173)
  box(d.stone,0,(cap+h)*.5,.053,w*.917,h-cap,.204)
  box(d.liner,0,cap+.049,.114,w*.797,.114,.152)
  // At night the vertical light reads as the latch of a hinged
  // inspection cover, clearly separate from the horizontal kerb light.
  box(d.liner,post,1.669,.119,w*.345,1.469,.084)
  box(gun,post,1.881,.162,w*.272,.828,.042)
  box(lamp,post,2.114,.183,w*.152,.269,.029)
  box(nickel,post,1.249,.159,w*.183,.071,.048)
  if(ice){
    box(p.rib,lead,1.852,.122,w*.187,1.949,.114)
    box(felt,lead,1.618,.173,w*.149,.661,.032)
    for(const y of [1.423,1.619,1.815])box(steel,lead,y,.186,w*.118,.061,.036)
  }else if(dry){
    // Exposed copper feeder, protected from hand trucks by a boot.
    t.pipe(brass,at(lead,start-.044,.109),at(lead,cap+.127,.109),.068,6)
    for(const y of [.821,2.516,cap-.212])box(iron,lead,y,.077,.227,.112,.236)
  }else{
    // Continuous folded rain return and a stop at the removable
    // drain shoe. The long seam leaves the shadow gap open beside it.
    box(steel,lead,(cap+start)*.5,.061,w*.128,cap-start+.04,.204)
    box(seal,lead,cap-.117,.114,w*.213,.264,.143)
    box(d.deep,lead,start+.131,.091,w*.176,.342,.206)
  }
}
