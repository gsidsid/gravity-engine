// The sump lip stays at floor level under all three boot stations. Allow
// access from +Z to slide the dirty cassette out past the brush guards.
import { metal } from '../../port/metalwork'
import { type V, add, tau } from '../../vessel/geometry'
import { type Yard, nose, pair, yard } from '../mobility/coachwork.ts'
import {
  at, cast, charcoal, clock, dark, die, gun, mix, nickel, rivet, screw, shade, side, steel, top,
} from '../mobility/machining.ts'
import { sector } from '../mobility/sectors.ts'
import { bleed, chip, fretting, rand, rust } from '../mobility/yardwear.ts'
import { gauge } from '../mobility/waybill.ts'
import { type Job } from './fabrication.ts'
import { cord } from './joinery.ts'
import {
  ash, bearing, copper, cover, cylinder, fired, inclined, kelp, ochre, oldRed,
  pitch, plate, salt, slate, vents, verdigris, zinc,
} from './passengerHardware.ts'

const bristle=metal.cord(0x4a4538), wire=metal.satin(0x686359), rot=metal.grit(0x392e21)
const brine=metal.grit(0x858681), stone=metal.grit(0x62554b), mud=metal.grit(0x47392b)

// A cut slot continues beneath the tray. Grit and clumps of compacted
// mud accumulate on the downstream edges of the replaceable combs.
function grate(a:Yard,x:number,z:number,y:number,w:number,d:number,n:number) {
  const {g,fine,ice}=a,step=d/n,roll=rand(73+x*951)
  cover(a,shade,[x,y-.021,z],top,w,d,.047,.019)
  for(let i=0;i<n;i++) {
    const v=z+(i+.5-n/2)*step
    const co=i===3?copper:mix(cast,zinc,.639*roll())
    g.box(co,[x,y-.013,v],[w-.028,.026,step*.56],.003)
    if(!fine)continue
    if(i%3===1)for(const s of pair)rivet(a,[x+s*(w*.5-.036),y,v],top,.008)
    const u=x+(roll()-.5)*w*.6
    fretting(a,[u,y,v],top,w*.251,.008,5,74+i*13)
    if(i%3===0)for(let k=0;k<4;k++) {
      const r=.003+.008*roll()
      g.pipe(ice?brine:k%2?mud:rot,[u+.019*k,y-.004,v],[u+.019*k+.002,y+.003+roll()*.006,v+.004],r,5,r*.54)
    }
  }
}

// Broken bundles are tapered and canted individually. Two rows point
// into each passage, one high on the welt and the other under the tread.
function comb(a:Yard,x:number,y:number,z:number,s:number,length:number) {
  const {g,fine,ice}=a
  const roll=rand(x*710+s*23)
  const count=fine?26:10
  const stock=ice?slate:verdigris
  const depth=length-.038
  cover(a,gun,[x,y+.033,z],top,.091,length,.133,.027)
  cover(a,stock,[x,y+.061,z],top,.106,length+.023,.037,.013)
  g.box(ice?dark:rot,[x-.047*s,y-.004,z],[.028,.087,depth],.009)
  for(let i=0;i<count;i++) {
    const v=z+((i+.5)/count-.5)*depth
    for(const d of pair) {
      const r=fine?.0095:.015
      const p:V=[x-s*.051,y+d*.027,v]
      const q:V=[x-s*(.107+roll()*.022),y+d*(.013+roll()*.046),v+.019*(roll()-.5)]
      const pigment=ice?mix(steel,dark,roll()):mix(bristle,wire,roll()*.467)
      g.pipe(pigment,p,q,r,5,.66*r)
      if(fine&&i%3===0)g.pipe(ice?zinc:kelp,add(p,[0,d*.003,.004]),add(q,[-s*.009,.012*d,.008]),.004,4,.002)
    }
  }
  if(!fine)return
  for(const j of pair)screw(a,[x,y+.061,z+j*(length*.5-.033)],top,.02)
  chip(a,[x-.024*s,y+.061,z+.041],top,.03,.077,15+s)
  fretting(a,[x+.014*s,y+.061,z-.044],clock(top,1.54),depth*.537,.019,9,347+s)
}

