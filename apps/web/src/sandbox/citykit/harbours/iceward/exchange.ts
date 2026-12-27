// Snow shedding and pressure relief plant. The clearance over each hood
// is only fourteen metres, so the intake drives sit inside the fan rim
// and the weather aerials rise from brackets on the exposed returns.
import type { V } from '../../../vessel/geometry'
import { type Yard, ink, rib, sides, zinc } from '../../../urban/admiralty/works'
import { metal } from '../../../port/metalwork'
import { beacon, intake, pad, slab, up, weld } from '../../fabric/armour'
import { basalt, chalk, cold, marine, rescue, sodium, trench } from '../../summits/section'
import { stationNumber } from '../rangespan/joinery'
import { returnWall } from '../reveal'

const grate=metal.grate(0x404951)

function blower(d:Yard,x:number,z:number,hand:number) {
  const {t,box,mid,fine}=d
  const n=fine?48:mid?36:24
  pad(d,x,z,113,107,603.46,606.74,16.3,d.lip,.81)
  t.pipe(ink,[x,606.41,z],[x,607.42,z],46.72,n)
  t.band(trench,[x,607,z],-.42,6.83,48.24,43.3,.64,n,up)
  t.band(weld,[x,607,z],5.94,7.21,47.23,44.45,.32,n,up)
  t.pipe(rib,[x,607.18,z],[x,613.61,z],11.42,n,9.77)
  t.pipe(d.alum,[x,613.1,z],[x,615.33,z],8.62,n,7.12)
  // Each blade has a pitch, thickness and a clipped tip. The hub captures
  // the root and the outer end sweeps inboard of the stationary annulus.
  const radial=(a:number,r:number,b:number,y:number):V=>
    [x+r*Math.cos(a)-b*Math.sin(a),y,z+r*Math.sin(a)+b*Math.cos(a)]
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6+.073*hand
    const p:V[]= [radial(a,9.1,-1.08,608.84),radial(a,9.1,1.21,609.32),
      radial(a,37.14,7.53,610.645),radial(a,41.06,5.711,610.257),
      radial(a,41.11,-1.674,608.714)]
    // A single plane across the airfoil keeps the faceted break at
    // the trailing edge rather than down the middle of the blade.
    for(let j=0;j<p.length;j++) {
      const q=p[j]
      q[1]=609.4+.19*((q[2]-z)*Math.cos(a)-(q[0]-x)*Math.sin(a))
    }
    const under=p.map(([u,y,v]):V=>[u,y-.69,v])
    t.face(p,i%4?weld:d.alum,[0,1,0])
    t.face(under,rib,[0,-1,0])
    for(let j=0;j<p.length;j++){
      const k=(j+1)%p.length
      t.face([p[j],under[j],under[k],p[k]],d.spine,[p[j][2]-p[k][2],0,p[k][0]-p[j][0]])
    }
    if(mid){
      const stud=radial(a,45.75,0,613.65)
      t.pipe(i%3?zinc:rescue,stud,[stud[0],614.73,stud[2]],.768,6)
    }
    if(!fine)continue
    const u=radial(a,5.96,0,615.14)
    t.pipe(zinc,u,[u[0],615.77,u[2]],.363,6)
  }
  for(const s of sides){
    box(marine,x+51.32*s,608.67,z,6.423,5.582,68.29,.957)
    box(cold,x+51.39*s,611.42,z,1.622,.763,36.04)
  }
  // Fixed service bridge off the drive centreline, high enough that
  // the pitch of the rotating blades never scrapes its underside.
  box(grate,x,613.863,z+19.35,92.513,1.524,6.538,.271)
  for(const s of sides){
    box(d.lip,x,614.462,z+19.35+s*3.08,90.245,.81,.733)
    if(!mid)continue
    const v=z+19.35+2.732*s
    for(let k=-4;k<=4;k++)box(d.spine,x+10.393*k,615.273,v,.338,1.936,.284)
    box(zinc,x,616.111,v,83.543,.272,.319)
  }
}

