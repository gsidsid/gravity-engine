import { type Yard, sides, ink, zinc } from '../../../urban/admiralty/works'
import { metal } from '../../../port/metalwork'
import { X, Y, Z } from '../../../vessel/geometry'
import { coat, seat, pier, web, trench, seal } from '../../summits/section'
import { alloy, bloom, casting, fired, oil, refractory, warning } from '../../summits/copperCast'
import { hood, runner, screen } from '../../summits/duct'
import { lamp, legend } from '../../fabric/armour'
import { iron, scale, nickel, oxide, cinder, liner, pilot, pipeway } from '../scrubberLines'
import { type Book, interval } from '../plan'
import { inland, returnWall } from '../reveal'
import { brass, gallery, hatch, ochre, path, rail, strip, work } from './fabric'
import { exchange, thrust, slide, feet, furnace, heat } from './copper'
import { cooling, finishing, rollingBoxes } from './rolling'

const piston=metal.turned(0xb1a99c)
const patina=metal.enamel(0x43605a)
const amber=metal.optic(0xfcac62)
const casing=metal.grit(0x705747)

// Inventory is split around the stock path, the press throat and the
// open vents above the two settling towers. A separate gate is not
// introduced here. The slitting line follows the existing ash transom.
export function plateWorks(book:Book){
  book('hot metal bearings',feet.slice(0,3),exchange)
  book('exchanger thrust',feet.slice(3,5),thrust)
  book('exchanger slide',feet.slice(5),slide)
  book('charge return',furnace,heat)
  book('plate rollers',rollingBoxes.slice(0,3),cooling)
  book('cold rollers',rollingBoxes.slice(3),finishing)
  book('hydraulic die',[
    interval(1000,1515,-126,97,280,326),
    interval(1003,1462,-124,12,321,460),
    interval(1003,1086,65,100,320,456),
    interval(1360,1441,65,100,320,455),
    interval(1108,1334,6,65,320,354),
    interval(1106,1320,2,65,370,411),
    interval(1127,1201,-9,65,403,456),
    interval(1227,1301,-9,65,403,456),
    interval(984,1494,-117,96,446,508),
    interval(1401,1483,39,92,416,447),
    interval(1044,1394,-99,77,505,541),
  ],press)
}

// Forged crosshead with two long ram bores, wipers, steel piston
// liners and a distinct removable gland on each cylinder. A single
// plunger axis is used from the moving platen to the roof yoke.
function cylinder(d:Yard,x:number){
  const {t,mid,fine}=d
  const n=fine?48:mid?32:16,z=29
  t.turn(piston,[x,0,z],[[404.91,0],[404.91,17.221],[409.62,17.221],
    [411.32,14.641],[442.2,14.641],[442.2,0]],n,[Y,Z,X])
  t.turn(iron,[x,0,z],[[425.33,0],[425.33,24.612],[429.15,26.93],
    [442.62,26.93],[446.12,31.67],[462,31.67],[462,0]],n,[Y,Z,X])
  t.pipe(brass,[x,425.01,z],[x,427.33,z],24.741,n)
  t.pipe(oxide,[x,436.32,z],[x,441.88,z],29.14,n)
  t.pipe(ink,[x,432.51,z],[x,433.87,z],27.12,n)
  if(mid)for(let i=0;i<16;i++){
    const a=i*Math.PI/8,u=x+20.73*Math.cos(a),v=z+20.73*Math.sin(a)
    t.pipe(nickel,[u,423.2,v],[u,425.43,v],1.199,6)
    if(fine)t.pipe(zinc,[u,422.839,v],[u,423.5,v],.559,9)
  }
}

// The polished dies are bent around the section used by the plate on
// the bed. The bolsters and rim seals share measured ledges at both ends.
function die(d:Yard) {
  const {t,box,mid,fine}=d
  seat(d,iron,[1113,1330,321,330,8,61],7.11)
  seat(d,cinder,[1119,1328,328,337.992,13,59],3.719)
  const blank=metal.turned(0xb78660)
  t.loft(blank,[[1122,1.32,16,1.16,339.302,36],[1154,1.32,16,1.16,339.302,36],
    [1199,1.32,16,1.16,347.13,36],[1241,1.32,16,1.16,347.13,36],
    [1286,1.32,16,1.16,339.302,36],[1323,1.32,16,1.16,339.302,36]])
  web(d,nickel,[[1154,335],[1286,335],[1286,338],[1241,345.82],[1199,345.82],[1154,338]],17,55)
  // Leave daylight below the lifted tool and between its side clamps.
  for(const x of [1163,1263])cylinder(d,x)
  casting(d,oil,1213,383.67,406.61,210,7,59,6.41,1.384)
  seat(d,bloom,[1112,1314,374,385,13,57],6.32)
  seat(d,nickel,[1136,1291,370.11,375,16,54],3.457)
  for(const x of [1124,1171,1255,1302]){
    box(iron,x,396,59.12,12.38,19.73,4.123,.74)
    if(mid)for(const h of [391,401]){
      t.pipe(alloy,[x,h,60.66],[x,h,62.181],2.33,8)
      if(fine)t.pipe(ink,[x,h,62.09],[x,h,62.482],1.36,6)
    }
  }
  strip(d,1213,387.16,59.27,40,work,.18)
  coat(d,ochre,[1132,1308,328.29,329.74,60.97,61.78])
  for(const s of sides)d.g.lamp([1213+s*57,370.05,41],amber[0],8.5)
}

