import { type Yard, sides, rib, zinc } from '../../../urban/admiralty/works'
import { metal } from '../../../port/metalwork'
import { X, Z } from '../../../vessel/geometry'
import { coat, seat, pier, web, trench } from '../../summits/section'
import { casting, alloy, fired, slag, feed, bloom, binder, warning } from '../../summits/copperCast'
import { hood, screen } from '../../summits/duct'
import { cast, legend, pad, weld } from '../../fabric/armour'
import { interval } from '../plan'
import { inland } from '../reveal'
import { scale, iron, pilot, pipeway, liner } from '../scrubberLines'
import { brass, chord, gallery, hatch, path, rail, work, strip, tread } from './fabric'

// These are the three existing solid roofs on the east side of Copper:
// rear of the exchange, the recovery tower and the east bearing of the
// exchanger. The transfer bucket and its two gantries remain in the open.
export const feet=[
  interval(534,750,-68,-25,47.41,103),
  interval(484,788,-87,2,101,186),
  interval(450,793,-102,61,185,303),
  interval(1078,1162,-127,37,242.08,264),
  interval(1050,1214,-112,61,260,296),
  interval(1414,1476,-127,-54,189.06,216),
  interval(1369,1568,-132,54,215,312),
]

const rust=metal.grit(0x704236)
const slagpot=metal.carbon(0x413935)

function exchange(d:Yard){
  const {mid,fine,t}=d
  // Offset flanges: neither diagonal bears on one of the iron skips
  // or the hot chimney lips at u=442 and u=870. A v-shaped opening
  // separates the two legs of the charging fork at +200 m.
  seat(d,iron,[537,747,47.43,58.62,-66.5,-27.5],7.4)
  seat(d,bloom,[543,741,58.41,91.47,-64,-30],4.19)
  seat(d,scale,[541,742,89.42,104.38,-66.12,-27.91],7.81)
  for(const [l,r,delta] of [[550,625,-68],[657,733,42]]){
    web(d,fired,[[l,101],[r,101],[r+delta,276],[l+delta,276]],-64,-29)
    const x=(l+r)*.5
    for(const s of sides){
      const a=x+s*21
      t.beam(alloy,[a,105,-29],[a+delta,278,-29],9.41,6.27,mid?1.21:0)
      t.beam(rib,[a,105,-64],[a+delta,278,-64],12.77,13.52,mid?1.33:0)
      if(mid)for(let j=0;j<6;j++){
        const q=(j+.5)/6,y=105+173*q,p=a+delta*q
        coat(d,slag,[p-7.43,p+7.43,y-3.23,y+3.23,-32,-23.51],1.61)
        if(fine)for(const k of sides)t.pipe(zinc,[p+4.19*k,y,-24],[p+4.19*k,y,-22.92],.961,8)
      }
    }
    // The line goes through the deck into the induction house.
    pipeway(d,brass,[[x,102,-46],[x,139,-46],[x+delta*.76,211,-46],[x+delta,232,-46],
      [x+delta,302,-46]],7.54,Z)
  }
  pier(d,slagpot,[550,737,100.23,142,-65.63,-30.62],7.91,1.618,{
    front:[[111,126,'office',34]],rear:[[107,130,'return',36]],
  })
  // The charging control room sits at the knee, accessible from
  // inside the freight return. Its underhung side is visible on approach.
  web(d,binder,[[487,254],[540,197],[725,197],[778,254],[778,286],[487,286]],-48,31)
  pier(d,rust,[531,733,212,263,-37.12,43.87],15,2.384,{
    front:[[220,233,'office',11],[236,253,'view',6]],east:[[225,249,'return',3]],
  })
  coat(d,iron,[510,751,254,267,34.66,50.12],3.71)
  path(d,534,725,262,50.08,5,pilot)
  coat(d,rib,[549,713,210,216,29.37,52.7],2.59)
  if(mid){
    for(const x of [576,687]){
      coat(d,scale,[x-6,x+6,215.74,225.22,42.58,47.77],.98)
      hatch(d,x,216,47.71,'C2')
      rail(d,x-23,x+23,216,51.83)
    }
  }
  chord(d,[[457,-79,5,276,295],[515,-99,53,263,295],
    [744,-99,53,263,295],[791,-76,21,276,295]],rust,4.39)
}

