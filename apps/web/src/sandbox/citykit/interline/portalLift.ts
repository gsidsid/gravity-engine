import { type Yard, ink, zinc } from '../../urban/admiralty/works'
import { label } from '../../port/legends'
import { Y } from '../../vessel/geometry'
import { cast, lamp, pad, slab } from '../fabric/armour'
import { inland, returnWall } from '../harbours/reveal'
import { hands, rim, steel } from './section'
import { board, bronze, flight, grate, jade, lift, wayfinding, windows } from './portalFixtures'

// The stairs run between the lower street and the interchange's protected
// service landing, six metres below the underside of the station. An even
// number of flights keeps both exits beside the same bank of doors.
function egress(d:Yard,ground:number){
  const {box,mid,fine,t}=d
  const height=-24-ground,flights=2*Math.ceil(height/6.31),step=height/flights
  const a=28.42,b=34.58
  for(const x of [26.53,36.47])for(const z of [17.556,22.394]){
    pad(d,x,z,.932,.839,ground,-17.21,.143,d.lip)
    if(mid&&z>20)box(steel,x,(ground-18)*.5,z+.493,.221,-ground-18.49,.263)
  }
  for(let i=0;i<flights;i++){
    const y=ground+i*step,odd=i%2===1
    flight(d,odd?b:a,odd?a:b,y,y+step,odd?21.104:18.847,2.132,18,i===0)
    const x=odd?27.56:35.44,top=i===flights-1
    box(grate,x,y+step-.156,19.973,1.72,.312,4.92)
    if(top)box(steel,x,y+step-.174,15.42,4.62,.348,4.186)
    if(!mid)continue
    const end=x+(odd?-.686:.686)
    box(d.glass,end,y+step+.519,19.968,.113,1.117,4.436)
    box(steel,end,y+step+1.073,19.968,.144,.082,4.581)
    box(i%8===0?d.feature:d.lip,x,y+step-.167,22.483,1.85,.384,.295)
    if(!fine||i%3!==0)continue
    box(lamp,x,y+step-.259,22.611,1.156,.068,.132)
  }
  // Deep weather shields at regular landings. One side of the stair
  // stays open, so the climbing flights can be read through the frame.
  for(let j=0;j<flights-3;j+=8){
    const y=ground+step*(j+2)
    box(d.service,31.5,y,22.779,11.439,.598,.793)
    if(d.ice)box(d.alum,31.5,y+1.269,22.944,9.683,2.145,.419)
    if(!fine)continue
    for(const x of [26.61,36.39])t.pipe(rim,[x,y,23.02],[x,y,23.381],.181,6)
  }
  lift(d,27.56,-24,13.5,false)
}

// The exterior express car shows the guide wheels, two bright guide rails
// and an independent bank of suspension ropes behind the glazing. The
// inner bank of enclosed lifts serves the actual island platform.
function express(d:Yard,ground:number){
  const {box,t,mid,fine}=d
  const x=96.5,bottom=ground+8,top=-17.1,height=top-bottom
  const rear=inland(d,x,0)
  box(ink,x,bottom+height*.5,-14.39,13.84,height,2.57)
  for(const s of hands){
    const u=x+s*5.93
    box(d.hull,u,bottom+height*.5,-18.013,1.52,height-.078,6.616)
    box(steel,u,bottom+height*.5,-21.546,.748,height-.362,1.069)
    const count=Math.ceil(height/22)
    for(let i=0;i<count;i++){
      const y=bottom+(i+.5)*height/count
      box(i%3?d.service:d.feature,u,y,-18.36,2.52,1.42,8.367)
      if(fine)t.pipe(zinc,[u,y,-22.327],[u,y,-22.931],.432,8)
    }
  }
  const y=bottom+height*.428
  pad(d,x,-19.22,11.67,7.18,y-4.117,y+3.81,.743,d.service,.262)
  pad(d,x,-19.233,11.99,7.52,y+3.623,y+4.656,.86,d.alum,.229)
  windows(rear,0,y+.92,22.81,8.647,3.513,4)
  board(rear,'EXPRESS',0,y-1.947,22.81,7.779,1.358)
  if(!mid)return
  for(let i=-2;i<=2;i++){
    const u=x+i*1.03
    t.pipe(i===0?bronze:steel,[u,y+4.31,-17.749],[u,-17.405,-17.749],.161,8)
  }
  for(const s of hands)for(const j of hands){
    const v=y+j*2.829
    const u=x+s*5.884
    t.pipe(cast,[u,v,-21.416],[u,v,-23.514],.864,16)
    t.pipe(bronze,[u,v,-23.437],[u,v,-23.877],.537,12,.381)
    if(fine)t.pipe(zinc,[u,v,-23.741],[u,v,-24.046],.239,6)
  }
}

