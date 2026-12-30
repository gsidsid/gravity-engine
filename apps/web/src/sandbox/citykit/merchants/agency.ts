import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { Z } from '../../vessel/geometry'
import type { Shop } from '../streetside/servicesKit'
import type { Bench } from '../market/craft'
import { bench } from '../tenants/workbench'
import { cityPost } from './postal'
import { diecut } from './diecut'
import { signature } from './lettering'
import { merchant } from './shops'

const oxide=metal.grit(0x894629),indigo=metal.carbon(0x142435),amber=metal.satin(0xd09c51)
const biscuit=metal.grit(0xd2af7c),copper=metal.turned(0x8e6342),seal=metal.elastic(0x191d20)
const porcelain=metal.ceramic(0xc9d1cc),iron=metal.carbon(0x344144),blue=metal.enamel(0x233b4a)
const pair=[-1,1]

// Public cabinets and independent lockers use different systems. Keep
// the civic impression in the same service writer as its enamel bed so
// the weather and local task-light chart survive registry placement.
export function agency(a:Shop){
  const {g,t,theme,box,fine,bolt}=a
  const sign:Works=Object.create(g,{g:{value:t}})
  if(theme==='ice'){
    // Sealed order tile beside OR-12. The adjacent inlet and pull carry
    // the operational words, so only the agency chevron is needed here.
    if(fine){
      t.pipe(iron,[.086,2.257,.697],[.086,2.257,.749],.143,22)
      t.pipe(blue,[.086,2.257,.742],[.086,2.257,.757],.129,22)
      for(const s of pair){
        box(blue,.086+.187*s,2.259,.716,.071,.124,.031)
        bolt(.086+.19*s,2.256,.7315,.013)
      }
    }else box(blue,.086,2.257,.725,.27,.249,.064)
    cityPost(sign,theme,+fine,.086,2.257,.757,.211,.176,'seal')
  }else if(theme==='badlands'){
    // Between the pneumatic receivers, directly on the lipped beam.
    // A branch transfer has a distinct SEND and TAKE on the ears.
    if(fine){
      box(copper,0,1.885,.737,.424,.192,.066)
      box(oxide,0,1.887,.769,.393,.175,.031)
      for(const s of pair)bolt(.167*s,1.887,.7845,.013)
    }
    cityPost(sign,theme,+fine,0,1.883,fine?.7845:.7355,.215,fine?.161:.119,'seal')
  }else{
    // A bare painted panel between the wet-lane pilot and QR number.
    if(fine){
      box(amber,-.826,2.046,.808,.766,.015,.016)
      for(const s of pair)bolt(-.834+.465*s,2.069,.8075,.013)
    }
    cityPost(sign,theme,+fine,-.814,2.143,.8075,.949,.122,fine?'full':'seal')
  }
}

export function courierHead(b:Bench){
  const {w,theme,fine}=b
  const level=fine?2:0
  const rack=bench(w,theme,level,[0,0,0],Z)
  const {box,bolt,t}=rack
  const m=merchant(theme,'PARCELS')
  if(theme==='alpine'){
    // VANE's reed-brass flying envelope is attached separately. Rolled
    // lips leave space under the letters for runoff from the pipework.
    box(blue,-.532,2.063,.305,.956,.218,.193)
    box(copper,-.505,2.169,.392,.896,.029,.058)
    box(amber,-1.119,2.055,.372,.219,.245,.049)
    box(oxide,-1.126,2.192,.307,.189,.046,.089)
    signature(w,m,[-.526,2.057,.429],.859,.153,.036,level,'name',Z,amber)
    signature(w,m,[-1.119,2.052,.408],.179,.181,.017,level,'seal',Z,indigo)
    if(fine)for(const s of pair)bolt(-.532+.45*s,2.027,.4015,.009)
    return
  }
  if(theme==='ice'){
    // The refrigerated chain uses a cobalt die over a heated teal
    // lens. Bring the front forward of the cold shutter's thick boot.
    box(iron,.109,2.158,.451,1.267,.215,.143)
    diecut(rack,metal.optic(0x3e736e),blue,.542,.506,
      [-.492,2.213,-.39,2.069,.578,2.063,.69,2.226,.317,2.246,-.356,2.246])
    for(const s of pair){
      box(porcelain,.107+.614*s,2.162,.469,.074,.235,.128)
      bolt(.107+.615*s,2.204,.533,.014)
    }
    signature(w,m,[.091,2.153,.558],.913,.134,.02,level,'name',Z,indigo)
    return
  }
  // LADO's mark is a stencilled transfer on a scrap of reused freight
  // cloth. Keep it entirely clear of the standing ribs of the fairing.
  diecut(rack,biscuit,oxide,.366,.278,
    [-.33,2.174,-.291,2.016,.688,1.988,.933,2.052,.977,2.199,-.116,2.225])
  box(copper,.122,2.206,.354,.404,.023,.038)
  signature(w,m,[.333,2.098,.374],.951,.154,.013,level,'signature',Z,indigo,oxide)
  if(fine){
    for(const s of pair){
      const u=.303+.547*s
      t.pipe(amber,[u,2.069,.354],[u,2.069,.384],.021,10)
      t.pipe(seal,[u,2.069,.382],[u,2.069,.387],.01,8)
    }
    rack.wear(.339,2.192,.366,.973,.019,14,3.72)
  }
}