function knuckle(d:Yard,x:number,hand:number) {
  const {box,mid,fine,t}=d
  // Each cheek wraps the rear forging. The front return stops outside
  // the journal end, leaving a continuous line between the bearings.
  seat(d,iron,[x-32,x+32,320.14,462,66,87],7)
  casting(d,oxide,x,323,450,54,84.41,93,6.4,1.81)
  runner(d,x-hand*13,329,444,93,98,7.41,alloy)
  const u=x+hand*9
  coat(d,seal,[u-7,u+7,331,443,92.87,93.34],2.21)
  t.pipe(piston,[u,334,95],[u,441,95],2.48,mid?14:8)
  for(let i=0;i<4;i++){
    const y=342+29*i
    box(scale,u,y,94.12,12.42,7.81,6.91,.88)
    box(i===0?pilot:brass,u,y+1.21,97.16,9.42,1.74,1.649)
    if(fine)for(const s of sides)t.pipe(zinc,[u+4.23*s,y-1.616,97.39],[u+4.23*s,y-1.616,98.11],.71,7)
  }
}

function flywheel(d:Yard) {
  const {t,mid,fine}=d,x=1459.6,y=474.2,n=fine?48:mid?28:16
  // A horizontal drive axle enters the side return. It is a solid
  // stepped forging, with cooling pockets between paired radial dogs.
  t.turn(cinder,[x,y,0],[[40,0],[40,26.81],[61,29.84],[69,29.84],
    [72.18,27.49],[72.18,0]],n,[Z,X,Y])
  t.pipe(nickel,[x,y,69.21],[x,y,75.34],25.68,n)
  t.pipe(ink,[x,y,74.98],[x,y,77.13],23.33,n)
  t.pipe(oxide,[x,y,76.19],[x,y,89.44],12.24,n)
  t.pipe(brass,[x,y,88.71],[x,y,91.263],8.31,n)
  for(let j=0;j<8;j++){
    const a=j*Math.PI/4,u=Math.cos(a),v=Math.sin(a)
    t.beam(iron,[x+u*11,y+v*11,78.13],[x+u*25.4,y+v*25.4,78.13],6.23,7.17)
    if(mid)t.pipe(alloy,[x+u*21,y+v*21,81],[x+u*21,y+v*21,82.9],1.74,7)
  }
}

function yoke(d:Yard){
  const {mid,box,t,fine}=d
  pier(d,fired,[989,1486,448,487,-112,69],25,3.32,{
    rear:[[456,475,'return',61]],west:[[461,480,'office',7]],
  })
  // The inscription is built into the lighter ceramic rim of the press,
  // away from the serial marks on the removable refractory cheeks.
  casting(d,liner,1192,449,492,405,63,80,13,3.74)
  coat(d,patina,[1085,1315,460,484,79.22,82.62],4.91)
  legend(d,'PLATE MILL',1201,472,82.64,196,17.61,lamp)
  path(d,1050,1342,456.21,80.23,4,work)
  flywheel(d)
  pier(d,casing,[1022,1403,482,506,-93,62],15,1.823,{
    front:[[489,500,'office',28]],rear:[[488,502,'return',36]],
  })
  // Stagger the pressure returns. Leave exposed couplings accessible
  // from a transverse walk below each manifold.
  seat(d,oil,[1080,1361,504,518,-78,46],15)
  for(const [i,x] of [1163,1263].entries()){
    seat(d,scale,[x-34,x+34,517,531,-6,61],9.84)
    t.pipe(brass,[x,530.1,29],[x,535.27,29],22.31,mid?28:16)
    t.pipe(iron,[x,534.71,29],[x,536.03,29],19.73,mid?28:16)
    for(const s of sides){
      const u=x+s*12.81
      pipeway(d,i===0?oxide:alloy,[[u,521,13],[u,533,-2],[u,533,-49],[u,519,-63],[u,512,-63]],3.91,X)
      if(fine)for(let j=0;j<3;j++)
        t.pipe(zinc,[u,535,-41+j*14],[u,538,-41+j*14],.673,8)
    }
  }
  box(trench,1218,518,-19,260,1.357,8)
  if(mid)rail(d,1101,1330,518.65,-17.14)
  warning(d,1098,-56,517.87,17.63,1.97)
  warning(d,1346,-53,517.76,12.41,1.693)
}

function press(d:Yard){
  // The two halves deliver their thrust to the recovery tower and to
  // the moving bearing without spanning the 73 m passage beneath it.
  pier(d,d.hull,[1005,1512,281,322,-121,85],19,2.64,{
    front:[[291,310,'office',123]],east:[[290,311,'view',7]],
  })
  seat(d,iron,[1007,1472,319,325,-104,79],9)
  pier(d,cinder,[1011,1459,321,453,-113,1],16,1.94,{
    rear:[[343,361,'view',74],[388,411,'return',31]],east:[[353,392,'return',8]],
  })
  for(const x of [1082,1369])refractory(d,x,333,444,62,-1,10,x, x===1369)
  knuckle(d,1048,-1)
  knuckle(d,1398,1)
  die(d)
  yoke(d)
  const back=inland(d,1228,-113)
  casting(back,scale,0,413,436,309,-1.2,6.61,8.91,1.54)
  hood(back,0,424,6.61,161)
  const end=returnWall(d,1011,-58,-1)
  screen(end,0,386,61,47,-2,6.47,casing)
  // Inspection screens face into the throat from behind the forging.
  gallery(d,1226,433,2.61,182,14.62,96)
  coat(d,iron,[1116,1330,285,290,81.73,96.48])
  if(d.mid){
    for(const x of [1170,1278]){
      hatch(d,x,290,84.98,'H2')
      rail(d,x-47,x+47,290,95.51)
    }
  }
}
