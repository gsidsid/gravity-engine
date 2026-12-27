import type { Yard } from '../../urban/admiralty/works'
import { ink, sides, rib, zinc } from '../../urban/admiralty/works'
import { metal } from '../../port/metalwork'
import { pad, slab, jamb, beacon, cast, lamp, weld, legend, intake } from '../fabric/armour'
import { pilaster, lining, stack } from './tracery'
import { type Book, interval } from './plan'
import { supports } from './piles'
import { paint } from './sill'

const pewter=metal.grit(0x7f8582)
const mica=metal.grit(0x8b8f81)
const vanadium=metal.satin(0x465053)
const deep=metal.enamel(0x273e3d)
const paper=metal.ceramic(0xb6b9ac)
const emerald=metal.glass(0x1e4142)
const glacier=metal.optic(0xbce6e4)

// Long branch of the public terminal. The pressure-tested dock at the
// tip has no pier. Its floor hangs between two 160 m deep transfer
// girders; the short back span is bedded on the customs building.
// The gap at the inside elbow preserves the +1645,-242 landing shaft.
export function spur(book:Book){
  book('east berth',[
    interval(530,2074,-911,-457,107,191.37),
    interval(567,1472,-876,-468,-5,112),
    interval(624,1246,-810,-505,-94,0),
    interval(540,1260,-902,-679,190,351),
    interval(589,845,-868,-696,348,410),
    interval(1226,2060,-887,-799,188,352),
    interval(1226,2060,-585,-487,188,352),
    interval(1229,2050,-867,-498,343,381),
    interval(1975,2050,-822,-511,188,350),
  ],walk)
  book('customs settlement',[
    interval(891,1342,-534,131,6,184),
    interval(1325,1541,-512,-33,-87,171),
    interval(932,1341,-471,128,-87,22),
    interval(928,1340,-420,81,181,322),
    interval(960,1230,-397,34,316,582),
    interval(980,1182,-359,-113,574,653),
    interval(1220,1364,-366,-100,315,380)
  ],customs)
  supports(book,-646,'east caisson',[
    [964,-630,60,-93],[830,-625,61,-93],
    [994,-193,60,-86],[1290,-333,69,-86],[1465,-134,59,-86],
    [1210,51,73,-86]
  ])
}

function walk(d:Yard){
  const {t,box,mid,fine}=d
  pad(d,935,-657.5,622,305,-94,-.45,44,vanadium,1.52)
  pad(d,1019.5,-672,905,408,-5,112,56,d.spine,2.36)
  pad(d,1302,-685,1544,452,107,167,46,cast,3.1)
  pad(d,1300,-684,1534,443,165.2,191,44,pewter,1.14)
  for(let i=0;i<7;i++){
    const x=614+i*221
    box(ink,x,144,-459.28,132,28.17,1.69)
    box(i%4===1?lamp:d.light,x,146,-458.49,109,3.81,.51)
  }
  // Bridge interiors between the transfer girders. Light from the sky
  // reaches the floor through the two rows of open 45 degree knees.
  pad(d,2012,-668,69,307,189,350,14,vanadium,.92)
  for(let i=0;i<5;i++){
    const x=1316+i*155
    paint(d,ironFloor,x,191.127,-692,153,209)
    if(mid)for(let j=-2;j<=2;j++){
      paint(d,d.spine,x+j*27,191.186,-692,24.5,178)
      paint(d,d.lip,x+j*27,191.249,-692,1.56,172)
    }
  }
  for(const s of sides){
    const z=s===1?-538:-845
    box(deep,1644,207,z,829,34.61,64,2.12)
    box(d.lip,1644,341,z,826,20.11,81.6,2.78)
    for(let i=0;i<5;i++){
      const p=1239+i*163
      const x=i%2===1?p:p+129,q=i%2===1?x+129:x-129
      t.beam(i===4||i===0?d.spine:pewter,[x,211,z],[q,340,z],26,55,2)
      t.beam(weld,[x,211,z+s*27.3],[q,340,z+s*27.3],12,5,1.2)
      box(d.service,p+2,272,z,22.42,142,53,1.49)
      box(ink,p+2,269,z+s*26.87,16,109,1.87)
      box(i%2?glacier:lamp,p+2,265,z+s*27.71,2.87,43,1.37)
      if(mid)for(const k of [231,318]){
        box(vanadium,p+2,k,z+s*28.83,22,17,4,.67)
        if(fine)for(const e of sides)
          t.pipe(zinc,[p+2+e*6,k,z+s*30],[p+2+e*6,k,z+s*32],1.34,8)
      }
    }
    // A landing rail hanging from the lower chord, continuous through
    // each bearing. The car-length closures are individually recessed.
    box(ink,1645,203,z+s*32,791,17,3.43)
    for(let i=0;i<15;i++){
      const x=1284+i*51.6
      box(i%3?d.lip:d.service,x,203,z+s*34,48.6,14,4.36)
      if(mid)box(i%4?cast:d.dim,x,203,z+s*36,36,4.4,1.21)
    }
  }
  pad(d,1639.5,-682.5,821,369,343,363,31,vanadium,1.71)
  for(let i=0;i<5;i++){
    const x=1318+i*160
    pad(d,x,-684,137,307,362,373.4,16,i%3?d.spine:pewter,1.27)
    pad(d,x,-684,114,281,373.18,374.7,14,ink)
    for(let j=-2;j<=2;j++){
      box(d.sheen,x+j*20,-.04+375,-684,18.25,1.21,238)
      if(mid){
        box(weld,x+j*20-9.24,374.8,-684,1.97,2.85,247)
        for(let k=-3;k<=3;k++)box(zinc,x+j*20,375.56,-684+k*33,19.56,.71,1.42)
      }
    }
    if(i===4)for(const s of sides)beacon(d,x,373.2,-684+s*137,1.58,1.31)
  }
  // The western anchoring structure houses baggage conveyors and the
  // escape bridge. The vertical end joints are left as shadow slots.
  pad(d,900,-795,720,211,190,329,36,d.spine,1.94)
  pad(d,900,-800,705,200,327,350.7,31,pewter,1.91)
  for(let i=0;i<5;i++){
    const x=631+i*134.5
    stack(d,x,-689.83,210,306,118,5,i)
    box(i===0||i===4?d.alum:d.lip,x,317,-690,122,18,8.87)
  }
  pad(d,717,-789,256,156,348,396,25,ink,1.45)
  lining(d,717,371,-711.42,190,39,4,mica,2)
  for(const s of sides){
    pad(d,717+s*60,-782,99,113,395,408,11,vanadium,1.2)
    for(let i=-2;i<=2;i++)box(weld,717+s*60+i*16.41,408,-782,7,1.26,90.11)
  }
}

