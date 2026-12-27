// The standing ledges share only the floor fixings. Keep the last 125 mm
// clear on the near edge. All hanging bags fit behind the forearm rail.
import { metal } from '../../port/metalwork'
import { type Axes, type V, add, mul } from '../../vessel/geometry'
import { type Yard, nose, pair, yard } from '../mobility/coachwork.ts'
import {
  at, cast, charcoal, clock, dark, die, gun, mix, nickel, rivet, screw, shade, side, steel, top,
} from '../mobility/machining.ts'
import { skin } from '../mobility/sectors.ts'
import { bleed, chip, fretting, rand, rust } from '../mobility/yardwear.ts'
import { stamp } from '../mobility/waybill.ts'
import { type Job } from './fabrication.ts'
import { cord } from './joinery.ts'
import {
  ash, bearing, chalk, copper, cover, cylinder, fired, inclined, kelp, ochre, oldRed,
  pitch, plate, salt, slate, vents, verdigris, zinc,
} from './passengerHardware.ts'

const oak=metal.grit(0x69513c), ink=metal.grit(0x413c33), paper=metal.grit(0xc0b398)
const oiled=metal.satin(0x473b32), lead=metal.grit(0x434845), ceramic=metal.ceramic(0x717978)
const foot=[-.528,.527]

// A flexible back pocket of the field manual makes the last few pages
// stand proud at the spine. Printed rules follow the curl across each page.
function ledger(a:Yard,p:V,b:Axes) {
  const {g,fine}=a
  const q=(x:number,y:number,z=0)=>at(p,b,x,y,z)
  for(const s of pair) {
    cover(a,s===1?oldRed:ink,q(.096*s,0,.006),b,.192,.274,.008,.005)
    cover(a,paper,q(.094*s,0,.017),b,.184,.258,.013,.004)
    const point=(u:number,v:number):V=>q(.093*s+(u-.5)*.179,(v-.5)*.25,
      .017+.015*Math.sin(Math.PI*u)+.003*(1-v))
    skin(a,s<0?paper:chalk,paper,point,9,5,.002)
    if(fine) {
      for(let j=0;j<12;j++) {
        const len=j===5?.524:j===11?.376:.777-.092*Math.sin(j*31)
        const row=(u:number,v:number)=>add(point(.092+u*len,.858-.067*j+v*(j===0?.037:.013)),mul(b[0],.00074))
        skin(a,j===0&&s>0?oldRed:ink,paper,row,8,1,.0015)
      }
      for(let k=0;k<3;k++)g.box(chalk,q(.091*s,-.13-k*.0007,.008+k*.003),[.0017,.176,.0038],0,b)
    }
  }
  g.box(ink,q(0,0,.009),[.021,.012,.273],.002,b)
  g.box(ochre,q(.006,0,.022),[.003,.008,.311],0,b)
  if(fine) {
    g.pipe(steel,q(.166,-.061,.027),q(.117,.102,.042),.005,9)
    g.pipe(ink,q(.119,.097,.042),q(.125,.077,.041),.007,9)
  }
}

function thermos(a:Yard,p:V) {
  const {g,fine,n,dust}=a
  g.turn(dust?copper:gun,p,[[-.002,0],[-.002,.036],[.006,.046],[.19,.047],[.206,.038],[.209,.03],[.209,0]],n,top)
  g.band(steel,p,.202,.221,.038,0,.004,n,top)
  g.band(pitch,p,.218,.237,.034,0,.003,n,top)
  g.band(kelp,p,.076,.142,.049,.044,.002,n,top)
  if(!fine)return
  for(const y of [.028,.041,.161])g.band(zinc,p,y,y+.006,.048,.043,.001,n,top)
  g.pipe(cast,add(p,[.017,.231,0]),add(p,[.017,.244,0]),.009,9)
  cover(a,ink,add(p,[0,.112,.05]),nose,.047,.052,.014,.002)
  stamp(a,add(p,[0,.112,.05]),nose,'L1',.019,chalk)
}

