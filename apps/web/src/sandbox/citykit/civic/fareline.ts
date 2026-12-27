// Three generations of closed fare leaves. The readers share the district
// tapping datum. The hinge centre line and below-deck power feed are fixed.
import { metal } from '../../port/metalwork'
import { type V, type Coating, type Axes } from '../../vessel/geometry'
import { type Job } from './fabrication.ts'
import { type Yard, nose, pair, yard } from '../mobility/coachwork.ts'
import {
  at, back, badge, brass, burnish, cast, charcoal, clock, dark, die, gun, ivory, meter,
  mix, nickel, oxide, rect, rivet, screw, shade, shell, side, steel, top,
} from '../mobility/machining.ts'
import { stamp } from '../mobility/waybill.ts'
import { bleed, chip, fretting, rust } from '../mobility/yardwear.ts'

const basalt=metal.grit(0x4c4b47),rub=metal.grit(0x656462)
const mansard=metal.enamel(0x364343),grey=metal.satin(0x5e6262),blue=metal.ceramic(0x777f80)
const cap=metal.ceramic(0x96a09f)
const dust=metal.grit(0x664c40),red=metal.enamel(0x834636),brown=metal.satin(0x735a47)
const pass=metal.optic(0xdfad67),fired=metal.ceramic(0xaaa184)
export const pivot=.537,centre=-.05

/** Modular deck with individual removable service wells, a removable
 * anti-slip insert or ice drains between the wells, and a flush sill. */
function threshold(a:Yard){
  const {g,fine,dust:dry,ice}=a
  const under=ice?shade:dry?dust:basalt
  die(a,under,[0,.031,0],top,[[-.922,-.509],[-.75,-.702],[.75,-.702],[.922,-.509],[.922,.539],[.787,.703],[-.787,.703],[-.922,.539]],.031,.053,fine?3:1)
  for(const s of pair) {
    const x=.717*s
    die(a,ice?steel:dry?brown:grey,[x,.049,0],top,rect(.394,1.289),.024,.075,fine?3:1)
    for(const t of pair) {
      const z=t*.592
      if(fine)for (const j of pair) screw(a,[x+j*.142,.049,z],top,.029)
    }
    if(fine)fretting(a,[x+s*.181,.049,.019],clock(top,1.57),.932,.012,17,s+460)
    // The lead-in and exit strips catch the toes of both deck systems.
    die(a,ice?cast:dry?steel:rub,[0,.044,s*.681],top,rect(1.347,.115),.031,.013,2)
  }
  const count=ice?17:dry?7:3
  const pitch=1.028/count
  for(let i=0;i<count;i++){
    const x=(i+.5-count*.5)*pitch
    const w=pitch-(ice?.011:dry?.006:.004)
    const pigment=ice?nickel:dry?brown:basalt
    g.box(mix(pigment,shade,.067*(i%3)),[x,.035,0],[w,.018,1.242],.003)
    if(fine&&(i%2===0||!ice)) {
      for(const t of pair)rivet(a,[x,.044,t*.569],top,.009)
      if(!ice)fretting(a,[x,.044,.332],clock(top,1.88),.276,.023,8,117+i)
    }
  }
  if(!ice)for (let i=0;i<(dry?2:5);i++){
    const z=.401+i*.03
    for(const t of pair)g.box(dry?brass:grey,[.251*t,.044,z],[.474,.007,.014],.002)
  }
  if(fine)for(const s of pair) {
    chip(a,[s*.452,.044,.674],top,.071,.031,432+s)
    fretting(a,[s*.202,.044,-.713],top,.315,.017,12,s+247)
  }
}

