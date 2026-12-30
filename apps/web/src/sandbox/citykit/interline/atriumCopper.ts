import { type Yard, ink, rib, zinc } from '../../urban/admiralty/works'
import { beacon, pad, slab } from '../fabric/armour'
import { inland, returnWall } from '../harbours/reveal'
import { bearing, brass, rust, sand, rope, watch } from './headworksStock'
import { hands, steel } from './section'

// Copper's open shaft houses two opposing service skips. The sides are
// accessible on the inspection decks between the process columns. The
// public lifts occupy a separate fire compartment behind the winders.
function skip(d:Yard,y:number,s:-1|1){
  const {box,t,mid,fine}=d,z=s*30.761
  const lo=y+10.93,h=-11.23-lo,n=Math.max(1,Math.round(h/42.737))
  const wall=s>0?d:inland(d,0,0)
  pad(d,-5.341,z,6.831,8.471,y,-1.592,1.163,d.service,.417)
  pad(d,-5.631,z,14.216,15.391,y+.127,y+7.612,1.874,rust,.539)
  for(const q of hands){
    const a=-5.341+q*6.238
    box(steel,a,lo+h*.5,z,2.673,h+9.917,6.148)
    t.pipe(brass,[a,y+4.51,s*34.11],[a,-8.078,s*34.11],.526,mid?10:7)
    if(mid)t.pipe(rope,[a-q*1.76,y+6.293,s*35.311],[a-q*1.76,-5.962,s*35.311],.213,8)
  }
  const b=lo+h*(s>0?.302:.698)
  pad(d,-5.341,s*35.713,10.372,8.28,b-6.615,b+5.823,1.096,rust,.394)
  pad(d,-5.32,s*35.69,11.86,9.511,b+4.907,b+7.272,1.127,d.service,.455)
  watch(wall,-s*5.341,b+2.826,39.853,7.498,2.324,4)
  if(mid){
    slab(wall,[-s*5.341,b-1.783,7.971,5.692,.794],39.513,40.216,ink,.157)
    for(let i=-2;i<=2;i++)wall.box(i===1?sand:d.lip,-s*5.341,b-1.74+i*.813,40.175,6.94,.42,.609)
  }
  const pitch=h/n
  for(let j=0;j<n;j++){
    const k=lo+j*pitch
    const v=s*29.618
    box(rust,1.746,k,v,86.893,2.417,6.537)
    box(rib,-38.645,k-.61,s*21.237,5.168,3.122,24.781)
    box(steel,-5.344,k+.126,z,17.03,4.462,9.152)
    // The vertical load path alternates between inside and outside.
    // Each diagonal terminates on the same key as the floor below it.
    for(const q of hands){
      const a=j%2?q:-q
      const u=s*(q>0?25.556:31.779)
      const x=q>0?19.247:-21.447
      t.beam(d.lip,[x+a*16.749,k+.968,u],[x-a*16.749,k+pitch-1.037,u],2.911,3.638)
      if(mid){
        box(sand,x,k+.796,s*32.964,23.615,1.721,1.236)
        if(fine)for(const v of hands)t.pipe(zinc,[x+v*10.837,k+.821,s*33.399],[x+v*10.837,k+.821,s*33.864],.557,8)
      }
    }
  }
  box(steel,1.773,-11.023,s*29.423,86.091,5.397,9.661)
}