function hook(a:Yard,x:number,h:number,z:number) {
  const {g,tube,n,fine}=a
  cover(a,steel,[x,h,z],nose,.089,.107,.099,.019)
  tube(nickel,[[x,h,z-.014],[x,h-.095,z+.008],[x,h-.119,z+.113],[x,h-.073,z+.13]],.012,.027)
  g.band(charcoal,[x,h-.073,z+.13],-.024,.014,.017,0,.003,n,top)
  if(fine)for(const s of pair)rivet(a,[x+.026*s,h+.025,z],nose,.008)
}

function trestles(a:Yard) {
  const {g,fine,n,tube}=a
  for(const x of foot) {
    const s=Math.sign(x)
    cover(a,ash,[x,.039,-.014],top,.316,.547,.039,.061)
    cover(a,cast,[x,.078,-.079],top,.224,.359,.057,.044)
    // A Y-shaped web hangs the foot rest and carries the deep front edge.
    die(a,verdigris,[x+s*.055,0,0],side(s),[[.013*s,.061],[.159*s,.051],[.327*s,.984],[.076*s,1.026]],
      .11,.034,3)
    die(a,gun,[x+s*.043,0,0],side(s),[[.013*s,.261],[-.291*s,.966],[-.131*s,1.02],[.078*s,.469]],.086,.032,2)
    g.pipe(steel,[x,.279,-.07],[x,.247,.167],.025,n)
    bearing(a,[x+s*.053,.272,-.064],side(s),.048)
    g.box(cast,[x,.847,.077],[.095,.064,.532],.012)
    if(fine) {
      g.beam(steel,[x,.341,-.057],[x,.834,.17],.033,.085,.004)
      cover(a,cast,[x+s*.064,.637,-.116],side(s),.074,.288,.013,.011)
      for(const d of pair)rivet(a,[x+s*.064,.637+.11*d,-.116],side(s),.011)
    }
    g.box(cast,[x,.965,.024],[.127,.131,.651],.017)
    hook(a,x,.946,.094)
    if(!fine)continue
    for(const t of pair)for(const j of pair)screw(a,[x+t*.122,.039,-.014+j*.206],top,.029)
    for(const y of [.482,.593,.713,.827])screw(a,[x+s*.055,y,-.179],side(s),.021)
    chip(a,[x+.093*s,.039,.167],top,.055,.072,419+s)
  }
  g.band(steel,[0,.247,.167],-.607,.606,.033,0,.006,n)
  g.band(charcoal,[0,.247,.167],-.386,.385,.04,.029,.004,n)
  for(const s of pair)g.band(nickel,[s*.409,.247,.167],-.016,.013,.042,0,.003,n)
  g.box(gun,[0,.983,.016],[1.618,.099,.649],.022)
  for(let i=0;i<4;i++) {
    const z=.277-.174*i,m=i===2?oiled:mix(oak,ash,.129*i)
    cover(a,m,[0,1.096,z],top,1.649,.169,.073,.017)
    if(!fine)continue
    const roll=rand(210+i)
    for(let j=0;j<13;j++) {
      const x=roll()-.53
      fretting(a,[x,1.096,z+(j-6)*.011],clock(top,.007*(roll()-.5)),.194+roll()*.326,.004,4,i*137+j)
    }
    for(const s of pair)for(const t of pair)screw(a,[s*.774,1.096,z+t*.047],top,.019)
  }
  g.box(verdigris,[0,1.016,.348],[1.651,.092,.041],.009)
  plate(a,[.469,1.013,.3685],nose,.182,'B21',99)
  ledger(a,[.177,1.096,-.014],clock(top,-.131))
  thermos(a,[-.385,1.096,-.089])
  // Folded reading light on two counterbalanced pivots. The guard takes
  // knocks without bridging the replaceable diffuser.
  const x=-.686
  g.band(steel,[x,1.096,-.213],-.021,.027,.063,0,.006,n,top)
  tube(gun,[[x,1.118,-.211],[x,1.387,-.293],[-.503,1.449,-.279],[-.302,1.424,-.247]],.02,.064)
  g.beam(zinc,[x+.037,1.12,-.21],[x+.037,1.352,-.282],.022,.017,.004)
  g.band(cast,[x,1.37,-.28],-.066,.059,.049,0,.008,n)
  bearing(a,[x-.057,1.37,-.28],side(-1),.046)
  g.loft(verdigris,[[-.348,.028,.056,.012],[-.26,.044,.091,.017],[.28,.039,.088,.022],[.33,.028,.054,.012]],[-.097,1.419,-.223])
  g.box(steel,[-.092,1.386,-.192],[.586,.046,.153],.011)
  g.box(chalk,[-.093,1.363,-.175],[.509,.017,.068],.005)
  cord(g,pitch,[x,1.143,-.207],[-.561,1.456,-.463],[-.365,1.211,-.421],[-.301,1.409,-.242],.009)
  if(!fine)return
  for(let i=0;i<12;i++)g.box(shade,[-.299+i*.038,1.424,-.138],[.019,.017,.023],.002)
  fretting(a,[-.28,1.041,.3685],nose,.374,.018,22,724)
  rust(a,[-.469,1.021,.3685],nose,.124,.035,211)
}

