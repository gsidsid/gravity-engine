import { metal } from '../../port/metalwork'
import { roll } from '../../vessel/geometry'
import { type Yard, sides, ink, zinc } from '../../urban/admiralty/works'
import { pad, slab, intake, cast, recess, weld, treated } from './armour'

const glaze=metal.glass(0x765947)
const porcelain=metal.ceramic(0xb5bfbc)
const dark=metal.enamel(0x354656)
const copper=metal.amber(0xb7602f)
const boots=metal.elastic(0x1c2228)
const lining=metal.enamel(0x586c78)
const exchanger=metal.satin(0x865533)
const tracer=metal.optic(0xf9a557)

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

// The two heated roof trenches double as crossings for supply air.
// Each nozzle cassette lifts out separately between the collector shoes.
// The two lips turn towards one another to keep the jet on the threshold.
function airCurtain(d:Yard,z:number) {
  const {box,t,mid,fine}=d
  pad(d,0,z,9.93,5.973,11.824,13.913,.924,dark,.117)
  slab(d,[0,11.637,55.318,.556,.186],z-2.176,z+2.184,d.hull,.054,weld)
  const angles=[roll(Math.PI*.25),roll(-Math.PI*.25)]
  for(const s of sides) {
    // Deep blue return elbows in the clear zones between the ordinary
    // passenger light rails. Each one bears on the insulated side deck.
    const u=s*22.143
    pad(d,u,z,10.214,5.464,11.812,12.789,1.117,dark,.12)
    slab(d,[u,12.085,8.614,.812,.331],z+2.553,z+2.925,porcelain,.073,lining)
    for(const j of [0,1]) {
      const x=s*(6.751+j*13.459)
      pad(d,x,z,12.741,3.842,11.134,11.522,.439,lining)
      box(recess,x,11.109,z,11.897,.29,2.271)
      box(exchanger,x,11.526,z+2.193,10.93,.196,.144)
      if (!mid) continue
      for (const q of sides) {
        const a=x+q*5.841
        box(weld,a,11.081,z,.431,.428,2.726)
        box(copper,a,10.879,z,.207,.111,1.618)
        box(cast,x,11.126,z+q*1.602,10.97,.299,.415)
        box(zinc,x,10.973,z+q*1.696,10.658,.109,.112)
        if(fine)for(const k of sides)
          box(ink,a,10.852,z+k*.977,.241,.069,.176)
      }
      const n=fine?6:4
      for(let k=0;k<n;k++){
        const v=z+((k+.5)/n-.5)*2.062
        t.box(k===0||k===n-1?exchanger:weld,[x,10.994,v],
          [11.362,.082,fine?.289:.409],0,angles[k<n/2?0:1])
      }
      if(fine)for(const q of [-1,0,1])
        box(boots,x+q*3.411,10.941,z,.126,.298,2.591)
    }
    if(!mid) continue
    box(ink,u,12.123,z+2.936,6.248,.42,.175)
    box(tracer,u,12.128,z+3.034,4.78,.093,.095)
    if(fine)for(const q of sides)
      box(zinc,u+q*2.817,12.111,z+3.048,.217,.346,.106)
  }
}

// The gap between the two deck leaves admits the full insulated depth
// of the return trunk. The outer acoustic coffers are much shallower.
// The existing six runs of lights keep their surveyed suspension points.
function returnBay(d:Yard,a:number,b:number) {
  const {box,mid,fine}=d
  const z=(a+b)/2,D=b-a
  slab(d,[0,12.893,10.253,2.022,[.89,.89,.153,.153]],a,b,dark,.117,lining)
  pad(d,0,z,4.486,D-1.038,11.581,12.062,.82,boots)
  for(const s of sides) {
    const u=s*3.317
    slab(d,[u,12.046,1.819,1.292,.457],a+.731,b-.821,porcelain,.084,weld)
    // The lower strip is the rolled edge of the return, with short
    // bronze expansion keys where a tray meets its neighbour.
    box(lining,u,11.391,z,.674,.167,D-2.198)
    const x=s*21.517
    pad(d,x,z,10.506,D-1.583,11.771,12.814,1.497,lining,.137)
    pad(d,x,z,8.935,D-2.313,11.627,12.013,1.127,d.hull)
    if (!mid) continue
    box(exchanger,s*1.816,11.578,z,.391,.211,D-2.171)
    box(cast,x+s*3.49,11.623,z,.854,.247,D-4.487)
    box(weld,x+s*3.49,11.526,z,.332,.153,D-4.857)
    for(const q of sides){
      const v=z+q*(D*.5-2.017)
      slab(d,[u,11.978,2.098,1.487,.513],v-.484,v+.484,weld,.077)
      box(copper,u,11.231,v,.979,.224,.784)
      if(fine)box(zinc,u,11.126,v,.487,.084,.503)
    }
    if(fine) {
      const n=Math.max(2,Math.floor(D/5))
      for(let i=0;i<n;i++) {
        const v=z+((i+.5)/n-.5)*(D-4.2)
        box(weld,x-s*.728,11.636,v,5.984,.202,.282)
        box(boots,x-s*3.349,11.514,v,.424,.098,.463)
      }
    }
  }
  if(!mid)return
  // Recirculation fins nest inside a continuous dark thermal break.
  const n=Math.floor((D-2.491)/(fine?.898:1.849))
  for(let i=0;i<n;i++){
    const v=z+((i+.5)/n-.5)*(D-2.491)
    box(i===0||i===n-1?exchanger:weld,0,11.498,v,3.038,.264,fine?.274:.573)
  }
}

