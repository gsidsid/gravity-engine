import { formedTube, metal } from '../../port/metalwork'
import { add, type V, mul, X, Y, Z, unit } from '../../vessel/geometry'
import { type Job, forward, signs } from './fabrication.ts'
import { blackened, bolt, cable, cord, fold, rubber, stamp, tint, zinc } from './joinery.ts'
import { noise, rust, scar, seep } from './wear.ts'

const rescue=metal.enamel(0xc0582c)
const marine=metal.satin(0x355269)
const salt=metal.grit(0xd5dbd8)
const bronze=metal.turned(0x9b7250)
const heater=metal.optic(0xff8736)

// Keep the whole slot above the boarding route. Vane banks angle back into
// the shelter to keep drifting snow clear of the footwell and the seat pads.
function airKnife(job:Job) {
  const {g,m,fine}=job
  const y=2.937
  g.loft(marine,[[-2.903,.112,.183,.057],[-2.612,.21,.247,.079],
    [2.612,.21,.247,.079],[2.903,.112,.183,.057]],[0,y,1.902])
  g.box(rubber,[0,2.748,1.911],[5.237,.145,.344],.021)
  for(const s of signs) {
    const u=2.719*s
    g.beam(m.frame,[u*.73,3.07,1.887],[u*.813,3.423,1.887],.087,.17)
    g.beam(zinc,[u*.67,3.064,1.938],[u*.817,3.396,1.939],.042,.052)
    g.box(rescue,[u,2.949,1.936],[.302,.383,.485],.052)
    g.box(m.seam,[u,2.959,2.163],[.192,.243,.049],.019)
    g.pipe(bolt,[u,2.98,2.181],[u,2.98,2.219],.064,8)
    if(fine) {
      cord(g,cable,[u,3.02,1.811],[2.764*s,3.192,1.513],[2.761*s,2.836,1.192],
        [2.49*s,2.692,1.11],.036,8)
      for(let i=0;i<3;i++)g.box(m.signal,[u-.063+i*.061,2.88,2.188],[.03,.017,.011])
      seep(job,[u,2.916,2.1875],.174,.081,u,rust)
    }
  }
  for(let j=0;j<5;j++) {
    const x=(j-2)*1.007
    g.box(tint(j===0?rescue:m.panel,.875+.073*Math.sin(j)),[x,y,2.142],[.971,.296,.094],.029)
    g.box(blackened,[x,y,2.194],[.847,.192,.041])
    const n=fine?15:5
    for(let k=0;k<n;k++) {
      const a=x+.802*((k+.5)/n-.5)
      g.beam(k%6===0?bronze:marine,[a-.043,y-.089,2.219],[a+.043,y+.093,2.218],.028,fine?.026:.054)
    }
    g.box(heater,[x,2.788,2.121],[.928,.032,.114])
    if(fine) {
      for(const s of signs) {
        g.box(zinc,[x+s*.449,y,2.185],[.019,.143,.037])
        for(const z of [1.819,1.912,2.003])
          g.beam(blackened,[x+.422*s,2.713,z],[x+.422*s,2.611,z-.028],.047,.031)
      }
      for(let k=0;k<3;k++) {
        const z=1.821+.091*k
        g.box(k===2?rescue:zinc,[x,2.647,z],[.989,.067,.029],0,[X,unit([0,1,.312]),unit([0,-.312,1])])
      }
      seep(job,[x+.27,3.051,2.189],.182,.063,j,marine)
    }
  }
}

