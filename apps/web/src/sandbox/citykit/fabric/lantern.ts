import { metal } from '../../port/metalwork'
import { fins, flue } from '../crown/machine.ts'
import { hatch } from '../crown/service.ts'
import { pair, ash, lead, iron, sill, brass, boot, copper, lamp, zincCoat, type Rig, trunk } from './service.ts'
import { filters, fans, gallery } from './bank.ts'

const smoked=metal.glass(0x23383a)
const snow=metal.glass(0x314557)
const inspection=metal.optic(0xb1dcd7)
const porcelain=metal.ceramic(0xb8babb)
const rust=metal.enamel(0x784838)

// A vertical clerestory with an opaque riser. Roof carriers cantilever
// locally from the mullions. There is no tapered glass or raked room.
function light(d:Rig,x:number,z:number,l:number,w:number,h:number,exhaust=false) {
  const {mid,near,hot,cold,shop,casework,block,shell,roof,bolt}=d
  const k=Math.min(l,w)*.123
  const seal=h*(cold?.521:hot?.597:.421)
  const top=h*(cold?.872:hot?.806:.838)
  const cap=h*(near?.957:.987)
  const face=w*.459
  const gap=hot?.243:cold?.107:.156
  const width=l*.944
  const lid=exhaust?iron:hot?copper:cold?shell:sill
  casework(shell,x,z,l,w,0,seal,k,.076)
  casework(exhaust?boot:cold?snow:smoked,x,z,width,2*face,seal-.061,top,k*.82)
  casework(lid,x,z,l-.04,w-.07,top-.052,cap,k*.994,.089)
  if(!mid){
    block(roof,x,h*.968,z,l*.817,h*.064,w*.714)
    return
  }
  const span=width-2*k
  const count=Math.max(2,Math.ceil(span/(cold?2.2:hot?2.63:3.17)))
  const pitch=span/count
  for(const s of pair){
    const outer=z+s*face
    const high=(top-seal)
    const middle=.5*(top+seal)
    block(iron,x,seal+.027,outer,span+.16,.108,.131)
    block(zincCoat,x,top-.079,outer,span+.091,.112,.152)
    for(let j=0;j<=count;j++){
      const p=x+pitch*(j-.5*count)
      block(lead,p,middle,outer+s*gap*.31,.136,high+.036,gap)
      if(j===count)continue
      const u=p+pitch*.5
      if(exhaust)fins(shop,u,middle,outer,pitch-.27,.63*high,s,roof,8)
      else if(hot){
        const n=near?3:1
        for(let i=0;i<n;i++)block(rust,p+(i+.5)*pitch/n,middle,
          outer+s*.246,.105,high+.093,.512)
      }else if(cold){
        block(inspection,u,seal+.031,outer+s*.071,pitch-.33,.029,.046)
      }else if(near){
        block(nickel,u,middle,outer+s*.01,pitch-.107,.046,.089)
      }
    }
    if(near)fins(shop,x,seal*.51,z+s*(w*.5-.01),span*.632,seal*.428,s,lead,5)
  }
  const cover=near?.032:.02
  for(const s of pair){
    const c=x+s*l*.229
    block(roof,c,cap+.5*(h-cap)-cover*.5,z,l*.422,h-cap+cover,w*.741)
    if(near)for(const r of pair)bolt(c+r*.166*l,z+.419*w,cap-.004,.037)
  }
  if(near) {
    const v=z-.43*w
    block(boot,x,cap-.015,v,.746*l,.117,.18)
    block(lid,x,cap+.038,v,.749*l,.034,.192)
  }
}
const nickel=metal.turned(0x9d9991)

