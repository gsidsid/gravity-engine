/** Extinguishing and ash collection at a district terrace. The bowls are
 * recessed, and can be swept or tipped into a separate locked receptacle. */
import { metal } from '../../port/metalwork'
import { type V,type Axes,add,along,tau } from '../../vessel/geometry'
import { type Job } from './fabrication.ts'
import { type Yard, pair, nose, yard } from '../mobility/coachwork.ts'
import {
  at, back, brass, cast, charcoal, clock, dark, die, gun, meter,
  nickel, rect, rivet, screw, shade, shell, side, steel, top,
} from '../mobility/machining.ts'
import { stamp } from '../mobility/waybill.ts'
import { bleed, chip, fretting, rust, rand } from '../mobility/yardwear.ts'
import { coil } from '../mobility/reel.ts'
import { sector } from '../mobility/sectors.ts'

const concrete=metal.grit(0x62605a),carbon=metal.grit(0x37332e),ash=metal.grit(0x736b5e),chalk=metal.grit(0xb7ac95)
const fir=metal.enamel(0x495751),ridge=metal.enamel(0x364642),alloy=metal.satin(0x727675)
const frost=metal.ceramic(0x879198),felt=metal.cord(0x514e46),dry=metal.grit(0x754e3c)
const brick=metal.enamel(0x814532),beige=metal.satin(0x8e7661),ceramic=metal.ceramic(0x8d938b)

function residue(a:Yard,p:V,r:number,seed:number) {
  if(!a.fine)return
  const {g}=a,roll=rand(seed)
  // Fragment spacing is radial, height and orientation are independent.
  for(let i=0;i<75;i++){
    const theta=i*2.39996+roll()*.017,k=Math.sqrt(i/75)
    const q=clock(top,theta),grain=.0027+.0031*roll()
    const s=at(p,q,k*r,0,-.0012*roll())
    const finish=roll()>.72?ash:i%3?carbon:chalk
    g.pipe(finish,s,at(s,q,grain*.18,grain*.06,grain*.5),grain,5,.72*grain)
    if(i%6===2){
      const u=clock(q,roll()*2),l=.013+.023*roll()
      g.pipe(charcoal,s,at(s,u,l,0,.0029),.0035,6,.0031)
      g.pipe(ash,at(s,u,l*.89,0,.0026),at(s,u,l+.001,0,.0032),.0038,6,.0029)
    }
  }
}

function lock(a:Yard,p:V,b:Axes){
  const {g,n,fine}=a
  g.band(dark,p,-.012,.006,.035,0,.003,n,b)
  g.band(nickel,p,.002,.013,.03,0,.002,n,b)
  g.band(brass,p,.01,.015,.021,0,.001,n,b)
  const tilt=clock(b,.191)
  g.box(shade,at(p,b,0,0,.015),[.0018,.004,.021],0,tilt)
  g.box(gun,at(p,tilt,.0012,.008,.0151),[.0019,.006,.006],0,tilt)
  if(fine){
    for(const t of pair)rivet(a,at(p,b,.025*t,0,.013),b,.0028,steel)
    fretting(a,at(p,b,.012,-.004,.015),clock(b,.94),.019,.004,3,122)
  }
}

/** Drainable sand snuffer on a swing-out cast yoke, with the near spent
 * material drawer partly pulled back. A retaining bar keeps rainwater
 * and grit in separate channels. */
