import { type Yard, ink, rib, zinc } from '../../urban/admiralty/works'
import { cast, intake, lamp, legend, slab, weld } from '../fabric/armour'
import { bronze, frost, slip } from '../transfers/finishes'
import { deice, rail } from './landingDeck'
import { flights } from './landingFlights'
import { flight } from './portalFixtures'
import { hands, ochre, steel } from './section'

// Two flights of sixteen 160 mm risers. Reserve the full width between
// the carriage rails. The intermediate landing is long enough to turn
// with a tool case. A separate lower deck serves the bearing inspection.
function stair(d:Yard){
  const {box}=d
  const z=46.012
  deice(d,()=>box(d.hull,-36.915,73.213,46.125,8.93,1.574,6.25))
  rail(d,-41.279,49.093,-32.564,49.093,74)
  rail(d,-32.617,43.178,-32.617,44.743,74)
  rail(d,-32.65,47.256,-32.65,49.026,74)
  rail(d,-41.21,48.121,-41.21,49.041,74)
  deice(d,()=>{
    for(const u of flights)flight(d,u.right,u.left,u.bottom,u.top,z,2.416,16)
    box(slip,-26.17,71.254,z,2,.372,2.481)
  })
  for(const s of hands)rail(d,-27.146,z+1.14*s,-25.191,z+1.14*s,71.44)
  box(d.service,-26.3,70.818,44.972,.839,.708,5.64)
  deice(d,()=>box(ochre,-37.164,74.015,z,5.48,.03,.191))
  slab(d,[-35.737,75.067,4.798,.628,.082],49.028,49.226,ink,.043)
  legend(d,'STAFF ONLY',-35.737,75.067,49.244,4.224,.418,frost)
}

// Pipe rack and strain gauges on the public-facing side of the
// distribution girder. Isolate the cabling from the two working lines.
function valves(d:Yard,x:number,tag:string){
  const {box,mid,fine,t}=d
  box(rib,x,70.786,43.153,5.582,4.089,1.594,.124)
  slab(d,[x,70.838,6.662,3.729,.44],43.267,44.219,d.service,.163)
  slab(d,[x,71.419,5.847,1.987,.284],44.087,44.398,ink,.102)
  legend(d,tag,x,71.618,44.426,4.178,.647,frost)
  if(!mid)return
  for(const s of hands) {
    const u=x+s*2.4
    box(lamp,u,71.392,44.421,.171,1.319,.116)
    t.pipe(bronze,[u,69.918,43.842],[u,69.918,44.678],.419,10)
    t.pipe(steel,[u,69.918,44.616],[u,69.918,44.838],.287,12,.201)
    if(!fine)continue
    for(let k=0;k<8;k++){
      const a=k*Math.PI/4,v=u+.347*Math.cos(a),b=69.918+.347*Math.sin(a)
      t.pipe(zinc,[v,b,44.652],[v,b,44.726],.048,6)
    }
  }
  intake(d,x,69.859,44.191,3.015,.968,5)
}

export function inspection(d:Yard){
  const {box,mid,t,fine}=d
  stair(d)
  deice(d,()=>box(slip,17.02,68.599,46.23,73.82,.562,6.18))
  rail(d,-19.808,49.167,53.76,49.167,68.88)
  rail(d,53.796,43.44,53.796,49.039,68.88)
  rail(d,-19.766,47.286,-19.766,49.074,68.88)
  rail(d,-19.77,43.273,-19.77,44.744,68.88)
  for(let i=0;i<6;i++){
    const x=-16.31+i*13.452
    box(d.spine,x,69.571,43.238,2.423,5.492,2.159,.278)
    box(d.lip,x,67.936,45.745,1.871,1.007,7.789,.26)
    t.beam(weld,[x,67.71,43.143],[x,68.411,47.536],.744,.948)
    if(mid)box(i%2?d.feature:steel,x,68.025,49.59,.975,.499,.264)
  }
  valves(d,-9.471,'CIRC')
  valves(d,17.136,'RETURN')
  valves(d,43.879,'FLUSH')
  if(!mid)return
  for(const [y,v] of [[69.713,43.883],[70.186,43.618]]){
    t.pipe(cast,[-16.38,y,v],[50.884,y,v],.156,fine?12:6)
    if(fine)for(let i=0;i<15;i++){
      const x=-14.328+i*4.418
      t.pipe(i%3?rib:ochre,[x-.121,y,v],[x+.121,y,v],.21,10)
    }
  }
}
