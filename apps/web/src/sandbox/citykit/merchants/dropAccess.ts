import { metal } from '../../port/metalwork'
import { Z } from '../../vessel/geometry'
import { castText } from '../letterpress/cast'
import type { Drop } from './dropGear'

const steel=metal.satin(0x979d96),steelInk=metal.carbon(0x132124),dark=metal.carbon(0x233133)
const lead=metal.turned(0x63584a),brass=metal.satin(0xd3a054),seal=metal.elastic(0x151c1f)
const blue=metal.enamel(0x134954),umber=metal.grit(0x743613),yellow=metal.grit(0xecad53)
const ceramic=metal.ceramic(0xcfd5c9),frost=metal.optic(0x488d8c),lit=metal.optic(0xa06e33)
const pair=[-1,1]

// The latch is not the label. Numbers are stamped on the upper portion
// of the moving leaf using the same civil issue as the branch counter.
export function binNumber(d:Drop,id:number,x:number,y:number,z:number,w:number,h:number,type:number){
  if(!d.mid)return
  const hand=x<0?-1:1
  const narrow=w<.5
  const u=x+hand*(narrow?.05:.064)
  const v=y+h*.5-(narrow?.121:h<.44?.101:.154)
  const field=d.frost&&type===1||d.dry&&type===2
  const ink=field?steelInk:d.dry?yellow:ceramic
  const size=narrow?.067:h<.44?.073:.103
  castText(d.t,d.theme,String(id),size*.884,size,ink,Z,
    (a,b,c)=>[u+a,v+b,z+.003+c],.0045,lead,true)
  if(!d.fine||narrow)return
  const mark=u+hand*.084
  d.box(ink,mark,v+.012,z+.0007,.009,size*.598,.0033)
  d.box(ink,mark,v-size*.347,z+.001,.012,.011,.004)
}

// The barcode is a sample projected on the glass and the four brackets
// show where a receipt should go. The scanner stays in the same seat.
// Weather hoods leave the direct scan path and the receipt slot clear.
export function bezel(d:Drop){
  const {box,trim,mid,fine,pin,knob}=d
  if(d.frost){
    // Porcelain heaters bridge the split cold boot. Two traces form
    // a clear, frost-free rectangle in front of the optical assembly.
    for(const s of pair){
      box(trim,.149+s*.242,1.489,.537,.043,.346,.042,.008)
      box(dark,.149+s*.239,1.507,.554,.025,.21,.019)
      if(mid){
        box(frost,.149+s*.239,1.508,.562,.011,.117,.01)
        for(let j=0;j<3;j++)box(steel,.15+s*(.195-.012*j),1.493,.549,.003,.205-.017*j,.003)
        knob(steel,.149+s*.233,1.612,.551,.011,.015)
      }
    }
    box(trim,.147,1.694,.578,.579,.056,.086,.007)
    box(blue,.152,1.687,.618,.356,.029,.018)
    box(frost,.152,1.684,.625,.178,.009,.008)
  }else if(d.dry){
    // The outer knife lips of the wiper are below the scan line.
    box(umber,.15,1.336,.544,.428,.041,.041)
    box(dark,.144,1.337,.563,.349,.016,.018)
    for(const s of pair){
      box(yellow,.147+s*.216,1.362,.529,.069,.091,.058)
      box(lead,.147+s*.216,1.359,.558,.037,.052,.019)
      pin(.147+s*.216,1.359,.5675,.008)
    }
    box(trim,.128,1.696,.604,.604,.031,.059)
    if(mid)for(let j=0;j<6;j++)box(seal,-.11+.092*j,1.69,.631,.056,.01,.012)
  }else{
    // A pitched rain hood drains to two slotted end pockets, not
    // across the glass. The sill carries a low-power status crescent.
    box(brass,.146,1.682,.611,.587,.02,.028)
    for(const s of pair){
      const u=.15+s*.255
      box(steel,u,1.64,.562,.038,.127,.085,.009)
      box(seal,u,1.624,.6,.026,.057,.017)
      if(fine)pin(u,1.668,.6045,.007)
    }
    box(d.field,.143,1.305,.574,.359,.048,.058)
    box(brass,.143,1.294,.605,.321,.014,.027)
  }
  if(!mid)return
  for(const s of pair){
    // A physical pulse ladder alongside the four-corner guide.
    for(let i=0;i<3;i++)box(i===1?d.dry?lit:frost:steel,.148+s*.136,1.499+i*.021-.021,
      .549,.022-i*.003,.006,.005)
  }
  if(fine){
    for(const s of pair)pin(-.302+s*.095,1.352,.5185,.008)
    // Raised contactless coils on the reader for satchels and slips.
    const coils=d.dry?yellow:steel
    for(let j=0;j<3;j++)box(coils,-.323+j*.02,1.422,.554,.006,.021+j*.009,.005)
  }
}