function pier(d:Yard,s:-1|1,ground:number) {
  const {box,mid,fine,t}=d
  const x=64+s*32.5,h=-18.241-ground,m=ground+h*.5
  pad(d,x,0,21,27,ground,-17.336,2.57,d.spine,.69)
  const out=returnWall(d,x+s*10.5,0,s)
  const lobby=returnWall(d,x-s*10.5,0,s===1?-1:1)
  for(const axis of [ground,-24]){
    lift(lobby,0,axis,0,false)
    board(lobby,'PLATFORM',0,axis+4.617,0,7.93,1.27)
  }
  for(const z of [-8.22,8.22]){
    box(d.hull,x+s*10.761,m,z,3.674,h-.36,3.48)
    box(d.lip,x+s*12.657,m,z,1.014,h-.68,1.444)
    if(mid)box(d.feature,x+s*13.191,m,z,.344,h-6.24,.733)
  }
  const n=Math.round((h-28)/(d.ice?16:21))
  for(let i=0;i<n;i++){
    const y=ground+14+(i+.5)*(h-28)/n
    const width=(h-28)/n-2.419
    slab(out,[0,y,12.74,width,1.86],-.57,1.23,i%4===1?d.service:d.hull,.429)
    if(!mid)continue
    slab(out,[0,y,10.24,width*.693,1.467],.976,1.357,ink,.144)
    if(d.ice){
      for(let j=-2;j<=2;j++)out.box(steel,j*1.848,y,1.668,.681,width*.589,1.234)
    }else for(let j=-1;j<=1;j++)out.box(j===0?d.feature:steel,0,y+j*width*.21,1.593,8.17,.711,1.106)
    if(!fine)continue
    for(const q of hands)out.t.pipe(zinc,[q*5.731,y,1.082],[q*5.731,y,1.572],.307,8)
  }
  // A walk across both exposed landings leads back to the passenger lifts.
  box(grate,x-s*11.37,-24.163,0,3.76,.326,18.64)
  box(steel,x-s*13.039,-23.531,0,.168,1.059,18.54)
  if(mid)for(const z of [-8.717,8.717]){
    t.pipe(rim,[x-s*11.63,-24.12,z],[x-s*11.63,-17.39,z],.237,12)
  }
}

// Open passage, 12 m clear through the lobby. The neutral pavement is
// drawn on the exact street datum, with no raised plinth across the door.
function lobby(d:Yard,y:number){
  const {box,t,mid,fine}=d
  const street=inland(d,64,0)
  t.face([[15,y,-42],[113,y,-42],[113,y,32],[15,y,32]],d.lip,Y)
  for(const s of hands){
    const x=64+s*29
    pad(d,x,-27.2,45,26.4,y,y+8.32,3.17,d.hull,.47)
    const rear=s<0?49:x
    pad(d,rear,23.41,s<0?18:45,16.18,y,y+8.71,2.42,d.spine,.37)
    windows(street,-s*29,y+3.593,40.4,35.617,4.19,11)
    windows(d,rear,y+3.687,31.5,s<0?12.4:35.438,3.19,s<0?4:9)
    const a=64+s*7.795
    box(d.service,a,y+2.683,-38.713,2.737,5.282,5.64)
    box(jade,a,y+2.633,-41.564,.298,4.452,.241)
    wayfinding(street,-s*7.795,y+1.641,41.53,s>0?label.lift:label.transit,1.872)
    if(!mid)continue
    const q=64+s*10.872
    for(const z of [-12.167,8.783]){
      pad(d,q,z,1.419,2.664,y,y+8.871,.283,steel)
      box(ink,q,y+1.437,z-1.38,1.178,2.069,.412)
      box(d.sheen,q,y+1.623,z-1.589,.847,1.197,.163)
      if(fine)box(lamp,q,y+.842,z-1.592,.617,.147,.124)
    }
  }
  pad(d,64,-13.445,110.2,55.97,y+7.99,y+12.67,7.33,d.service,.78)
  pad(d,78.42,20.79,79.15,20.72,y+8.186,y+12.19,4.32,d.alum,.411)
  pad(d,64,-37.84,27.68,7.13,y+5.17,y+9.31,1.11,d.alum,.357)
  board(street,'METRO LIFTS',0,y+6.731,41.405,20.941,2.583)
  pad(d,64,22.43,25.24,9.76,y+5.674,y+9.24,1.42,d.hull,.432)
  board(d,'WAY OUT',64,y+6.847,27.31,16.334,1.947)
  for(const u of [-5.41,5.41]){
    box(cast,64+u,y+7.783,-4.21,.783,.667,46.91)
    box(u>0?d.fire:d.light,64+u,y+7.436,-4.21,.481,.164,45.81)
  }
}

export function drop(d:Yard,depth:number) {
  const y=-depth
  lobby(d,y)
  for(const s of hands)pier(d,s,y)
  egress(d,y)
  express(d,y)
}
