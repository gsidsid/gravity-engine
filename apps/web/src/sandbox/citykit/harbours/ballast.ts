import { type Yard, sides } from '../../urban/admiralty/works'
import { Z } from '../../vessel/geometry'
import { type Panel, slab, jamb, legend, intake, screw } from '../fabric/armour'
import { walk } from './derrickStock'
import { iron, silt, oxide, blue, zinc, rod, oil, safety, day, sodium } from './stopgateIron'
import { pipeway, liner, nickel, steps } from './scrubberLines'

// Elevation of the western wall. The rail is at +12. U increases
// toward the gate. Keep a service passage clear of the hull shores at
// local depth 44 even at the widest point of the drain manifolds.
export function ballast(d:Yard) {
  const {t,box,mid,fine}=d
  // A warm trunk follows the reaction beam and leaves a cool shadow
  // underneath it. The sleeves sit on real brackets, clear of the piers.
  slab(d,[1,-47,792,59,[15,15,6,6]],-5,9.71,silt,2.71,iron)
  slab(d,[0,-47,778,33,6],8.89,10.63,oil,.38)
  t.pipe(rod,[-377,-48,17],[377,-48,17],5.16,steps(d))
  for(const x of [-376,-317,-178,-111,44,111,276,376]){
    box(blue,x,-46,13,13.49,32,12.93,2.37)
    t.pipe(iron,[x-4.14,-48,17],[x+4.14,-48,17],7.81,steps(d))
    if(mid){
      t.pipe(safety,[x-1.79,-48,17],[x+1.79,-48,17],8.19,steps(d))
      box(day,x,-34.68,17.85,8,1.66,2.42)
    }
  }
  // The three pumping wells are separately isolated. Large access panels
  // convect through radiator cassettes in the dry strips between them.
  const falls=[[-317,-144,86],[-111,-241,110],[276,-197,95]]
  for(const [i,[x,y,w]] of falls.entries()) {
    const a=x-w*.5
    const face:Panel=[x,-206,w,255,[18,18,9,9]]
    slab(d,face,-2.82,5.26,i===1?blue:iron,2.12,zinc)
    jamb(d,[x,-206,w-2,249,15],4.87,8.67,5.54,silt)
    const trunk=x+12.17
    pipeway(d,i===2?zinc:oxide,[[x,-48,18],[x,y+24.17,18],
      [trunk,y+12,18],[trunk,-296,18],[x-8,-316.17,18]],7.07,Z)
    // Relief bottle next to each downcomer. Gas escapes into the
    // main return through the bronze neck at the crown of the vessel.
    const p=a+18.4
    const toe=-306.4+i*21.7
    t.pipe(iron,[p,toe,16.5],[p,toe+123.21,16.5],9.77,steps(d))
    t.pipe(zinc,[p,toe+121.74,16.5],[p,toe+127.83,16.5],9.96,steps(d),4.28)
    pipeway(d,rod,[[p,toe+126.32,16.5],[p,-85,16.5],[p+11,-74,16.5],
      [x,-74,16.5]],3.46,Z)
    for(const b of [toe+9,toe+109]) {
      box(blue,p,b,10.87,26.1,13.3,16.21,1.28)
      t.pipe(nickel,[p,b-3.15,16.5],[p,b+3.15,16.5],11.62,steps(d))
    }
    box(iron,x-8,-316,13.32,49.81,32.66,24.44,3.83)
    box(i===0?blue:silt,x-8,-315.79,25.65,36.73,20.07,7.63,2.19)
    if(mid)intake(d,x-8,-317,29.49,30.89,10.17,7)
    for (const [j,v] of [y+47.2,y-17,-92].entries()) {
      if(j===2 && i===0)continue
      const u=j===1?trunk:x
      t.pipe(i===1?nickel:iron,[u,v-5.31,18],[u,v+5.31,18],9.18,steps(d))
      box(i===1?silt:blue,u,v,10.7,21.82,14.2,16.75,.96)
      if(fine)for(const k of sides)t.pipe(rod,[u,v+k*3.61-.84,18],[u,v+k*3.61+.84,18],9.92,16)
    }
  }
  for (const [x,w,h] of [[-231,71,1],[162,110,0],[357,52,2]]) {
    slab(d,[x,-189,w,218,[10,10,6,6]],-2.31,6.38,silt,1.8,iron)
    for (let i=0;i<4-h;i++){
      const y=-261+47*i
      slab(d,[x,y,w-7,44,5.6],6.09,10.92,h===1?blue:oxide,1.78,iron)
      intake(d,x,y+2.15,10.96,w-16,28.92,13)
      if(mid)box(i===0?safety:rod,x,y-16,11.01,w*.619,1.86,1.44)
    }
  }
  // Supply and drain have different bores. A double offset brings the
  // compressor run over the open pressure door, with a service catwalk.
  const n=steps(d)
  for (const [i,[y,r]] of [[-161,6.33],[-181.21,4.42]].entries()){
    pipeway(d,i===0?zinc:blue,[[-368,y,30],[-69-i*7,y,30],[-10-i*7,y+59,30],
      [172+i*7,y+59,30],[231+i*7,y,30],[362,y,30]],r,Z)
    for(const [j,x] of [-365,-272,-151,-83,22,145,253,352].entries()){
      const b=x>0&&x<170?y+59:y
      t.pipe(i?iron:safety,[x-2.3,b,30],[x+2.3,b,30],r+1.4,n)
      if(i)continue
      box(j%3?iron:silt,x,b-8,14.2,9.2,39.4,29.91,.93)
      if(mid)box(rod,x,b-9,29,6.97,34.1,4.07,.82)
    }
  }
  valveRoom(d)
}

function valveRoom(d:Yard){
  const {box,t,mid,fine}=d
  const x=32
  const front:Panel=[x,-235.9,139,202,[8,8,23,14]]
  slab(d,front,-2.82,13.86,oxide,4.43,silt)
  jamb(d,[x,-236,133,199,[10,10,19,16]],13.12,12.76,8.92,iron)
  slab(d,[x,-221,106,134,13],13.61,16.64,oil,.99)
  for(const s of sides){
    const p=x+s*26.1
    slab(d,[p,-228,50.61,113,7.62],16,22.82,blue,2.79,zinc)
    for(let i=0;i<4;i++){
      const y=-268+i*26.36
      box(iron,p,y,22.83,42.8,19.84,3.23,1.14)
      box(s===1&&i===3?sodium:rod,p,y,24.58,37.12,5.39,1.58)
      if(fine)for(const k of sides)screw(d,p+k*19.43,y+6.17,24.42,.696)
    }
  }
  // Flywheel on a raised cheek that engages the two sliding leaves.
  const y=-232,n=steps(d)
  box(iron,x,y,25.92,40.17,39.43,7.14,4.74)
  t.turn(safety,[x,y,29],[[0,0],[0,17.2],[2.83,17.2],[2.83,14.64],[1.18,13.11],[1.18,0]],n,[Z,[1,0,0],[0,1,0]])
  t.pipe(rod,[x,y,30.02],[x,y,34.56],6.48,n)
  if(mid)for(let j=0;j<8;j++){
    const u=j*Math.PI*.25
    screw(d,x+15.72*Math.cos(u),y+15.72*Math.sin(u),31.81,.79)
  }
  box(iron,x,-293.19,20.24,121,8.33,20.18,1.91)
  walk(d,x-53,x+53,-289.17,30.83,1)
  box(blue,x,-308,14.39,87,23.83,6.79,1.74)
  legend(d,'BALLAST',x,-307.62,17.81,68,10.46,liner)
  box(day,x,-164,17.29,69.1,2.39,3.2)
}
