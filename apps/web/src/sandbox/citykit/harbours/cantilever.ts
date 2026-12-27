import { metal } from '../../port/metalwork'
import { type Yard, ink, zinc, sides } from '../../urban/admiralty/works'
import { type Coating } from '../../vessel/geometry'
import { pad, slab, jamb, weld, cast, beacon, intake, legend, lamp, rooms, screw } from '../fabric/armour'
import { stack, pilaster, lining } from './tracery'
import { deck, paint, track, prow } from './sill'
import { type Book, interval } from './plan'
import { supports } from './piles'
import { carrierBack, intakeHouse } from './windward'
import { gravingEdge } from './alpineTransitEdge'
import { bleedSill, freightSill } from './alpineTransitEdgeSills'
import { carrier } from './carrier'
import { spur } from './spur'

const chalk=metal.ceramic(0xbfc1b3)
const quartz=metal.grit(0x838985)
const iron=metal.carbon(0x333e41)
const verdigris=metal.enamel(0x3b5858)
const signal=metal.stripe(0xd4bc88)
const stress=metal.satin(0x626e70)
const daylight=metal.optic(0xbae1de)

// Range. The trunk is a deep three-chord bridge. At one end an open
// hangar is cut through two corner shear walls; at the other, an elevated
// service pier strides over the roof line. All occupied levels are plumb.
// A slot, rather than a continuous plaza, admits light to the street.
export function cantilever(book:Book) {
  book('main chord',[
    interval(-563,559,-1055,-554,48,134.4),
    interval(-525,531,-1049,-567,-102,49),
    interval(-461,468,-968,-654,-126,-71),
    interval(-465,439,-1031,-860,133,323),
    interval(-410,266,-1014,-891,322,376),
  ],trunk)
  book('transit cut',[
    interval(-236,236,-562,-218,-101,0),
    interval(-206,206,-663,-537,-90,84),
    interval(-204,204,-559,-268,-1,136),
    interval(-204,204,-293,-221,-1,41),
  ],neck)
  book('west graving shelf',[
    interval(-1432,-553,-1295,-496,20,134.4),
    interval(-1354,-620,-1240,-557,-95,21),
    interval(-1316,-692,-1151,-630,-157,-91),
    interval(-1265,-711,-503,-251,64,134.4),
    interval(-1362,-1218,-1044,-497,132,203),
    interval(-755,-618,-1044,-497,132,203)
  ],promontory)
  book('carrier slip',[
    interval(-1430,-1227,-1214,-594,133,386),
    interval(-759,-557,-1214,-594,133,386),
    interval(-1399,-580,-1217,-1056,133,421),
    interval(-1429,-557,-1217,-597,363,454),
    interval(-1360,-581,-1193,-935,445,497.4),
    interval(-1140,-865,-1193,-919,491,554)
  ],hangar)
  supports(book,-646,'truss bearing',[
    [-1100,-886,66,-156],[-1085,-665,48,-156],[-933,-1177,68,-94],
    [-271,-814,64,-125],[239,-831,51,-125],[179,-931,45,-74],
  ])
  carrier(book)
  spur(book)
}

// A vertical shell with a blind crease on each side of a real framed
// opening. The clipped cheeks are in front of a second recessed sill.
function bay(d:Yard,x:number,y:number,z:number,w:number,h:number,m:Coating,key:number){
  const {box,mid,fine}=d
  const k=Math.min(h,w),b=.084*k,u=.114*k
  slab(d,[x,y,w,h,u],z-.47,z+2,iron,1.24,stress)
  jamb(d,[x,y,w-.6,h-.6,u],z+1.74,15,b,m)
  slab(d,[x,y,w-b*2.36,h-2.26*b,u*.73],z+1.44,z+4.64,d.glass)
  jamb(d,[x,y,w-b*2.14,h-2.18*b,u*.67],z+4,7,b*.51,cast)
  const a=w-b*4.08,mount=y+h*.11
  rooms(d,x,mount,z+5.17,a,h*.235,key)
  box(d.lip,x,mount-h*.133,z+6.11,a+3,h*.047,4.81)
  box(d.light,x,mount-h*.155,z+8.18,a*.85,1.14,1.36)
  for(const s of sides)box(d.spine,x+s*.267*a,y-h*.198,z+5.15,a*.45,h*.17,2.82)
  if(mid){
    const n=Math.max(2,Math.round(a/23))
    for(let i=0;i<n;i++){
      const p=x+a*((i+.5)/n-.5)
      box(ink,p,y-.19*h,z+6.46,a/n-3.5,h*.11,1.77)
      box(weld,p,y-.14*h,z+7.33,a/n-3,h*.036,2.66)
      if(i%3===key%3)box(d.dim,p,y-.17*h,z+7.21,a/n-6,1.26,.92)
    }
    if(fine)for(const e of sides)for(let i=-3;i<=3;i++)screw(d,x+e*(w-b)*.5,y+i*h*.089,z+16.74,.43)
  }
}