// Inspection rail above the Long Arc clean bench. Opposed aperture
// shutters share a ground baseline and the same weather cover.
function optics(d:Rig) {
  const {length:l,width:w,h,mid,near,shell,cold,hot,block,casework,shop}=d
  const z=w*.129
  const span=.735*l
  light(d,-l*.209,-.174*w,.46*l,.362*w,.674*h)
  filters(d,l*.218,-.202*w,.263*l,.327*w,.432*h)
  for(const s of pair){
    const x=.443*s*span
    casework(ash,x,z,2.68,3.72,0,.271*h,.356)
    casework(shell,x,z,2.39,2.43,.233*h,.732*h,.224,.083)
    block(boot,x,.719*h,z,2.67,.579,2.94)
    const half=cold?1.57:hot?1.79:1.393
    casework(hot?rust:lead,x,z,2.79,2*half,.742*h,.95*h,.316,.092)
    block(sill,x,.953*h,z,3.16,.094*h,2*half+.134)
    if(!mid)continue
    const p=x-s*1.42
    block(iron,p,.84*h,z,.27,.83,1.51)
    block(nickel,p-s*.134,.84*h,z,.081,.63,1.37)
    block(smoked,p-s*.192,.84*h,z,.048,.464,.95)
    if(near){
      block(inspection,p-s*.213,.84*h,z,.033,.053,.728)
      fins(shop,x,.48*h,z+1.21,1.67,1.33,1,lead,8)
      for(const r of pair)block(brass,x+r*.922,.837*h,z+half,.136,.94,.131)
    }
  }
  for(const s of pair)block(lead,0,.589*h,z+s*.86,span,.393,.245)
  if(mid)trunk(d,d.pipe,[[-.441*span,z],[-.441*span,z-2],[-.441*span+1,z-3],
    [.365*l,z-3],[.365*l+.75,z-3.75],[.365*l+.75,-.196*w],[.314*l,-.196*w]],.468,.37,.419)
  gallery(d,-.419*l,.419*l,w*.391,1.87)
}

// Twin refractory cells for Rocket School's exhaust lab. The inspection
// walk is separated from the flues by the rectangular scrubber housings.
function refractory(d:Rig){
  const {h,length:l,width:w,shell,caution,casework,mid,near,shop,cold,hot,block}=d
  const sx=l*.212
  const rear=-.211*w
  const r=cold?1.351:hot?1.82:1.569
  for(const s of pair){
    const x=s*sx
    const level=h*.291
    casework(ash,x,rear,r*3.11,r*3.41,0,level,.474,.071)
    flue(shop,x,level-.036,rear,r,h-level+.036,s>0?shell:caution)
    const h0=h*(cold?.552:hot?.71:.58)
    light(d,x,w*.112,.342*l,w*.264,h0,true)
    trunk(d,shell,[[x,rear+r],[x,w*.078]],.806,.868,.66)
    if(!mid)continue
    for(const k of pair)block(iron,x+k*r*1.306,level*.631,rear,.137,level*.835,r*3.59)
    if(near)hatch(shop,x+3.41,rear,0,1.31,2.83,lead)
  }
  block(lead,0,.451,rear,2*sx,.501,.764)
  gallery(d,-.399*l,.401*l,w*.373,2.325)
}

// The inspection stair is at the end away from weather intake. An
// exterior warning lens reads above the companion light well.
function beacon(d:Rig){
  const {length:l,width:w,h,block,casework,shell,mid,near,cold,hot,shop}=d
  const x=.278*l,z=-.117*w
  light(d,-.164*l,z,l*.511,w*.613,h*.647)
  casework(sill,x,z,2.066,w*.632,0,.378*h,.219,.069)
  casework(iron,x,z,1.722,2.38,.257*h,.604*h,.21,.064)
  const width=cold?.581:hot?.424:.31
  block(shell,x,h*.739,z,width,h*.486,width)
  block(boot,x,h-.353,z,.68,.27,.72)
  block(metal.optic(0xff482e),x,h-.151,z,.451,.302,.45)
  if(mid){
    block(nickel,x,h*.757,z,1.91,.113,.226)
    for(const s of pair)block(cold?lead:copper,x+s*.832,h*.739,z,.164,.714,.23)
    if(near)fins(shop,x,.201*h,z+w*.316-.01,1.421,.822,1,shell,7)
  }
  gallery(d,-.424*l,.393*l,w*.353,.968)
}

function terrace(d:Rig){
  const {length:l,width:w,h,shop,block,mid,near,cold,hot}=d
  light(d,-l*.207,-w*.09,l*.414,w*.58,h)
  // A bench-height sampling manifold in a rectangular return recess.
  const x=l*.217,z=w*.014
  const m=hot?copper:cold?porcelain:sill
  d.casework(ash,x,z,.322*l,.491*w,0,.561*h,.38,.062)
  hatch(shop,x,z,.557*h,.246*l,.382*w,m,.153)
  if(mid)for(const side of pair){
    block(iron,x,.752*h,z+side*w*.18,.161,.482*h,.127)
    if(near)block(lead,x,.931*h,z+side*w*.18,.265,.112,.168)
  }
  if(mid){
    block(lead,x,.922*h,z,.311*l,.049*h,.114)
    block(nickel,x,.926*h,z,.103,.087,.381*w)
  }
  if(mid)for(let i=0;i<(hot?7:cold?2:4);i++){
    const n=hot?7:cold?2:4
    block(m,x+.135*l*(2*i+1-n)/n,.97*h,z,.225*l/n,.06*h,.433*w)
  }
  gallery(d,-.392*l,.392*l,.371*w,1.21)
}