// A read head with a replaceable ceramic surround and wire loop buried
// below its glass face. Lens and the contact datum coincide at y=1.2025.
function pad(a:Yard){
  const {g,fine,ice,dust}=a
  const p:V=[.714,1.2025,.32],t=(u:number,v:number,z:number)=>at(p,top,u,v,z)
  const make=(co:Coating,w:number,h:number,d:number,b:number,r:number)=>
    die(a,co,t(0,0,b),top,rect(w,h),d,r,fine?4:1)
  if(ice) {
    g.band(gun,p,-.112,-.017,.143,0,.008,fine?28:12,top)
    g.band(blue,p,-.021,-.009,.14,.107,.004,fine?28:12,top)
    g.band(dark,p,-.019,-.004,.111,0,.003,fine?28:12,top)
    g.band(meter,p,-.008,0,.102,0,.002,fine?28:12,top)
    if(fine)for(let i=0;i<6;i++)screw(a,t(.124*Math.cos(i*1.0472),.124*Math.sin(i*1.0472),-.009),top,.012)
  } else {
    make(gun,.246,dust?.301:.316,.097,-.023,dust?.027:.049)
    make(dust?brown:nickel,.227,.284,.019,-.009,.023)
    make(dark,.176,.232,.013,-.003,.013)
    make(meter,.163,.22,.007,0,.011)
    if(fine)for(const i of pair)for(const j of pair)screw(a,t(i*.098,j*.113,-.009),top,.013)
  }
  const signal=ice?metal.optic(0x85b9be):pass
  g.box(signal,t(0,.065,.00032),[.0011,.081,.005],0,top)
  if(!fine)return
  stamp(a,t(0,-.056,0),top,ice?'CARD':dust?'HOLD':'PASS',.016,fired)
  for(const i of pair)for(const j of pair){
    const o=t(i*.036,j*.022,0)
    g.box(ivory,at(o,top,-i*.0074,0,.00025),[.0009,.017,.0022],0,top)
    g.box(ivory,at(o,top,0,-j*.0068,.00023),[.00084,.002,.0116],0,top)
  }
  fretting(a,t(-.031,-.034,0),clock(top,.47),.049,.006,4,109)
}
/** Split bearing housings clamp the fixed stub axles from above and below.
 * Only the shaft and leaves rotate. The axial gap contains a thrust race. */
function axle(a:Yard,s:number){
  const {g,fine,n,ice,dust}=a
  const x=pivot*s,p:V=[x,0,centre]
  g.band(ice?steel:dust?brown:grey,p,.216,1.007,.037,0,.004,n,top)
  for(const j of pair){
    const y=.61+j*.382
    g.box(ice?shade:dust?red:cast,[s*.624,y,centre],[.184,.083,.099],.012)
    g.turn(gun,[x,y,centre],[[-.053,.036],[-.053,.051],[-.046,.059],[.041,.059],[.052,.052],[.052,.036]],n,top)
    g.band(ice?blue:brass,p,y-.028,y+.028,.061,.055,.001,n,top)
    if(!fine)continue
    for(const r of pair)g.band(nickel,p,y+r*.036-.002,y+r*.036+.002,.0602,.055,.001,n,top)
    const z=y+j*.051
    g.band(charcoal,p,z-.014,z+.014,.046,0,.004,n,top)
    g.band(nickel,p,z-.018,z+.018,.031,0,.003,8,top)
    for(const r of pair)screw(a,[x+r*.021,y,centre+.058],nose,.014,dust?brass:steel)
  }
  for(const y of [.339,.865]){
    g.band(ice?blue:dust?red:mansard,p,y-.049,y+.049,.047,.029,.004,n,top)
    if(fine)for(const t of pair){
      const c=y+.041*t
      g.band(steel,p,c-.003,c+.003,.048,.042,.001,n,top)
    }
  }
}

/** Safety beam with a socket behind its grub screw. */
function eye(a:Yard,p:V,b:Axes,size:number){
  const {g,n}=a,r=size
  g.band(gun,p,-.022,.012,r,0,r*.098,n,b)
  g.turn(cast,p,[[.005,r*.77],[.015,r*.91],[.018,r*.84],[.018,r*.66],[.008,r*.65]],n,b)
  g.turn(meter,p,[[.009,r*.721],[.015,r*.56],[.017,0]],n,b)
  if(a.fine) {
    g.pipe(a.ice?blue:pass,at(p,b,.226*r,.09*r,.013),at(p,b,.226*r,.09*r,.0182),.092*r,8)
    for(const d of pair)rivet(a,at(p,b,-.26*r,d*.73*r,.018),b,.066*r,burnish)
  }
}