function basket(a:Yard) {
  const {g,fine,tube,n}=a,k=fine?3:1
  const p:V=[0,0,.034],N=fine?36:14
  die(a,concrete,[0,.076,-.011],top,rect(.537,.54),.076,.092,k)
  die(a,cast,[0,.094,-.012],top,rect(.465,.481),.035,.078,k)
  for(const s of pair){
    const x=s*.201
    for(const t of pair)g.band(gun,[x*.869,0,t*.168],.087,.107,.022,0,.002,8,top)
    tube(ridge,[[x,.085,-.157],[x,.533,-.191],[x,.685,-.128],[x,.751,.041]],.031,.075)
    g.beam(alloy,[x,.128,.137],[x,.429,-.182],.038,.044,.006)
    for(const z of [-.164,.144])g.band(steel,[x,0,z],.073,.161,.046,0,.006,n,top)
    g.beam(steel,[x,.361,-.174],[x,.471,.042],.053,.054,.009)
    g.band(gun,[s*.155,.47,.043],-.028,.078,.042,0,.004,n,side(s))
    g.band(nickel,[s*.222,.47,.043],-.004,.016,.031,0,.002,n,side(s))
    if(fine)screw(a,[s*.238,.47,.043],side(s),.021)
    if(fine) {
      screw(a,[x+s*.031,.441,-.174],side(s),.021)
      for(const t of pair)screw(a,[x*.869,.107,t*.168],top,.017)
      rust(a,[x*.621,.094,.167],top,.047,.031,1189+s)
      fretting(a,[s*.069,.094,.193],top,.119,.008,7,s+12)
    }
  }
  // Cast spindle and radial spring carriage for the spent-ash drawer.
  g.band(shade,p,.094,.167,.155,0,.008,N,top)
  g.turn(fir,p,[[.133,0],[.133,.123],[.162,.151],[.21,.158],[.474,.158],[.503,.152],[.523,.127],[.534,0]],N,top)
  for(const h of [.181,.479])g.band(steel,p,h-.019,h+.016,.166,.147,.004,N,top)
  die(a,gun,[0,.341,.193],nose,rect(.249,.277),.069,.029,k)
  die(a,cast,[0,.342,.215],nose,rect(.216,.233),.037,.017,k)
  die(a,ridge,[0,.342,.224],nose,rect(.201,.219),.014,.014,k)
  lock(a,[.046,.393,.224],nose)
  tube(alloy,[[-.07,.286,.212],[-.07,.286,.281],[.07,.286,.281],[.07,.286,.212]],.009,.016)
  if(fine){
    for(const t of pair)for(const j of pair)screw(a,[t*.086,.342+j*.091,.224],nose,.013)
    bleed(a,[.052,.359,.224],nose,.065,.029,918)
    fretting(a,[-.043,.249,.224],nose,.051,.009,6,123)
    g.box(ash,[-.047,.391,.225],[.059,.036,.005],.001)
    stamp(a,[-.047,.391,.2275],nose,'4B',.018,gun)
    chip(a,[-.043,.33,.224],nose,.052,.024,766)
  }
  // The split lower cone leaves the central drop slot in shadow.
  g.turn(charcoal,p,[[.486,.093],[.528,.097],[.616,.164],[.632,.151],[.554,.077],[.49,.071]],N,top)
  g.turn(fir,p,[[.599,.142],[.628,.186],[.727,.239],[.756,.242],[.762,.23],
    [.742,.216],[.671,.173],[.657,.109],[.641,.062],[.61,.064]],N,top)
  g.band(carbon,p,.633,.701,.192,0,.01,N,top)
  g.band(ash,p,.676,.707,.185,0,.004,N,top)
  residue(a,add(p,[0,.707,0]),.141,6701)
  for(const d of pair) {
    const c:V=[d*.231,.741,.033]
    g.band(steel,c,-.059,.03,.05,0,.006,n,side(d))
    g.band(gun,c,.021,.044,.039,0,.003,n,side(d))
    g.band(zincCap,c,.038,.054,.026,0,.002,6,side(d))
    g.box(ironCap,[d*.114,.717,.034],[.017,.023,.276],.003)
  }
  for(let j=0;j<8;j++){
    const t=j*Math.PI/4
    sector(a,j===4?steel:alloy,p,top,[[.74,.209],[.74,.243],[.754,.25],[.775,.249],[.781,.244],[.773,.211]],t+.028,t+.761,9)
    if(fine){
      const q=clock(top,t+.38)
      g.band(gun,at(p,q,.23,0,0),.764,.783,.012,0,.002,9,top)
      screw(a,at(p,q,.23,0,.783),top,.016,steel)
    }
  }
  for(let i=0;i<7;i++)g.box(steel,[0,.735,.035+(i-3)*.032],[.267,.021,.013],.005)
  // Foot-operated drop slide. The return spring is below the hot zone.
  const spindle:V=[-.245,.342,-.173]
  g.band(cast,spindle,-.122,.017,.049,0,.006,n,side(-1))
  g.band(brass,spindle,.011,.032,.034,0,.004,n,side(-1))
  g.beam(alloy,[-.246,.342,-.176],[-.236,.21,.193],.029,.021,.004)
  g.box(gun,[-.202,.206,.211],[.123,.025,.091],.007)
  const origin:V=[-.253,.339,-.176]
  g.pipe(steel,origin,[-.253,.734,.024],.008,n)
  const b=along(origin,[-.253,.734,.024])
  coil(a,origin,b,.02,.0043,10,.145,.243,steel)
  for(const j of [.148,.244])g.band(gun,origin,j-.009,j+.008,.027,.005,.003,n,b)
  if(fine) {
    screw(a,[-.277,.342,-.173],side(-1),.025)
    for(let j=0;j<6;j++)g.box(steel,[-.202,.219,.183+.011*j],[.087,.006,.005],.001)
    stamp(a,[.002,.342,.224],nose,'CINDER',.021,chalk)
    bleed(a,[-.061,.32,.224],nose,.041,.022,118)
  }

}
const zincCap=metal.turned(0x797e78),ironCap=metal.satin(0x434742)

