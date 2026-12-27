import { type Yard, sides, ink, rib } from '../../urban/admiralty/works'
import { metal } from '../../port/metalwork'
import { pad, intake, weld, cast, slab, lamp, rooms, jamb } from '../fabric/armour'
import { type Book, interval } from './plan'
import { supports } from './piles'
import { scrubbers } from './scrubbers'
import { hull } from './hull'
import { derrick } from './derrick'
import { lining } from './tracery'
import { prow, paint } from './sill'

const mud=metal.grit(0x594e46)
const manganese=metal.satin(0x6d6457)
const coal=metal.carbon(0x332f2c)
const iron=metal.enamel(0x593e35)
const ore=metal.grit(0x8d755f)
const pale=metal.ceramic(0xc1b39f)

export function basin(book:Book) {
  // Copper landing. The bow door is open to the city, looking along a
  // 574 m wide trench. Sidewalls, bottom, caisson and lifting gear each
  // have their own contact intervals. Keep the yaw clearance at the top.
  book('dock floor',[
    interval(-1910,-982,-618,410,-385,-341.38),
    interval(-1812,-1008,-588,326,-455,-383)
  ],bowl)
  for(const s of sides){
    const x=s<0?-1821:-1070
    book(s<0?'ballast wall':'outlet wall',[
      interval(x-88.5,x+88.5,-618,400,-342,12),
      interval(x-79,x+79,398,407,-318,-29),
      interval(x-s*95-10,x-s*95+10,-497,361,-342,-11)
    ],d=>abutment(d,x,s))
  }
  book('stop gate',[
    interval(-1735,-1156,-618,-479,-342,38),
    interval(-1683,-1207,-617,-509,36,83)
  ],caisson)
  book('settling bed',[
    interval(1000,1770,-621,176.3,-129,-16.948),
    interval(1032,1742,-610,118,-189,-127),
    interval(986,1001,-105,85,-121,-42)
  ],filtration)
  supports(book,-753,'wet wall',[
    [1602,-101,105,-188],[1075,-601,64,-187],
  ])
  supports(book,-753,'pump house',[
    [-1592,315,97,-454],[-1742,145,63,-454],[-1097,-214,42,-454],[-1097,56,42,-454],
    [-1290,-547,50,-454],[-1400,-517,56,-454],[-1824,-562,53,-384],
  ])
  scrubbers(book)
  derrick(book)
  const vessel=hull()
  book(vessel.name,vessel.solid,vessel.draw)
}

function filtration(d:Yard){
  const {box,mid}=d
  pad(d,1387,-246,710,728,-189,-128,42,d.spine,1.71)
  pad(d,1385,-224,770,794,-129,-39,43,mud,2.96)
  pad(d,1385,-224,767,791,-40,-17,42,manganese,.88)
  box(d.spine,993.5,-81,-10,15,78,190)
  // Galvanic isolation joints between each row of refractory plates.
  if(mid)for(let i=0;i<15;i++){
    paint(d,rib,1057+i*47,-17+.009,-226,.65,694)
    paint(d,coal,1384,-17+.027,-567+48*i,681,.67)
  }
  for(let i=0;i<5;i++){
    const x=1121+i*132
    lining(d,x,-78,172.7,127,52,4,mud,i)
    box(ink,x,-46.55,172.78,117,8.34,1.78)
    box(i===1?d.fire:d.light,x,-47,173.65,92,2.82,.63)
  }
}

function bowl(d:Yard){
  const {box,mid}=d
  pad(d,-1410,-131,804,914,-455,-384,41,coal,1.36)
  pad(d,-1446,-109,928,1018,-385,-351,24,d.spine,1.99)
  pad(d,-1446,-109,925,1014,-352,-342,23,mud)
  prow(d,-1446,-342,398,329,42,4)
  for(let i=0;i<17;i++){
    const z=-453+i*51
    paint(d,manganese,-1445,-341.957,z,542,50)
    for(const s of sides){
      const x=-1445+s*166
      paint(d,ink,x,-341.923,z,29,48.4)
      paint(d,i%4?d.lip:pale,x,-341.876,z,3.62,43)
      paint(d,iron,x+s*31,-341.917,z,24,45.38)
      if(mid){
        for(let j=-1;j<=1;j++)paint(d,ink,x+31*s,-341.866,z+j*11,19,7.46)
      }
    }
    if(i%3)paint(d,ore,-1445,-341.849,z,8,36)
  }
  for(const s of sides)box(d.lip,-1445+s*264,-342.04,-35,2.7,.61,759)
}

function abutment(d:Yard,x:number,s:number){
  const {box,mid,fine}=d
  pad(d,x,-109,176,1018,-342,-18,25,d.spine,3.24)
  pad(d,x,-109,171,1013,-21,12,22,mud,1.7)
  slab(d,[x,-175,147,283,[27,27,12,12]],397,403,cast,2,iron)
  jamb(d,[x,-175,137,271,[24,24,9,9]],402,4.72,7.71,ore)
  for(let i=0;i<5;i++)intake(d,x,-260+i*45,403.16,99,36,8,manganese)
  for(let j=0;j<8;j++){
    const z=-427+101*j,x1=x-s*86
    const wall=s<0?iron:coal
    // Rail keys and reaction shoes project into the cut, always below
    // the spreader. Tall risers break the outer face at each pump bay.
    box(wall,x1,-173,z,18,290,94,5.4)
    box(ink,x1-s*9,-163,z,2.19,254,67)
    for(const k of sides){
      box(d.lip,x1-s*12,-164,z+k*34,10,274,7,.96)
      if(mid)for(let i=0;i<8;i++)box(i===4?d.light:weld,x1-s*17,-279+i*32,z+k*34,2.67,7.81,8.44)
    }
    if(s>0&&j%3===1){
      for(let i=0;i<8;i++){
        box(d.service,x1-s*10,-254+i*26,z,10,19,57,1.11)
        box(i===6?lamp:d.glass,x1-s*15,-249+i*26,z,1.87,5.14,53)
      }
    }else{
      for(let j=-1;j<=1;j++){
        const r=z+j*15.37
        d.t.pipe(j===0?d.lip:ore,[x1-s*10,-294,r],[x1-s*10,-35,r],6.24,fine?18:10)
        if(mid)for(let i=0;i<5;i++)box(weld,x1-s*11,-267+i*48,r,15.23,4.41,14.18)
      }
    }
    box(ink,x+s*86.34,-181,z,3.92,256,64)
    for(const k of sides)box(ore,x+s*86.35,-184,z+k*26,4.26,269,9.83)
  }
}

function caisson(d:Yard){
  pad(d,-1445.5,-550,574,136,-342,38,14,mud,1.6)
  for(const s of sides){
    const x=-1445+s*132
    slab(d,[x,-158,264,336,16],-485,-481.63,iron,1.34)
    for(let i=0;i<10;i++){
      const y=-298+i*31.24
      d.box(i%4?d.lip:ore,x,y,-482,231,23,1.98)
      if(d.mid)d.box(d.spine,x,y,-481.74,210,11,1.42)
    }
  }
  pad(d,-1445,-565.5,476,103,36,76,19,cast,1.52)
  rooms(d,-1445,58,-514.12,385,23,78)
  d.box(manganese,-1445,78,-566,427,6.38,89,2.14)
}