// Raised left treadle feeds a rinse manifold through the flexible line.
// The handrail on the right stops at waist level for side access.
function rinse(a:Yard) {
  const {g,n,fine,tube}=a
  cover(a,ash,[0,.048,-.007],top,1.391,.963,.048,.071)
  cover(a,gun,[.07,.083,.037],top,1.081,.761,.057,.081)
  for(const s of pair) {
    const x=s*.221+.064
    grate(a,x,.009,.142,.413,.594,13)
    for(const j of pair)comb(a,x+.156*j,.226,.009,j,.422)
    cover(a,steel,[x,.193,-.266],top,.309,.061,.076,.011)
    g.pipe(dark,[x-.139,.194,-.265],[x+.141,.194,-.265],.019,n)
    if(fine)for(let i=0;i<7;i++)g.pipe(zinc,[x-.086+.029*i,.179,-.26],[x-.086+.029*i,.174,-.217],.008,6)
  }
  g.pipe(copper,[-.521,.167,-.32],[.526,.167,-.32],.031,n)
  for(const s of pair) {
    const x=.528*s+.067
    cover(a,cast,[x,.143,-.283],top,.157,.235,.099,.023)
    g.band(steel,[x,0,-.309],.111,.233,.067,0,.009,n,top)
  }
  g.box(cast,[.593,.51,-.291],[.084,.189,.084],.013)
  for(const y of [.243,.773])g.band(steel,[.593,y,-.298+y*.036],-.029,.026,.037,0,.006,n,top)
  const x=-.446
  g.loft(verdigris,[[.115,.089,.071,.014],[.496,.081,.079,.019],[.866,.071,.053,.021,-.024]],
    [x,0,-.312],[top[0],[0,0,1],[1,0,0]])
  g.box(verdigris,[x,.681,-.242],[.247,.298,.193],.031)
  gauge(a,[x,.709,-.123],nose,.087)
  cylinder(a,[x,.588,-.1455],nose,.022)
  tube(cast,[[x,.796,-.31],[x,1.091,-.347],[.593,1.091,-.347],[.593,1.066,.168],[.593,.073,.247]],.031,.093)
  g.pipe(steel,[.594,.142,-.303],[.594,1.052,-.266],.027,n)
  g.band(charcoal,[.039,1.091,-.347],-.303,.314,.041,0,.006,n)
  g.band(charcoal,[.593,1.08,-.049],-.155,.139,.038,0,.004,n,nose)
  // A treadle and the lift-out strainer under the toe.
  grate(a,.047,.37,.118,.927,.147,5)
  g.box(steel,[-.54,.112,.112],[.207,.148,.263],.021)
  const b=inclined(1.19)
  cover(a,oldRed,[-.526,.198,.143],b,.16,.227,.052,.019)
  for(let j=-3;j<=3;j++)g.box(zinc,at([-.526,.198,.143],b,0,j*.026,.002),[.009,.109,.009],0,b)
  cord(g,pitch,[-.578,.137,.046],[-.747,.322,-.248],[-.578,.584,-.31],[-.469,.648,-.294],.018,fine?16:8)
  if(!fine)return
  for(const s of pair) {
    for(let j=0;j<6;j++)g.band(steel,[s*.21+j*.012,1.091,-.347],-.003,.002,.042,.034,0,10)
    screw(a,[s*.612,.048,.387],top,.037)
  }
  rust(a,[.488,.048,.419],top,.059,.095,151)
  fretting(a,[.031,.048,.452],top,.594,.023,16,452)
  plate(a,[.359,.023,.4745],nose,.087,'R4',187)
}