export function ashTower(job:Job){
  const a=yard(job.w,job.theme,job.fine)
  if(a.ice)flue(a)
  else if(a.dust)retort(a)
  else basket(a)
}
/** Ice. The enclosed concourse cannot vent into the street. A charcoal
 * cassette draws through the top of a narrow frost-shielded slot. Twin
 * insulated lines take condensate to the feed below the base. */
function flue(a:Yard){
  const {g,n,fine,tube}=a,k=fine?4:2
  const base:V=[0,0,-.076]
  die(a,gun,[0,.045,-.062],top,rect(.409,.438),.045,.073,k)
  die(a,alloy,[0,.066,-.069],top,rect(.382,.402),.026,.063,k)
  shell(a,ironCap,base,top,[[.053,.14,.153,0,0,.47],[.112,.162,.163,0,0,.46],
    [.286,.114,.107,0,0,.36],[.704,.113,.096,0,0,.4],[.798,.166,.14,0,.032,.39]],fine?24:12)
  const throat:V=[0,.792,-.168]
  die(a,shade,throat,nose,rect(.358,.539),.097,.067,k)
  die(a,frost,[0,.795,-.114],nose,rect(.352,.501),.061,.057,k)
  for(const t of pair){
    const x=t*.152
    const spine:V=[x,0,-.093]
    tube(gun,[[x,.081,-.061],[x,.394,-.071],[x,.716,-.096],[x,.831,-.178]],.024,.041)
    g.band(felt,spine,.133,.539,.036,0,.004,n,top)
    for(const j of [.164,.309,.518])g.band(steel,spine,j-.019,j+.019,.04,0,.004,n,top)
    if(fine) {
      screw(a,[.141*t,.066,.062],top,.019)
      for(let j=0;j<14;j++)g.band(ironCap,spine,.335+.011*j,.339+.011*j,.0367,.032,0,10,top)
      g.box(gun,[x,.473,-.117],[.061,.111,.123],.01)
      screw(a,[x+t*.0305,.473,-.141],side(t),.016)
    }
    // Clipped side guards break upward around the rear of the pocket.
    const b=side(t)
    const outline:[number,number][]=[[-.18*t,-.106],[-.144*t,-.183],[.169*t,-.183],[.186*t,.112],
      [.141*t,.132],[-.162*t,.018]]
    die(a,ironCap,[t*.188,.78,.015],b,outline,.045,.018,k)
    die(a,frost,[t*.193,.78,.015],b,outline.map(([x,y])=>[x*.954,y*.923]),.012,.016,k)
    if(fine) {
      for(const j of pair)for(const h of [.664,.762])screw(a,[.193*t,h,j*.132],b,.014)
      die(a,steel,[t*.197,.687,-.048],b,rect(.115,.096),.017,.009,k)
      for(let j=0;j<5;j++)g.box(shade,[t*.198,.661+j*.014,-.049],[.005,.006,.09],.001)
      chip(a,[t*.193,.737,.086],b,.049,.019,511+t)
    }
  }
  // A covered inclined throat. Slots in the tray are open to a separate
  // soot floor instead of black markings on a solid panel.
  die(a,shade,[0,.734,.042],top,rect(.374,.402),.111,.024,k)
  die(a,alloy,[0,.761,.061],top,rect(.391,.377),.039,.028,k)
  die(a,carbon,[0,.771,.074],top,rect(.269,.279),.026,.013,k)
  for(const t of pair)g.box(ironCap,[t*.127,.778,.07],[.021,.037,.285],.005)
  for(let j=0;j<10;j++){
    const z=-.032+j*.024
    g.box(j%4?nickel:steel,[0,.789,z],[.257,.017,.012],.004)
  }
  if(fine)residue(a,[0,.771,.071],.091,247)
  die(a,gun,[0,.996,-.038],top,rect(.376,.408),.104,.052,k)
  shell(a,frost,[0,0,-.049],top,[[.972,.188,.199,0,0,.41],[1.011,.192,.213,0,0,.36],
    [1.086,.182,.197,0,.017,.41],[1.106,.149,.149,0,.031,.47]],fine?24:10)
  die(a,cast,[0,1.024,.165],nose,rect(.244,.128),.045,.023,k)
  die(a,dark,[0,1.024,.173],nose,rect(.207,.085),.012,.012,k)
  for(let j=0;j<4;j++)g.box(steel,[0,.996+.018*j,.175],[.196,.008,.018],.002)
  const p:V=[0,.892,.004]
  die(a,steel,p,top,rect(.294,.24),.037,.018,k)
  for(let j=0;j<7;j++)g.box(gun,[(j-3)*.034,.857,.007],[.016,.011,.198],.003)
  for(const j of pair)g.box(steel,[.134*j,.895,-.056],[.015,.127,.091],.004)
  const ashbox:V=[0,.5,.138]
  die(a,ironCap,ashbox,nose,rect(.286,.321),.176,.056,k)
  die(a,cast,[0,.504,.149],nose,rect(.241,.271),.024,.027,k)
  die(a,gun,[0,.504,.158],nose,rect(.208,.248),.015,.019,k)
  lock(a,[0,.442,.158],nose)
  g.box(meter,[0,.558,.158],[.144,.054,.018],.006)
  g.box(a.m.glow,[.046,.558,.167],[.017,.011,.003])
  if(!fine)return
  stamp(a,[-.014,.558,.167],nose,'V 04',.021,ceramic)
  die(a,shade,[0,1.107,-.084],top,rect(.21,.194),.021,.019,3)
  for(let j=0;j<7;j++)g.box(steel,[0,1.111,-.162+.026*j],[.178,.016,.012],.003)
  for(const j of pair)for(const t of pair)screw(a,[j*.116,.504+.105*t,.149],nose,.013)
  fretting(a,[0,.761,.227],top,.246,.016,11,726)
  bleed(a,[.062,.514,.158],nose,.093,.022,712)
  die(a,gun,[0,.791,-.271],back,rect(.282,.359),.029,.017,3)
  for(const j of pair)for(const t of pair)screw(a,[j*.118,.791+.144*t,-.271],back,.019)
  for(let j=0;j<11;j++)g.box(leadTone,[0,.671+.023*j,-.275],[.172,.012,.021],.004)
}
const leadTone=metal.satin(0x585e5d)
/** Badlands. A narrow, dog-legged refractory chute in a wind scoop feeds
 * a low, sealed removable drum. The knurled gate runs on a transverse
 * axle and two anti-static wipers sweep grit away from the opening. */
