import { type Yard, ink, rib, zinc } from '../../urban/admiralty/works'
import { beacon, cast, pad } from '../fabric/armour'
import { inland, returnWall } from '../harbours/reveal'
import type { Bay } from './bayframe'
import { bearing, brass, rope, rust, sand, watch } from './headworksStock'
import { hands, steel } from './section'

// Independent winding drums turn on a common removable axle. The steel
// flanges have a visible rebate, six lay rings and collars at both ends.
// All drive components are above the parked trolley's moving yokes.
function winches(d:Yard){
  const {box,t,mid,fine}=d
  const x=-13.841,h=12.164
  t.pipe(cast,[x,h,-15.713],[x,h,15.713],1.183,mid?14:8)
  box(rib,x,7.012,0,10.93,1.784,32.671,.436)
  for(const i of [-1,0,1]){
    const z=i*14.37
    box(rust,x,10.096,z,8.377,6.416,2.733,.684)
    box(sand,x,13.078,z,6.244,2.136,2.978,.43)
    if(i){
      const wall=i>0?d:inland(d,x*2,0)
      bearing(wall,x,h,15.821,1.517,brass)
    }
  }
  for(const s of hands){
    const z=s*7.187
    t.pipe(rope,[x,h,z-4.928],[x,h,z+4.928],3.556,mid?18:10)
    for(const q of hands){
      const a=z+q*4.824
      t.pipe(rust,[x,h,a-.527],[x,h,a+.527],4.323,mid?18:10)
      if(mid)t.pipe(zinc,[x,h,a-.144],[x,h,a+.149],4.439,18)
      if(fine)t.pipe(steel,[x,h,a+q*.336],[x,h,a+q*1.137],2.334,12,1.453)
    }
    if(mid)for(let i=-3;i<=3;i++){
      const u=z+i*1.221
      t.pipe(i===-3?brass:steel,[x,h,u-.457],[x,h,u+.457],3.711,fine?22:14)
    }
  }
}

// Deep twin beams run beside the deck. Intermediate overhaul floors
// stop at the rear buffers, so the moving fleet stays visible through
// the cage all the way to street level.
function rack(d:Yard,b:Bay){
  const {box,t,mid,fine}=d,{ground:y}=b
  const n=Math.max(1,Math.round((-y-17.02)/42.76))
  const pitch=(-y-17.02)/n
  pad(d,5.31,0,27.678,25.71,y+.126,y+3.931,2.247,d.spine,.437)
  pad(d,5.23,0,28.232,21.419,-10.828,-5.296,1.827,d.service,.786)
  for(const s of hands){
    const z=15.297*s
    for(const x of [-19.126,-7.14,11.884]){
      b.post(steel,x,z,y,8.861,3.231,2.021,.251)
      b.post(rust,x,z+s*.768,y+.441,7.824,3.773,1.159,.351)
    }
    const q=7.811*s
    t.pipe(rust,[11.732,y+2.716,q],[11.732,-8.277,q],2.503,mid?12:7)
    t.pipe(brass,[-5.237,y+3.312,q],[-5.237,-8.726,q],1.307,mid?12:7)
    if(mid)for(const j of hands)
      t.pipe(steel,[-5.237+1.926*j,y+3.248,q],[-5.237+1.926*j,-8.817,q],.304,8)
    box(d.service,-2.123,y+3.786,z,39.058,3.188,2.917,.312)
    box(rust,-1.941,4.457,z,38.937,2.277,1.899,.242)
    box(steel,16.783,3.996,z,2.146,8.321,1.974,.228)
    for(let i=0;i<n;i++){
      const k=y+5.712+pitch*(i+.5)
      const end=i%2?1:-1
      box(rust,-1.733,k,z,38.972,2.686,2.641)
      box(cast,3.662,k+.634,q,23.946,2.607,15.128,.443)
      t.beam(d.lip,[11.696,k-pitch*.53,q],[-5.312,k,q],1.721,1.886)
      const low=end>0?-6.418:12.369,high=end>0?12.369:-6.418
      t.beam(steel,[low,k-pitch*.5+.638,z],[high,k+pitch*.5-.696,z],1.68,1.688)
      if(!mid)continue
      box(ink,-1.779,k-.125,s*16.617,37.746,1.429,.422)
      box(d.feature,-1.829,k+.164,s*16.743,29.717,.349,.283)
      t.pipe(sand,[11.732,k-1.793,q],[11.732,k+2.551,q],2.796,12)
      if(fine)for(const x of [-19.117,-7.036,11.824])
        t.pipe(zinc,[x,k,s*16.613],[x,k,s*16.932],.669,6)
    }
  }
}

