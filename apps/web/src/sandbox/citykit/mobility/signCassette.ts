import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import { metal } from '../../port/metalwork'
import { yard } from '../../urban/admiralty/works'
import { routeLegend } from '../interline/portalFixtures'
import { slab } from '../fabric/armour'
import { returnWall } from '../harbours/reveal'
import type { Reading } from './guideBoards'

import { lightbox, amber as ochre, opal as white, arrowGreen as mint } from '../roadlights/lightbox'

const alloy=metal.satin(0x797f80),black=metal.elastic(0x172126)
const ring=metal.enamel(0x1d4645),outer=metal.enamel(0x334455)
const strap=metal.turned(0x9a9e96),groove=metal.carbon(0x283234)

/** Both the sign and the lane indications must survive the initial
 * flight drawing. Distance removes fasteners and enclosures first. */
export function signCassette(g:Works,theme:PortTheme,lod:number,side:-1|1,view:Reading){
  const d=returnWall(yard(g,theme,lod),0,-side*6.18,side)
  const {t,box,mid,fine}=d
  const code=view==='R1'||view==='R2',route=code?'RING':view
  const colour=view==='R1'?ring:view==='R2'?outer:d.service
  const lamp=code?mint:ochre
  // The weather housing sits behind the controlled light guides. Its
  // frame follows the climate and the driver's instruction. Do not
  // punch the same four chamfers into a bridge exit and a ring fork.
  if(d.ice){
    box(d.spine,0,6.936,-.008,11.059,2.754,1.092,.099)
    for(const k of [-1,1]){
      const x=5.49*k
      t.pipe(d.hull,[x,5.723,-.077],[x,8.226,-.077],.166,fine?16:8)
      if(mid){
        box(d.lip,x,7.147,.121,.193,1.761,.577,.064)
        for(const y of [6.571,7.648])box(alloy,x,y,.347,.241,.152,.217)
      }
    }
    if(mid)for(const y of [6.442,6.224])t.pipe(strap,[-5.291,y,.531],[5.291,y,.531],.067,fine?12:6)
  }else if(d.dry){
    // Deep parasol, open slot above a separate stringer carrying the
    // lane heads. Driver cabinets terminate on the back of the stringer.
    box(d.spine,0,7.176,-.007,11.312,2.046,1.088)
    box(d.hull,0,5.811,-.019,10.973,.498,1.068)
    for(const k of [-1,1])box(groove,k*5.269,6.067,.014,.314,.628,1.029)
    if(mid)for(const h of [7.93,8.201])
      box(alloy,0,h,.614,11.109,.089,.469)
  }else{
    // The fork has a sloping outlet on the approach side only. At the
    // lifts a short square rain tray catches runoff over the lane bars.
    if(code)slab(d,[0,6.936,11.329,2.754,[.036,.615,.036,.036]],-.555,.545,d.spine,mid?.032:0)
    else{
      box(d.spine,0,6.967,-.005,11.315,2.692,1.1)
      box(d.service,0,5.708,.357,10.771,.292,.461)
    }
    if(mid){
      const drain=code?5.336:-5.342
      box(d.alum,drain,6.332,.531,.235,.373,.241)
      t.pipe(strap,[drain,5.936,.581],[drain,6.482,.581],.107,fine?12:6)
    }
  }
  lightbox(d,[0,7.243,10.962,1.356,.147],.463,.712,colour,view==='R2'?'port':code?'way':'route')
  lightbox(d,[-3.933,7.237,2.442,1.169,[.099,.253,.099,.099]],.642,.755,black,code?'route':'advisory')
  // The opal letters stay anchored in the main diffuser. Preserve
  // the same signed movement throughout a resolution change.
  routeLegend(d,route,.695,7.243,.734,5.56,1.112,white,.075)
  if(code){
    routeLegend(d,view,-3.933,7.23,.778,1.989,.93,lamp,.075)
  }else if(view==='EXIT'){
    // Open egress bracket with the aperture facing the through arrow.
    box(alloy,-4.583,7.216,.773,.106,.79,.139)
    for(const s of [-1,1]){
      box(alloy,-4.278,7.216+s*.351,.79,.702,.099,.133)
      t.beam(lamp,[-3.604,7.216+s*.243,.827+s*.007],[-3.367,7.216,.827+s*.007],.097,.166)
    }
    box(lamp,-3.949,7.216,.811,1.054,.113,.151)
  }else{
    for(const s of [-1,1]){
      box(alloy,-3.933+s*.688,7.227,.782,.122,.831,.107)
      box(lamp,-3.933+s*.339,7.288,.806,.512,.384,.124)
    }
    box(lamp,-3.933,6.958,.793,1.083,.128,.131)
  }
  // A fork leaves on the right. At a vertical transfer the arrow
  // continues to point straight ahead until the terminal barrier.
  const x=4.092,y=7.219
  if(code){
    t.beam(lamp,[x-.452,y-.399,.766],[x+.303,y+.355,.766],.159,.157)
    box(lamp,x+.114,y+.33,.773,.698,.152,.163)
    box(lamp,x+.373,y+.045,.784,.159,.607,.174)
  }else{
    box(lamp,x,y,.765,.155,.866,.158)
    for(const s of [-1,1])t.beam(lamp,[x-s*.358,y+.074,.767+s*.008],[x,y+.423,.767+s*.008],.162,.179)
  }
  // The opposing lanes see a service side. Leave panel joints and the
  // two longitudinal rails on its silhouette at every distance.
  for(const s of [-1,1]){
    box(d.alum,0,6.91+s*.806,-.582,10.796,.107,.145)
    box(groove,s*3.761,6.872,-.589,.227,2.427,.169)
  }
  if(!mid)return
  if(d.ice){
    box(black,0,7.999,.736,10.856,.147,.589,.056)
    box(d.alum,0,7.973,1.047,10.834,.069,.235)
  }else if(d.dry){
    for(const i of [-1,0,1]){
      box(black,i*3.713,7.982,.801,3.69,.117,.761)
      box(d.alum,i*3.713,8.043,1.083,3.623,.082,.159)
    }
  }else{
    box(black,0,7.972,.803,11.086,.146,.781,.034)
    box(d.alum,0,8.04,1.071,10.925,.085,.222)
  }
  for(let i=-1;i<=1;i++){
    const a=i*3.76
    // A ribbed access cover per controller with an isolated power
    // inlet, a latch pair and an optical service telltale.
    slab(d,[a,6.943,2.945,1.407,.133],-.705,-.487,groove,.04)
    box(d.hull,a,6.944,-.732,2.816,1.3,.118,.047)
    box(black,a-.371,6.986,-.792,1.416,.705,.089)
    box(black,a+.909,6.985,-.807,.494,.648,.15)
    box(lamp,a+.902,7.081,-.884,.283,.089,.084)
    for(const j of [-1,1]){
      box(strap,a+j*1.264,6.869,-.81,.126,.366,.123)
      if(fine)t.pipe(alloy,[a+j*1.263,6.863,-.846],[a+j*1.263,6.863,-.919],.043,8)
    }
    if(fine){
      for(let j=0;j<5;j++)box(d.lip,a-.374,6.728+.131*j,-.846,1.315,.056,.141)
      for(const s of [-1,1])for(const h of [-1,1])
        t.pipe(strap,[a+s*1.287,6.94+h*.515,-.763],[a+s*1.287,6.94+h*.515,-.837],.036,8)
    }
  }
}
