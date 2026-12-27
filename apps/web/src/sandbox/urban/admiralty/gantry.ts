import { pressure, marshalling } from '../../citykit/fabric/bastion'
import { mast, type Tier } from '../../citykit/fabric/mast'
import { intake, pad, slab, screw, cast, safety, terracotta, weld, lamp as warm, recess } from '../../citykit/fabric/armour'
import { type Yard, ink, rib, bronze, zinc, sides } from './works'
import { flue } from './towers'
import { lamp, dish } from './radar'

// Copper. The two bars grow from the same load lines as the ore sheds.
// Control is a tall rectangular block. The process house alongside it
// carries the exhaust and pump runs. No occupied floor is cantilevered.
export const eastTiers: Tier[] = [
  [0, 206.793, 111, 103],
  [206.793, 614, 103, 91],
  [614, 812, 91, 78],
  [812, 862, 72, 58],
]
export const westTiers: Tier[] = [
  [0, 131.779, 122, 108],
  [131.779, 346, 114, 99],
  [346, 514, 104, 88],
]
const east = 143, west = -134, z = -14

export function gantry(d:Yard) {
  mast(d,east,z,eastTiers,'core',8)
  mast(d,west,z,westTiers,'shaft',9)
  marshalling(d)
  pressure(d)
  elevators(d)
  process(d)
  crossing(d)
  watch(d)
}

// The paired goods lifts and their uninterrupted granite blade walls
// occupy the outside bays. The red runners are replaceable in 24 m lengths.
function elevators(d:Yard){
  const {box,mid,fine,spine,lip,service}=d
  for(const s of sides){
    const x=east+78*s
    const u=x+s*4.879
    // The shaft on the lower floor is deeper, so the upper wall steps
    // straight back by the depth of its inspection walk at the setback.
    for(const [a,b,face] of [[207.68,614,77],[614,811.913,64]]){
      const h=b-a
      const y=a+h*.5
      pad(d,x,face-2.016,20.17,17.283,a-.124,b-.118,1.29,spine,.443)
      box(ink,x,y,face+6.306,14.746,h-.893,1.117)
      for(const q of sides)box(lip,x+q*6.135,y,face+7.213,1.129,h-1.372,1.073)
      box(terracotta,x-1.77*s,y,face+7.191,6.334,h-2.175,1.846)
      if(!mid)continue
      const n=Math.round(h/24)
      for(let j=0;j<n;j++){
        const v=a+(j+.5)*h/n
        const locker=j%6===1
        box(locker?d.feature:service,x-1.78*s,v,face+8.132,5.271,h/n-.827,.263)
        box(j%3?zinc:safety,u-s*2.039,v,face+7.516,1.293,h/n-.928,1.632)
        if(locker){
          box(cast,x-1.713*s,v-3.957,face+8.351,4.195,10.344,.62)
          box(warm,x-1.597*s,v+.383,face+8.682,3.492,.533,.147)
        }
        if(fine)for(const q of sides)
          screw(d,x-1.752*s+q*2.189,v+h/(2*n)-1.411,face+8.264,.223)
      }
    }
  }
}

function process(d:Yard){
  const {box,mid,fine,lip,hull,spine}=d
  const top=514
  // Roof equipment occupies a sunken dirty strip behind the clean air
  // court. All three unglazed stacks rise from the same broad manifold.
  pad(d,west,z-24,179.881,59.481,top-.143,top+12.419,5.593,cast,1.104)
  const count=fine?32:mid?24:16
  for(const k of [-1,0,1]){
    const x=west+k*58, p=z-24
    const end=top+(k===0?111:93)
    pad(d,x,p,44.126,45.714,top+10.738,top+21.278,4.803,spine,1.21)
    flue(d,[x,top+20.517,p],[x,end,p],14.752,k===0?terracotta:lip)
    d.t.pipe(ink,[x,end-7.943,p],[x,end+.986,p],15.681,count)
    d.t.pipe(hull,[x,end+.873,p],[x,end+5.724,p],16.521,count)
    d.t.pipe(recess,[x,end+5.699,p],[x,end+5.861,p],13.837,count)
    if(mid){
      for(const s of sides){
        const u=x+s*16.265
        box(weld,u,top+39.643,p,1.644,42.127,3.18)
        box(ink,u,top+59.327,p,5.312,2.367,6.921)
      }
      lamp(d,[x-1.727,end+5.687,p+15.037],4.994,.884)
    }
  }
  for(const s of sides){
    const x=west+s*46
    pad(d,x,31.16,81.92,43.58,513.828,531.432,3.322,hull,1.473)
    intake(d,x,522.421,52.941,68.993,12.15,14)
    box(recess,x,531.429,31.66,72.971,.631,32.711)
    if(!mid)continue
    for(let j=-9;j<=9;j++){
      const a=x+3.65*j
      box(j===0?bronze:weld,a,532.071,31.66,1.543,1.466,31.869)
    }
  }
  for(const s of sides){
    // Paired vertical risers descend to the pressure reducers on the
    // sorting roof, ending in the rear wall of the pump house.
    const x=west+s*82
    flue(d,[x,143.721,88],[x,345.94,88],5.74,bronze)
    box(cast,x,344.189,81.711,16.072,9.274,31.416)
    for(let i=0;i<5;i++)box(rib,x,160.713+i*41.138,83.327,15.426,2.544,21.263)
  }
}