/** Alpine wet concourse. Die-pressed drain pans and sealable service doors
 * enclose the relay banks. The glass rotates clear of the suitcase guards. */
function concourse(a:Yard,s:number){
  const {g,fine}=a
  const x=.738*s,b=side(s),steps=fine?4:1
  for(const [h,d,w,l,m,r] of [
    [.142,.112,.314,1.172,cast,.041],[.188,.062,.286,1.14,shade,.036],
    [.993,.827,.26,1.121,mansard,.044],[1.041,.118,.309,1.152,gun,.054],
    [1.119,.099,.327,1.173,grey,.063],[1.145,.041,.32,1.154,mansard,.046],
  ] as const)die(a,m,[x,h,0],top,rect(w,l),d,r,steps)
  for(const z of [-.373,.009,.387]){
    const w=z>0&&z<.2?.347:.359
    const v:V=[s*.876,.59,z]
    die(a,dark,v,b,rect(w,.734),.016,.019,steps)
    die(a,z===.009?metal.enamel(0x47524f):mansard,at(v,b,0,0,.009),b,rect(w-.01,.72),.014,.016,steps)
    if(!fine)continue
    for(const t of pair)for(const j of pair)screw(a,at(v,b,t*.142,j*.321,.009),b,.015)
    fretting(a,at(v,b,.009,-.343,.009),b,.226,.019,8,289+s+Math.round(z*47))
    if(z===.009) {
      for(let i=0;i<9;i++){
        const q=at(v,b,0,.186-i*.026,.012)
        g.box(dark,q,[.008,.234,.014],.002,b)
        g.box(grey,at(q,b,0,.008,.006),[.013,.232,.006],.002,b)
      }
      badge(a,at(v,b,0,-.178,.011),b,.139,'C12')
      bleed(a,at(v,b,.089,-.035,.009),b,.116,.032,61)
    }else{
      for(const j of pair)g.box(cast,at(v,b,.099*j,.018,.009),[.013,.023,.415],.006,b)
      rust(a,at(v,b,-.037,-.245,.009),b,.079,.049,382+s+Math.round(z*31))
    }
  }
  for(const t of pair) {
    const c=t>0?nose:back,f:V=[x,.587,t*.569]
    die(a,cast,f,c,rect(.226,.73),.016,.029,steps)
    die(a,shade,at(f,c,0,.264,.011),c,rect(.188,.16),.017,.018,steps)
    eye(a,at(f,c,-.031,.274,.012),c,.052)
    g.box(pass,at(f,c,.052,.272,.012),[.006,.017,.077],.002,c)
    die(a,grey,at(f,c,0,-.103,.009),c,rect(.184,.442),.017,.014,steps)
    if(fine) {
      const u=at(f,c,0,-.099,.009)
      for(const k of pair)for(const j of pair)screw(a,at(u,c,k*.069,j*.192),c,.014)
      stamp(a,at(u,c,0,.114),c,s<0?'OUT':'IN',.04,ivory)
      for(let i=0;i<7;i++)g.box(i%3?gun:shade,at(u,c,0,.002-i*.021,.001),[.005,.103,.011],.002,c)
      chip(a,at(u,c,-.034,-.157),c,.066,.019,1276+s)
      for(const k of pair)rivet(a,at(f,c,k*.093,.146),c,.0083,steel)
    }
  }
  if(fine) {
    for (const z of [-.382,.451])eye(a,[s*.609,.517,z],side(-s),.032)
    if(s<0) {
      die(a,shade,[x,1.164,.31],top,rect(.218,.33),.029,.021,3)
      stamp(a,[x,1.164,.342],top,'EXIT',.037,fired)
      g.box(pass,[x,1.165,.221],[.097,.003,.009])
    }
    fretting(a,[x,1.145,-.296],clock(top,1.73),.32,.067,13,2010+s)
    rust(a,[x+.058,1.145,-.483],top,.055,.023,301+s)
  }
}