// A travelling tackle on two high rails. The hook block is locked next
// to the outer lip, with a clear air gap above the rolling roadway.
// The cantilevered cabin overlooks the drum room and crane runway.
function overhead(d:Yard){
  const {box,t,mid,fine}=d
  for(const s of hands){
    const z=14.88*s
    for(const x of [-22.272,5.978]){
      box(steel,x,12.374,s*15.478,2.791,20.613,2.333,.347)
      box(sand,x,19.389,z,4.786,5.773,3.431,.44)
      t.beam(rust,[x,14.334,z],[x+6.373,20.707,z],1.621,1.683)
    }
    box(rust,-4.565,22.256,z,45.228,3.073,3.331,.393)
    box(zinc,-4.631,23.804,z,44.797,.437,1.127)
    box(ink,-4.647,22.263,s*16.547,43.798,1.472,.329)
    if(mid)for(let j=0;j<10;j++){
      const x=-24.411+j*4.393
      box(sand,x,22.171,s*16.718,1.864,.682,.233)
    }
    box(d.spine,11.609,24.283,z,9.223,1.447,2.973)
    if(mid)for(const i of hands)box(steel,11.648+i*3.134,26.402,s*7.907,.782,.823,13.854)
  }
  box(rust,11.613,25.429,0,7.697,1.837,30.131)
  box(sand,11.288,26.563,-7.849,6.267,1.871,8.284,.543)
  for(const q of hands){
    const x=11.292+q*1.664
    t.pipe(rope,[x,25.543,-10.337],[x,16.061,-10.337],.157,8)
    t.pipe(rope,[x,25.542,-9.294],[x,16.049,-9.294],.161,8)
  }
  box(rust,11.341,15.729,-9.837,5.431,2.08,2.412,.386)
  box(sand,11.348,14.608,-9.827,6.617,.667,2.876)
  if(fine)for(let j=-2;j<=2;j++)box(ink,11.347+j*1.176,14.567,-11.257,.462,.467,.228)
  pad(d,-3.13,10.941,10.568,10.147,14.697,21.735,1.616,rust,.385)
  watch(returnWall(d,2.154,10.941),0,17.848,0,7.082,2.437,4)
  watch(d,-3.13,17.853,16.0145,7.569,2.227,5)
  beacon(d,11.612,27.392,-7.512,.37,1.4)
}

function screen(d:Yard,b:Bay){
  const {box,mid,fine}=d,{ground:y}=b
  for(const s of hands){
    b.post(steel,-32.037,s*14.679,y,y+6.826,2.848,1.933,.331)
    box(rust,-26.482,y+6.422,s*14.47,14.936,1.342,2.395)
  }
  // Individual deep sun blades with daylight between them. The kick
  // plates remain visible from the ramp on both sides of the shield.
  for(let j=0;j<7;j++){
    const x=-33.412+j*1.946
    box(j%3?d.lip:rust,x,y+6.441,0,1.129,2.539,30.716,.128)
    box(ink,x-.392,y+5.214,0,.266,.372,29.851)
    if(mid)for(const q of hands)box(q>0?d.light:sand,x-.407,y+5.026,q*7.574,.18,.094,12.951)
    if(fine)for(const q of hands)box(sand,x,y+6.631,q*15.34,.797,1.456,.41)
  }
}

export function mineLift(d:Yard,b:Bay){
  rack(d,b)
  screen(d,b)
  winches(d)
  overhead(d)
}