function retort(a:Yard){
  const {g,n,fine,tube}=a,N=fine?28:12,k=fine?3:1
  const o:V=[-.049,0,.012]
  const lining=metal.grit(0x52433a),ox=metal.satin(0x60483c)
  die(a,lining,[0,.052,0],top,[[-.291,-.158],[-.193,-.276],[.161,-.276],[.29,-.186],[.29,.217],[.213,.281],[-.209,.281],[-.291,.162]],.052,.032,k)
  die(a,cast,[.014,.066,-.033],top,rect(.511,.453),.021,.038,k)
  g.band(gun,o,.063,.124,.193,0,.008,N,top)
  g.turn(dry,o,[[.084,0],[.084,.178],[.119,.205],[.153,.212],[.423,.208],
    [.453,.197],[.475,.169],[.503,.159],[.511,0]],N,top)
  for(const y of [.147,.424]){
    g.band(gun,o,y-.024,y+.024,.218,.187,.003,N,top)
    g.band(ox,o,y-.017,y+.017,.222,.208,.003,N,top)
    g.box(steel,[-.102,y,.222],[.11,.047,.039],.005)
    for(const j of pair)g.band(zincCap,[-.102+.034*j,y,0],.24,.251,.015,0,.002,6,nose)
  }
  const face:V=[-.095,.288,.228]
  die(a,gun,face,nose,rect(.205,.194),.063,.023,k)
  die(a,beige,[-.095,.288,.234],nose,rect(.178,.169),.017,.016,k)
  lock(a,[-.129,.277,.234],nose)
  tube(steel,[[-.198,.27,.191],[-.195,.189,.267],[.012,.194,.274],[.018,.265,.19]],.011,.031)
  g.band(steel,o,.482,.524,.168,0,.01,N,top)
  g.band(dark,o,.509,.567,.134,0,.005,N,top)
  // The collecting tube is deliberately offset to expose the drum latch.
  g.loft(brick,[[.541,.105,.091,.046],[.603,.11,.088,.046,.067,.021],
    [.721,.132,.089,.028,.093,-.006],[.808,.146,.117,.036,.093,-.034]],o,top)
  for(const s of pair){
    const x=s>0?.212:-.202
    g.beam(ironCap,[x,.067,-.179],[x+.033,.829,-.106],.061,.064,.009)
    g.beam(ox,[x,.068,-.221],[x+.014,.504,-.117],.032,.059,.006)
    g.box(gun,[x,.106,-.179],[.089,.083,.111],.011)
    const q:V=[x+.035,.756,.069]
    g.pipe(cast,[x+.034,.756,-.169],q,.04,n)
    if(fine){
      screw(a,[x,.1475,-.218],top,.021)
      chip(a,[x*.94,.052,.218],top,.031,.071,s+74)
    }
  }
  const axle:V=[.042,.767,.039]
  g.band(steel,axle,-.234,.237,.051,0,.008,N)
  g.band(ox,axle,.195,.249,.079,0,.007,N)
  g.band(nickel,axle,.244,.256,.057,0,.004,n)
  g.band(gun,axle,.254,.259,.034,0,.002,8)
  // Lined step mouth with two wipers. The cowl shelters the upwind edge.
  die(a,ox,[.041,.827,.031],top,rect(.422,.346),.057,.043,k)
  die(a,ceramic,[.041,.838,.031],top,rect(.389,.317),.016,.035,k)
  die(a,carbon,[.049,.842,.051],top,rect(.341,.241),.009,.023,k)
  const c:V=[.032,.845,.049]
  g.band(shade,c,-.136,.131,.056,0,.008,N)
  for(const j of pair){
    g.band(brick,c,.126,.165,.069,0,.004,N,side(j))
    g.box(beige,[.031,.861,j*.071+.049],[.296,.006,.037],.002)
  }
  for(let j=0;j<(fine?13:7);j++){
    const u=-.109+j*(fine?.018:.036)
    g.band(j%3?steel:cast,c,u-.004,u+.005,.062,.043,.002,n)
  }
  const b=side(-1)
  const outline:[number,number][]=[[-.184,-.122],[.129,-.109],[.138,-.058],[-.034,.137],[-.161,.155],[-.191,.126]]
  die(a,lining,[-.203,.927,.012],b,outline,.05,.016,k)
  die(a,brick,[-.214,.927,.012],b,outline.map(([x,y])=>[x*.93,y*.925]),.014,.017,k)
  die(a,ox,[.02,.932,-.201],back,rect(.427,.291),.085,.041,k)
  die(a,dry,[.013,1.108,-.121],top,[[-.242,-.13],[.097,-.106],[.217,-.019],[.226,.097],[-.201,.113],[-.236,.082]],.055,.022,k)
  g.box(ironCap,[.008,1.048,-.106],[.387,.038,.151],.008)
  if(!fine)return
  const strut=side(1)
  g.pipe(steel,[.199,.819,-.113],[.187,1.069,-.062],.016,9)
  for(let j=0;j<9;j++){
    const q=clock(strut,tau*j/9)
    rivet(a,at(axle,q,.067,0,.249),q,.005)
  }
  stamp(a,[-.046,.313,.234],nose,'06',.029,carbon)
  rust(a,[-.07,.245,.234],nose,.051,.019,287)
  for(const t of pair)for(const j of pair)screw(a,[-.095+t*.071,.288+.065*j,.234],nose,.012)
  die(a,ironCap,[-.219,.951,-.091],b,rect(.124,.154),.016,.009,3)
  stamp(a,[-.219,.994,-.091],b,'TRAP',.022,chalk)
  for(let j=0;j<6;j++) {
    g.box(lining,[-.22,.893+.013*j,-.091],[.006,.006,.093],.002)
  }
  for(const t of pair){
    rivet(a,[-.214,.856,-.038+t*.086],b,.012)
    screw(a,[t*.151,1.108,-.167],top,.021)
    rust(a,[t*.124,1.108,-.107],top,.091,.041,t+720)
    bleed(a,[t*.15,.993,-.201],back,.104,.027,273+t)
  }
  fretting(a,[.057,.838,.179],top,.255,.016,11,671)
  fretting(a,[.019,1.108,-.08],top,.275,.014,14,939)
}
