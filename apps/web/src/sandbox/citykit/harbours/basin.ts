import { type Yard, sides, ink, rib } from '../../urban/admiralty/works'
import { metal } from '../../port/metalwork'
import { pad } from '../fabric/armour'
import { type Book, interval } from './plan'
import { supports } from './piles'
import { scrubbers } from './scrubbers'
import { coupling } from './coupling'
import { hull } from './hull'
import { slipwayStores } from './slipwayStores'
import { breastwork } from './slipwayStoresWall'
import { railhead, railheadBoxes } from './railhead'
import { returnWall } from './reveal'
import { freightBoxes, stevedore } from './stevedore'
import { ballast } from './ballast'
import { dockmouth } from './dockmouth'
import { caisson } from './stopgate'
import { derrick } from './derrick'
import { wash } from './wash'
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
      interval(x-79,x+79,358,407,-325,-20),
      ...(s<0?[interval(x+84,x+127,-477,327,-342,-11)]:freightBoxes(x-88))
    ],d=>abutment(d,x,s))
    book(s<0?'repair depot':'drum depot',railheadBoxes(x,s),d=>railhead(d,x,s))
  }
  book('stop gate',[
    interval(-1735,-1156,-618,-479,-342,38),
    interval(-1683,-1207,-617,-509,36,83)
  ],caisson)
  book('settling bed',[
    interval(1000,1770,-621,176.3,-129,-16.948),
    interval(1032,1742,-610,118,-189,-127)
  ],filtration)
  supports(book,-753,'wet wall',[
    [1602,-101,105,-188],[1075,-601,64,-187],
  ])
  supports(book,-753,'pump house',[
    [-1592,315,97,-454],[-1742,145,63,-454],[-1097,-214,42,-454],[-1097,56,42,-454],
    [-1290,-547,50,-454],[-1400,-517,56,-454],[-1824,-562,53,-384],
  ])
  coupling(book)
  scrubbers(book)
  derrick(book)
  const vessel=hull()
  book(vessel.name,vessel.solid,vessel.draw)
  slipwayStores(book)
}

function filtration(d:Yard){
  const {box,mid}=d
  pad(d,1387,-246,710,728,-189,-128,42,d.spine,1.71)
  // Pull the structural wall 47 m behind the existing upper nosing.
  // The rear bearing, ash transom seat and deck stay on their datums.
  pad(d,1385,-247.5,770,747,-129,-39,43,mud,2.96)
  pad(d,1385,-224,767,791,-40,-17,42,manganese,.88)
  // Galvanic isolation joints between each row of refractory plates.
  if(mid)for(let i=0;i<15;i++){
    paint(d,rib,1057+i*47,-17+.009,-226,.65,694)
    paint(d,coal,1384,-17+.027,-567+48*i,681,.67)
  }
  wash(d)
  for(let i=0;i<5;i++){
    const x=1121+i*132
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
  breastwork(d,x,s)
  pad(d,x,-109,171,1013,-21,12,22,mud,1.7)
  dockmouth(d,x,s)
  if(s<0)ballast(returnWall(d,x+88,-74,1))
  else stevedore(returnWall(d,x-88,-74,-1))
}