// A floating bearing at each end of the waste heat exchanger. The
// shoreward block takes axial thrust, the thinner one slides on bronze.
function recovery(d:Yard){
  const {mid,t,fine}=d
  seat(d,iron,[1083,1157,242.11,250.83,-124,34],8.16)
  seat(d,bloom,[1086,1155,250.17,263.42,-121,33],7.73)
  web(d,scale,[[1093,261],[1150,261],[1210,295],[1052,295]],-108,29,d.lip)
  for(const s of sides){
    const z=s===1?29:-108
    for(let i=-1;i<=1;i++){
      const x=1122+i*26
      t.beam(alloy,[x,260.477,z],[x+i*27,291,z],7.71,5.42,.84)
    }
  }
  seat(d,trench,[1420,1472,189.08,197.42,-125,-58],8.27)
  seat(d,brass,[1422,1470,197.07,201.87,-122,-61],6.71)
  seat(d,iron,[1418,1474,201.24,219.45,-124,-58.2],7.24)
  web(d,d.hull,[[1422,215.74],[1470,215.74],[1565,306],[1372,306]],-118.33,-69,alloy)
  // The front knee meets the same casting. Its inclined brace stays
  // above the channel crossing from one side of the vessel to the other.
  t.beam(rust,[1446,219,-89],[1446,296,29],40.12,37.61,2.83)
  t.beam(iron,[1448,230,-93],[1448,297,5],21.43,52.43,1.54)
  casting(d,rust,1455,263,294,101,-74,-64,7.52,1.72)
  if(!mid)return
  for(const x of [1425,1467]){
    t.pipe(weld,[x,199,-84],[x,199,-57],1.11,12)
    if(fine)t.pipe(nickelPin,[x,199,-58.77],[x,199,-55.92],1.47,9)
  }
}
const nickelPin=metal.turned(0xb3a489)

export function copperFeet(d:Yard) {
  exchange(d)
  recovery(d)
}

export const furnace=[
  interval(383,798,11,75,290,345),
  interval(478,810,-105,86,290,410),
  interval(506,701,-93,72,404,434),
  interval(780,1016,-91,-47,292,353),
]

// The long return at the rear of the roller path is a pressure duct,
// dog-legged into the heat exchanger. Two stack openings below stay
// completely clear in plan, including all the way to the sky.
function returnDuct(d:Yard) {
  const {box,mid}=d
  for(const [y,r] of [[306,10.87],[336,8.84]]){
    pipeway(d,y<320?iron:rust,[[788,y,-69],[1011,y,-69]],r,Z)
    for(const x of [816,983]){
      box(weld,x,y,-69,13.41,r*2.18,r*2.28,1.54)
      if(mid)box(brass,x,y,-69,6.46,r*2.27,r*2.43)
    }
  }
  for(const x of [816,983])box(bloom,x,322,-69,9.886,56,13.41)
}

// Deposited copper scale, a sheltered inspection ledge and one
// refractory shuttle disappearing behind the screen at the inlet.
export function heat(d:Yard){
  const {mid,fine,box,t}=d
  returnDuct(d)
  chord(d,[[384,14,47,323,342],[464,14,69,295,342],[531,14,69,295,342]],slag,3.76)
  pier(d,scale,[485,802,291,409,-101,73],20,2.49,{
    front:[[305,323,'return',36]],west:[[337,376,'shutter',7]],
    rear:[[320,333,'office',12],[356,388,'return',14]],
  })
  web(d,rust,[[484,316],[518,294],[759,294],[804,316],[804,325],[484,325]],-70,64)
  for(const s of sides){
    const x=s<0?520:750
    casting(d,bloom,x,326,397,38,70,80,6.14,1.17)
    feed(d,x,78.62,331,394,3.527,brass,73)
  }
  casting(d,fired,635,336,390,182,67,79,8.62,2.183)
  screen(d,635,373,166,23,78.73,83,iron)
  gallery(d,635,348,80.67,149,13.379,88)
  strip(d,635,356.85,79,116,work,.13)
  const rear=inland(d,647,-101)
  hood(rear,0,345,0,175)
  coat(d,iron,[512,733,393.1,405.2,72.6,75.12],1.47)
  legend(d,'CHARGE',619,399,75.14,111,9.18,liner)
  // Leave most of the top free for changeout work, and divide a single
  // fan bank into its three full-width cooling ducts with common supply.
  pad(d,605,-13,182,141,406.53,417.87,14,d.hull,1.36)
  for(let i=0;i<3;i++){
    const x=555+52*i
    casting(d,slag,x,414,426-i*2,46,-76,42,2.827,.941)
    screen(d,x,420-i,31,6,-0.24+42,45.34,d.service)
    pipeway(d,i===2?brass:iron,[[x,383,-58],[x,416,-58],[x,426,-48],[x,426,26],[x,414,38],[x,390,38]],3.13,X)
  }
  warning(d,526,39,417.35,10.96,1.35)
  if(!mid)return
  box(cast,436,339,40,52,6.46,29,.566)
  for(const z of [29,49]){
    box(tread,434,343,z,45.39,2.17,8.36,.61)
    if(fine)for(let j=-4;j<=4;j++)box(iron,434+j*4.42,344.13,z,2.39,.51,7.81)
  }
  for(const s of sides)t.pipe(zinc,[421,342,40+s*4],[512,342,40+s*4],1.223,9)
  path(d,526,727,327,73.03,4,work)
}
