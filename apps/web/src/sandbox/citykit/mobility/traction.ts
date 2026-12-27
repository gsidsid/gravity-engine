// Wheelset family. The tread blocks follow a radiused casing; they never
// define the ride height. Load passes from the two flanges through a shared
// spindle. Openings in the floating rotor are open all the way through.
import { type Axes, type V, X, tau } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard, pair } from './coachwork.ts'
import {
  at, burnish, cast, charcoal, clock, dark, die, gun, mix, nickel, oxide, rivet,
  screw, shade, side, steel, type XY,
} from './machining.ts'

const casing = metal.elastic(0x242728), silt = metal.grit(0x766957)
const ceramic = metal.ceramic(0x4b4f51), pad = metal.grit(0x384142)

function tyre(a:Yard,p:V,r:number,h:number) {
  const {g,ice,dust} = a
  const compound=ice ? metal.elastic(0x343b40) : dust ? mix(casing,silt,.17) : casing
  const profile:[number,number][]=[
    [-.609,.715],[-.793,.717],[-.861,.75],[-.966,.82],[-1,.858],
    [-.986,.888],[-.91,.921],[-.787,.946],[-.564,.974],[-.254,.981],
    [-.122,.979],[-.103,.996],[-.074,1],[.074,1],[.103,.996],[.122,.979],
    [.254,.981],[.564,.974],[.787,.946],[.91,.921],[.986,.888],[1,.858],
    [.966,.82],[.861,.75],[.793,.717],[.609,.715],[-.609,.715],
  ]
  g.turn(compound,p,profile.map(([x,y])=>[x*h,y*r]),64)
  for (const s of pair) {
    const b=side(s)
    // Raised sidewall ribs, a witness line above the bead, and a thin
    // reflective centre stripe that stops at the mould change.
    g.turn(dark,p,[[.928*h,.79*r],[.96*h,.795*r],[.972*h,.81*r],[.95*h,.819*r]],56,b)
    g.turn(charcoal,p,[[.992*h,.84*r],[1.017*h,.849*r],[1.016*h,.854*r],[.981*h,.857*r]],64,b)
    g.turn(ice ? nickel : dust ? silt : pad,p,[[.99*h,.873*r],[1.003*h,.88*r],[.971*h,.883*r]],64,b)
    for(let i=0; i<30; i++) {
      const ba=clock(b,(i+.5)*tau/30)
      const o=at(p,ba,.857*r,0,.997*h)
      g.box(i%10===0 ? a.m.trim : dark,o,[.013*h,.013*r,(i%10===0?.089:.036)*r],0,ba)
    }
  }
  // Swept, offset shoulders evacuate water. The desert casing instead has
  // wider transverse paddles; the ice mould has an inset traction stud.
  const count=dust ? 36 : ice ? 48 : 56
  const run=tau*r/count
  const worn=mix(compound,dust?silt:pad,dust?.27:.44)
  for(let i=0;i<count;i++) for(const s of pair) {
    const theta=(i+(s<0?.23:.68))*tau/count
    const c=Math.cos(theta),t=Math.sin(theta)
    const b:Axes=[[0,c,t],X,[0,t,-c]]
    const seat=at(p,b,s*h*.403,0,r*.996)
    const w=h*(dust?.628:.525), l=run*(ice?.491:.566)
    // A skew lug has parallel side cuts. The long edges of adjacent
    // half-rows do not line up as a straight circumferential groove.
    const lug:XY[]=[[-.5,-.405],[.328,-.47],[.5,-.22],[.5,.37],[-.293,.466],[-.5,.218]]
      .map(([x,y])=>[s*w*x,l*(y+(dust?.26:.57)*x)])
    const paint=i%13===2 ? mix(worn,compound,.39) : i%7===1 ? mix(worn,compound,.22) : worn
    die(a,paint,seat,b,lug,r*.038,r*.005,1,compound)
    if(ice) {
      g.turn(steel,seat,[[-.003,.0047],[.0003,.0046],[.001,.0032],[.001,0]],6,b)
    } else {
      const next=at(p,b,s*h*.801,-run*.269,r*.957)
      const block:XY[]=[[-.13,-.39],[.115,-.226],[.128,.37],[-.155,.233]]
        .map(([x,y])=>[h*s*x,run*y])
      die(a,compound,next,b,block,r*.038,r*.004,1,worn)
    }
  }
}