export function posts(a:Yard) {
  threshold(a)
  for(const s of pair){
    if(a.ice)thermal(a,s)
    else if(a.dust)quarry(a,s)
    else concourse(a,s)
  }
  pad(a)
}
/** District heating on the winter branch allows the posts to be much
 * shorter front-to-back. Insulated return loops warm the end gaskets.
 * The left side has a capped valve bank in place of a second reader. */
function thermal(a:Yard,s:number){
  const {g,n,fine,tube}=a
  const x=s*.726,b=side(s),k=s>0?.174:-.026
  const insulation=metal.cord(0x3b484d)
  const o:V=[x,0,k]
  const n2=fine?28:12
  // The cast toe and flared ice guard transfer load directly to the well.
  shell(a,gun,o,top,[[.038,.131,.246,0,0,.6],[.059,.159,.268,0,0,.61],
    [.103,.157,.267,0,0,.58],[.125,.141,.237,0,0,.62],[.253,.106,.166,0,0,.71]],n2)
  shell(a,blue,o,top,[[.125,.102,.154,0,0,.51],[.159,.132,.201,0,0,.61],
    [.305,.145,.217,0,0,.66],[.72,.117,.192,0,.039,.51],[.889,.119,.224,0,.037,.56],
    [1.015,.138,.244,0,.027,.66]],n2)
  for(const h of [.303,.771]) {
    const v:V=[x,h,k-(h>.4?.04:0)]
    const d=h>.4?.208:.225,w=h>.4?.125:.148
    shell(a,shade,v,top,[[-.025,w-.014,d-.01,0,0,.57],[-.023,w,d,0,0,.61],
      [.017,w,d,0,0,.61],[.026,w-.011,d-.013,0,0,.61]],n2)
    g.box(steel,[s*(.727+w),h,v[2]],[.013,.041,.081],.004)
    if(fine)for(const j of pair)screw(a,[s*(.7335+w),h,v[2]+j*.023],b,.012)
  }
  g.box(cast,[x,.234,.003],[.24,.117,.267],.019)
  die(a,shade,[x,1.033,s<0?-.018:.213],top,rect(.262,s<0?.49:.561),.103,.08,fine?5:2)
  if(s>0) {
    die(a,cap,[x,1.12,.231],top,rect(.309,.587),.103,.077,fine?6:2)
    g.box(gun,[x,.982,.471],[.178,.139,.114],.023)
    eye(a,[x,.983,.525],nose,.058)
    if(fine) {
      for(const t of pair)screw(a,[x+t*.093,1.12,.021],top,.02)
      stamp(a,[x,1.12,.108],top,'FARE',.028,shade)
      for(const t of pair)g.box(blue,[x+t*.104,.981,.486],[.041,.086,.056],.007)
    }
  } else {
    g.band(steel,o,1.01,1.054,.162,0,.006,n2,top)
    g.turn(blue,o,[[1.042,0],[1.042,.141],[1.067,.15],[1.095,.15],[1.118,.127],[1.127,.085],[1.127,0]],n2,top)
    g.band(gun,o,1.108,1.136,.092,0,.003,n2,top)
    g.band(meter,o,1.125,1.141,.074,0,.002,n2,top)
    for(let j=-1;j<2;j++)g.box(j?steel:pass,[x,1.141,k+j*.023],[.078,.002,.009])
    g.box(blue,[x,.921,.22],[.19,.157,.183],.021)
    eye(a,[x,.919,.307],nose,.067)
    if(fine)for(let j=0;j<10;j++){
      const t=2*Math.PI*j/10
      rivet(a,[x+.132*Math.sin(t),1.109,k+.132*Math.cos(t)],top,.008)
    }
  }
  // Backward loop is also a robust mitt-height rail. Sleeve ends leave
  // bare tube exposed at the two mechanical compression couplings.
  const last=s>0?.345:.569
  tube(steel,[[x,.078,-.539],[x,.724,-.539],[x,.89,-last*.74],[x,.89,k]],.042,.088)
  g.band(gun,[x,0,-.539],.046,.204,.077,0,.009,n,top)
  g.band(insulation,[x,0,-.539],.198,.636,.058,0,.004,n,top)
  for(const j of [.208,.322,.537,.63])g.band(s>0?nickel:brass,[x,0,-.539],j-.014,j+.014,.061,0,.003,n,top)
  if(fine) {
    for(let j=0;j<10;j++)g.band(steel,[x,0,-.539],.351+j*.016,.359+j*.016,.0589,.054,0,12,top)
    const v:V=[s*.856,.527,k-.018]
    die(a,gun,v,b,rect(.249,.369),.046,.034,4)
    die(a,cap,at(v,b,0,0,.009),b,rect(.234,.358),.012,.026,4)
    for(const j of pair)for(const l of pair)screw(a,at(v,b,.087*j,.15*l,.009),b,.017)
    for(let j=0;j<5;j++)g.box(grey,at(v,b,0,-.051-j*.02,.011),[.009,.142,.009],.002,b)
    stamp(a,at(v,b,.004,.067,.009),b,'LOOP',.036,gun)
    chip(a,at(v,b,-.064,.011,.009),b,.061,.021,93+s)
    const z=k+.203
    for(const j of pair){
      tube(j<0?charcoal:grey,[[x+j*.041,.251,z-.078],[x+j*.041,.259,z+.009],
        [x+j*.041,.493,z+.129],[x+j*.041,.716,z+.092],[x+j*.041,.824,z-.098]],.022,.078)
      g.band(j<0?brass:steel,[x+j*.041,.491,z+.122],-.021,.021,.029,0,.004,n,top)
    }
  }
}

