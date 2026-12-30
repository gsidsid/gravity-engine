import { type Yard, ink, rib, zinc } from '../../urban/admiralty/works'
import { pad, slab, weld } from '../fabric/armour'
import { inland } from '../harbours/reveal'
import { frost, jade, shade } from '../transfers/finishes'
import { hands, ochre, steel } from './section'

// The airport transfer has three stacked passages. A single overhead
// exposure map misses the two lower ones and the exposed repair walk.
// Heat only the working surfaces and their markings, leaving canopies,
// railings and machinery at ambient temperature.
export function deice(d:Yard,draw:()=>void){
  if(d.ice)d.g.heatedFloor(draw)
  else draw()
}

// The outside toe key is buried in the walking course, below the post
// feet. A small stepped corner sleeve allows adjacent rails to return.
export function rail(d:Yard,a:number,z:number,b:number,v:number,y:number) {
  const {box,mid,fine}=d
  const w=Math.abs(a-b),l=Math.abs(z-v),n=Math.ceil((w+l)/(mid?3.4:7.4))
  const t=y+(w?0:.028)
  box(rib,(a+b)*.5,t+.048,(z+v)*.5,w||.163,.168,l||.163)
  for(let i=0;i<=n;i++) {
    const q=.001+.998*i/n
    box(i%7===0?ochre:weld,a+q*(b-a),t+.614,z+q*(v-z),.131,1.152,.114)
  }
  d.t.pipe(steel,[a,t+1.147,z],[b,t+1.147,v],.062,fine?9:6)
  if(mid)box(weld,(a+b)*.5+.006,t+.656,(z+v)*.5+.011,w||.079,.064,l||.078)
}

// Use the existing soffit and door sill coordinates, including the two
// road floor sheets which are part of bayMouth and bayRoad. The bottom
// of a parked platen sits 280 mm below grade. The well stays open above
// the dark load distributor, whose top is at 73.43 m.
function apron(d:Yard) {
  const {box,mid}=d
  pad(d,0,0,127.32,85.41,70.264,73.43,2.472,d.spine,.298)
  const top=(a:number,b:number,c:number,e:number) =>
    deice(d,()=>box(d.hull,(a+b)/2,73.674,(c+e)/2,b-a,.652,e-c))
  top(-64,-54.485,-43,43)
  top(-54.485,-41.515,-11.657,11.657)
  top(-41.515,-34,-43,43)
  top(-9.108,64,-43,43)
  for(const s of hands){
    const cut=(a:number,b:number,c:number,e:number)=>s>0?top(a,b,c,e):top(a,b,-e,-c)
    cut(-54.485,-41.515,41.427,43)
    cut(-34,-9.108,13.78,43)
    rail(d,63.754,s*.055,63.754,s*42.741,74)
    rail(d,-63.738,s*.063,-63.738,s*42.763,74)
    rail(d,-63.806,s*42.765,-54.627,s*42.765,74)
    rail(d,s>0?-32.418:-41.315,s*42.776,63.71,s*42.776,74)
    if(mid)for(const v of [4.5,9.9])
      box(ink,-13.913,73.442,v*s,9.603,.063,4.981)
  }
}