// Radial sections have short tangent flats. They meet at an inner and outer
// braking track, leaving the spaces between webs as actual apertures.
function brake(a:Yard,p:V,face:Axes,r:number,h:number) {
  const {g,m}=a
  const o=at(p,face,0,0,h*.684), segments=26
  g.band(burnish,o,-.0033,.0033,r*.573,r*.531,.0008,segments*2,face)
  g.band(nickel,o,-.003,.003,r*.49,r*.44,.0007,segments*2,face)
  g.band(ceramic,o,-.006,.005,r*.348,r*.22,.0018,36,face)
  for(let i=0;i<segments;i++) {
    const b=clock(face,tau*(i+.25)/segments)
    const point=at(o,b,.508*r,0)
    const skew=(i%2?1:-1)*.006
    g.beam(nickel,at(point,b,-.029*r,skew),at(point,b,.033*r,-skew),.012,.0055,.0007)
    if(i%2) continue
    const c=at(o,b,.302*r,0)
    g.beam(cast,c,at(o,b,.456*r,.039*r),.023,.009,.0016)
    rivet(a,at(o,b,.46*r,.039*r,.003),b,.0054)
  }
  for(const s of pair) {
    const b=clock(face,Math.PI*.51+s*.173)
    const u=at(o,b,.524*r,0,.023)
    die(a,m.accent,u,b,[[-.021,-.024],[.018,-.024],[.029,-.009],[.023,.023],[-.019,.021]],.04,.007,3)
    screw(a,at(u,b,0,.001),b,.0136,steel)
  }
  const bridge=clock(face,Math.PI*.51)
  die(a,shade,at(o,bridge,.527*r,0,.021),bridge,[[-.017,-.041],[.019,-.034],[.019,.034],[-.017,.041]],.036,.006)
  g.beam(gun,at(o,bridge,.524*r,0,.014),at(o,bridge,.273*r,0,h*.142),.033,.016,.003)
  const c=at(o,bridge,.459*r,.028,.014)
  a.tube(dark,[c,at(c,bridge,.043,.007,.02),at(c,bridge,.034,.06,.032),
    at(c,bridge,-.074,.051,.034),at(o,bridge,.247*r,.025,h*.348)],.0043,.012)
}