function iceWing(a:Yard,s:number){
  const {g,n,fine}=a
  // A stiff cold-weather wing. Two arms carry a padded ridge above the
  // hollow pressed shield so a dropped bag cannot catch in its guide.
  const p:V=[s*.274,.615,centre]
  for(const y of [.341,.866]){
    g.pipe(steel,[s*.533,y,centre],[s*.177,y,centre],.027,n)
    g.band(blue,[s*.465,y,centre],-.05,.049,.032,0,.004,n)
  }
  const shield=(co:Coating,z:number,w:number,h:number,r:number,d:number)=>{
    const f:V=[p[0],p[1],z]
    die(a,co,f,nose,[[-s*w,-h*.37],[-s*w*.556,-h],[s*w*.816,-h],[s*w,h*.3],[s*w*.792,h],[-s*w*.857,h]],d,r,fine?4:1)
  }
  shield(gun,centre+.039,.266,.296,.068,.069)
  shield(cap,centre+.046,.253,.279,.064,.017)
  shield(blue,centre+.051,.213,.215,.045,.008)
  if(!fine)return
  for(const t of pair)for(let j=0;j<3;j++){
    const x=s*(.189+j*.104),y=.615+t*.244
    screw(a,[x,y,centre+.046],nose,.014,steel)
  }
  const f:V=[s*.273,.669,centre+.0524]
  die(a,shade,f,nose,rect(.27,.057),.0023,.006,2)
  stamp(a,f,nose,'KEEP CLEAR',.021,fired)
  for(let j=0;j<4;j++) {
    const x=s*(.18+.068*j)
    g.box(grey,[x,.523,centre+.053],[.023,.111,.012],.005)
  }
  fretting(a,[s*.33,.799,centre+.051],nose,.193,.009,9,s+76)
}
/** Open frame built out of rolled channel, pinned tube and second-hand
 * winch gear. Silt drops through the gaps and a rigger can reach both
 * tension screws without removing the outer brace. */