// Heated tunnel for salt and ice. There is one boot lane, with a dry
// standing platform alongside. Push valves open only under the brushes.
function thaw(a:Yard) {
  const {g,n,tube,fine}=a
  die(a,gun,[0,.063,-.041],top,[[-.687,-.327],[-.531,-.539],[.529,-.534],[.686,-.381],[.686,.399],[-.687,.404]],.063,.041,3)
  cover(a,blue,[0,.101,-.129],top,1.271,.649,.067,.059)
  grate(a,-.193,.048,.159,.467,.681,15)
  grate(a,.364,.056,.177,.409,.679,10)
  for(const j of pair) {
    const x=-.193+j*.167
    comb(a,x,.252,.088,j,.411)
    g.pipe(nickel,[x,.351,-.192],[x,.351,.227],.016,n)
    g.box(blue,[x,.319,-.173],[.103,.109,.077],.017)
  }
  for(const x of [-.514,.111]) {
    die(a,slate,[x+.078,0,0],side(1),[[-.378,.086],[-.263,.344],[.243,.643],[.371,.587],[.371,.072]],
      .156,.029,3)
    g.box(salt,[x,.244,.251],[.149,.213,.227],.027)
    vents(a,[x,.241,.3645],nose,.12,.139,5)
    const d=Math.sign(x)
    die(a,blue,[x+.091*d,0,0],side(d),[[.236*d,.204],[-.191*d,.193],[.201*d,.467]],
      .021,.019,2)
    if(fine) {
      const u=x+.091*d
      plate(a,[u,.289,-.101],side(d),.151,'HT 1',424+d)
      screw(a,[u,.239,.036],side(d),.017)
      screw(a,[u,.381,-.169],side(d),.017)
      fretting(a,[u,.222,-.027],side(d),.183,.015,9,561+d)
    }
    g.pipe(steel,[x,.318,.042],[x,.517,-.194],.029,n)
  }
  g.box(slate,[-.214,.45,-.269],[.741,.619,.274],.063)
  cover(a,salt,[-.207,.582,-.083],nose,.589,.227,.15,.023)
  vents(a,[-.172,.577,-.083],nose,.378,.164,6,slate)
  cylinder(a,[-.439,.574,-.083],nose,.036)
  cover(a,gun,[.353,.662,-.131],nose,.477,.984,.29,.051)
  cover(a,blue,[.356,.695,-.113],nose,.436,.821,.031,.044)
  plate(a,[.36,.711,-.113],nose,.241,'DRY',771)
  vents(a,[.344,.521,-.113],nose,.333,.252,8,cast)
  cover(a,slate,[.362,.812,-.086],nose,.332,.076,.057)
  g.box(ochre,[.277,.815,-.084],[.057,.009,.011])
  tube(steel,[[-.522,.517,-.221],[-.522,1.036,-.046],[.359,1.036,-.046],[.359,.931,-.246]],.036,.076)
  g.band(dark,[-.156,1.036,-.046],-.179,.194,.047,0,.008,n)
  if(!fine)return
  for(const s of pair) {
    for(const h of [.351,1.039])screw(a,[.357+s*.172,h,-.113],nose,.022)
    screw(a,[s*.594,.063,.337],top,.027)
  }
  bleed(a,[.461,.385,-.113],nose,.043,.021,727)
  chip(a,[-.223,.063,.412],top,.164,.041,32)
}
const blue=metal.satin(0x566269)