// Separate coils and snow screens on the smaller return. The raised
// collector drains back to the cross-header through three saddle blocks.
function condenser(d:Yard){
  const {t,box,mid,fine}=d
  for(const s of sides){
    const x=3486+52.173*s
    t.pipe(d.lip,[x,557,-2608],[x,557,-2363],4.97,mid?16:10)
    for(let i=0;i<4;i++){
      const z=-2594+72*i
      box(marine,x,555.564,z,14.15,8.13,12.17,1.35)
      if(mid)t.pipe(rescue,[x,557,z+4.18],[x,557,z+7.117],5.495,14)
    }
  }
  for(let i=0;i<3;i++){
    const z=-2577+93*i
    pad(d,3485,z,88.249,87.281,552.31,556.18,8.751,basalt,1.13)
    pad(d,3485,z,81.114,79.862,555.21,557.347,6.541,ink,.534)
    const n=mid?10:6
    for(let k=0;k<n;k++){
      const q=z+69.501*((k+.5)/n-.5)
      box(k===0?d.hull:weld,3485,558.832,q,73.84,3.619,44.716/n,.483)
    }
    for(const s of sides){
      box(rib,3485+38.69*s,558.361,z,5.357,6.862,72.994,.611)
      box(grate,3485+13.777*s,560.958,z,3.272,2.219,76.273)
      if(fine)for(const k of sides)box(zinc,3485+s*13.719,561.954,z+k*22.693,1.056,.76,24.185)
    }
  }
  box(d.service,3486,555.77,-2351,111.53,6.851,14.934,1.526)
  box(ink,3486,558.115,-2350.87,79.64,4.389,12.36,.673)
  box(sodium,3486,558.276,-2344.703,62.58,1.194,1.309)
}

function sounder(d:Yard,x:number,z:number,top:number) {
  const {box,t,mid,fine}=d
  pad(d,x,z,13.184,11.748,497.38,503.79,2.74,d.service,1.142)
  box(rib,x,527.81,z,5.197,51.181,6.748,.954)
  t.pipe(weld,[x,542.53,z],[x,top-2.92,z],1.377,mid?12:8,.73)
  for(const y of [513,531,548]){
    box(d.lip,x,y,z,6.784,2.186,7.331,.317)
    if(mid)box(rescue,x,y+.272,z+3.614,4.502,.72,.769)
  }
  for(const s of sides){
    const y=top-(s<0?14.691:8.339)
    box(marine,x+s*4.189,y,z,8.56,.971,1.171)
    box(d.alum,x+s*8.118,y,z,.956,8.612,1.869,.281)
    if(fine)for(let j=-1;j<=1;j++)
      box(ink,x+s*8.129,y+2.92*j,z+.914,.688,.383,.263)
  }
  beacon(d,x,top-3.33,z,.782)
}

// Split the west side of the hot collector into two banks. Every cassette
// has independent supports and a removable service face between them.
function jacket(d:Yard){
  const a=returnWall(d,3000,-2505,-1)
  const {box,mid,fine}=a
  for(const u of [-108,-36,36,108]){
    slab(a,[u,545,67,83,7.5],-.847,2.566,trench,.593,d.lip)
    intake(a,u,524,2.421,52.63,24.218,9)
    for(const s of sides){
      const x=u+s*29.538
      box(d.lip,x,549,3.775,5.493,71.64,4.782,.914)
      box(s<0?rescue:chalk,x,575.33,6.193,4.761,9.601,1.651)
    }
    for(let i=0;i<4;i++){
      const x=u+(i-1.5)*12.459
      box(d.spine,x,560.56,3.652,10.144,31.961,3.863,.601)
      if(mid)box(rib,x,561.794,5.417,4.256,23.649,1.431)
      if(fine)box(zinc,x,560.624,6.097,1.067,19.12,.594)
    }
    box(cold,u,541.321,2.678,46.569,1.677,1.296)
  }
  const badge=returnWall(d,3417,-2484,-1)
  for(const u of [-128,-45,38,121]){
    slab(badge,[u,518,63,33,4.2],-1.78,4.291,marine,.632,d.lip)
    stationNumber(badge,Math.round((u+128)/83)+1,u,518,4.291,20.33)
  }
}

export function heatCaps(d:Yard){
  // Service roof openings, de-icing bridge, weather aerial and lamps
  // stay inside the two independent surveyed maintenance clearances.
  for(const s of sides){
    blower(d,3069,-2505+s*59.282,s)
    beacon(d,3025,603.74,-2505+s*131,3.43)
    beacon(d,3530,552.74,-2484+s*133,3.43)
  }
  condenser(d)
  sounder(d,3438,-2313,566)
  jacket(d)
}