function quarry(a:Yard,s:number){
  const {g,n,fine,tube}=a
  const x=s*.734,b=side(s)
  const p=(h:number,z:number,d=0):V=>[x+s*d,h,z]
  const u=(h:number,z:number):V=>p(h,z,.132)
  const k=fine?3:1
  for(const j of pair){
    const z=j*.424
    const shoe=p(.124,z)
    die(a,gun,shoe,top,rect(.293,.311),.092,.018,k)
    g.beam(j<0?brown:dust,[x,.099,z],[x,1.035,-.046+j*.136],.145,.134,.019)
    if(fine)for(const t of pair)for(const d of pair)screw(a,p(.124,z+.119*t,d*.106),top,.026)
    for(const t of pair){
      // Outside edge of the flanged channel.
      g.beam(j<0?brown:grey,p(.093,z+j*.044,t*.082),p(1.023,-.046+j*.149,t*.082),.035,.039,.005)
    }
  }
  const block=p(.968,-.033)
  die(a,brown,block,top,rect(.236,.54),.123,.031,k)
  g.box(gun,p(.275,-.03),[.189,.202,.518],.028)
  g.box(cast,p(.617,-.024),[.101,.757,.197],.011)
  const axle=p(.481,-.056)
  // Exposed spring accumulator, with a separate take-up and return line.
  g.turn(gun,axle,[[-.105,0],[-.099,.16],[-.072,.174],[.068,.172],[.104,.15],[.113,0]],n*2,b)
  g.turn(dust,axle,[[.046,.123],[.059,.201],[.108,.205],[.125,.189],[.125,.149],[.116,.139]],n*2,b)
  g.band(steel,axle,.092,.137,.139,0,.009,n,b)
  g.band(brass,axle,.132,.162,.066,0,.006,n,b)
  g.band(cast,axle,.155,.176,.034,0,.002,6,b)
  if(fine)for(let j=0;j<12;j++){
    const r=j*Math.PI/6
    screw(a,at(axle,b,.169*Math.cos(r),.169*Math.sin(r),.125),b,.018)
  }
  tube(brown,[p(.099,-.494,.128),p(.352,-.387,.128),p(.877,-.244,.128),p(.914,.188,.128),p(.375,.427,.128),p(.093,.548,.128)],.028,.041)
  g.pipe(red,p(.837,-.26),p(.687,.406),.033,n)
  g.pipe(steel,p(.147,-.451,-.085),p(.892,-.238,-.085),.022,n)
  const stop=p(1.067,.307)
  if(s>0){
    die(a,brown,p(1.133,.217),top,rect(.271,.657),.11,.037,k)
    die(a,gun,p(1.042,.111),top,rect(.228,.629),.112,.029,k)
    g.beam(cast,p(.682,.213),p(1.07,.461),.104,.099,.018)
    g.box(red,p(.987,.463),[.217,.167,.172],.027)
    eye(a,p(.977,.545),nose,.055)
    if(fine) {
      for(const t of pair)screw(a,p(1.133,.011,t*.083),top,.019)
      chip(a,p(1.133,.09,.071),top,.051,.032,30+s)
    }
  }else{
    tube(gun,[p(.832,.127),p(.999,.11),stop,p(.958,.503),p(.649,.388),p(.518,.314)],.039,.081)
    die(a,dust,p(1.046,-.047),top,rect(.256,.41),.096,.024,k)
    const crank=p(1.062,-.127)
    g.band(steel,crank,-.036,.04,.056,0,.009,n,top)
    g.pipe(steel,crank,p(1.098,-.305),.021,n)
    g.band(red,p(1.146,-.305),-.076,.072,.023,0,.003,n,top)
    g.box(cast,p(.834,.425),[.146,.188,.15],.014)
    eye(a,p(.835,.492),nose,.054)
    if(fine){
      g.box(gun,p(.801,.492),[.196,.139,.045],.011)
      stamp(a,p(.778,.5145),nose,'LOCK',.034,fired)
    }
  }
  if(fine) {
    const u0=u(.758,.021)
    die(a,shade,u0,b,rect(.273,.127),.071,.013,3)
    stamp(a,at(u0,b,0,.021),b,'DRIVE',.032,fired)
    for(let i=0;i<6;i++)g.box(i===1?oxide:brown,at(u0,b,(i-2.5)*.031,-.025,.0007),[.003,.024,.008],0,b)
    bleed(a,u(.731,.128),b,.029,.013,s+68)
    const line=metal.cord(0x38312e)
    tube(line,[p(.343,-.09,.083),p(.201,-.154,.113),p(.24,-.38,.128),p(.621,-.32,.121),p(.771,-.124,.091)],.013,.086)
    tube(charcoal,[p(.359,.021,.101),p(.22,.114,.12),p(.25,.367,.093),p(.631,.336,.063),p(.842,.134,.057)],.018,.061)
    for(const j of pair){
      g.band(nickel,p(.643,.261,j*.071),-.027,.026,.046,0,.003,8,top)
      g.beam(brown,p(.631,.247,j*.067),p(.581,.203,j*.042),.047,.049,.005)
    }
  }
}