export function lantern(d:Rig){
  const {s:{lease:{name}},length:l,width:w,h,hot,cold,casework,block,near,mid,roof,shell,shop}=d
  if(name==='The Exchange')return optics(d)
  if(name==='Rocket School')return refractory(d)
  if(name==='Mariners')return beacon(d)
  if(name==='The Fold')return terrace(d)
  if(name==='Twill'){
    // The narrow weaving hall borrows daylight from seven raised
    // monitors. Each has two opaque ends and a flat cap.
    const n=cold?5:hot?7:6
    const p=l*.893/n
    for(let j=0;j<n;j++){
      const x=p*(j-.5*(n-1))
      light(d,x,-.111*w,p*.879,w*(cold?.514:.459),h,j===0||j===n-1)
    }
    gallery(d,-.421*l,.413*l,.33*w,1.77)
    return
  }
  if(name==='Rivage'){
    light(d,-.146*l,-.211*w,l*.528,w*.321,h)
    light(d,l*.284,.039*w,.234*l,.671*w,.721*h,true)
    const z=.157*w
    casework(iron,-.127*l,z,.51*l,w*.219,0,.483,.46)
    casework(cold?smoked:metal.glass(0x1c3732),-.127*l,z,.482*l,w*.188,.432,.558,.32)
    if(mid)for(let i=-3;i<=3;i++){
      const x=-.127*l+i*l*.061
      block(roof,x,.56,z,.153,.193,w*.231)
      if(near)block(sill,x,.646,z+.082*w,.35,.139,.28)
    }
    gallery(d,-.41*l,.132*l,.377*w,1.83)
    return
  }
  if(name==='Trefoil'){
    light(d,-.173*l,-.071*w,l*.442,w*.65,h,true)
    const x=.269*l
    for(const s of pair)filters(d,x,.204*w*s,.289*l,.331*w,h*(s>0?.373:.448))
    trunk(d,shell,[[x,-.102*w],[x,.102*w]],.57,.721,.48)
    if(mid)for(const s of pair)block(inspection,-l*.173,h*.274,-w*.071+s*w*.326,4.93,.136,.237)
    gallery(d,-.412*l,.063*l,.384*w,w*.152)
    return
  }
  if(name==='Junction'){
    const pitch=l*.198
    fans(d,-pitch,-.103*w,.38*l,w*.582,.841*h,2)
    light(d,pitch+.36,-.149*w,.324*l,w*.39,h,true)
    trunk(d,shell,[[-pitch,.091*w],[-pitch,.265*w],[-pitch+.64,.265*w+.64],
      [pitch-.64,.265*w+.64],[pitch,.265*w],[pitch,0]],.519,.53,.731)
    gallery(d,-.392*l,.398*l,.417*w,1.43)
    return
  }
  if(name==='Hourglass'){
    const z=-.112*w
    for(const sign of pair){
      const x=l*.216*sign
      light(d,x,z,.372*l,.59*w,h)
      if(mid)for(let j=0;j<5;j++){
        const i=x+.307*l*(j*.25-.5)
        block(copper,i,h*.504,z,.064,h*.984,.617*w)
      }
    }
    casework(iron,0,z,.06*l,.387*w,0,.762*h,.219,.082)
    gallery(d,-.409*l,.409*l,.36*w,2.62)
    return
  }
  // Havel's compact north light has one accessible damper. Bridge
  // Keep is lower and has a bypass hatch to the inspection trench.
  if(name==='Havel'){
    light(d,-l*.123,-w*.19,.536*l,.411*w,h)
    filters(d,l*.283,-w*.091,l*.247,w*.474,h*.783)
    if(mid)trunk(d,iron,[[-l*.24,-.12],[-l*.24,w*.173],[-l*.24+.67,w*.173+.67],
      [l*.268-.67,w*.173+.67],[l*.268,w*.173],[l*.268,0]],.516,.318,.4)
    gallery(d,-l*.393,l*.397,w*.386,1.87)
  }else{
    light(d,0,-.151*w,l*.807,w*.417,h)
    if(mid){
      casework(lead,0,.212*w,l*.477,w*.171,0,.242,.165)
      hatch(shop,0,.212*w,.201,l*.409,w*.148,roof)
      for(const s of pair)block(lamp,s*.27*l,.423,.215*w,.18,.846,.129)
    }
  }
}