// In the valley the two elevators bear on the main rail canopy.
// Shorter shoes over the side galleries carry the outer arms.
function range(d:Yard) {
  const {box,t,mid,fine}=d
  for(const x of [-18,39]){
    for(const z of [-11.471,1.651]) {
      pad(d,x,z,11.041,8.023,63.423,65.27,.82,rib,.169)
      box(d.lip,x,67.929,z,8.067,6.216,6.121,.616)
      if(mid)box(d.service,x,67.714,z+2.913,5.127,4.112,.816,.124)
    }
  }
  for(const s of hands)for(const k of hands) {
    const x=k*48.061,z=s*31.679
    pad(d,x,z,11.771,9.885,24.125,28.333,1.415,d.spine,.277)
    for(const a of hands){
      const u=x+a*3.833
      box(d.service,u,49.248,z,2.794,43.628,5.288,.536)
      box(steel,u,49.782,z+s*2.738,1.392,42.474,.941,.147)
      t.beam(weld,[u,52.743,z],[u,69.673,z-16.93*s],2.134,2.819,.271)
    }
    for(const h of [32.365,45.162,59.124,68.536]) {
      box(d.hull,x,h,z,11.266,2.771,6.762,.423)
      if(!mid)continue
      box(ink,x,h+.168,z+s*3.281,9.637,1.47,1.023,.124)
      if(fine)for(const q of hands)t.pipe(zinc,[x+3.881*q,h,z+s*3.677],[x+3.881*q,h,z+s*4.117],.364,6)
    }
  }
}

// The heated shoes at Frost sit on the three existing snow ribs.
// Below the apron the load passes through a pair of deep cross-beams.
function ice(d:Yard) {
  const {box,t,mid,fine}=d
  for(const s of hands) {
    const z=s*17.517
    box(d.service,0,69.614,z,121.517,3.483,9.396,.461)
    for(let i=0;i<3;i++){
      const x=-37+i*34,base=50.75+i*8
      pad(d,x,z,10.961,11.206,base-.37,68.939,1.668,d.hull,.437)
      box(d.lip,x,base+.831,z,12.113,1.741,12.425,.431)
      if(!mid)continue
      for(const q of hands) {
        const u=x+q*3.218
        t.pipe(steel,[u,base+.362,z+5.631*s],[u,69.537,z+5.631*s],.427,fine?12:6)
      }
    }
    const side=s===1?d:inland(d,0,0)
    for(const k of hands) {
      const x=47.483*k
      const h=k>0?42.76:35.647
      pad(d,x,s*24.142,4.681,9.934,h,70.74,1.131,d.spine,.228)
      slab(side,[s*x,(h+69)*.5,3.883,65.844-h,.707],28.782,30.337,d.service,.261)
      if(mid)for(const q of hands)
        side.box(q>0?frost:jade,s*x+q*.661,(h+69)*.5,30.442,.641,64.44-h,.466)
    }
  }
}

// The hot flues at Copper must exhaust sideways before reaching the
// apron. Load the mill on four outside feet, avoiding the fan housings.
function copper(d:Yard){
  const {box,t,mid,fine}=d
  for(const s of hands) {
    const z=s*33.092
    box(d.hull,0,67.818,z,115.176,6.742,7.387,.914)
    for(const k of hands){
      const x=45.673*k
      pad(d,x,z,13.364,9.041,24.159,70.769,1.428,d.spine,.531)
      box(rib,x,62.221,z,15.217,8.85,10.937,.814)
      t.beam(d.hull,[x,45.671,z],[x-k*21.165,66.836,z],4.779,5.375,.712)
      if(!mid)continue
      for(let i=0;i<6;i++) {
        const v=34.883+i*4.044
        box(i===0?ochre:weld,x,v,z+s*4.527,9.632,2.081,1.712,.214)
        if(fine)for(const q of hands)t.pipe(zinc,[x+q*4.09,v,z+s*5.204],
          [x+q*4.09,v,z+s*5.537],.273,6)
      }
    }
  }
}

export function plinth(d:Yard){
  apron(d)
  if(d.ice)ice(d)
  else if(d.dry)copper(d)
  else range(d)
  for(const s of hands){
    const wall=s>0?d:inland(d,0,0)
    slab(wall,[0,71.772,121.918,2.564,.497],41.886,42.954,shade,.178)
    if(!d.mid)continue
    for(let j=-5;j<=5;j++) {
      wall.box((j+5)%3===0?d.feature:d.lip,j*10.884,71.743,43.068,9.713,1.457,.437,.053)
      if(d.fine)wall.box(j%3?steel:d.fire,j*10.884,71.774,43.313,5.692,.354,.168)
    }
  }
}