// Power enters the fixed shoe at |Z|=21.9155. Three exposed return
// trunks run to the copper refinery's moving-plant service gantry.
function lines(d:Yard,y:number,s:-1|1){
  const {box,mid,fine,t}=d,z=s*30.634
  const h=18.772-y,n=Math.ceil(h/46.813)
  pad(d,43.277,z,8.237,17.437,y,28.063,1.161,rust,.593)
  pad(d,52.379,z,19.741,18.311,y+.073,y+9.331,1.573,d.spine,.587)
  pad(d,46.331,z,22.373,18.417,10.994,21.117,2.432,d.service,.462)
  for(let i=-1;i<=1;i++){
    const a=z+i*5.416,x=i===0?56.621:51.681
    t.pipe(i===0?rib:brass,[x,y+6.815,a],[x,17.794,a],2.294,mid?12:7)
    if(mid)t.pipe(steel,[x+2.387,y+6.774,a],[x+2.387,18.347,a],.38,8)
  }
  for(let i=0;i<n;i++){
    const a=y+(i+.5)*h/n
    pad(d,51.543,z,18.973,16.497,a-1.572,a+2.163,1.316,d.service,.277)
    box(sand,60.414,a+.053,z,2.991,2.427,10.918,.384)
    if(fine)for(const q of hands)t.pipe(zinc,[61.697,a+.047,z+q*4.471],[62.374,a+.047,z+q*4.471],.62,8)
  }
  const end=returnWall(d,57.5175,z)
  watch(end,0,15.837,0,14.148,3.017,7)
  pad(d,43.211,z,18.493,17.687,21.853,25.847,1.718,rust,.513)
  for(const q of hands){
    const x=43.196+q*6.461
    box(d.lip,x,29.137,z,3.313,11.291,12.685,.637)
    box(sand,x,32.763,z,4.612,3.997,13.936,.443)
    if(mid)for(const u of hands)
      box(rib,x,31.41,z+u*5.625,2.744,4.294,2.316)
  }
}

function travellingBridge(d:Yard){
  const {box,t,mid,fine}=d
  for(const q of hands){
    const x=43.196+q*6.461
    box(rust,x,35.381,0,3.757,2.891,79.153,.337)
    box(steel,x,36.847,0,1.344,.617,78.441)
    for(let j=-3;j<=3;j++)box(j%2?d.lip:sand,x,33.977,j*10.723,4.134,.829,3.667)
    if(mid)for(const s of hands)
      box(d.light,x,33.847,s*16.322,1.437,.362,5.571)
  }
  pad(d,43.193,-17.646,17.41,16.381,36.621,38.549,1.091,d.lip,.331)
  box(d.service,43.174,39.117,-17.657,13.677,2.476,12.417,.631)
  t.pipe(brass,[43.162,39.579,-23.191],[43.162,39.579,-11.697],1.791,mid?16:8)
  if(fine)for(let i=-2;i<=2;i++)t.pipe(steel,[43.162,39.579,-17.649+i*1.781-.637],[43.162,39.579,-17.649+i*1.781+.637],1.944,18)
  for(const s of hands){
    box(d.service,43.318,36.187,s*37.736,14.174,2.773,4.581)
    beacon(d,43.319,37.381,s*37.673,.746,s<0?1.49:1.96)
  }
}

function motorHouse(d:Yard,y:number){
  const {box,t,mid}=d
  pad(d,-48,0,18.771,23.314,y,13.874,1.023,d.spine,.244)
  pad(d,-48.316,0,24.992,29.737,12.527,16.374,1.74,rust,.416)
  const rear=returnWall(d,-57.3855,0,-1)
  for(const s of hands){
    const z=s*5.629
    t.pipe(brass,[-58.693,y+1.874,z],[-58.693,16.012,z],1.747,mid?14:8)
    const n=Math.ceil(-y/31.527)
    for(let j=0;j<n;j++){
      const h=y+(j+.5)*(-y)/n
      rear.box(steel,z,h,1.971,6.249,2.264,5.317)
      if(mid)rear.box(sand,z,h+.203,4.566,4.88,.989,.416)
    }
    pad(d,-48.627,s*12.179,15.86,4.236,15.381,28.818,1.253,d.lip,.191)
    t.pipe(rust,[-48.619,23.77,s*10.991],[-48.619,23.77,s*14.678],6.484,mid?18:8)
    const wall=s===1?d:inland(d,-97.238,0)
    bearing(wall,-48.619,23.77,14.678,4.964,brass)
    box(steel,-46.28,16.067,s*16.872,7.453,2.965,11.23)
    box(d.service,-46.28,22.578,s*19.758,5.697,13.468,3.591)
    box(sand,-46.28,29.011,s*19.756,6.966,2.033,4.521)
  }
  t.pipe(steel,[-48.619,23.77,-11.831],[-48.619,23.77,11.831],3.733,mid?14:8)
}

export function copperStation(d:Yard,y:number){
  motorHouse(d,y)
  for(const s of hands){
    skip(d,y,s)
    lines(d,y,s)
  }
  travellingBridge(d)
}
