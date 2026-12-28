import { type Yard, ink, rib, zinc } from '../../../urban/admiralty/works'
import { metal } from '../../../port/metalwork'
import { inscription } from '../../../urban/estates/front'
import { X, Y, Z, type Axes } from '../../../vessel/geometry'
import { cast, slab, weld } from '../../fabric/armour'
import { returnWall } from '../../harbours/reveal'
import { hands, ochre, rim, steel } from '../section'

const axis:Axes=[Z,X,Y]
const blue=metal.optic(0x58c9df),amber=metal.optic(0xffac46)
const iris=metal.glass(0x14323e),focus=metal.optic(0xd2eadc)
const brass=metal.turned(0xa87c52),rubber=metal.elastic(0x101c23)
const white=metal.ceramic(0xdbded1),oxide=metal.enamel(0x783421)

// A through D in increasing road Z. A head reads the same axle at entry
// and exit, so the ID is the same on its reverse and its lane pedestal.
export function laneId(z:number){return z< -7.2?'A':z<0?'B':z<7.2?'C':'D'}

export function badge(r:Yard,id:string,x:number,y:number,z:number,h:number){
  const w=h*1.319
  r.box(ink,x,y,z-.036,w,h,.153,r.fine?.049:0)
  if(!r.mid)return
  inscription(r.g,id,[x-h*.123,y,z+.032],h*.714,h*.895,focus,true,true,.024)
  r.box(ochre,x+h*.431,y,z+.044,h*.126,h*.69,.057)
}

// Spun metal barrel, recessed inspection ring and a convex front element.
// The active face points down the road. There is no downward luminaire.
export function objective(r:Yard,x:number,y:number,z:number,b:number,warm=false){
  const {t,mid,fine}=r,n=fine?14:mid?9:6
  const barrel=warm?brass:rim,diode=warm?amber:blue
  if(!mid){
    t.pipe(iris,[x,y,z-b*.21],[x,y,z+b*.554],b,6,b*.854)
    t.pipe(diode,[x,y,z+b*.472],[x,y,z+b*.586],b*.44,6)
    return
  }
  t.turn(barrel,[x,y,z],[
    [-b*.28,b],[b*.479,b],[b*.662,b*.817],[b*.662,b*.736],[b*.278,b*.736],
  ],n,axis)
  t.turn(diode,[x,y,z],[
    [b*.389,b*.773],[b*.544,b*.762],[b*.544,b*.568],[b*.353,b*.562],
  ],n,axis)
  t.turn(iris,[x,y,z],[[b*.446,b*.612],[b*.59,b*.429],[b*.635,0]],n,axis)
  if(fine){
    t.pipe(focus,[x-b*.231,y+b*.197,z+b*.538],[x-b*.231,y+b*.197,z+b*.653],b*.096,6)
    t.pipe(ink,[x,y,z+b*.559],[x,y,z+b*.664],b*.218,10)
  }
}

// A pendulous camera and a separate rangefinder share a through axle.
// The two trunnions enter the yoke rather than ending at the fairing.
function pendulum(r:Yard,back:Yard,id:string){
  const {box,t,mid,fine}=r
  const h=7.322
  box(r.service,0,8.66,0,2.799,.487,1.51,mid?.131:0)
  t.pipe(rib,[-1.343,h,0],[1.343,h,0],.237,mid?10:6)
  t.pipe(r.hull,[-.223,h,-.729],[-.223,h,.729],.773,mid?12:8)
  box(steel,.779,h+.116,0,.741,.926,1.337,mid?.116:0)
  for(const k of hands){
    const x=k*1.228
    box(steel,x,7.923,0,.325,1.764,.599,mid?.058:0)
    if(mid){
      t.pipe(rubber,[x,h,0],[x+k*.239,h,0],.323,10)
      t.pipe(zinc,[x+k*.167,h,0],[x+k*.321,h,0],.177,8)
    }
  }
  for(const a of [r,back]){
    const k=a===r?1:-1
    a.t.pipe(cast,[-.223*k,h,.629],[-.223*k,h,.821],.623,mid?12:6)
    objective(a,-.223*k,h,.812,.553)
    // Align below the 8.715 m boom and above the lens shade.
    badge(a,id,0,8.467,.764,.427)
    if(!mid)continue
    a.box(ink,.776*k,h+.119,.671,.629,.812,.166)
    objective(a,.776*k,h+.192,.738,.244,true)
    a.box(focus,.778*k,h-.118,.753,.368,.093,.066)
    a.box(weld,-.215*k,h+.638,.821,1.268,.129,.773,.042)
    if(fine)for(const k of hands)
      a.box(white,k*.951,8.666,.733,.416,.098,.086)
  }
}

