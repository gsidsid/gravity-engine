import { metal } from '../../port/metalwork'
import { type Yard, sides, ink, zinc } from '../../urban/admiralty/works'
import { pad, slab, intake, cast, recess, weld, treated } from './armour'

const glaze=metal.glass(0x765947)
const porcelain=metal.ceramic(0xb5bfbc)
const dark=metal.enamel(0x354656)
const copper=metal.amber(0xb7602f)
const boots=metal.elastic(0x1c2228)

// The sill and the weathering hood wrap both ends of an insulated
// light well. Its vertical glass remains visible after a heavy fall.
function clerestory(d:Yard,s:number) {
  const {box,mid,fine}=d
  const x=s*29.876
  box(dark,x,15.584,223.591,4.187,3.448,122.265)
  box(glaze,s*32.012,16.321,223.725,.424,1.892,120.121)
  box(weld,s*32.512,15.261,223.681,1.816,.464,121.116)
  box(cast,s*32.349,17.416,223.764,2.483,.522,121.547)
  for(const z of [164.36,199.36,246.16,282.91]){
    // Wind posts carry the cantilevered eave down to the insulated
    // sill. The door-side post ties into a wider purge plenum.
    pad(d,s*32.951,z,4.882,4.596,13.738,17.962,.918,d.hull,.164)
    if(!mid)continue
    box(ink,s*35.296,15.886,z,.352,2.654,2.117)
    box(copper,s*35.478,16.876,z,.172,.464,1.582)
    if(fine)for(const q of sides)
      box(zinc,s*35.452,15.713,z+q*.839,.284,1.887,.116)
  }
  if(!mid)return
  for(let k=1;k<23;k++) {
    const p=163.771+k*5.219
    if(Math.min(Math.abs(p-199.36),Math.abs(p-246.16),Math.abs(p-282.91))<2.53)continue
    box(treated,s*32.25,16.258,p,.352,2.067,.358)
    if(fine)box(d.lip,s*32.428,16.274,p,.108,1.554,.163)
  }
}

// Three heavy snow trays overlap a single weather deck. Each tray has
// a different exposed shoulder. The open trenches between them carry
// the meltwater across the gallery, away from the passenger entrances.
function cowl(d:Yard,a:number,b:number,x:number,w:number,top:number,returnSide:number) {
  const {box,mid,fine}=d
  const z=(a+b)/2,D=b-a
  pad(d,x,z,w-.493,D-.64,16.911,18.413,3.729,dark,.378)
  pad(d,x,z,w,D,18.242,top,3.892,porcelain,1.28)
  // A folded lateral strip underneath the wind lip. The porcelain
  // crown sheds snow, the lower pressed shell takes the impact load.
  for(const s of sides){
    const u=x+s*(w*.5-.361)
    box(d.spine,u,18.589,z,1.135,.65,D-8.073)
    if(mid)box(d.lip,u+s*.539,18.765,z,.225,.416,D-9.534)
  }
  // Only the drain grate and the two service locks are heat traced.
  // The crown itself catches the full snow cover at every level.
  const u=x+returnSide*(w*.5-9.312)
  d.g.heatedFloor(()=>{
    pad(d,u,z,7.388,D-5.873,top-.371,top+.253,1.3,boots,.133)
    box(dark,u,top+.273,z,5.681,.33,D-8.821)
    for(const s of sides) {
      const q=u+s*2.757
      box(copper,q,top+.389,z,.41,.272,D-9.221)
      if(mid)box(weld,q,top+.523,z,.247,.122,D-9.79)
    }
    if(mid){
      const n=Math.floor((D-11.59)/(fine?1.141:3.01))
      for(let k=0;k<n;k++){
        const p=z+((k+.5)/n-.5)*(D-11.59)
        box(treated,u,top+.445,p,4.65,.173,fine?.401:1.244)
      }
    }
  })
  if(!mid)return
  for(const s of sides){
    const p=z+s*(D*.5-5.392)
    pad(d,x-11.52*returnSide,p,16.006,1.28,top-.123,top+.451,.513,d.alum,.147)
    if(fine)for(const j of sides)
      box(d.lip,x-11.52*returnSide+j*6.012,top+.437,p,.543,.247,1.613)
  }
}

function trench(d:Yard,z:number){
  const {box,mid,fine}=d
  d.g.heatedFloor(()=>{
    box(recess,0,17.591,z,65.957,1.417,3.587)
    for(const s of sides){
      box(cast,0,18.833,z+s*1.612,65.241,1.483,.594)
      box(copper,0,18.368,z+s*.807,62.257,.423,.431)
    }
    if(mid)for(let k=-5;k<=5;k++){
      const x=k*5.715
      box(weld,x,18.765,z,.623,.881,3.311)
      if(fine)box(d.alum,x,19.253,z,.308,.176,2.866)
    }
  })
}

// The return vault feeds the coil over the west belt. Insulated
// manifolds run out of its underside, through a sealed bulkhead.
function heater(d:Yard) {
  const {box,t,mid,fine}=d
  pad(d,-21.135,292.519,36.583,14.553,13.692,16.81,3.102,dark,.371)
  slab(d,[-19.778,17.554,29.24,5.178,[.632,.632,2.414,2.414]],285.173,299.856,d.hull,.311,d.lip)
  intake(d,-21.283,17.996,299.856,18.173,2.674,8)
  box(copper,-9.779,17.662,299.882,1.744,2.576,.224)
  if(!mid)return
  for(const s of sides){
    const x=-24.267+s*3.262
    t.pipe(weld,[x,14.728,299.472],[x,14.728,303.775],.697,fine?16:10)
    t.pipe(cast,[x,14.728,302.974],[x,14.728,304.415],.916,fine?16:10)
    box(d.service,x,14.401,301.03,1.847,1.185,.742)
    if(fine)box(copper,x,15.039,301.054,1.119,.294,.314)
  }
}

export function snowShed(d:Yard) {
  // One continuous sealed structure, with a much wider entry than the
  // dry ports. Keep the eastern corner back from the existing stop lamp.
  pad(d,-1.672,223.771,70.274,125.276,13.784,15.616,4.119,d.service,.182)
  pad(d,-.752,223.673,59.411,124.842,15.384,17.228,2.737,cast,.287)
  for(const s of sides)clerestory(d,s)
  cowl(d,161.198,197.213,-1.594,69.249,20.514,1)
  cowl(d,201.454,244.087,.047,70.279,21.109,-1)
  cowl(d,248.263,285.375,-2.648,69.11,20.347,1)
  trench(d,199.321)
  trench(d,246.163)
  heater(d)
  slab(d,[9.713,15.717,32.26,4.327,.931],284.94,288.162,dark,.231,d.hull)
  slab(d,[9.712,16.086,28.357,1.778,.633],288.076,288.436,glaze)
  if(d.mid)for(let j=-3;j<=3;j++)
    d.box(weld,9.714+3.978*j,16.048,288.424,.318,2.276,.251)
}