// Single enclosed maintenance passage over a level crane railway.
// The open slot remains legible from the runway and the rear approach.
function crossing(d:Yard) {
  const {box,mid,fine,t,hull,lip}=d
  const x=4.496
  pad(d,x,-8,124,46.714,391,397.381,2.328,cast,.741)
  pad(d,x,-8,121.786,44.134,397.129,417.175,1.194,hull,.926)
  for(const s of sides){
    const a=-8+s*22.048
    box(ink,x,406.592,a,89.935,12.494,1.147)
    box(d.glass,x,406.931,a+s*.579,87.972,10.113,.362)
    box(lip,x,412.263,a+s*.769,88.041,1.082,1.376)
    if(mid)for(let j=-5;j<=5;j++){
      const u=x+j*7.755
      box(d.service,u,406.953,a+s*.756,1.23,10.724,.812)
      if(fine)box(zinc,u,406.426,a+s*1.182,.475,9.998,.183)
    }
    const p=24+s*13.479
    box(cast,x,280.413,p,97.13,7.143,6.96)
    box(d.feature,x,276.78,p,93.158,1.525,7.517)
    box(zinc,x,274.961,p,91.835,2.468,3.593)
    box(rib,x,272.766,p,23.377,6.35,8.084)
  }
  box(d.service,x,269.931,24,24.206,6.32,36.28)
  box(lip,x,265.323,24,18.997,6.252,17.937)
  for (const s of sides)for(const q of sides){
    const a=x+6.731*s,b=24+6.489*q
    t.pipe(ink,[a,219.16,b],[a,263.185,b],.592,fine?12:8)
  }
  slab(d,[x,215.172,22.735,12.133,1.42],13.612,34.388,hull,.964)
  box(ink,x,207.663,24,26.23,4.328,24.931)
  box(d.light,x,205.411,24,17.832,.568,10.149)
}

// A compact instrument roof, with open antenna rails and a weather mast
// on the centreline. Nothing flares out over the control-room windows.
function watch(d:Yard){
  const {mid,box,fine,t,lip,hull}=d
  pad(d,east,z,108.716,76.143,861.822,873.612,4.321,hull,.853)
  pad(d,east,z,41.632,41.632,873.317,887.961,3.146,cast,.619)
  intake(d,east,880.712,z+20.792,30.187,9.413,8,lip)
  pad(d,east,z,16.571,16.571,887.726,909.921,1.36,lip,.623)
  // The guard stands 112 mm above the signal. The warning light marks the surveyed 930 m air limit.
  lamp(d,[east,909.534,z],930-909.534-.112,1.827)
  for(const s of sides){
    const x=east+s*39.088
    pad(d,x,z,21.694,33.873,873.366,878.715,2.58,d.spine,.698)
    dish(d,[x,878.436,z],9.473,s<0?2.356:.785)
    lamp(d,[east+s*61.785,861.815,z+46.177],9.751,1.211)
    if(!mid)continue
    const q=east+s*12.421
    box(d.service,q,894.215,z-1.559,5.793,17.624,8.836)
    box(cast,east+s*8.733,902.163,z-.797,8.722,3.263,7.791)
    t.pipe(zinc,[q,893.088,z],[q,920.122,z],.834,fine?12:8)
    if(fine)for(let a=-3;a<=3;a++)box(rib,q,910.169+a*2.305,z,3.492,.889,2.759)
  }
}
