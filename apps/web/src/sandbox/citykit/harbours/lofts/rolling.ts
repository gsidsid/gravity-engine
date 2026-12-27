import { type Yard, sides, ink, zinc } from '../../../urban/admiralty/works'
import { X, Y, Z, type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { coat, seat, trench, web } from '../../summits/section'
import { casting, brick, alloy, oil, warning } from '../../summits/copperCast'
import { cast, intake, legend, lamp, weld } from '../../fabric/armour'
import { interval } from '../plan'
import { iron, nickel, oxide, scale } from '../scrubberLines'
import { brass, chord, gallery, hatch, ochre, path, rail, tread, strip, work } from './fabric'
import { returnWall } from '../reveal'

const roll=metal.turned(0x908579)
const slab=metal.turned(0x995231)
const heat=metal.optic(0xf27435)
const black=metal.elastic(0x261f1e)

export const rollingBoxes=[
  // At the ash transom this 52 m wide conveyor and the separate duct
  // pass on either side of an actual open-air furnace vent.
  interval(792,1041,13,65,292,343),
  interval(797,811,14,60,317,361),
  interval(1012,1120,13,64,318,342),
  interval(1317,1614,13,76,315,348),
  interval(1466,1687,-91,90,288,390),
  interval(1494,1631,-87,48,379,414),
  interval(1444,1504,-83,17,333,373),
]

// Each driven spindle passes through the side bearings. The unpainted
// band is 39 m across, matching the internal width of the press.
function roller(d:Yard,x:number,j:number){
  const {mid,fine,t,box}=d
  const centre:V=[x,332.4,0]
  // Retain an upper tangent precisely on the running surface at every
  // range. Induction plate runs at y=338 and cannot sink between rolls.
  const n=fine?28:mid?16:8
  t.turn(roll,centre,[[15.76,0],[15.76,3.24],[17.09,3.24],[17.94,5.6],
    [54.72,5.6],[55.48,3.24],[59.23,3.24],[59.23,0]],n,[Z,X,Y])
  if(!mid)return
  t.turn(j%5?iron:oil,centre,[[57.81,0],[57.81,4.24],[60.62,4.24],[61.91,3.33],[61.91,0]],n,[Z,X,Y])
  t.pipe(nickel,[x,332.4,61.44],[x,332.4,62.483],1.73,n)
  box(j%4?scale:oxide,x,325.8,57.4,6.81,7.53,4.35,.72)
  if(!fine)return
  for(let k=0;k<6;k++){
    const a=k*Math.PI/3,p=x+2.68*Math.cos(a),h=332.4+2.68*Math.sin(a)
    t.pipe(zinc,[p,h,61.64],[p,h,62.24],.272,6)
  }
  for(const z of [19,54.08])t.pipe(brass,[x,332.4,z-.32],[x,332.4,z+.32],5.67,24)
}

function run(d:Yard,a:number,b:number,hot:boolean) {
  const {mid,t,box}=d
  const n=Math.floor((b-a)/14)
  for(const z of [14.92,56.32]){
    box(iron,(a+b)*.5,324,z,b-a,8.63,3.25,.727)
    box(oil,(a+b)*.5,331,z,b-a-.721,8.18,2.17,.617)
    box(weld,(a+b)*.5,336.1,z,b-a-1.14,2.38,2.78)
  }
  for(let i=0;i<n;i++)roller(d,a+(b-a)*(i+.5)/n,i)
  if(hot){
    // Oxide is dull on the cooled top of the blank. Only the fresh cut
    // face and edge beneath the broken scale are incandescent.
    seat(d,slab,[874,1103,337.982,341.4,19.97,52.67],1.27)
    coat(d,heat,[878,1099,338.39,339.81,52.61,52.74],.277)
    coat(d,heat,[873.83,874.281,338.21,340.86,21.18,51.32],.11)
    seat(d,brick,[882,1045,341.23,341.54,21.62,52.31],1.128)
    for(const x of [887,947,1036])d.g.lamp([x,338.813,52.82],heat[0],5.7)
  } else {
    seat(d,alloy,[1330,1521,337.958,340.39,19.36,53.41],1.11)
    for(const x of [1353,1493]){
      box(ochre,x,340.43,36.12,2.23,.114,26.14)
      if(mid)t.beam(ink,[x-.938,340.53,28],[x+.938,340.53,32],.116,.631)
    }
  }
}

function hearth(d:Yard){
  const {t,mid}=d
  const face=returnWall(d,802,36)
  casting(face,oil,0,318,359,42,-.66,4,4.78,1.313)
  casting(face,black,0,327,349,39.77,3.44,4.72,3.11,.449)
  coat(face,heat,[-17.73,17.73,334.66,345.38,4.59,4.934],1.42)
  for(const q of sides){
    const u=19.36*q
    coat(face,scale,[u-1.094,u+1.094,329,355,4.27,5.9],.537)
    if(mid)t.pipe(nickel,[808.53,322,36-u],[808.53,357,36-u],1.014,10)
  }
  coat(face,alloy,[-19,19,347,353,3.77,7],1.25)
  strip(face,0,349.2,7.16,29.41,work,.04)
}

// Hanging mill colour lab and sampling line at the exposed return end.
// The two cooling lines above the gallery are coupled at the back and
// kept apart from the re-entry path of the stamped stock.
function quench(d:Yard) {
  const {t,mid,fine,box}=d
  web(d,scale,[[1469,293],[1589,293],[1671,321],[1671,356],[1469,356]],-83,5,alloy)
  web(d,scale,[[1473,294],[1587,294],[1670,321],[1473,321]],4,64,alloy)
  coat(d,iron,[1554,1669.93,319.71,355.77,4.13,68],4.17)
  coat(d,oxide,[1478,1557,320.167,354.32,64.05,68.41],4.83)
  seat(d,oil,[1479,1681,346,369,-90,74],18)
  seat(d,oxide,[1485,1672,361,381,-87,67],14)
  gallery(d,1568,367.37,75.61,126,14.98,21)
  casting(d,brick,1568,348.32,357.61,143,73,79.64,1.93,.621)
  legend(d,'GAUGE',1568,352.79,79.651,46.64,6.941,lamp)
  strip(d,1568,349.618,79.724,118.11,work,.174)
  intake(returnWall(d,1671,-12),0,333,.07,83,21,9)
  for(let i=0;i<2;i++){
    const x=1528+i*70
    seat(d,oil,[x-31,x+31,379.46,388.65,-79,43],8.49)
    const y=398
    t.turn(i===0?scale:brick,[x,y,0],[[-71,0],[-71,7.32],[-63,14.39],[26,14.39],
      [36,9.27],[36,0]],fine?36:mid?24:12,[Z,X,Y])
    for(const z of [-53,17]){
      t.pipe(nickel,[x,y,z-1.66],[x,y,z+1.66],15.27,fine?32:16)
      box(iron,x,386,z,35,10.84,8.88,1.12)
    }
    t.pipe(brass,[x,398,34],[x,398,44.31],7.03,mid?20:12)
    t.pipe(ink,[x,398,43.92],[x,398,45.54],4.86,mid?20:12)
    if(fine)for(let j=0;j<12;j++){
      const a=Math.PI*j/6,u=x+5.719*Math.cos(a),h=398+5.719*Math.sin(a)
      t.pipe(zinc,[u,h,44],[u,h,44.837],.388,7)
    }
  }
  warning(d,1651,32,380.86,8.39,1.23)
  const rear=returnWall(d,1668,22)
  if(!mid)return
  box(cast,1577,320,72.91,108,2.27,14.36,.316)
  for(const x of [1541,1613]){
    hatch(d,x,321.135,68,'Q4')
    rail(d,x-16,x+16,321.135,79.18)
  }
  intake(rear,0,368,4,18,9,6)
  path(d,1516,1621,337.41,68,4,lamp)
  if(fine)for(let j=0;j<6;j++)box(tread,1568+3.31*j,321.17,73,2.41,.131,8.34)
}

export function cooling(d:Yard){
  const {mid,box}=d
  chord(d,[[794,17,59,292,324],[835,14,63,308,324],
    [994,14,63,308,324],[1029,17,59,292,324]],nickel,2.17)
  box(trench,913,316,63,179,8.72,1.441,.32)
  path(d,832,989,317,63.714,6,work)
  if(mid)for(const x of [858.17,910.5,962.83]){
    box(weld,x,316.28,63.64,8.32,10.64,1.83,.67)
    box(ochre,x,316.36,64.47,2.76,6.73,.629)
  }
  hearth(d)
  run(d,801,1112,true)
}

export function finishing(d:Yard){
  run(d,1331,1553,false)
  quench(d)
}
