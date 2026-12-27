// The rental wheel carries a drum brake on the inner flange and a small
// direct drive on the trailing hub. A single outer blade supports the axle
// so a tyre can be serviced without releasing the steering assembly.
import { type Axes, type V, tau, X, Y, Z } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard, pair } from './coachwork.ts'
import { at, burnish, cast, charcoal, clock, dark, gun, ivory, mix, nickel,
  oxide, rivet, screw, shade, side, steel } from './machining.ts'

const rim:Axes=[X,Y,Z], tan=metal.grit(0xae865e), compound=metal.elastic(0x2b3033)
const patina=metal.satin(0x755139)
const wool = metal.grit(0x646359)
export function section(a:Yard) { return a.dust?.035:a.ice?.029:.024 }

/** The assembly datum is the spindle centre. Nominal outside diameter
 * with the central slick contacting the rail is 408 mm in all climates. */
function rubber(a:Yard,p:V,h:number) {
  const {g,dust,ice,m}=a, rubber=dust?mix(compound,tan,.18):ice?mix(compound,m.frame,.25):compound
  const profile:[number,number][]=[
    [-.614,.156],[-.812,.16],[-.953,.169],[-1,.18],[-.94,.189],
    [-.713,.195],[-.35,.199],[-.135,.199],[-.09,.204],[.09,.204],
    [.135,.199],[.35,.199],[.713,.195],[.94,.189],[1,.18],[.953,.169],
    [.812,.16],[.614,.156],[-.614,.156],
  ]
  g.turn(rubber,p,profile.map(([x,r])=>[x*h,r]),48)
  for(const s of pair) {
    const b=side(s)
    g.turn(dark,p,[[.899*h,.164],[.97*h,.169],[.992*h,.172],[.911*h,.1723]],48,b)
    g.turn(ice?nickel:dust?wool:tan,p,[[.955*h,.176],[1.02*h,.179],[1.015*h,.183],[.93*h,.184]],48,b)
    for(let i=0;i<6;i++) {
      const frame=clock(b,(i+.74)*tau/6)
      g.box(i===0?oxide:dark,at(p,frame,.175,0,h*.987),[.0018,.003,.014],0,frame)
    }
    // Herringbone crossings vary in pitch and shoulder width. A raised
    // carbide nib only protrudes on the low-temperature winter compound.
    const count=dust?31:42
    for(let i=0;i<count;i++) {
      const t=(i+.5+s*.15)*tau/count,c=Math.cos(t),v=Math.sin(t)
      const b:Axes=[[0,c,v],X,[0,v,-c]]
      const v1=at(p,b,s*h*.116,-.001,.199),v2=at(p,b,s*h*.741,dust?.003:.008,.196)
      g.beam(i%8===0?mix(rubber,wool,.2):rubber,v1,v2,.006,dust?.016:.009,.0012)
      if(ice)g.turn(steel,at(p,b,s*h*.406,.004,.198),[[-.003,.0027],[.003,.0024],[.004,0]],6,b)
    }
  }
}

function lace(a:Yard,p:V,h:number,motor:boolean) {
  const {g,m}=a
  // Double wall rolled rim, polished brake track and a bead seat.
  g.turn(shade,p,[[-.66*h,.153],[-.609*h,.159],[.609*h,.159],[.66*h,.153],
    [.5*h,.145],[.117*h,.138],[-.117*h,.138],[-.5*h,.145],[-.66*h,.153]],48)
  for(const s of pair) {
    const frame=side(s)
    g.turn(m.trim,p,[[.528*h,.149],[.683*h,.151],[.689*h,.157],[.45*h,.16]],48,frame)
    g.turn(nickel,p,[[.498*h,.1445],[.55*h,.1447],[.646*h,.1492],[.519*h,.1494]],48,frame)
    g.band(cast,p,.016,.022,motor?.056:.039,.02,.0013,24,frame)
  }
  const radius=motor?.05:.034
  if(a.ice) {
    // Two dished, bolted diaphragms keep packed ice out of the drive.
    for(const sign of pair) {
      const face=side(sign)
      g.turn(m.frame,p,[[.017,radius-.003],[.023,radius+.006],[.023,.077],
        [.011,.125],[.007,.141],[.002,.143]],32,face)
      g.turn(m.panel,p,[[.016,.085],[.021,.089],[.012,.129],[.006,.136]],32,face)
      g.band(m.trim,p,.017,.024,.081,.068,.0016,24,face)
      for(let i=0;i<10;i++){
        const q=clock(face,(i+.28)*tau/10)
        rivet(a,at(p,q,.075,0,.024),face,.0031)
        if(i%2===0)g.beam(steel,at(p,q,.079,0,.022),at(p,q,.131,.016,.01),.006,.017,.001)
      }
    }
  } else if(a.dust) {
    // A low-pressure wheel with five offset hollow struts can be rinsed
    // through from either side without removing its torque flange.
    for(let i=0;i<5;i++){
      const q=clock(rim,tau*i/5)
      g.beam(m.frame,at(p,q,radius-.013,0),at(p,q,.144,.017),.032,.025,.003)
      for(const d of pair) {
        g.beam(patina,at(p,q,radius-.006,0,d*.015),at(p,q,.142,.023,d*.009),.009,.014,.001)
        g.beam(cast,at(p,q,.066,0,d*.006),at(p,q,.131,-.05,d*.003),.014,.013,.0018)
        rivet(a,at(p,q,radius,0,d*.022),side(d),.004)
      }
    }
  } else {
    // Tangential interlacing on alternate faces resists torque in both
    // directions. Each wire is terminated in its own threaded brass nipple.
    for(let i=0;i<24;i++) {
      const sign=i%2===0?1:-1, t=(i+.43)*tau/24
      const b=clock(rim,t), hub=clock(rim,t+(i%4<2?.435:-.435))
      const from=at(p,hub,radius,0,.019*sign),to=at(p,b,.141,0,sign*.0023)
      g.pipe(i%7===0?nickel:burnish,from,to,.00129,5)
      const tap:V=to.map((c,j)=>c+(from[j]-c)*.118) as V
      g.pipe(m.trim,tap,at(p,b,.143,0,sign*.0023),.00262,6,.0034)
      rivet(a,at(p,hub,radius,0,.0217*sign),side(sign),.0027)
    }
  }
  const stem=clock(rim,-1.26)
  g.pipe(steel,at(p,stem,.12,0),at(p,stem,.142,0),.0037,10)
  g.pipe(m.accent,at(p,stem,.113,0),at(p,stem,.124,0),.0046,10)
}