// A back-swept split spoke meets the rolled inner flange twice. Counterbores
// retain their own hard edges while curved wheel lands shade continuously.
function rotor(a:Yard,p:V,r:number,h:number) {
  const {g,m,ice,dust}=a
  const ally=ice?mix(cast,nickel,.32):dust?mix(cast,silt,.35):cast
  const profile:[number,number][]=[
    [-.84,.705],[-.91,.737],[-.88,.765],[-.791,.773],[-.738,.74],[-.582,.708],
    [.582,.708],[.738,.74],[.791,.773],[.88,.765],[.91,.737],[.84,.705],
    [.633,.687],[.481,.67],[-.481,.67],[-.633,.687],[-.84,.705],
  ]
  g.turn(ally,p,profile.map(([x,y])=>[x*h,y*r]),56)
  g.band(shade,p,-h*.935,h*.935,.302*r,0,.012,40)
  for(const s of pair) {
    const b=side(s)
    g.turn(burnish,p,[[.864*h,.707*r],[.911*h,.729*r],[.916*h,.744*r],[.888*h,.753*r]],56,b)
    g.turn(m.trim,p,[[.728*h,.696*r],[.781*h,.692*r],[.81*h,.704*r]],56,b)
    g.turn(ally,p,[[.832*h,.302*r],[.945*h,.298*r],[.998*h,.251*r],[.998*h,.179*r],[.89*h,.166*r]],40,b)
    for(let i=0;i<8;i++) {
      const u=clock(b,tau*i/8+.117)
      screw(a,at(p,u,r*.236,0,.996*h),u,r*.036)
      const near=at(p,u,.248*r,0,.194*h), rim=at(p,u,.692*r,.032*r,.384*h)
      g.beam(ally,near,rim,.057*r,.226*h,.004)
      g.beam(mix(ally,gun,.17),at(p,u,.423*r,.013*r,.267*h),
        at(p,u,.684*r,.157*r,.311*h),.048*r,.199*h,.003)
      g.beam(s<0?nickel:steel,at(p,u,.448*r,-.001*r,.393*h),
        at(p,u,.666*r,.012*r,.495*h),.011*r,.054*h)
    }
    // The conduit and capillary feed into the inside of the rim.
    const tube=clock(b,1.254)
    g.pipe(dark,at(p,tube,.642*r,0,.419*h),at(p,tube,.695*r,0,.461*h),.009,10,.012)
    g.band(nickel,at(p,tube,.641*r,0,.421*h),-.007,.006,.007,0,.001,8,[tube[1],tube[2],tube[0]])
  }
  // The drive side carries a segmented reluctance ring, the left a disc brake.
  const b=side(1)
  g.band(m.frame,p,.636*h,.854*h,.592*r,.383*r,.004,48,b)
  for(let i=0;i<36;i++){
    const u=clock(b,tau*i/36)
    const c=at(p,u,.484*r,0,h*.842)
    g.box(i%9===0?oxide:ceramic,c,[h*.086,.178*r,.052*r],.0019,u)
  }
  g.band(steel,p,.716*h,h*.915,.559*r,.539*r,.0015,56,b)
  g.band(nickel,p,.817*h,h*.928,.433*r,.408*r,.0017,48,b)
  for(let i=0;i<8;i++){
    const u=clock(b,tau*i/8)
    g.beam(shade,at(p,u,.293*r,0,h*.807),at(p,u,.431*r,0,h*.813),.096*r,.149*h,.003)
  }
  brake(a,p,side(-1),r,h)
}

export function traction(a:Yard,p:V,r:number,h:number) {
  tyre(a,p,r,h)
  rotor(a,p,r,h)
}
// The tyre, brake and reluctance wheel share the close model's bearing
// planes. The drive ring is solid on the right and a floating disc on
// the left. Both stay hollow up to the spoke flange at street distance.
export function roadWheel(a:Yard,p:V,r:number,h:number) {
  const {g,ice,dust,m}=a
  const n=24
  const compound=ice?metal.elastic(0x343b40):dust?mix(casing,silt,.17):casing
  g.turn(compound,p,[
    [-.729*h,.725*r],[-h,.855*r],[-.925*h,.927*r],[-.653*h,.983*r],[-.091*h,r],
    [.091*h,r],[.653*h,.983*r],[.925*h,.927*r],[h,.855*r],[.729*h,.725*r],[-.729*h,.725*r],
  ],n)
  g.turn(cast,p,[[-.71*h,.67*r],[-.891*h,.749*r],[-.681*h,.755*r],
    [.681*h,.755*r],[.891*h,.749*r],[.71*h,.67*r],[-.71*h,.67*r]],n)
  g.band(shade,p,-.951*h,.951*h,.303*r,0,0,16)
  for(const s of pair) {
    const b=side(s)
    for(let i=0;i<8;i++){
      const u=clock(b,tau*i/8+.117)
      g.beam(cast,at(p,u,.253*r,0,.236*h),at(p,u,.688*r,.032*r,.392*h),.057*r,.24*h)
      g.beam(steel,at(p,u,.423*r,.013*r,.285*h),at(p,u,.688*r,.158*r,.324*h),.048*r,.217*h)
    }
    const disc=s===1
    g.band(disc?m.frame:nickel,p,.633*h,.842*h,(disc?.592:.573)*r,(disc?.382:.447)*r,0,n,b)
    for(let i=0;i<8;i++){
      const u=clock(b,tau*i/8)
      g.beam(shade,at(p,u,.277*r,0,h*.713),at(p,u,.485*r,.026*r,h*.742),.074*r,.15*h)
    }
  }
}