// The pedal drives two dry tampico rollers in opposite directions. The
// leather guard peels back above the grit box for access to the flanged
// shafts. The upper support carries both the hand hold and spare scraper.
function drums(a:Yard) {
  const {g,n,tube,fine}=a
  cover(a,fired,[0,.046,0],top,1.339,.842,.046,.043)
  cover(a,gun,[0,.079,-.031],top,1.211,.712,.057,.064)
  grate(a,.283,.051,.171,.41,.579,9)
  grate(a,-.221,.022,.127,.514,.647,10)
  for(const s of pair) {
    const x=-.203+s*.174
    const q:V=[x,.241,-.019]
    g.pipe(steel,[x,.241,-.327],[x,.241,.302],.029,n)
    g.band(rot,q,-.226,.221,.087,0,.011,n,nose)
    for(const v of [-.29,.25]) {
      g.box(oiled,[x,.204,v],[.187,.217,.081],.023)
      g.band(copper,[x,.241,v],-.038,.044,.091,0,.014,n,nose)
    }
    bearing(a,[x,.241,.293],nose,.069)
    const count=fine?16:7,row=fine?17:10
    for(let j=0;j<count;j++) {
      const b=clock(nose,j*tau/count)
      const roll=rand(900+j+s)
      for(let k=0;k<row;k++) {
        const z=.427*((k+.5)/row-.5)
        const r=.123+.009*roll()
        g.pipe(mix(k%3?bristle:kelp,stone,roll()*.6),at(q,b,.075,0,z),at(q,b,r,.032*s,z-.008),
          fine?.012:.026,5,fine?.009:.019)
      }
    }
    const angle=s<0?.061:2.036
    sector(a,s===1?oldRed:copper,q,nose,[[-.227,.132],[.223,.132],[.227,.15],[-.224,.15]],angle,angle+1.046,13)
  }
  g.box(cast,[-.386,.237,-.311],[.418,.11,.107],.014)
  g.box(copper,[-.201,.184,.322],[.371,.063,.091],.013)
  g.box(steel,[.126,.128,.013],[.121,.157,.641],.023)
  for(const j of pair) {
    const x=j*.563
    g.box(oiled,[x,.071,-.299],[.16,.093,.18],.011)
    g.beam(copper,[x,.071,-.269],[x+j*.024,.844,-.411],.103,.067,.011)
    g.pipe(steel,[x,.061,.302],[x+j*.024,.691,-.393],.027,n)
    g.pipe(cast,[x,.092,-.244],[x,.094,-.369],.063,n)
    g.band(steel,[x,.317,-.334],-.039,.043,.069,0,.007,n,top)
  }
  // Low single rail is offset towards the outer edge of the platform.
  tube(copper,[[-.583,.617,-.383],[-.583,.882,-.406],[.576,.882,-.406],[.582,1.078,-.273],[.582,1.048,.189],[.569,.081,.325]],.029,.07)
  // Bridge the weather hoop to the cut end of the port-side upright.
  g.box(oiled,[.581,.846,-.398],[.106,.129,.113],.023)
  g.box(cast,[.579,.869,-.358],[.097,.084,.094],.014)
  if(fine) {
    screw(a,[.578,.87,-.311],nose,.024)
    for(const s of pair) {
      g.box(steel,[.582*s,.593,-.364],[.118,.073,.112],.012)
      rivet(a,[.582*s,.593,-.308],nose,.018)
      g.pipe(cast,[.564*s,.121,.243],[.564*s,.198,.161],.041,n)
    }
  }
  g.band(kelp,[.582,1.064,-.049],-.149,.144,.044,0,.007,n,nose)
  g.band(pitch,[.028,.882,-.406],-.18,.259,.039,0,.005,n)
  g.box(cast,[-.306,.801,-.406],[.29,.154,.063],.016)
  plate(a,[-.306,.81,-.3745],nose,.187,'D05',621)
  if(!fine)return
  for(const s of pair) {
    screw(a,[s*.491,.046,.332],top,.034)
    g.pipe(nickel,[s*.609,.063,-.302],[s*.661,.063,-.302],.021,7)
    for(let j=0;j<3;j++)g.band(zinc,[-.3+s*.093,.882,-.406],j*.009,j*.009+.006,.034,.023,0,n)
  }
  rust(a,[.288,.046,.367],top,.16,.053,132)
  fretting(a,[.406,.171,.055],clock(top,1.579),.023,.019,3,323)
}
const oiled=metal.satin(0x614735)

export function wash(job:Job) {
  const a=yard(job.w,job.theme,job.fine)
  if(a.ice)thaw(a)
  else if(a.dust)drums(a)
  else rinse(a)
}