// Ice. The inclined reading plane occupies the lee of an insulated
// windbreak. Meltwater drops to a finned radiator away from the feet.
function screen(a:Yard) {
  const {g,n,fine}=a
  cover(a,gun,[0,.054,-.098],top,1.351,.61,.054,.094)
  cover(a,slate,[0,.094,-.127],top,.917,.473,.062,.051)
  g.loft(slate,[[.061,.221,.461,.057],[.303,.14,.327,.053],[.724,.145,.379,.044],
    [1.062,.232,.692,.081,.116]],[0,0,-.163],[top[0],[0,0,1],[1,0,0]])
  cover(a,shade,[0,.519,.02],nose,.594,.381,.188,.031)
  vents(a,[0,.556,.02],nose,.49,.191,6,zinc)
  plate(a,[.083,.402,.02],nose,.173,'HEAT',596)
  for(const x of foot) {
    const s=Math.sign(x)
    cover(a,cast,[x,.127,-.161],top,.187,.356,.086,.037)
    g.pipe(steel,[x,.071,-.183],[x,1.197,-.287],.047,n)
    g.beam(cast,[x,.124,-.171],[x,.076,.143],.044,.079,.009)
    g.box(gun,[x,.143,.116],[.227,.089,.193],.024)
    for(let j=0;j<5;j++)g.box(steel,[x,.189,.05+.031*j],[.178,.009,.011])
    g.box(slate,[x,.97,.144],[.152,.133,.303],.017)
    hook(a,x,.98,.24)
    if(fine) {
      for(const j of pair)screw(a,[x+s*.057,.127,-.161+j*.113],top,.027)
      for(const y of [.227,.749]) {
        g.band(cast,[x,y,-.183-y*.086],-.019,.021,.057,0,.003,n,top)
        g.beam(gun,[x,y,-.183-y*.086],[.207*s,y,-.212],.053,.063,.011)
      }
    }
  }
  die(a,steel,[0,1.061,-.023],top,[[-.827,.352],[-.829,-.224],[-.69,-.43],[.702,-.43],[.816,-.287],[.816,.357]],
    .07,.038,3)
  cover(a,lead,[0,1.079,.057],top,1.398,.659,.026,.047)
  cover(a,slate,[0,1.244,-.296],nose,1.481,.414,.143,.057)
  cover(a,gun,[0,1.299,-.279],nose,1.367,.246,.037,.021)
  for(const s of pair) {
    const x=s*.714
    die(a,slate,[x+s*.096,0,0],side(s),[[.384*s,1.019],[.386*s,1.467],[.11*s,1.467],[-.311*s,1.149],[-.286*s,1.04]],
      .17,.036,3)
    die(a,salt,[x+s*.106,0,0],side(s),[[.318*s,1.117],[.318*s,1.421],[.13*s,1.421],[-.219*s,1.15]],
      .021,.019,3)
    if(fine) {
      const b=side(s),l=x+s*.106
      plate(a,[l,1.193,-.113],b,.186,'B21',684+s,salt)
      for(const z of [-.273,.086])screw(a,[l,1.157,z],b,.023)
      screw(a,[l,1.341,-.249],b,.018)
      fretting(a,[l,1.159,-.144],b,.218,.014,12,108+s)
      bleed(a,[l,1.329,-.238],b,.061,.039,216+s)
    }
    const u=s*.338
    cover(a,steel,[u,1.297,-.273],nose,.644,.198,.021)
    for(let i=0;i<4;i++)g.box(i===0?slate:cast,[u,1.228+.043*i,-.268],[.603,.029,.014],.003)
    if(fine)for(const t of pair)rivet(a,[u+t*.282,1.369,-.273],nose,.009)
  }
  const b=inclined(1.264),p:V=[-.132,1.174,-.013]
  cover(a,gun,p,b,.783,.489,.093,.03)
  const q=(x:number,y:number,z=0)=>at(p,b,x,y,z)
  cover(a,dark,q(0,0,.014),b,.728,.452,.023,.024)
  cover(a,slate,q(0,0,.022),b,.697,.401,.018,.021)
  stamp(a,q(-.192,.145,.022),b,'RAIL MAP',.033,phosphor)
  stamp(a,q(.219,.138,.022),b,'12',.057,salt)
  for(let i=0;i<3;i++) {
    const y=.042-.07*i
    const tint=i===0?ochre:i===1?chalk:ceramic
    g.box(tint,q(-.007,y,.0222),[.002,.531,.005],0,b)
    for(let j=0;j<8-i;j++) {
      const x=(j-3)*.068
      g.band(tint,q(x,y,.022),.0001,.0023,j===4?.012:.008,0,0,8,b)
      if(fine&&j%2)stamp(a,q(x,y-.026,.022),b,'B'+(i+j),.012,salt)
    }
  }
  thermos(a,[.437,1.079,-.104])
  g.band(zinc,[.437,1.079,-.104],-.011,.031,.077,.06,.004,n,top)
  cover(a,gun,[.441,1.097,.156],top,.244,.148,.028,.022)
  cylinder(a,[.485,1.097,.156],top,.048)
  plate(a,[.388,1.097,.156],top,.097,'B21',994)
  if(fine) {
    g.box(charcoal,[0,1.074,.375],[1.339,.039,.062],.011)
    fretting(a,[-.221,1.0935,.376],top,.348,.026,12,663)
    chip(a,[-.432,1.061,.393],top,.062,.011,148)
  }
}
const phosphor=metal.ceramic(0xbec6b9)