function trunk(d:Yard) {
  const {box,mid,fine,service}=d
  pad(d,3.5,-811,929,278,-126,-70,36,cast,2)
  pad(d,3,-809,1056,382,-75,49,54,iron,3.63)
  bleedSill(d,quartz)
  pad(d,-1,-813,1110,474,109.4,134,52,deck,2.72)
  for(const s of sides){
    const x=s*364
    // The hangers are exposed only where they pick up the outer chord.
    for(const e of sides){
      const z=-809+e*141
      for(let i=0;i<3;i++){
        const p=x+s*(i-1)*32
        d.t.beam(stress,[p,-36,z],[p,47,z+e*83],33,19,1.17)
        box(iron,p,61,z+e*78,24,42,32,.89)
      }
      box(weld,x,-101,z-e*8,101,37.22,28,.67)
    }
    prow(d,x,134,-576,111,80,s+2)
    const a=146*s
    for(let j=0;j<3;j++){
      const z=-838+j*67
      paint(d,d.spine,a,134.064,z,213,60)
      paint(d,ink,a,134.122,z,182,51.5)
      paint(d,stress,a,134.178,z,173,43.5)
      if(mid)for(let i=-3;i<=3;i++)paint(d,iron,a+i*21,134.21,z,1.64,38)
    }
  }
  // Narrow stepped concourse facing the relief. Offices sit in a
  // sheltered clerestory. Sides terminate in deep reprovisioning vents.
  pad(d,-13,-944.5,904,133,133,296,33,iron,2.16)
  intakeHouse(d)
  pad(d,-12,-952,894,157,295,317,32,d.spine,1.64)
  for(let i=0;i<5;i++){
    const x=-349+i*168
    bay(d,x,235,-878,152,91,i===0?service:quartz,i+3)
    slab(d,[x,162,152,42,6],-880,-870,quartz,1.82,stress)
    if(mid)intake(d,x,162,-870.17,129,26,11)
  }
  pad(d,-72,-955,676,110,315,368,13,d.hull,2.19)
  stack(d,-72,-900.27,325,360,561,2,8)
  for(let j=0;j<2;j++){
    const z=-954+j*31
    box(ink,-72,368,z,536,1.88,25)
    for(let i=-6;i<=6;i++){
      const x=-72+i*40
      box(i%5===0?d.service:stress,x,369.69,z,37,6.47,19.26,.92)
      if(fine)for(let k=-3;k<=3;k++)box(iron,x+k*4,373,z,1.74,.87,14.8)
    }
  }
  for(const s of sides)beacon(d,-72+s*293,367.86,-949,1.72,1.18)
}

// At the passenger end the two high-speed car bores are actually empty.
// Their terminal end contains a barrier and the return gallery. Crown
// levels on the north end meet the bridge, without tilting passenger rooms.
function neck(d:Yard) {
  const {box,mid}=d
  // Expansion bearings land the rail neck on the bridge. The public
  // room and the beam below it turn a formerly open 56 m joint into a
  // continuous transfer without sealing the two tunnels.
  pad(d,0,-600,410,125,-90,-9.86,19,d.spine,1.56)
  pad(d,0,-595,401,112,-10,64,14,iron,1.96)
  pad(d,0,-593,393,108,62.58,83.51,12,quartz,.78)
  stack(d,0,-539.31,28,60,149,2,13)
  pad(d,0,-390,472,344,-101,-6.7,24,d.spine,2.24)
  pad(d,0,-390,465,343,-7,0,23,iron)
  for(const s of sides){
    const x=s*138
    pad(d,x,-417,132,272,-.11,131.74,17,quartz,1.67)
    slab(d,[x,77,101,99,[20,20,7,7]],-282,-278,cast,2.36)
    stack(d,x,-278.24,44,110,92,4,4)
    pad(d,x,-419,111,199,131.3,135.83,9,ink,.67)
    for(let i=-4;i<=4;i++)box(stress,x,135.42,-419+i*20,96,.84,8.72)
    for(let j=0;j<3;j++){
      const p=x+s*(36+8*j)
      box(j===1?d.feature:weld,p,1.02,-253,5.78,3.15,61)
    }
    box(d.service,s*56,16,-465,34,32.31,180)
    box(ink,s*29,12,-547,40,24.32,19)
    box(d.light,s*29,19.31,-537,27.11,1.64,3.12)
    for(let i=0;i<12;i++)paint(d,i%3?signal:chalk,s*26,.063,-520+i*23,1.82,15)
    if(mid)for(let i=0;i<8;i++){
      const z=-533+i*34
      box(d.lip,s*71.74,27.7,z,9.32,49,2.22)
      box(d.light,s*66.84,23.8,z,1.28,23,1.62)
    }
  }
  pad(d,0,-336,271,200,29,40,10,d.hull,1.42)
  box(iron,0,33.7,-236,196,9,2.71)
  box(d.dim,0,36,-234.41,176,1.36,1.18)
  for(const s of sides)box(d.service,s*89,14.7,-252,25,29.76,21.94,1.74)
}