const ironFloor=metal.asphalt(0x555957)
function customs(d:Yard){
  const {mid,fine,box}=d
  pad(d,1136.5,-181,409,580,-87,14,40.71,cast,2.66)
  pad(d,1116.5,-202,451,664,6,146,63,d.spine,4.57)
  pad(d,1118,-202,437,648,143,164,58,ink,2.51)
  pad(d,1114,-202,424,639,162,183,57,pewter,1.74)
  // The projecting customs head is clipped back for the lower helipad.
  pad(d,1436,-271,210,476,-86,133,29,d.spine,1.32)
  pad(d,1435,-270,196,453,132,160,19,mica,1.22)
  for(let i=0;i<4;i++){
    const z=-441+i*114
    pad(d,1435,z,133,93,158,166,18,ink,1.12)
    for(let j=-3;j<=3;j++)box(weld,1435+j*16,166,z,9.66,3.9,71.23)
  }
  slab(d,[1117,76,326,116,23],129.17,130.12,d.glass,.32)
  for(const s of sides){
    // Cope panels above the underside vent, visible from the city.
    for(let i=0;i<6;i++){
      const x=1117+s*(13+i*24)
      box(i%4?ironFloor:d.lip,x,78,129.86,15,i===5?64:95,2.21)
      box(i%5?d.dim:lamp,x,64,130.901,1.91,31,.186)
      if(mid)for(let j=0;j<4;j++)
        box(weld,x,52+j*15,130.86,13,2.84,.27)
    }
  }

  // Cold stores, bounded in plan by an offset upper terrace. Passenger
  // rooms face the inside edge, while the far edge holds extraction.
  pad(d,1134,-174,412,492,181,299,58,mica,2.36)
  pad(d,1134,-178,398,475,297,321,55,ironFloor,1.56)
  for(let i=0;i<3;i++){
    const x=1030+i*104
    stack(d,x,71.75,206,288,92,5,i+4)
    box(d.lip,x,197,72,92,9.84,3.82)
  }
  pad(d,1292,-233,143,261,318.57,372,28,d.spine,1.34)
  for(let i=0;i<4;i++){
    const z=-314+i*53
    pad(d,1291,z,111,41,371,377,7,cast,.83)
    for(let j=-1;j<=1;j++)box(stress,1291+j*30,377,z,21,1.84,34)
  }
  pad(d,1095,-182,264,430,318,562,39,d.spine,3.34)
  pad(d,1095,-184,253,416,559,581,36,pewter,2.29)
  // Recess the frontier counter in an armoured inset with an overhang
  // deep enough to remain in shadow in the late afternoon.
  slab(d,[1095,426,181,176,[29,29,12,12]],14,22,cast,2.71)
  jamb(d,[1095,426,175,165,[27,27,10,10]],21.4,10.1,10.4,mica)
  stack(d,1095,21.85,394,477,134,4,3)
  intake(d,1095,374,22.08,88,18.21,12)
  legend(d,'CUSTOMS',1095,491,22.02,89,11.74,d.light)
  for(const s of sides){
    const x=1095+s*108.5
    pilaster(d,x,20,335,551,37,12.77,d.hull)
    const v=1095+131*s
    for(let i=0;i<6;i++){
      const z=-338+i*53.65
      box(ink,v,439,z,5.37,201,48)
      box(i%4===1?verdigris:pewter,v+s*1.74,441,z,4.32,195.37,26)
      if(mid){
        box(emerald,v+s*3.19,435,z,1.54,138,15)
        for(let j=0;j<7;j++){
          box(i===3&&j===3?lamp:d.lip,v+s*3.12,377+j*18,z,1.31,6.11,18)
          if(fine)box(ink,v+s*2.68,373+j*18,z,1.27,1.62,27.4)
        }
      }
    }
  }
  // A perforated air intake and wind baffle terminate the stack. The
  // aerial and its insulated shoe are fixed to the same concrete sill.
  pad(d,1081,-236,202,244,578,620,25,mica,2.13)
  slab(d,[1081,602,133,26,4],-115,-113.56,deep,1.26)
  for(let i=-4;i<=4;i++){
    const x=1081+i*15
    box(d.lip,x,620.21,-238,9.42,5.41,160.34)
    if(mid)for(let j=-3;j<=3;j++)box(rib,x,622.34,-238+j*21,11.14,3.23,7.86)
  }
  box(cast,1021,632,-142,19.37,25,22,1.3)
  beacon(d,1021,644.36,-142,2.03,1.497)
  for(const s of sides){
    box(paper,1152,625,-234+s*63,9.22,13.72,33)
    box(weld,1152,639,-234+s*63,3.93,16.66,3.12)
  }
}
const stress=metal.satin(0x75817a)
const verdigris=metal.enamel(0x2e5251)

