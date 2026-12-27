import {metal} from '../../port/metalwork'
import {type Yard,sides,ink,rib,zinc} from '../../urban/admiralty/works'
import {pad,slab,jamb,beacon,cast,weld,lamp,signal,screw,intake} from './armour.ts'

// All sensors sit on the bearing table. Only the lenses, maintenance
// lights and identification beacons emit. The broad black rectangular
// apertures are deeply set behind sprung shutters and a protective lip.
const black=metal.glass(0x13242b),copper=metal.turned(0xa68057)
function array(d:Yard,x:number,y:number,z:number,w:number,h:number) {
  const {mid,fine,box,lip,spine}=d
  const f=z+1.156
  slab(d,[x,y,w,h,1.284],z-2.559,z+.872,cast,.342)
  jamb(d,[x,y,w-.947,h-1.149,1.07],z+.72,1.109,.746,lip)
  slab(d,[x,y,w-2.178,h-2.491,.711],z+.583,f,black,.131)
  if(!mid)return
  const nx=Math.max(3,Math.floor(w/(fine?1.6:3)))
  const ny=Math.max(2,Math.floor(h/(fine?1.47:2.86)))
  const dx=(w-2.741)/nx,dy=(h-2.961)/ny
  for(let i=0;i<nx;i++){
    const a=x+dx*(i-(nx-1)*.5)
    for(let j=0;j<ny;j++){
      const b=y+dy*(j-(ny-1)*.5)
      const state=(j*3+i*5)%13
      box(state===6?d.dim:state%4?d.sheen:spine,a,b,f+.044,dx*.863,dy*.813,.114)
      if(fine&&state%2===0)box(state===6?lamp:zinc,a,b+dy*.21,f+.117,dx*.526,.087,.082)
    }
  }
}

function slit(d:Yard,x:number,y:number,z:number,s:number) {
  const {box,fine,mid,t,lip,alum}=d
  const n=fine?24:mid?16:10
  t.pipe(ink,[x,y,z-.53],[x,y,z+1.27],2.31,n)
  t.pipe(lip,[x,y,z+1.01],[x,y,z+1.69],1.979,n,1.741)
  t.pipe(black,[x,y,z+1.39],[x,y,z+1.783],1.39,n)
  t.pipe(d.ice?lamp:signal,[x,y,z+1.701],[x,y,z+1.83],.536,n,.473)
  if(!mid)return
  const u=x+3.516*s
  box(d.p.frame,u,y,z+.461,2.193,5.16,1.538,.23)
  for(const q of sides){
    box(q>0?d.fire:alum,u,y+q*1.113,z+1.241,1.479,1.098,.236)
    if(fine)for(const j of sides)screw(d,u+j*.77,y+q*2.181,z+1.232,.158)
  }
  if(fine)for(let j=0;j<12;j++){
    const a=j*Math.PI/6
    screw(d,x+2.122*Math.sin(a),y+2.122*Math.cos(a),z+1.25,.108)
  }
}

// Twin countermeasure housings on a traversing head. The mineral port
// shields its long shutters from dust. Polar optics sit in an insulated
// pressure vessel, alpine arrays on a separate carrier with open cheeks.
export function sentry(d:Yard,y:number) {
  const {box,t,mid,fine,ice,dry,spine,lip,alum,service,feature,hull}=d
  const n=fine?40:mid?24:12
  const race=(a:number,b:number,r:number,m:typeof lip)=>
    t.pipe(m,[0,y+a,0],[0,y+b,0],r,n)
  race(-.36,1.53,14.37,cast)
  race(1.34,2.84,13.43,weld)
  race(2.68,3.672,12.51,ink)
  pad(d,0,0,23.39,19.882,y+3.524,y+5.848,3.72,service,.742)
  if(mid)for(let j=0;j<n;j++){
    const a=j*2*Math.PI/n,x=13.79*Math.cos(a),z=13.79*Math.sin(a)
    t.pipe(j%6?zinc:feature,[x,y+1.368,z],[x,y+1.667,z],.251,6)
  }
  for(const s of sides){
    const x=9.44*s
    slab(d,[x,y+9.584,5.45,10.681,1.24],-6.717,7.668,spine,.78)
    const edge=x+2.819*s
    t.pipe(lip,[x,y+10.663,0],[edge,y+10.663,0],3.633,n)
    t.pipe(ink,[edge-s*.881,y+10.663,0],[edge+s*.59,y+10.663,0],2.772,n)
    if(!mid)continue
    box(feature,x,y+8.712,7.714,4.8,.617,.368)
    box(ink,x,y+11.11,7.67,3.32,2.53,.309)
    t.pipe(fine?copper:spine,[edge+s*.106,y+10.663,0],[edge+s*.98,y+10.663,0],1.98,n)
    for(let j=-2;j<=2;j++)box(zinc,x,y+11.121+j*.421,7.883,2.78,.114,.154)
  }
  pad(d,0,-.86,14.631,20.846,y+6.75,y+14.281,1.932,cast,.732)
  if(dry){
    // Four shuttered launch apertures. Their shared feed housing and
    // removable heat shields read as a single replaceable assembly.
    for(const s of sides){
      const x=4.511*s
      slab(d,[x,y+12.681,7.461,9.713,1.419],-11.925,12.777,hull,.657)
      slab(d,[x,y+12.53,6.489,8.422,.963],11.793,18.4,cast,.562)
      for(const k of sides){
        const b=y+12.63+k*1.893
        slab(d,[x,b,5.36,3.357,.483],18.122,18.823,lip,.194)
        slab(d,[x,b,4.36,2.671,.413],18.671,18.942,ink,.093)
        if(mid){
          box(service,x,b,18.951,3.623,1.903,.062)
          for(const q of sides)box(zinc,x+q*1.12,b,18.994,.174,1.864,.066)
        }
      }
      if(mid)for(let i=0;i<5;i++)box(i===4?feature:spine,x,y+17.587,10.34-i*4.616,5.882,.191,3.78)
    }
    pad(d,0,-4.3,7.18,10.459,y+14.163,y+20.78,1.238,service,.576)
    slit(d,0,y+17.966,.91,1)
  }else if(ice){
    slab(d,[0,y+14.54,24.77,12.74,2.377],-10.147,10.531,hull,1.042)
    pad(d,0,-.6,19.711,16.342,y+20.857,y+22.292,2.48,alum,.427)
    for(const s of sides){
      slit(d,s*5.825,y+14.431,10.413,s)
      if(mid)box(feature,s*8.853,y+20.921,2.393,1.418,.487,8.791)
    }
    box(lip,0,y+14.756,10.784,3.4,9.368,1.322,.39)
    if(mid)intake(d,0,y+14.889,11.354,2.827,6.94,8)
  }else{
    pad(d,0,-1,9.037,10.43,y+12.939,y+24.023,1.348,lip,.449)
    array(d,0,y+19.563,5.349,30.874,9.768)
    for(const q of sides){
      const u=q*14.221
      box(service,u,y+19.48,-.461,2.42,10.469,7.826,.568)
      t.beam(rib,[u,y+16.361,.362],[q*2.213,y+12.328,-3.165],1.478,1.483)
      beacon(d,u,y+24.658,-.142,.471)
    }
  }
  if(mid){
    box(ink,0,y+10.384,-11.368,11.793,3.421,1.314)
    for(let j=-3;j<=3;j++)box(zinc,j*1.432,y+10.472,-12.132,.469,2.987,.377)
  }
}