// A slatted sorting rack hangs from the two outer saddles. The trapped
// canvas bellies under old waybills. A crosswise rod keeps sheets down.
function sling(a:Yard) {
  const {g,fine,n,tube}=a
  for(const x of foot) {
    const s=Math.sign(x)
    cover(a,fired,[x,.06,0],top,.32,.687,.06,.063)
    cover(a,gun,[x,.087,0],top,.189,.603,.052,.041)
    for(const d of pair) {
      const z=.224*d
      g.beam(d>0?oiled:copper,[x,.089,z],[x+.187*s,.991,-z],.068,.053,.013)
      g.box(cast,[x,.121,z],[.119,.106,.118],.011)
      if(fine)for(const j of pair)screw(a,[x+j*.109,.06,z],top,.026)
    }
    bearing(a,[x+.144*s,.549,0],side(s),.064)
    g.pipe(nickel,[x,.52,0],[x+.142*s,.549,0],.032,n)
    g.box(gun,[.691*s,.943,-.024],[.152,.102,.623],.019)
    hook(a,.664*s,.946,.127)
    cover(a,copper,[.692*s,1.122,-.046],top,.133,.648,.166,.027)
    for(const t of pair) {
      const z=-.052+t*.201
      g.box(oiled,[.689*s,1.127,z],[.139,.018,.051],.005)
      if(fine) {
        screw(a,[.689*s,1.136,z],top,.022)
        g.box(oiled,[.758*s,1.058,z],[.018,.133,.052],.004)
        rivet(a,[.767*s,1.037,z],side(s),.013)
      }
    }
    if(fine) {
      cover(a,cast,[x,.103,.291],nose,.082,.033,.062,.008)
      rivet(a,[x,.103,.291],nose,.009)
    }
  }
  for(const z of [-.229,.072]) {
    g.pipe(steel,[-.733,.886,z],[.746,.886,z],.03,n)
    for(const x of [-.45,.462])g.band(copper,[x,.886,z],-.031,.027,.037,0,.003,n)
  }
  const fabric=(u:number,v:number):V=>[(u-.5)*.879,.899-.457*Math.sin(v*Math.PI)-.037*Math.sin(u*Math.PI),
    -.239+.33*v+.012*Math.sin(6*v)*Math.cos(6*u)]
  skin(a,kelp,pitch,fabric,16,18,.011)
  for(const t of [.059,.421,.814])skin(a,t<.3?oiled:cast,ink,(u,v)=>add(fabric(t+.05*u,v),[0,-.003,.002]),3,18,.008)
  for(const x of [-.331,.369]) {
    g.box(steel,[x,.787,.084],[.083,.079,.03],.01)
    g.box(pitch,[x,.788,.102],[.056,.048,.014],.005)
    if(fine) {
      g.box(kelp,[x,.742,.113],[.037,.138,.011],.004)
      for(const s of pair)rivet(a,[x+.029*s,.789,.099],nose,.007)
    }
  }
  g.box(ink,[0,.93,-.092],[.659,.212,.163],.021)
  for(let j=0;j<5;j++) {
    const x=-.483+.242*j
    cover(a,mix(oak,lead,j*.107),[x,1.104,-.031],top,.236,.671,.127,.014)
    if(fine) {
      for(const d of pair)rivet(a,[x,1.104,-.027+d*.292],top,.011)
      for(let k=0;k<4;k++)fretting(a,[x-.096+.052*k,1.104,-.045],clock(top,1.523),.482,.024,9,87+9*j+k)
    }
  }
  for(const z of [-.282,.239])g.box(gun,[0,.97,z],[1.472,.092,.089],.019)
  plate(a,[.214,1.051,.3045],nose,.187,'B21',718)
  ledger(a,[-.228,1.104,-.013],clock(top,.148))
  thermos(a,[.422,1.104,-.106])
  tube(steel,[[-.544,1.033,-.274],[-.544,1.248,-.274],[.518,1.248,-.274],[.524,1.057,-.267]],.018,.054)
  for(const x of [-.381,-.131,.067,.209]) {
    cover(a,x<0?paper:ink,[x,1.196,-.25],nose,.132,.157,.018,.006)
    g.box(cast,[x,1.242,-.256],[.059,.046,.044],.006)
    if(fine) {
      stamp(a,[x,1.175,-.25],nose,x<0?'OUT':'IN',.023,x<0?ink:chalk)
      for(let k=0;k<5;k++)g.box(zinc,[x-.035+.013*k,1.147,-.249],[.007,.009,.003])
    }
  }
  if(fine) {
    cord(g,pitch,[.545,1.103,-.219],[.629,1.214,-.135],[.173,1.125,-.063],[.147,1.113,.066],.005)
    g.pipe(zinc,[.147,1.111,.067],[.212,1.109,.219],.007,n)
    bleed(a,[.479,1.058,.3045],nose,.044,.128,512)
  }
}

export function readingBar(job:Job) {
  const a=yard(job.w,job.theme,job.fine)
  if(a.ice)screen(a)
  else if(a.dust)sling(a)
  else trestles(a)
}