// Heat recovery pipes over the shoulders of the barrel vault. A sliding
// shoe at each end lets the long runs expand without lifting the cover.
// Angle is measured from the crown and matches the insulated shell below.
function manifold(job:Job,s:number) {
  const {g,m,fine}=job
  const skin=(a:number,z:number,d=0):V=>[s*(3.863+d)*Math.sin(a),1.603+(2.337+d)*Math.cos(a),z]
  const point=(a:number,z:number,d=.182)=>skin(a,z,d)
  const n=fine?10:6
  for(let j=0;j<2;j++) {
    const a=1.123+j*.186
    const back=point(a,-1.996),front=point(a,1.661)
    g.pipe(j?rescue:marine,back,front,.131,n)
    for(const z of [-1.721,.324,1.424]) {
      g.pipe(blackened,point(a,z-.065),point(a,z+.064),.154,n)
      if(fine)g.pipe(zinc,point(a,z-.026),point(a,z+.03),.172,9)
    }
    if(fine) {
      g.pipe(m.trim,point(a,-1.439,.306),point(a,1.531,.306),.014,6)
      for(const z of [-.796,-.624,.969]) {
        g.pipe(j===1?m.panel:m.accent,point(a,z),point(a,z+.067),.138,10)
      }
    }
  }
  for(const z of [-1.863,-.233,1.59]) {
    const P=(a:number,d:number)=>point(a,z,d)
    g.beam(blackened,P(.993,.048),P(1.393,.053),.162,.217)
    g.beam(rescue,P(.997,.19),P(1.421,.19),.142,.134)
    if(!fine)continue
    for(const a of [1.016,1.396]) {
      g.pipe(zinc,P(a,-.024),P(a,.302),.042,9)
      g.pipe(marine,P(a,.283),P(a,.342),.075,6)
    }
  }
  // The exterior separator drops out at the rear with no service fittings
  // in the path past the front jambs.
  const x=s*4.084
  g.box(blackened,[x,1.53,-1.486],[.353,.417,.646],.067)
  g.box(rescue,[x,1.612,-1.516],[.383,.243,.711],.039)
  for(const [i,z] of [-1.657,-1.338].entries()) {
    const v=point(1.127+.182*i,z)
    if(fine)formedTube(g,i?marine:bronze,[v,[x,v[1],z],[x,1.613,z]],.082,.136,8)
    else g.pipe(bronze,v,[x,1.61,z],.082,7)
  }
  for(const z of [-1.39,1.145]) {
    const k=[skin(1.038,z,.116),skin(1.017,z,.151),skin(.814,z,.132),skin(.709,z,.101)]
    for(let i=1;i<k.length;i++)g.beam(marine,k[i-1],k[i],.052,.108-.012*i)
    g.pipe(zinc,skin(.715,z,-.063),skin(.715,z,.167),.039,7)
  }
  // Insulation quilt pulled back over the exposed return in uneven panels.
  for(let j=0;j<3;j++) {
    if(j===0&&s<0)continue
    const z=-1.407+.854*j
    const thick=(a:number)=>.377+.014*Math.cos(a*26+4.318*j)
    const rows=Array.from({length:fine?8:4},(_,i)=>{
      const a=1.061+.327*i/(fine?7:3)
      return {a:skin(a,z,thick(a)),b:skin(a,z+.691-.047*Math.cos(14*a),thick(a)),
        n:unit([s*Math.sin(a)*2.337,3.863*Math.cos(a),0])}
    })
    fold(g,tint(j===1?rescue:m.panel,.923+.061*s),m.frame,rows,.067)
    for(const dz of [.034,.612]) {
      for(const a of [1.092,1.354])g.pipe(marine,point(a,z+dz,.287),point(a,z+dz,.411),.031,6)
    }
    if(fine) {
      for(const a of [1.063,1.387])g.pipe(blackened,skin(a,z-.013,thick(a)),skin(a,z+.666,thick(a)),.023,6)
    }
  }
  if(!fine)return
  for(let i=0;i<4;i++) {
    const z=(i-1.5)*.939-.102
    const at:V=[s*3.999,1.145,z]
    scar(job,at,mul(Z,-s),mul(Y,-1),.718,.313,s*2.87+i,i===3?rust:marine,11)
    scar(job,[s*3.999,.366,z],mul(Z,s),Y,.679,.161,z,salt,8)
  }
  // Uneven rime starts behind the rail. Its exposed edge has a different
  // depth at every station and closes back into the metal at both ends.
  for(let k=0;k<3;k++) {
    const rows=Array.from({length:12},(_,i)=>{
      const z=-1.723+k*1.223+i*.083
      const d=Math.sin(Math.PI*i/11)
      return {a:skin(.831,z,.029+.06*d),b:skin(.845+d*(.064+.074*noise(i+3*k)),z,.019+.024*d),
        n:unit([s*.582,.87,0])}
    })
    fold(g,salt,m.trim,rows,.068)
  }
}

// Amber and blue departure aspects live outside the plenum. A separate
// wire guard takes the first impact from an ice scraper.
function aspects(job:Job) {
  const {g,m,fine}=job
  const c:V=[-3.566,1.936,2.207]
  g.box(blackened,c,[.401,.758,.179],.053)
  g.beam(marine,[-3.677,1.522,2.046],[-3.44,1.842,2.216],.104,.156)
  g.beam(marine,[-3.338,2.362,1.962],[-3.56,2.174,2.192],.099,.109)
  for(const s of signs) {
    const p=add(c,[0,.165*s,0])
    g.band(rescue,p,.062,.155,.163,.124,.009,fine?16:9,forward)
    g.band(s>0?m.signal:m.glass,p,.079,.141,.133,0,.023,fine?16:9,forward)
    if(fine) {
      g.beam(zinc,add(p,[-.158,0,.151]),add(p,[.158,0,.151]),.019)
      g.beam(zinc,add(p,[0,-.159,.151]),add(p,[0,.159,.151]),.014)
      g.box(blackened,add(p,[0,.144,.136]),[.309,.037,.141],.012)
    }
  }
  if(fine)stamp(g,'B2',add(c,[0,-.339,.087]),.048,m.glow)
}

export function thawStation(job:Job) {
  airKnife(job)
  for(const s of signs)manifold(job,s)
  aspects(job)
}