function promontory(d:Yard){
  const {box,mid}=d
  pad(d,-1004,-890.5,624,521,-157,-91.86,54,iron,3.41)
  pad(d,-987,-898.5,734,683,-95,21,71,quartz,3)
  freightSill(d,iron)
  pad(d,-993,-900,870,788,107.44,134,57,deck,2.8)
  gravingEdge(d)
  // The carrier bed advances between the sidewalls of the gantry.
  pad(d,-988,-401,554,274,64,124,41,d.spine,1.42)
  pad(d,-988,-399,541,266,123.53,133.986,39,deck)
  track(d,-988,134,-1045,-510,211,1)
  track(d,-988,133.986,-510,-292,211,1)
  prow(d,-988,134,-266,221,68,3)
  for(const s of sides){
    const x=-989+s*302
    pad(d,x,-745,118,445,133,159,9,iron,.74)
    slab(d,[x,174,110,56,14],-663,-596,quartz,1.52)
    jamb(d,[x,174,96,48,9],-596.34,12.4,5.37,cast)
    intake(d,x,174,-595.87,77,32,12)
    for(const e of sides)box(d.lip,x+e*26,157,-554,16,22,57,1.3)
    box(ink,x,150,-534,99,14,19)
    box(s===1?lamp:d.light,x,150,-524.12,82,3,2)
    if(mid)lining(d,x,69,-503.27,111,61,4,weld,2)
  }
}

// Two 580 m long buttresses take the entire lift shop. The cut back
// beneath the hood and its shutter is a working volume, over 220 m tall.
function hangar(d:Yard){
  const {box,mid,fine}=d
  for(const s of sides){
    const x=s<0?-1330:-655
    pad(d,x,-900,183,584,133.42,385,33,d.spine,1.99)
    pilaster(d,x,-609,148,368,98,10,quartz)
    const edge=s<0?-1240:-745
    for(let i=0;i<5;i++){
      const z=-1025+i*84
      box(iron,edge,246,z,11,217,34)
      box(weld,edge-s*6.4,254,z,8.3,212,10.64)
      box(d.dim,edge-s*10.21,255,z,1.52,161,4.12)
    }
    for(let j=0;j<2;j++){
      const y=207+j*91
      box(cast,x+s*89,y,-882,5.62,53,413)
      box(d.glass,x+s*92,y,-881,2.38,32.4,409)
      if(mid)for(let k=0;k<13;k++){
        box(k%4?d.sheen:lamp,x+s*93.37,y,-1066+k*31,1.81,17.2,14.3)
        box(d.lip,x+s*94,y+1.27,-1054+k*31,5.33,46,2.56)
      }
    }
  }
  pad(d,-989.5,-1138.75,819,108.5,133.51,414,31,iron)
  carrierBack(d)
  // Interrupted locking seam on the rear shutter. Nothing runs across
  // the free carrier floor above the approach marks.
  slab(d,[-988,244,467,218,[8,8,38,38]],-1087,-1073,ink,2.62,weld)
  for(const s of sides){
    const x=-988+s*108
    slab(d,[x,246,214,196,14],-1075,-1064,d.spine,2.32,stress)
    for(let i=0;i<7;i++){
      const y=162+i*27
      box(i===5?cast:iron,x,y,-1063,182,18,5.27)
      if(mid){
        box(i===3?d.dim:weld,x,y+4,-1060,167,2.47,2.68)
        for(const a of sides)box(weld,x+a*84,y-4,-1060.27,5.75,9.82,3.19)
      }
    }
    box(d.light,-988+s*3,241,-1062,2.52,173,4.35)
  }
  pad(d,-993,-911,872,612,366,413,32,iron,2.83)
  pad(d,-993,-908,856,593,410,448,37,quartz,1.86)
  lining(d,-993,430,-612,716,26,10,quartz,5)
  for(let i=-3;i<=3;i++){
    const x=-988+i*61
    box(ink,x,368,-838,31,7,421)
    for(let j=0;j<5;j++){
      const z=-991+j*73
      box(i%2?lamp:daylight,x,364.2,z,11,1.26,51)
      d.g.lamp([x,363,z],lamp[0],6.9)
    }
  }
  pad(d,-963,-1064,762,258,445,493,25,iron,1.38)
  pad(d,-1002,-1065,271,253,490,538,23,d.spine,1.67)
  bay(d,-1002,516,-938.86,205,38,d.hull,17)
  for(const s of sides){
    box(cast,-1002+s*89,540,-1062,36,7.44,147,1.73)
    beacon(d,-1002+s*89,543.66,-1004,2.21,1.16)
    const p=-993+s*307
    box(ink,p,493,-1062,117,2.84,189)
    for(let j=0;j<7;j++){
      box(j===6?verdigris:stress,p,494.57,-1137+j*24,108,4.27,12.71)
      if(fine)for(let k=-4;k<=4;k++)
        box(zinc,p+k*11.74,496.71,-1137+j*24,1.48,.771,14)
    }
  }
  slab(d,[-988,394,318,36,6],-605.65,-601,cast,1.52)
  legend(d,'RANGE',-988,394,-600.98,257,21,daylight)
}
