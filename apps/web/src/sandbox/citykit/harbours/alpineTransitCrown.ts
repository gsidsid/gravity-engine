import { metal } from '../../port/metalwork'
import { type Yard, ink, rib, sides, zinc } from '../../urban/admiralty/works'
import { cast, intake, jamb, lamp, pad, rooms, safety, slab, weld } from '../fabric/armour'
import { inland } from './reveal'
import { paint } from './sill'

const jacket=metal.satin(0x646f6d)
const iron=metal.carbon(0x343a3c)
const slats=metal.grate(0x292f32)
const bronze=metal.turned(0x9a7956)
const stone=metal.grit(0x787e78)
const service=metal.footway(0x595e59)

function watch(d:Yard,x:number,y:number,w:number,key:number) {
  // The punched glass sits behind the weather guard. Its sill and posts
  // are part of the shell so sheets only need the room at the far end.
  slab(d,[x,y,w,23.917,4.31],-.263,.678,iron)
  jamb(d,[x,y,w-.86,23.459,4.176],.504,3.257,3.961,jacket)
  rooms(d,x,y,2.147,w-6.753,16.717,key)
}

// Fan temperatures are read in the cabin above the western plant.
// Each set of hot louvres has a separately sleeved copper feed. The
// wall carries only 4 m of exposed steel beyond the concrete plenum.
export function airWatch(parent:Yard){
  const d=inland(parent,-72,-1010)
  const {box,mid,fine,t}=d
  watch(d,178.253,344.121,207.64,129)
  for(const s of sides){
    const x=-59+s*64
    slab(d,[x,342.624,122.6,30.453,4.918],-.318,1.232,cast,.632)
    intake(d,x,344.427,1.32,111.739,19.451,8,iron)
    box(ink,x,330.246,1.525,107.326,3.592,2.931)
    box(s<0?d.dim:lamp,x,330.313,2.989,38.727,1.643,.412)
    if(mid)for(const e of sides){
      const q=x+e*48.456
      box(d.service,q,343.527,2.301,3.326,24.673,1.714)
      if(fine)box(zinc,q,341.783,3.185,.983,16.173,.417)
    }
  }
  for(let j=-1;j<=1;j++){
    const y=343.258+j*7.476
    box(ink,-251.237,y,.647,107.616,7.133,1.752)
    t.pipe(j===0?bronze:weld,[-299.2,y,2.135],[-202,y,2.135],1.773,mid?10:6)
    if(mid)for(const e of sides)
      box(iron,-250+e*31,y,2.27,5.143,6.778,3.3)
  }
  for(const u of [-309,-191,69,296]){
    box(jacket,u,344.91,1.398,9.667,37.621,3.674)
    box(d.service,u,344.892,3.331,5.624,28.813,.907)
  }
}

// The rear of the slip has a shielded waybill desk above the outer
// doors, and solid bay closures where the lifting plant returns. The
// deep drip soffit doubles as a service walk above the transfer room.
export function waybill(parent:Yard){
  const d=inland(parent,-993,-1204.5)
  const {box,mid,fine}=d
  watch(d,0,430.271,193.48,184)
  box(ink,0,418.727,3.031,205.67,5.742,8.164)
  box(d.service,0,418.162,7.311,197.734,2.642,.913)
  for(const s of sides) {
    const x=127*s
    slab(d,[x,430.638,47.622,30.521,6.774],-.677,8.242,iron,1.817,weld)
    box(rib,x,431.114,8.139,27.93,21.427,2.12)
    box(s<0?lamp:d.dim,x,431.599,9.348,4.713,17.444,.755)
    const q=s*250.4
    slab(d,[q,429.325,180.736,25.893,5.413],-.372,4.31,cast,1.143)
    for(let j=-2;j<=2;j++) {
      const u=q+33.57*j
      box(j===s?d.service:jacket,u,429.383,4.747,31.409,19.647,2.341)
      if(!mid)continue
      box(iron,u,430.867,5.961,25.278,9.716,.817)
      box(j===s?safety:weld,u,434.828,6.37,23.931,1.17,.648)
      if(fine)for(let k=-2;k<=2;k++)
        box(rib,u+4.497*k,429.385,6.554,2.731,5.647,.862)
    }
    box(iron,q,417.712,7.113,189.011,3.491,8.672)
    box(bronze,q,418.316,11.342,165.033,1.331,.757)
    for(const k of sides){
      const u=q+k*71.333
      box(d.lip,u,417.586,8.253,6.781,6.581,7.873)
      box(d.dim,u,417.189,12.111,4.367,2.913,.472)
    }
  }
}

// The shallow pitch is hidden behind the coping. Both sets of filter
// covers drain to a single rear channel. Leave the front service route
// continuous between the raised plant and the foot of the truss.
// Top of slab 350.70, lowest roof restriction 351.00.
export function runoff(d:Yard) {
  const {mid,fine}=d
  pad(d,1035,-801,352,159,350.613,350.803,13.821,service)
  paint(d,rib,1036,350.851,-878,327.832,4.436)
  paint(d,weld,1036,350.837,-882.313,334.374,1.647)
  paint(d,stone,1035,350.839,-736.479,346.371,9.662)
  for(const s of sides){
    const x=1035+s*87.712
    pad(d,x,-808.661,150.782,106.413,350.782,350.852,12.681,iron)
    for(let j=-2;j<=2;j++) {
      const q=x+27.297*j
      paint(d,j===s?jacket:slats,q,350.893,-804.353,24.316,89.461)
      paint(d,d.lip,q,350.949,-854.141,18.789,3.482)
      if(!mid)continue
      for(const e of sides) {
        paint(d,cast,q+e*9.792,350.94,-804.434,.917,81.857)
        paint(d,weld,q,350.935,-805+e*29,22.536,1.91)
        if(fine)for(let k=-2;k<=2;k++)
          paint(d,zinc,q+e*9.779,350.976,-804+k*18,1.578,1.751)
      }
    }
    paint(d,slats,x,350.911,-868.823,70.139,14.763)
    for(const e of sides)
      paint(d,safety,x+e*66,350.915,-748.197,14.673,.954)
    if(mid)for(let k=-3;k<=3;k++)
      paint(d,rib,x+k*24.758,350.927,-736.538,.454,8.957)
  }

  // Slender shutter faces on the back of the raised exchanger. These
  // sit within a metre of the edge of the mechanical plant reservation.
  const f=inland(d,717,-867)
  f.box(ink,0,372,.156,211.427,29.674,.613)
  for(let i=-2;i<=2;i++){
    const x=i*40.83
    f.box(i===1?d.service:jacket,x,371.629,.461,37.427,24.76,.692)
    f.box(i===1?d.dim:iron,x,378.713,.797,32.162,3.711,.322)
    if(mid)for(let j=-1;j<=1;j++)f.box(weld,x,368.62+j*4.11,.81,32.137,2.581,.279)
  }
}