function dustWing(a:Yard,s:number){
  const {g,n,fine}=a
  // A mesh infill hangs between the two tie bars. Each crossing is
  // displaced in depth, with swaged ends in the angle sections.
  for(const y of [.339,.865]){
    g.pipe(s>0?brown:red,[s*.048,y,centre],[s*.53,y,centre],.026,n)
    for(const j of [.068,.218,.398,.491])
      g.band(steel,[s*j,y,centre],-.014,.014,.03,0,.004,n)
  }
  g.pipe(gun,[s*.049,.308,centre],[s*.049,.895,centre],.03,n)
  g.pipe(steel,[s*.463,.337,centre],[s*.463,.871,centre],.021,n)
  g.beam(steel,[s*.055,.357,centre],[s*.46,.855,centre],.033,.034,.007)
  for(let j=0;j<7;j++){
    const y=.396+j*.069
    g.pipe(j===5?oxide:cast,[s*.065,y,centre+.004],[s*.455,y,centre+.004],.009,6)
  }
  if(fine) {
    for(let j=0;j<6;j++){
      const x=s*(.102+.06*j)
      g.pipe(brown,[x,.342,centre-.009],[x,.86,centre-.009],.006,6)
    }
    for(const j of pair)for(const t of pair)screw(a,[s*(.263+.208*j),.602+t*.263,centre+.026],nose,.014)
    const strap:V=[s*.26,.738,.001]
    die(a,red,strap,nose,rect(.313,.075),.057,.015,3)
    stamp(a,strap,nose,'NO LOAD',.027,fired)
    for(const t of pair)rivet(a,at(strap,nose,t*.129,0),nose,.007)
  }
}

function paneWing(a:Yard,s:number){
  const {g,n,fine}=a,steps=fine?4:1
  const v:V=[s*.307,.606,centre+.011]
  const pane=metal.glass(0x26373a)
  die(a,pane,v,nose,[[-s*.282,-.222],[-s*.227,-.289],[s*.223,-.291],[s*.232,.278],[-s*.248,.28],[-s*.282,.204]],.022,.038,steps)
  g.band(charcoal,[s*.031,0,centre],.365,.838,.025,0,.007,n,top)
  for(const j of pair){
    const y=.602+.263*j
    g.box(nickel,[s*.461,y,centre],[.162,.052,.052],.006)
    die(a,gun,[s*.472,y,centre+.035],nose,rect(.151,.073),.024,.014,steps)
    if(fine)for(const t of pair)screw(a,[s*(.469+.044*t),y,centre+.035],nose,.017,burnish)
  }
  for(const j of pair)g.box(fired,[s*.287,.675+.017*j,centre+.011],[.459,.009,.003],.001)
  if(fine) {
    for(let i=0;i<17;i++)g.box(i%3?grey:fired,[s*(.09+.023*i),.675,centre+.0113],[.009,.006,.002])
  }
}

export function wing(a:Yard,s:number) {
  if(a.ice)iceWing(a,s)
  else if(a.dust)dustWing(a,s)
  else paneWing(a,s)
}

export function gates(job:Job) {
  const a=yard(job.w,job.theme,job.fine)
  posts(a)
  for(const s of pair){
    axle(a,s)
    wing(a,s)
  }
}
