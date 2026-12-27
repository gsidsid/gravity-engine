import { type Yard, sides } from '../../urban/admiralty/works'
import { up, slab, intake, jamb, rooms } from '../fabric/armour'
import { iron, oil, silt, oxide, rod, zinc, safety, sodium, blue, day } from './stopgateIron'
import { returnWall } from './reveal'

// The rail load passes through full-depth posts. Between them the outer
// skin is 9.6 m inside the toe. Two 45 degree returns join that skin back
// to the original footing and rail head. The entire inboard face stays
// fixed, including its original 25 m mitres and its intersection with the
// end shoe, freight landing or purge manifold.
export function breastwork(d:Yard,x:number,s:number) {
  const z=-126.5,a=25-(2-Math.SQRT2)*3.24
  d.t.loft(d.spine,[
    [-342,491.5,88,25],[-325.6,491.5,88,25],
    [-316,491.5,83.2,25,0,-s*4.8],[-44,491.5,83.2,25,0,-s*4.8],
    [-34.4,491.5,88,25],[-21.24,491.5,88,25],[-18,488.26,84.76,a],
  ],[x,0,z],up)
  const wall=returnWall(d,x+78.4*s,z,s===1?1:-1)
  const west=s<0
  const line=west?[-450,-251,-58,178,304,450]:[-450,-211,20,205,450]
  if(!west){
    // Full registration land behind the three freight transom keys.
    slab(wall,[-98,-66,217.47,67.21,4.33],-1.27,9.6,silt)
  }
  for(const [i,p] of line.entries()) {
    post(wall,p,west,i)
    if(i===0)continue
    const q=line[i-1],u=.5*(q+p),w=p-q-27.42
    const h=west||i!==2?-67:-111
    slab(wall,[u,-303,w+11,18.4,4.17],-.36,6.32,iron,1.87,zinc)
    if(west?i===1||i===3:i===4)riser(wall,u,w)
    else if(west?i===2||i===5:i===3)discharge(wall,u,w,i===2)
    else bay(wall,u,w,h,i)
    if(h===-67) {
      slab(wall,[u,-54.5,w+8,16.64,4.77],-.67,4.16,blue,1.41,iron)
      wall.box(oil,u,-54.43,4.21,w-7,7.81,1.41)
      wall.box(i%2===0?zinc:sodium,u,-55.1,5.22,w*.48,1.87,.98)
    }
  }
}

function post(d:Yard,x:number,west:boolean,i:number){
  const {box,mid,fine}=d
  slab(d,[x,-180,22.91,284.2,7.9],-1.59,9.15,west?iron:silt,1.73,zinc)
  // The central stitch is set back from each flange and takes the
  // removable gantry clamps at the two intermediate levels.
  box(oil,x,-183,8.74,8.31,210.93,1.17)
  for(const [j,y] of [-265,-134].entries()){
    box(west&&i===1?oxide:rod,x,y,7.51,18.64,14.71,3.67,1.7)
    if(mid)box(j?day:safety,x,y,9.31,11.06,2.74,.54)
    if(fine)for(const s of sides)
      box(iron,x+6.43*s,y,9.16,1.41,7.47,.61)
  }
  if(mid)for(const s of sides)
    box(rod,x+s*5.72,-182,9.11,1.12,183.31,.71)
}

// Jacketed lines descend in tandem, with independent thermal slides.
// The header is solid at both ends, feeding into the buried transfer.
function riser(d:Yard,x:number,w:number){
  const {mid,box,t,fine}=d
  const n=fine?16:mid?12:8
  const z=4.57
  slab(d,[x,-183,w-3.28,214,[13,13,24,24]],-.61,1.53,silt,.46)
  const top=-87.14
  t.pipe(rod,[x-w*.46,top,z],[x+w*.46,top,z],4.69,n)
  for(const s of sides) {
    const p=x+s*w*.288
    slab(d,[p,-180,w*.277,216.57,5.27],1.26,2.25,iron,.47)
    for(const k of sides) {
      const q=p+6.83*k
      t.pipe(k===s?oxide:blue,[q,-282.62,z],[q,top,z],3.98,n)
      for(const y of [-229.6,-144.37]){
        t.pipe(rod,[q,y-3.22,z],[q,y+3.28,z],4.64,n)
        if(mid)t.pipe(iron,[q,y-1.05,z],[q,y+1.09,z],4.98,n)
      }
    }
    for(const [i,y] of [-277,-201,-108].entries()){
      box(i===1?blue:zinc,p,y,4.03,w*.255,13.21,9.69,1.69)
      if(mid)box(i===1?safety:iron,p,y,8.79,w*.21,5.18,1.44)
    }
  }
  const b=w*.214
  slab(d,[x,-226,b+7.71,111.02,7.4],1.22,4.79,blue,1.25,zinc)
  for(const y of [-248,-198])intake(d,x,y,4.85,b,39.17,8)
}

function discharge(d:Yard,x:number,w:number,wide:boolean) {
  const {box,mid,fine}=d
  const n=wide?3:2,pitch=w/n
  for(let i=0;i<n;i++) {
    const p=x+(i-(n-1)*.5)*pitch
    const wall=pitch-2.71
    const high=i%2===0?-78.43:-68.74
    slab(d,[p,(high-287)/2,wall,287+high,[3.48,3.48,12.23,12.23]],-.61,4.73,
      wide&&i===1?oxide:blue,1.27,rod)
    const q=wall-7.91
    slab(d,[p,-208,q,132.84,5.18],4.28,5.33,oil)
    jamb(d,[p,-208,q-.38,132.69,5.04],4.96,3.38,3.71,silt)
    for(let j=0;j<6;j++) {
      const y=-260.4+j*20.63
      box(j===5?zinc:iron,p,y,6.21,q-9.01,17.78,2.06)
      if(mid)box(j===5?safety:rod,p,y+4.18,7.31,q-12.71,2.56,.95)
      if(fine)for(const k of sides)box(blue,p+k*(q*.5-7.88),y-1.61,7.49,1.8,8.77,.91)
    }
    intake(d,p,-109,4.76,q-1.13,32.73,8)
    box(day,p,-134.13,4.83,q-4.23,2.41,2.09)
  }
}

function bay(d:Yard,x:number,w:number,top:number,index:number) {
  const {box,mid}=d
  const h=top+285
  const y=top-h*.5
  slab(d,[x,y,w,h,[17,17,9,9]],-.68,3.41,iron,1.2,zinc)
  slab(d,[x,top-52,w-9.84,88.26,6.43],3.14,4.97,blue,.83)
  const span=w-23.7
  for(const [i,a] of [top-67.47,top-34.71].entries()) {
    rooms(d,x,a,5.02,span,24.2,80+index*3+i)
    box(zinc,x,a+12.46,6.13,span+1.83,2.57,5.28,.71)
    if(mid)box(i===1?sodium:rod,x,a+11.41,8.3,span-4.13,1.09,1.37)
  }
  for(const s of sides) {
    const a=x+s*w*.235,b=top-103.4
    slab(d,[a,(b-275)*.5,w*.45,275+b,5.31],3.18,5.3,silt,.61)
    intake(d,a,(b-275)*.5,5.37,w*.38,263+b,9)
  }
}