// The polar lock carries two heated apertures in a single replaceable
// ceramic jacket. The horizontal slot below them is the de-icing return.
function jacket(r:Yard,back:Yard,id:string){
  const {box,mid,fine}=r
  box(r.service,0,8.213,0,1.883,1.436,1.621,mid?.172:0)
  slab(r,[0,7.369,2.817,1.556,[.375,.375,.237,.237]],-.917,.913,r.hull,mid?.12:0)
  for(const a of [r,back]){
    a.box(ink,0,7.429,.905,2.471,1.074,.227,mid?.106:0)
    for(const k of hands)objective(a,k*.563,7.424,1.012,.457,k<0)
    badge(a,id,0,8.431,.821,.494)
    if(!mid)continue
    // A short heated return behind the ID sightline, with separate
    // extended snow shoes over the two apertures. From a driver's eye
    // the old single lip hid the bottom half of the lane character.
    a.box(white,0,7.993,.747,2.499,.134,.626,.032)
    for(const k of hands){
      a.box(white,k*.834,8.018,1.192,.911,.164,.611,.041)
      a.box(steel,k*.834,7.969,1.474,.771,.087,.119,.018)
      if(fine){
        for(const j of hands)
          a.box(rubber,k*.834+j*.224,8.101,1.262,.041,.024,.304,.009)
      }
    }
    a.box(rubber,0,6.763,.901,1.819,.186,.24)
    a.box(amber,0,6.759,1.033,1.597,.056,.067)
    for(const k of hands){
      const u=k*1.142
      a.box(steel,u,7.337,.978,.184,1.321,.263)
      if(fine)for(const v of hands)
        a.t.pipe(zinc,[u,7.392+v*.411,1.054],[u,7.392+v*.411,1.196],.067,6)
    }
  }
}

function purge(r:Yard,back:Yard,id:string){
  const {box,mid,t,fine}=r
  // The lower optics ride in a dustproof sliding drawer. Paint is worn
  // back to bare steel where the runners touch the lower stop.
  box(oxide,0,7.353,0,2.573,1.523,1.582,mid?.172:0)
  box(cast,0,8.493,0,2.133,.813,1.717,mid?.122:0)
  for(const k of hands){
    const u=k*1.266
    box(r.hull,u,7.898,0,.377,1.977,.663,mid?.096:0)
    if(!mid)continue
    t.pipe(brass,[u,7.269,-.793],[u,7.269,.793],.267,fine?12:8)
    t.pipe(weld,[u,7.554,0],[u,8.896,0],.234,8)
    box(steel,u,8.366,0,.531,.219,.809)
  }
  for(const a of [r,back]){
    a.box(rubber,0,7.354,.764,2.324,1.263,.287,mid?.092:0)
    objective(a,-.086,7.349,.896,.558,true)
    // The distant sightline just clears the leading soffit flange.
    badge(a,id,0,8.417,.866,.462)
    if(!mid)continue
    // A shallow centre lip over the amber barrel drains to the two
    // longer ejector chutes. The serial plate keeps its original mount.
    a.box(ochre,0,7.979,.896,2.482,.117,.528,.027)
    a.box(steel,0,7.964,1.162,.983,.086,.154,.019)
    for(const k of hands){
      a.box(ochre,k*.85,8.011,1.216,.785,.168,.478,.033)
      if(fine){
        a.box(steel,k*.85,7.973,1.443,.642,.061,.103,.014)
        a.box(rubber,k*.85,8.091,1.222,.454,.027,.279,.009)
      }
    }
    a.box(steel,.834,7.317,.936,.447,1.123,.261,.057)
    a.box(ink,.839,7.332,1.064,.336,.941,.152)
    a.box(weld,-.885,7.374,.958,.374,1.179,.214)
    for(let j=-1;j<=1;j++){
      a.box(j===0?blue:focus,.84,7.33+j*.285,1.137,.181,.146,.067)
      a.box(ink,-.886,7.311+j*.223,1.058,.279,.102,.074)
    }
    for(const k of hands){
      const u=k*1.276
      a.t.pipe(rubber,[u,7.268,.742],[u,7.268,.874],.171,8)
      a.box(rim,k*.735,6.732,.759,.476,.116,.163)
      if(fine){
        a.t.pipe(zinc,[u,7.268,.848],[u,7.268,.948],.083,6)
        a.box(ochre,k*.846,8.541,.829,.215,.352,.122)
      }
    }
  }
}

export function inspection(d:Yard,s:-1|1,z:number){
  const a=returnWall(d,s*5.612,z,s),b=returnWall(d,s*5.612,z,s<0?1:-1)
  const id=laneId(z)
  if(d.dry)purge(a,b,id)
  else if(d.ice)jacket(a,b,id)
  else pendulum(a,b,id)
}
