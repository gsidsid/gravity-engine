import { type Yard, ink, rib, zinc } from '../../urban/admiralty/works'
import { beacon, intake, pad, slab } from '../fabric/armour'
import { inland, returnWall } from '../harbours/reveal'
import { bearing, chalk, seal, slate, tendon, watch } from './headworksStock'
import { hands, steel } from './section'

// Open mountain station. The upstream abutment houses a weather and
// rescue post. The shorter pier carries exposed anchor heads and a
// pair of stepped lightning conductors, with daylight between the two.
function shoulder(d:Yard,s:-1|1,y:number){
  const {box,t,mid,fine}=d
  const z=s*30.634,x=43.277
  const tall=s<0,cap=tall?36.483:29.875
  pad(d,x,z,10.795,17.437,y,cap,2.041,chalk,.459)
  pad(d,48.54,z,17.733,18.011,y+.195,y+11.923,2.033,slate,.726)
  pad(d,47.954,z,13.834,15.936,10.769,cap-1.919,2.254,seal,.422)
  // A narrow leading edge to each tall concrete leaf leaves a dark
  // reveal for the polished power rails and the transverse catches.
  const h=19.558-y,count=Math.ceil(h/63.62),m=y+9.732+h/2
  box(d.service,49.527,m,z,5.091,h,7.647,1.21)
  for(const q of hands){
    const a=z+q*4.719
    t.pipe(steel,[51.567,y+10.593,a],[51.567,16.44,a],1.362,mid?12:7)
    if(mid)t.pipe(zinc,[52.788,y+10.247,a],[52.788,15.92,a],.281,8)
  }
  for(let i=0;i<count;i++){
    const a=y+10.193+h*(i+.45)/count
    if(a>7)continue
    pad(d,50.479,z,9.931,14.845,a-1.842,a+2.916,1.643,d.spine,.286)
    if(mid)box(steel,55.311,a+.437,z,.97,2.732,11.984)
    if(fine)box(d.light,55.743,a+.458,z,.319,.767,9.598)
  }
  const front=returnWall(d,54.871,z)
  intake(front,0,17.722,0,11.219,8.647,8,chalk)
  pad(d,44.725,z,15.643,19.831,cap-2.968,cap+.656,2.416,seal,.323)
  if(tall){
    pad(d,48.716,z,22.971,21.084,24.756,33.859,3.453,chalk,.549)
    pad(d,48.537,z,24.114,22.641,33.146,35.149,3.689,d.lip,.427)
    watch(returnWall(d,60.2015,z),0,29.357,0,14.112,3.846,7)
    watch(inland(d,97.432,0),48.716,29.367,41.176,14.459,3.642,7)
    pad(d,43.324,z,11.117,13.431,36.063,38.551,1.617,slate,.311)
    beacon(d,43.341,38.474,z,.773,1.68)
  }else{
    watch(front,0,24.593,0,11.143,2.173,6)
    const wall=d
    for(const q of hands){
      box(chalk,43.329+q*4.171,27.982,z,2.742,8.73,20.611,.439)
      bearing(wall,43.329+q*4.171,28.478,40.939,1.044,seal)
    }
    beacon(d,39.158,32.26,z,.544,1.17)
  }
  // Stays are resolvable as separate lines against the sky. Both lower
  // sockets bear on the occupied gallery, outside the motor lanes.
  for(const q of hands){
    const a=z+q*5.154
    box(slate,-24.311,16.203,a,3.932,3.167,2.358)
    tendon(d,[41.482,cap-.843,a],[-24.324,16.606,a],.456)
    if(mid)box(steel,-24.263,17.725,a,3.575,.873,2.637)
  }
}

function towers(d:Yard,s:-1|1,y:number){
  const {box,mid,fine}=d
  const z=30.761*s
  const lo=y+15.243,h=-11.348-lo,n=Math.max(1,Math.ceil(h/86.2))
  pad(d,-5.341,z,7.923,9.834,y,-2.117,1.438,chalk,.559)
  for(const q of hands){
    const u=z+q*3.179
    box(seal,-8.979,lo+h*.5,u,2.268,h,2.236)
    if(mid)tendon(d,[-5.301,lo+.761,u],[42.361,-13.527,u],.363)
  }
  // Each open frame extends over two stair landings, leaving considerably
  // more daylight than the width of the access bridge in between.
  for(let i=0;i<n;i++){
    const a=lo+h*(i+.5)/n
    box(slate,-1.334,a,z,84.468,1.761,4.518)
    box(d.lip,-38.467,a+.344,s*21.737,5.262,2.473,24.617)
    const high=a+Math.min(13.461,h/n*.286)
    for(const x of [-38.291,-5.341,43.277])
      d.t.beam(chalk,[x,high,z],[x+(x<0?12:-12),a,z],1.921,3.762)
    if(i%3===1){
      pad(d,-5.269,z,20.383,15.241,a-5.333,a+4.714,2.218,d.spine,.435)
      const wall=s>0?d:inland(d,-10.538,0)
      watch(wall,-5.269,a+.844,38.3815,15.48,3.128,7)
    }
    if(!mid)continue
    box(rib,-1.856,a-.043,s*32.989,72.827,.819,.779)
    box(d.light,-4.471,a-.03,s*33.431,19.763,.309,.264)
    if(fine)for(const q of hands)box(steel,-5.424+q*2.679,a,s*35.549,1.367,3.816,1.71)
  }
}

// A split rock anchor guards the return face of the public lift. The
// maintenance line stands clear in the slot between both buttresses.
function bank(d:Yard,y:number){
  const {box,mid}=d
  const rear=returnWall(d,-58.738,0,-1)
  pad(d,-48,0,21.476,23.314,y,21.787,1.941,slate,.687)
  for(const q of hands){
    const z=q*7.009
    pad(d,-58.684,z,8.932,7.391,y+.209,30.396,1.263,chalk,.357)
    pad(d,-59.366,z,8.32,8.64,27.793,33.596,1.324,seal,.394)
    if(mid)d.t.pipe(steel,[-58.937,y+1.086,q*1.621],[-58.937,21.879,q*1.621],.569,10)
  }
  pad(d,-49.317,0,27.676,24.228,19.277,23.446,2.134,chalk,.412)
  pad(d,-46.485,0,16.971,19.082,23.111,28.191,2.718,seal,.441)
  watch(returnWall(d,-37.9995,0),0,25.804,0,13.348,2.564,6)
  const h=y*.433
  slab(rear,[0,h,6.213,15.591,1.973],-.534,4.716,d.service,.382)
  watch(rear,0,h+2.184,4.716,4.395,1.19,3)
  box(ink,-61.307,h-3.941,0,4.877,2.639,4.681)
}

export function rangeStation(d:Yard,y:number){
  bank(d,y)
  for(const s of hands){
    shoulder(d,s,y)
    towers(d,s,y)
  }
}