// Collection side. A captive bag trolley lifts at the bottom, where
// an armoured rebate leaves space under the grip and the door lock.
// All projections are within the existing 0.65 m cabinet half-depth.
export function bayLatch(d:Drop){
  const {box,knob,pin,trim,mid,field,tube,fine}=d
  if(d.frost){
    box(trim,-.056,1.16,-.532,.565,.162,.049,.015)
    box(dark,-.054,1.172,-.557,.402,.072,.02)
    box(frost,-.054,1.17,-.567,.137,.018,.011)
    for(const s of pair){
      const x=-.026+s*.289
      tube(steel,[[x,.513,-.505],[x,.513,-.565],[x,.697,-.565],[x,.697,-.511]],.019,.034)
      box(trim,x,.547,-.546,.078,.062,.074,.008)
      if(mid)pin(x,.547,-.583,.012)
    }
    box(field,-.022,.617,-.531,.425,.233,.066,.015)
    for(let j=0;j<(mid?6:3);j++){
      const x=-.178+j*(mid?.061:.144)
      box(trim,x,.621,-.563,.023,.143,.027)
    }
    return
  }
  if(d.dry){
    // Two clamp feet and a booted pressure indicator behind a grit shield.
    box(umber,-.013,.615,-.528,.647,.312,.054)
    box(seal,-.011,.574,-.563,.497,.046,.027)
    for(const s of pair){
      const x=-.011+s*.262
      box(lead,x,.604,-.557,.071,.246,.037)
      box(yellow,x,.571,-.572,.052,.126,.049)
      if(fine)pin(x,.696,-.5755,.011)
    }
    knob(steel,.204,1.16,-.512,.116,-.053)
    knob(seal,.204,1.16,-.562,.084,-.011)
    knob(yellow,.204,1.16,-.571,.052,-.007)
    if(mid)box(steelInk,.22,1.161,-.578,.048,.011,.008)
    box(trim,-.101,1.193,-.534,.319,.046,.063,.008)
    box(dark,-.122,1.135,-.527,.273,.076,.044)
    if(mid)for(let i=0;i<4;i++)box(i===1?lit:brass,-.209+.059*i,1.136,-.55,.039,.017,.008)
    return
  }
  // A drained brass label holder with a folded collection docket.
  box(lead,.002,1.167,-.531,.401,.178,.04)
  box(dark,.001,1.165,-.55,.362,.134,.024)
  box(ceramic,.005,1.176,-.559,.311,.117,.015)
  if(mid){
    for(let i=0;i<3;i++)box(steelInk,.032+i*.013,1.203-i*.024,-.567,.216-i*.026,.007,.005)
    box(blue,-.11,1.178,-.565,.052,.074,.013)
  }
  for(const s of pair){
    const x=.014+s*.297
    box(dark,x,.605,-.525,.111,.338,.066,.012)
    box(trim,x,.601,-.556,.073,.239,.031)
    knob(lead,x,.577,-.571,.041,-.013)
    if(fine)pin(x,.583,-.584,.009)
  }
  box(steel,-.012,.563,-.534,.391,.115,.058,.015)
  box(seal,-.01,.576,-.561,.262,.023,.019)
}