export function spindle(a:Yard,p:V,s:number,motor:boolean) {
  const {g,m,ice,dust}=a, h=section(a)
  rubber(a,p,h)
  lace(a,p,h,motor)
  const b=side(s), inside=side(-s), r=motor?.048:.032
  g.turn(gun,p,[[-.036,0],[-.036,.023],[-.031,r-.006],[-.018,r],[.021,r],[.028,r-.005],[.031,0]],26,b)
  g.band(motor?m.panel:m.frame,p,-.01,.013,r+.001,.027,.002,28,b)
  g.turn(steel,p,[[.022,.017],[.025,.027],[.037,.027],[.039,.016],[.071,.014],[.071,0]],18,b)
  g.turn(steel,p,[[.027,.018],[.031,.032],[.034,.033],[.039,.029],[.039,.018],[.037,0]],24,inside)
  g.band(charcoal,p,.034,.04,.026,.019,.00075,24,inside)
  g.band(nickel,p,.034,.043,.015,0,.002,18,inside)
  screw(a,at(p,inside,0,0,.043),inside,.018)
  for(let j=0;j<8;j++) {
    const bearing=clock(inside,j*tau/8)
    rivet(a,at(p,bearing,.029,0,.0382),inside,.0027,burnish)
    if(motor)g.box(j%2?m.trim:shade,at(p,bearing,.048,0,.002),[.014,.0045,.012],.0006,bearing)
  }
  // Crown half-shell with rolled edges. The partial arcs have distinct end
  // stations, including where the taper of each edge dives under the return.
  const cap=motor?m.panel:ice?m.inlay:dust?m.trim:m.frame
  const lo=motor?-1.11:-.63,hi=motor?1.36:1.102
  g.turn(cap,p,[[-1.12*h,.212],[-1.12*h,.218],[1.12*h,.218],[1.12*h,.212]],26,rim,lo,hi)
  g.turn(dark,p,[[1.13*h,.215],[1.13*h,.211],[-1.13*h,.211],[-1.13*h,.215]],26,rim,lo+.003,hi-.003)
  for(const d of pair) {
    const l=h*(d*1.103-.099),u=h*(d*1.103+.099)
    g.turn(steel,p,[[l,.2117],[l,.219],[u,.219],[u,.2117]],26,rim,lo+.009,hi-.009)
  }
  g.turn(motor?m.accent:ivory,p,[[-.003,.217],[-.003,.2187],[.003,.2187],[.003,.217]],22,rim,lo+.08,hi-.05)
  g.band(steel,p,.051,.061,.022,.013,.001,20,b)
  for(const t of [-.45,.786]) {
    const f=clock(rim,t),end=at(p,f,.215,0,s*h*1.1)
    const start=at(p,f,.016,0,s*.056)
    a.tube(cast,[start,at(p,f,.186,0,s*.049),at(p,f,.215,0,s*.049),end],.0038,.007)
    g.pipe(nickel,at(p,f,.215,0,s*h*.96),at(p,f,.215,0,s*.055),.0066,10)
    rivet(a,at(p,f,.215,0,s*.055),b,.0048)
  }
}