// Facing the hall, each pier carries a ceramic frost shoe that turns
// through a 45 degree knee into a continuous lintel. Its low shoulder
// stays outside the 50 metre protected passage. The two original drain
// lines and the front strainer remain accessible between the new cheeks.
function frostFrame(d:Yard,z:number) {
  const {box,t,mid,fine}=d
  slab(d,[0,11.486,53.276,.78,.249],z+2.178,z+3.687,dark,.084,lining)
  for(const s of sides) {
    const x=s*28.147
    slab(d,[x,9.932,5.191,5.342,s>0?[2.42,.417,.314,.47]:[.417,2.42,.47,.314]],
      z+1.69,z+3.821,porcelain,.182,weld)
    slab(d,[s*19.617,11.591,12.069,.964,.405],z+3.549,z+3.967,d.hull,.079,weld)
    box(exchanger,s*6.417,11.354,z+3.671,11.696,.21,.211)
    // A removable jacket over the outboard pipe collector. The inner
    // pair of risers on the opposite face belongs to the common pier.
    const u=s*35.651
    pad(d,u,z,.847,1.348,2.076,8.147,.208,dark,.126)
    slab(d,[s*30.814,6.128,.66,9.61,.237],z+2.346,z+3.912,lining,.067)
    slab(d,[s*34.812,6.199,.65,9.639,.229],z+2.482,z+3.896,porcelain,.051)
    if(!mid)continue
    box(boots,s*19.62,11.568,z+3.947,10.359,.437,.23)
    box(tracer,s*19.62,11.568,z+4.077,8.845,.119,.112)
    const start=27.271*s,stop=29.071*s
    t.beam(dark,[start,10.104,z+3.867],[stop,8.304,z+3.867],.773,.479)
    t.beam(copper,[start,10.104,z+4.079],[stop,8.304,z+4.079],.283,.181)
    box(cast,s*29.676,9.743,z+3.817,.572,3.795,.274)
    box(d.light,s*29.677,10.44,z+3.974,.19,1.866,.123)
    box(boots,s*36.061,5.149,z,.234,4.674,.799)
    box(exchanger,s*36.181,5.199,z,.126,4.161,.448)
    for(const q of sides) {
      const v=z+q*2.416
      pad(d,s*35.271,v,1.346,.852,1.796,8.371,.24,porcelain,.117)
      box(weld,s*35.97,4.886,v,.17,4.931,.397)
      box(copper,s*36.044,3.422,v,.149,1.118,.21)
    }
    if(!fine)continue
    for(const q of sides) {
      box(zinc,s*19.62+q*4.796,11.558,z+4.051,.124,.321,.127)
      const a=s*32.816+q*1.994
      for(const y of [3.679,6.563,9.361]) {
        box(weld,a,y,z+3.904,.436,.568,.239)
        box(ink,a,y,z+4.008,.178,.324,.107)
      }
    }
    for(const y of [3.622,4.32,5.018,5.716,6.414])
      box(zinc,s*36.238,y,z,.169,.113,.636)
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
  for(const z of [199.321,246.163]){
    trench(d,z)
    airCurtain(d,z)
  }
  for(const [a,b] of [[162.497,172.711],[178.951,196.102],[202.619,218.428],
    [224.718,242.958],[249.487,277.571]])returnBay(d,a,b)
  for(const z of [174.731,220.49,279.636])frostFrame(d,z)
  heater(d)
  slab(d,[9.713,15.717,32.26,4.327,.931],284.94,288.162,dark,.231,d.hull)
  slab(d,[9.712,16.086,28.357,1.778,.633],288.076,288.436,glaze)
  if(d.mid)for(let j=-3;j<=3;j++)
    d.box(weld,9.714+3.978*j,16.048,288.424,.318,2.276,.251)
}
