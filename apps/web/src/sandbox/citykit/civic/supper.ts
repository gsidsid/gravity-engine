// The night meal counter. Raised kit occupies the rear service channel.
// Five separately usable pieces can sit on the clear front slab. The
// socketed example in districts.ts uses all five places simultaneously.
import { type V,type Axes,add,tau,X,Y } from '../../vessel/geometry'
import { metal,formedTube } from '../../port/metalwork'
import { type Job,forward,signs,slab,socket,street,vertical } from './fabrication.ts'
import { handwheel } from './millwork.ts'
import { tint } from './joinery.ts'
import { noise } from './wear.ts'
import { legend } from './shiftPlates.ts'
import { stains,patina } from './mineral.ts'
import { yard } from '../mobility/coachwork.ts'
import { at,back,brass,cast,charcoal,clock,dark,die,gun,nickel,
  oxide,ram,rect,rivet,screw,shade,side,steel,top } from '../mobility/machining.ts'
import { gauge,stamp } from '../mobility/waybill.ts'
import { coil } from '../mobility/reel.ts'
import { bleed,chip,fretting,rust,scratch } from '../mobility/yardwear.ts'

const soot=metal.grit(0x403c35),iron=metal.satin(0x4c504d),tin=metal.turned(0x71756f)
const stove=metal.enamel(0x384943),oak=metal.grit(0x684b37),walnut=metal.grit(0x45362c)
const copper=metal.satin(0x856145),black=metal.satin(0x2e3535),lead=metal.satin(0x545657)
const amber=metal.optic(0xe0a365),milk=metal.ceramic(0xb7b8ac),glazing=metal.glass(0x1b292b)
const biscuit=metal.grit(0x755b46),ash=metal.grit(0x584436),furnace=metal.satin(0x784b36)
const paint=metal.enamel(0x774139),plaster=metal.ceramic(0x887964),casing=metal.enamel(0x576975)
const frost=metal.satin(0x61717b),brine=metal.ceramic(0x8c9493),chalk=metal.optic(0xafc7c6)
const grade=1.036

export const canteen=street('night-canteen',[4.248,1.428,2.103],
  'Stand at the +Z edge for the late meal service. Connect the return below and leave both bowl places, spice rack, bread and coffee press bearings clear.',
  [.411,.927,1.436,.423],messLine,socket('return',[0,0,-.271]),
  socket('press',[-1.571,grade,.328],Y),socket('bread',[-.695,grade,.369],Y),
  socket('bowl-left',[.034,grade,.302],Y),socket('seasoning',[.714,grade,.267],Y),
  socket('bowl-right',[1.449,grade,.302],Y))

export function messLine(job:Job){
  const {g,dry,ice,fine}=job,y=yard(job.w,job.theme,fine),n=fine?20:9
  // Trapped drain. A common inlet and shutoff keep the connections on
  // the same datum even where the surrounding carcass is completely open.
  const base:V=[0,0,-.271]
  g.band(gun,base,0,.063,.132,0,.011,n,vertical)
  g.band(iron,base,.042,.103,.097,0,.007,n,vertical)
  g.pipe(cast,[0,.083,-.271],[0,.968,-.271],.059,n)
  if(ice)locker(job)
  else if(dry)cistern(job)
  else taproom(job)
  for(let j=0;j<5;j++) {
    const x=[-1.571,-.695,.034,.714,1.449][j]
    // Wear sits forward of the separate objects' feet. Broken corners
    // in the drip strip expose the colder stock underneath.
    if(fine){
      fretting(y,[x,grade,.584],top,.392,.061,9,203+j)
      const p:V=[x,.969,.672]
      if(ice)g.box(frost,p,[.391,.029,.024],.009)
    }
  }
}

// Alpine cookline. An old low pressure tea boiler and bar foot rail have
// been retained in a cupboard of tapered re-sawn tongue and groove staves.
function taproom(job:Job){
  const {g,fine}=job,y=yard(job.w,job.theme,fine),n=fine?24:12
  for(const s of signs) {
    const x=s*1.693,b=side(s)
    slab(g,soot,[x,.061,-.091],.528,.122,.879,.114)
    slab(g,iron,[x,.119,-.091],.413,.068,.811,.071)
    g.loft(stove,[[.124,.337,.164,.061],[.251,.314,.141,.031],
      [.386,.234,.081,.023],[.74,.211,.072,.021],[.936,.448,.159,.037,.076]],[x,0,-.058],vertical)
    for(const k of signs) {
      const z=-.114+k*.213
      g.beam(iron,[x,.209,z],[x,.849,z+.073*k],.087,.081,.009)
      screw(job,[x+s*.151,.153,-.114+k*.269],top,.033)
    }
    if(fine){
      die(y,iron,[x+.123*s,.54,-.074],b,rect(.327,.269),.127,.049,4)
      legend(job,[x+.13*s,.54,-.074],'W 71',.239,.124,b)
    }
  }
  g.box(gun,[0,.531,-.073],[3.447,.633,.719],.064)
  g.box(iron,[0,.231,-.039],[3.773,.138,.861],.028)
  for(let j=0;j<21;j++){
    const x=(j-10)*.178
    const tone=tint(j===14||j===4?walnut:oak,.737+.247*noise(j+89))
    g.box(tone,[x,.546,.323],[.172,.572,.093],.014)
    if(fine){
      for(const d of signs)rivet(job,[x,.546+.217*d,.3695],forward,.011,iron)
      if(j%3===0){
        g.box(pitch,[x+.043,.536,.371],[.013,.491,.009],.003)
        bleed(y,[x+.014,.748,.3695],forward,.167,.021,463+j)
      }
    }
  }
  for(const h of [.282,.814])g.box(stove,[0,h,.367],[3.789,.067,.082],.017)
  // Front kick and return handles are continuous formed tube.
  formedTube(g,burnished,[[-1.854,.244,.316],[-1.854,.244,.604],
    [1.854,.244,.604],[1.854,.244,.316]],.043,.101,n)
  for(const x of [-1.828,-.531,.596,1.823]){
    g.pipe(copper,[x,.261,.368],[x,.241,.606],.026,10)
    g.band(iron,[x,.244,.604],-.037,.041,.056,.034,.007,10,side(1))
  }
  slab(g,iron,[0,.863,0],3.988,.129,1.069,.137)
  slab(g,pitch,[0,.921,-.006],4.146,.082,1.246,.164)
  slab(g,copper,[0,.979,.009],4.152,.067,1.258,.148)
  slab(g,walnut,[0,1.013,.035],4.129,.046,1.229,.157)
  g.pipe(tin,[-1.966,.968,.623],[1.966,.968,.623],.029,n)
  if(fine){
    for(let i=0;i<18;i++){
      const x=(i-8.5)*.207
      g.band(iron,[x,.969,.623],-.009,.012,.034,.018,.003,9,side(1))
    }
    chip(y,[-1.873,grade,.337],top,.094,.178,823)
  }
  // Low pressure boiler, condensate coil and three captive tap bodies.
  const boiler:V=[-1.61,0,-.379]
  g.band(iron,boiler,1.017,1.119,.289,0,.021,n,vertical)
  g.turn(stove,boiler,[[1.096,0],[1.096,.189],[1.127,.241],[1.207,.264],[1.772,.264],
    [1.836,.234],[1.897,.159],[1.899,0]],n,vertical)
  g.band(copper,boiler,1.722,1.778,.282,.223,.011,n,vertical)
  g.band(burnished,boiler,1.878,1.924,.184,0,.013,n,vertical)
  g.band(lead,boiler,1.901,1.994,.051,0,.017,n,vertical)
  coil(y,boiler,vertical,.273,.015,8,1.161,1.462,copper)
  const face:V=[-1.607,1.601,-.063]
  gauge(y,face,forward,.097)
  handwheel(job,[-1.812,1.417,-.006],.103,4)
  g.pipe(lead,[-1.812,1.42,-.226],[-1.812,1.42,-.068],.041,10)
  const pipe=(x:number,h:number,z=-.472):V=>[x,h,z]
  formedTube(g,copper,[pipe(-1.463,1.866),pipe(-1.172,1.866),pipe(-1.005,1.591),
    pipe(1.677,1.591),pipe(1.743,1.489),pipe(1.743,.91)],.049,.091,n/2)
  for(const x of [-.784,.077,.956]){
    const foot=pipe(x,0)
    g.band(lead,foot,1.01,1.137,.131,0,.019,n/2,vertical)
    g.band(stove,foot,1.102,1.636,.074,0,.011,n/2,vertical)
    g.band(iron,foot,1.503,1.658,.094,0,.009,n/2,vertical)
    formedTube(g,steel,[pipe(x,1.382),pipe(x,1.382,-.186),pipe(x,1.282,-.152)],.027,.068,10)
    g.pipe(copper,pipe(x,1.381,-.249),pipe(x,1.493,-.266),.023,8)
    g.pipe(walnut,pipe(x,1.449,-.259),pipe(x,1.578,-.281),.033,10,.044)
    g.band(iron,pipe(x,0,-.17),1.027,1.051,.112,0,.008,10,vertical)
    for(let k=-2;k<=2;k++)g.box(cast,pipe(x+.033*k,1.051,-.17),[.012,.009,.128],.003)
    if(fine) {
      g.band(copper,foot,1.238,1.27,.091,.039,.011,12,vertical)
      patina(job,foot,1.234,.074,1.142,.074,n/2,1.239,1.217,x+21)
    }
  }
  // Bleed screws, ferrules and short lengths of exposed pipe make the
  // outlet, the lever and the main line read as one working valve.
  for(const [i,x] of [-.784,.077,.956].entries()){
    const p=pipe(x,1.586,-.334)
    g.band(burnished,p,-.103,.018,.067,0,.008,n/2,forward)
    g.band(stove,p,.012,.032,.056,0,.006,n/2,forward)
    for(const s of signs) {
      g.band(steel,pipe(x+s*.139,1.591),-.031,.028,.063,.028,.007,n/2,side(1))
      if(fine)g.band(tin,pipe(x+s*.108,1.591),-.009,.01,.056,0,.002,8,side(1))
    }
    g.band(brass,pipe(x,1.276,-.151),-.003,.034,.031,.019,.005,n/2,vertical)
    if(fine){
      stamp(y,at(p,forward,0,0,.032),forward,['TEA','RYE','MALT'][i],.0217,milk)
      g.band(black,pipe(x,1.28,-.15),-.004,.009,.022,0,.002,8,vertical)
      g.band(copper,pipe(x,1.439,-.253),-.018,.026,.038,0,.003,10,vertical)
      for(const h of [1.32,1.411])g.band(tin,pipe(x,h),0,.014,.081,0,.002,14,vertical)
    }
  }
  // One locked hatch gives the bar staff access to the meter, isolator
  // and incoming feed. The rest of the joinery was repaired in place.
  const port:V=[1.069,.55,.396]
  die(y,iron,port,forward,rect(.798,.385),.041,.033,fine?4:1)
  die(y,stove,at(port,forward,0,0,.012),forward,rect(.742,.347),.021,.026,fine?4:1)
  for(let i=0;i<7;i++){
    const p=at(port,forward,.084+.033*i,-.007,.012)
    g.box(pitch,p,[.024,.192,.012],.003)
    g.beam(iron,at(p,forward,.005,-.092,.011),at(p,forward,.005,.089,.011),.014,.019,.003)
  }
  g.band(iron,at(port,forward,-.263,0),0,.057,.077,0,.012,n/2,forward)
  g.band(burnished,at(port,forward,-.263,0),.046,.076,.048,0,.007,8,forward)
  g.box(black,at(port,forward,-.263,0,.075),[.051,.011,.008])
  if(fine){
    for(const m of signs)for(const k of signs)screw(job,at(port,forward,.333*m,.144*k,.012),forward,.023)
    legend(job,at(port,forward,-.088,.052,.017),'GAS',.174,.067,forward,paint)
    rust(y,at(port,forward,-.138,-.116,.012),forward,.217,.069,882)
    // On each staved board the growth ring curves into the joinery at
    // one end. The long flake has dark sides that sink into the mantle.
    for(let i=0;i<14;i++){
      const x=(i-10)*.178+.04*(noise(i*.97+77)-.5)
      for(let j=0;j<6;j++){
        const cut=clock(forward,Math.PI*.5+.027*(noise(i+j*.621)-.5))
        scratch(y,[x+(j-2.5)*.018,.531+.134*(noise(2*i+j*1.47)-.5),.3695],
          cut,.132+.181*noise(i-j*.133),.002+.005*noise(2*j+i),j%2?walnut:biscuit,.00071)
      }
    }
    // Valve unions and gauge glass on the wet side of the copper cylinder.
    for(let i=0;i<12;i++){
      const t=tau*i/12
      rivet(job,[-1.61+.162*Math.cos(t),1.924,-.379+.162*Math.sin(t)],top,.0095,iron)
    }
    const sight:V=[-1.437,0,-.137]
    g.band(glazing,sight,1.218,1.678,.023,0,.006,12,vertical)
    g.pipe(chalk,[-1.434,1.266,-.116],[-1.434,1.507,-.116],.004,6)
    for(const h of [1.219,1.67]){
      g.pipe(tin,[-1.494,h,-.263],[-1.437,h,-.137],.024,10)
      g.band(copper,sight,h-.032,h+.029,.039,0,.005,8,vertical)
    }
    for(let i=0;i<11;i++){
      g.band(iron,sight,1.284+.032*i,1.287+.032*i,.0255,.016,.0004,10,vertical)
    }
    // Handed rear doors, with different latch and ventilation positions.
    for(const x of [-1.198,0,1.198]){
      const p:V=[x,.557,-.489]
      die(y,stove,p,back,rect(1.149,.496),.118,.029,3)
      const sign=x<0?-1:1
      formedTube(g,steel,[at(p,back,.433*sign,-.121,-.012),at(p,back,.433*sign,-.121,.084),
        at(p,back,.433*sign,.117,.084),at(p,back,.433*sign,.117,-.014)],.016,.043,8)
      for(let j=0;j<6;j++)g.box(gun,at(p,back,-.176*sign,.114-j*.047),[.419,.022,.037],.007)
      chip(y,at(p,back,.253*sign,-.19),back,.167,.041,140+x*11)
    }
  }
}
const pitch=metal.grit(0x392f2a),burnished=metal.turned(0x896840)
// Ice. Powder-coated freezer on isolation skids. The pastry warmer is
// open to service from +Z. Each pan runs between two rolled rails.
function locker(job:Job){
  const {g,fine,w}=job,a=yard(w,job.theme,fine),n=fine?20:10,d=fine?4:1
  const pad=metal.elastic(0x243036),seal=metal.satin(0x374246)
  for(const x of [-1.64,-.587,1.632]){
    slab(g,pad,[x,.033,-.072],.502,.066,1.088,.107)
    slab(g,frost,[x,.097,-.077],.379,.123,.897,.09)
    if(fine)for(const s of signs)for(const k of signs)
      screw(job,[x+.146*s,.066,-.072+.479*k],top,.034)
  }
  die(a,seal,[0,.488,.426],forward,rect(4.04,.771),.991,.127,d)
  die(a,casing,[0,.548,.471],forward,rect(4.113,.798),1.076,.144,d)
  die(a,frost,[0,.929,.679],forward,rect(4.198,.174),1.343,.071,d)
  slab(g,pad,[0,.998,.015],4.159,.061,1.286,.084)
  slab(g,nickel,[0,1.014,.011],4.152,.044,1.262,.099)
  for(const [i,x] of [-1.298,-.033].entries()) {
    const p:V=[x,.514,.538]
    die(a,dark,p,forward,rect(1.222,.61),.096,.084,d)
    die(a,brine,at(p,forward,0,0,.013),forward,rect(1.182,.564),.042,.081,d)
    die(a,frost,at(p,forward,0,0,.021),forward,rect(1.093,.463),.023,.043,d)
    die(a,casing,at(p,forward,0,0,.029),forward,rect(1.046,.416),.018,.036,d)
    const dir=i===1?-1:1
    const latch=(y:number,z:number)=>at(p,forward,dir*.419,y,z)
    a.tube(steel,[latch(-.112,.017),latch(-.112,.122),latch(.112,.122),latch(.112,.019)],.02,.042)
    g.pipe(pad,latch(-.089,.122),latch(.086,.122),.027,10)
    for(const s of signs){
      g.box(steel,at(p,forward,-dir*.543,s*.167,.026),[.14,.058,.049],.017)
      const pin=at(p,forward,-dir*.586,s*.167,.043)
      g.band(seal,pin,-.051,.058,.033,0,.007,10,vertical)
      if(fine){
        g.band(tin,pin,.031,.061,.027,0,.003,8,vertical)
        screw(job,at(p,forward,-dir*.514,s*.167,.051),forward,.022)
        g.band(steel,latch(s*.112,0),.019,.048,.039,0,.004,10,forward)
      }
    }
    if(fine){
      const f=at(p,forward,-dir*.267,.08,.038)
      legend(job,f,i?'HOLD 2':'HOLD 1',.316,.119,forward,seal)
      for(let j=0;j<4;j++)
        g.box(nickel,at(p,forward,.067*dir,-.13+j*.073,.033),[.251,.036,.018],.008)
      stains(job,at(p,forward,-dir*.276,.017,.029),.294,.213,47+i,tint(frost,.77))
      chip(a,at(p,forward,dir*.207,-.137,.029),forward,.172,.054,91+i)
      rust(a,at(p,forward,-dir*.304,-.17,.029),forward,.105,.061,414)
    }
  }
  // Compressor air passes through a serrated edge grille to the right.
  die(a,shade,[1.315,.496,.493],forward,rect(1.246,.532),.062,.068,d)
  for(let j=0;j<8;j++) {
    const p:V=[1.403,.302+j*.055,.506]
    g.beam(seal,at(p,forward,-.449,0),at(p,forward,.449,0),.033,.057,.009)
    if(fine)g.pipe(steel,at(p,forward,-.439,-.012,.029),at(p,forward,.442,-.012,.029),.005,6)
  }
  const face:V=[.814,.499,.528]
  die(a,casing,face,forward,rect(.217,.467),.061,.041,d)
  gauge(a,at(face,forward,0,.087,.039),forward,.077)
  g.band(oxide,at(face,forward,0,-.088),-.012,.039,.048,0,.007,12,forward)
  if(fine) {
    stamp(a,[.813,.334,.528],forward,'RESET',.024,milk)
    for(const s of signs)for(const k of signs)rivet(job,[1.396+.462*s,.48+k*.184,.494],forward,.013,nickel)
    for(const x of [-1.317,-.051,1.201]) {
      const p:V=[x,.493,-.628]
      die(a,seal,p,back,rect(1.179,.537),.063,.038,3)
      for(let j=0;j<10;j++){
        const u=.403-.09*j
        g.box(frost,at(p,back,u,0,.016),[.023,.421,.039],.009)
      }
      for(const s of signs)for(const k of signs)
        screw(job,at(p,back,.544*s,.207*k),back,.024)
    }
  }
  // The removable end plate has a folded wet return around the slots.
  // Dirty condensate collects below the lower edge, outside the latches.
  for(const s of signs){
    const axes=side(s),p:V=[2.083*s,.513,-.083]
    die(a,seal,p,axes,rect(.81,.517),.076,.038,d)
    die(a,steel,at(p,axes,0,0,.011),axes,rect(.753,.471),.022,.051,d)
    die(a,gun,at(p,axes,-.031,-.046,.015),axes,rect(.564,.299),.018,.029,d)
    for(let i=0;i<6;i++){
      const c=at(p,axes,-.038,-.155+i*.044,.02)
      g.box(i===3?frost:nickel,c,[.024,.506,.027],.006,axes)
    }
    if(fine){
      const base=at(p,axes,.136,.168,.015)
      legend(job,base,s===1?'R 73':'R 48',.243,.084,axes,tint(casing,.642))
      for(const k of signs)for(const t of signs)
        screw(job,at(p,axes,.338*k,.181*t,.011),axes,.021)
      bleed(a,at(p,axes,.297,.143,.011),axes,.21,.052,75+s)
      fretting(a,at(p,axes,-.176,.117,.011),axes,.223,.046,13,118+s)
      stains(job,at(p,axes,-.315,.115,.011),.044,.234,701+s,seal,axes[1],[0,-1,0],axes[0])
    }
  }
  if(fine){
    for(const x of [-1.927,-.998,.383,1.649]){
      const p:V=[x,.927,.679]
      fretting(a,p,forward,.192,.062,13,x*136)
      chip(a,at(p,forward,.048,-.028),forward,.098,.02,938+x*73)
    }
    for(const x of [.798,1.366,1.726]){
      bleed(a,[x,.59,.493],forward,.293,.073,9+x*106)
    }
    for(const x of [.591,1.017,1.453,1.821]) {
      g.box(steel,[x,2.06,-.394],[.021,.024,.352],.007)
    }
  }
  // An offset duct supplies the hood without crossing the dining ledge.
  const upright:V=[-1.891,0,-.386]
  g.band(steel,upright,1.016,1.134,.18,0,.029,n,vertical)
  g.band(seal,upright,1.093,1.967,.084,0,.013,n,vertical)
  coil(a,upright,vertical,.091,.012,11,1.241,1.758,steel)
  a.tube(frost,[[-1.89,1.81,-.392],[-1.89,1.972,-.392],[.711,1.972,-.392]],.081,.14)
  const hood:V=[-.711,0,-.393]
  g.loft(casing,[[1.728,.269,.987,.061],[1.824,.267,.981,.043],[1.943,.12,.892,.048]],hood,vertical)
  slab(g,seal,[-.711,1.729,-.389],2.038,.057,.564,.057)
  for(let j=0;j<3;j++){
    const x=-1.36+j*.651
    g.band(iron,[x,0,-.369],1.643,1.739,.095,0,.012,n,vertical)
    g.turn(nickel,[x,0,-.369],[[1.674,.091],[1.632,.121],[1.575,.175],[1.562,.189],
      [1.542,.192],[1.538,.178],[1.591,.098]],n,vertical)
    g.band(amber,[x,0,-.369],1.555,1.595,.153,0,.013,n,vertical)
    if(fine){
      for(let k=0;k<6;k++){
        const a=tau*k/6
        const v=(r:number,h:number):V=>[x+Math.sin(a)*r,h,-.369+Math.cos(a)*r]
        g.pipe(iron,v(.184,1.551),v(.154,1.525),.005,6)
        g.pipe(iron,v(.154,1.525),v(.031,1.522),.004,6)
      }
      g.band(steel,[x,0,-.369],1.516,1.527,.052,.024,.002,16,vertical)
      w.lamp([x,1.547,-.32],0xff9347,.165,0)
    }
  }
const heat=metal.grit(0x835838)
  // Three empty hot wells receive bowls from the stockroom.
  for(const x of [-1.36,-.709,-.058]){
    const p:V=[x,0,-.363]
    g.band(seal,p,1.027,1.073,.199,0,.009,n,vertical)
    g.turn(steel,p,[[1.056,.186],[1.089,.208],[1.168,.217],[1.175,.224],[1.189,.219],
      [1.181,.201],[1.114,.178],[1.091,.146],[1.091,0]],n,vertical)
    g.band(soot,p,1.089,1.103,.164,0,.006,n,vertical)
    if(fine)for(let j=0;j<3;j++)g.band(heat,p,1.101,1.108,.07+.036*j,.056+.036*j,.002,n,vertical)
  }
  // The higher end is a separate pass-through. Pulling one rail out
  // still leaves room behind each end stop to pick up a hot tray.
  die(a,seal,[1.225,1.476,-.533],forward,rect(1.53,.903),.096,.085,d)
  die(a,casing,[1.213,1.961,-.102],forward,rect(1.591,.188),.558,.067,d)
  for(const x of [.484,1.951]){
    g.box(frost,[x,1.479,-.379],[.14,.941,.501],.042)
    g.box(brine,[x,1.438,-.117],[.109,.787,.093],.029)
  }
  for(let i=0;i<3;i++){
    const by=1.082+.251*i,z=i===1?-.113:-.168
    const p:V=[1.226,by,z]
    for(const x of [.58,1.86]){
      g.box(steel,[x,by,-.334],[.134,.043,.414],.012)
      if(fine)g.box(nickel,[x,by+.029,-.303],[.066,.034,.378],.009)
    }
    die(a,i===2?gun:tin,p,forward,rect(1.272,.068),.4,.017,d)
    a.tube(steel,[at(p,forward,-.218,.008,-.011),at(p,forward,-.218,.008,.067),
      at(p,forward,.218,.008,.067),at(p,forward,.218,.008,-.011)],.011,.028)
    if(i===1){
      for(let j=0;j<4;j++){
        const x=.778+.287*j
        const seal:V=[x,by+.026,z-.2]
        // Reusable lidded rations with a double-lipped seal and pull tab.
        g.turn(brine,seal,[[0,.098],[.012,.102],[.106,.119],[.127,.12],[.128,0]],n,vertical)
        g.band(casing,seal,.109,.141,.126,0,.007,n,vertical)
        g.band(brine,seal,.134,.15,.1,0,.007,n,vertical)
        if(fine){
          g.box(oxide,add(seal,[0,.117,.12]),[.042,.068,.026],.007)
          die(a,tin,add(seal,[0,.159,.041]),top,rect(.055,.074),.011,.014,2)
        }
      }
    }else if(!i){
      for(let j=0;j<7;j++){
        const f:V=[.72+.169*j,by+.053,z-.19]
        slab(g,tint(biscuit,.83+noise(j+78)*.21),f,.141,.057,.269,.024)
        slab(g,j===3?iron:plaster,add(f,[0,.051,0]),.14,.062,.258,.024)
        if(fine)g.box(frost,add(f,[0,.047,.014]),[.145,.089,.054],.008)
      }
    }else if(fine)for(let j=0;j<21;j++){
      const x=.633+.059*j
      g.box(frost,[x,by+.032,z-.199],[.017,.011,.3],.003)
    }
  }
  const panel:V=[1.145,1.968,-.089]
  die(a,seal,panel,forward,rect(1.232,.119),.037,.011,d)
  g.box(amber,at(panel,forward,.316,0,.003),[.317,.041,.016],.006)
  if(fine){
    stamp(a,at(panel,forward,-.282,0),forward,'HOT HOLD',.059,milk)
    for(const x of [.132,.256,.397,.492])g.box(shade,at(panel,forward,x,0,.007),[.034,.069,.019],.003)
    for(const x of [-1.21,-.037]){
      g.band(iron,[x,1.972,-.392],-.043,.036,.092,.061,.011,16,side(1))
      g.box(seal,[x,1.886,-.44],[.117,.178,.088],.023)
    }
    for(let j=0;j<8;j++) {
      const x=.771+j*.124
      g.box(steel,[x,1.471,-.628],[.051,.789,.068],.012)
    }
    chip(a,[1.804,1.977,-.102],forward,.098,.078,189)
  }
}
// Badlands. A salvaged folding iron next to a charcoal spit. The two fuel
// cylinders are removable at the front with the outboard guard dropped.
function cistern(job:Job){
  const {g,fine}=job,a=yard(job.w,job.theme,fine),n=fine?24:12
  const basalt=metal.grit(0x443f37)
  for(const s of signs){
    const x=1.731*s
    slab(g,basalt,[x,.097,.011],.696,.194,1.07,.104)
    const core:V=[x,.154,-.061]
    g.loft(ash,[[0,.446,.292,.057],[.51,.371,.217,.041,0,-.045*s],
      [.73,.538,.256,.027,.059,-.058*s]],core,vertical)
    for(let j=0;j<5;j++){
      const h=.256+.128*j
      const inset=.036*Math.min(j,6-j)
      slab(g,tint(j===2&&s===1?biscuit:plaster,.81+.194*noise(j+s+.37)),
        [x-.014*j*s,h,-.047],.626-inset,.122,1.051-inset,.043+.008*(j%2))
      if(fine){
        const p:V=[x+s*(.292*noise(j*.381+s+18)-.141)-.014*j*s,h,.4785-.5*inset]
        chip(a,p,forward,.127,.066,137+19*j+s)
        if(j===2||j===3)stains(job,add(p,[-.094*s,.052,0]),.132,.086,71+j+s,ash)
      }
    }
    g.beam(iron,[s*1.589,.197,-.31],[s*1.089,.866,.304],.084,.151,.023)
    // Iron hoops poured into the foot restrain the masonry from opening.
    for(const z of [-.308,.276]){
      const base:V=[2.004*s,.115,z],high:V=[1.911*s,.901,z]
      g.beam(iron,base,high,.079,.098,.011)
      g.band(steel,base,-.022,.047,.072,0,.007,10,side(s))
      if(fine)screw(job,add(base,[.047*s,0,0]),side(s),.057)
    }
  }
  // End-to-end sill. Open underneath behind the service cut-out.
  for(const z of [-.438,.443]){
    const x=z>0?-.939:0
    g.box(soot,[x,.835,z],[3.484+2*x,.149,.128],.024)
    g.box(iron,[x,.792,z],[3.512+2*x,.034,.181],.008)
    if(z>0)g.box(iron,[.829,.891,z],[1.866,.064,.119],.011)
  }
  slab(g,black,[0,.897,.014],4.013,.103,1.191,.073)
  slab(g,furnace,[0,.958,-.008],4.219,.073,1.319,.071)
  slab(g,basalt,[0,.997,.007],4.187,.078,1.348,.081)
  for(let i=0;i<8;i++){
    const x=(i-3.5)*.505
    const p:V=[x,.929,.661]
    die(a,i===2||i===6?furnace:iron,p,forward,rect(.483,.105),.096,.015,fine?3:1)
    if(fine){
      for(const s of signs)screw(job,at(p,forward,.203*s,0),forward,.031)
      fretting(a,add(p,[0,.025,0]),forward,.322,.035,13,79+14*i)
    }
  }
  slab(g,iron,[.327,.19,-.067],2.216,.117,.844,.067)
  slab(g,charcoal,[.375,.111,-.108],1.894,.118,.533,.037)
  for(const x of [-.403,1.163])slab(g,soot,[x,.049,-.117],.284,.098,.654,.046)
  g.box(pitch,[.417,.443,-.428],[2.232,.531,.14],.034)
  // Twin cooking gas flasks. A separate handwheel and pressure dial
  // let one supply stay in use while the other bottle is changed.
  for(const [i,x] of [.285,.926].entries()){
    const p:V=[x,0,-.019],stock=i===1?furnace:tint(paint,.791)
    g.band(soot,p,.234,.304,.223,0,.018,n,vertical)
    g.turn(stock,p,[[.287,0],[.287,.211],[.312,.251],[.363,.268],[.648,.268],
      [.706,.253],[.752,.189],[.773,.096],[.773,0]],n,vertical)
    g.band(iron,p,.346,.391,.274,.232,.011,n,vertical)
    g.band(steel,p,.758,.81,.085,0,.01,n,vertical)
    g.band(iron,p,.805,.909,.046,0,.005,n,vertical)
    g.band(burnished,[x,.747,-.006],-.063,.31,.037,0,.003,8,forward)
    handwheel(job,[x,.747,.352],.087,5)
    g.band(steel,[x,.607,.21],-.044,.102,.041,0,.004,8,forward)
    gauge(a,[x,.607,.317],forward,.066)
    g.band(steel,p,.459,.511,.278,.241,.004,n,vertical)
    g.box(black,[x,.483,.265],[.084,.081,.043],.009)
    if(fine){
      screw(job,[x,.483,.2865],forward,.038)
      patina(job,p,.449,.268,.392,.268,n,-.157,1.422,37+i)
      patina(job,p,.643,.268,.547,.268,n,-.37,.961,74+i)
      for(const s of signs){
        const q:V=[x+s*.148,.487,-.349]
        a.tube(steel,[q,add(q,[.106*s,0,.035]),[x+s*.272,.489,-.029]],.019,.059)
      }
    }
  }
  // Draw-through firebox with a captured ash drawer and iron raker.
  const oven:V=[-.764,.491,.394]
  die(a,soot,oven,forward,rect(1.248,.713),.879,.079,fine?4:1)
  die(a,iron,add(oven,[0,0,.041]),forward,rect(1.149,.629),.083,.059,fine?3:1)
  die(a,black,add(oven,[0,.081,.069]),forward,rect(1.022,.381),.044,.043,fine?3:1)
  for(let j=-5;j<=5;j++){
    const q=add(oven,[j*.081,.073,.083])
    g.box(soot,q,[.049,.274,.037],.014)
    if(fine)g.box(j%3===0?furnace:ash,add(q,[0,-.039,.021]),[.023,.149,.006],.002)
  }
  die(a,tint(iron,.772),add(oven,[0,-.201,.084]),forward,rect(1.022,.127),.066,.019,fine?3:1)
  a.tube(steel,[[-.986,.299,.463],[-.986,.299,.573],[-.554,.299,.573],[-.554,.299,.463]],.019,.039)
  g.pipe(walnut,[-.907,.299,.573],[-.632,.299,.573],.031,n/2)
  if(fine){
    for(const s of signs)for(const k of signs)
      screw(job,add(oven,[s*.537,k*.277,.041]),forward,.032)
    rust(a,add(oven,[.382,-.206,.084]),forward,.192,.072,314)
    for(const j of [-2,-1,0,1,2]) {
      const p:V=[-.764+j*.173,.493,-.493]
      g.box(iron,p,[.119,.539,.108],.025)
      g.box(black,[p[0],p[1],-.55],[.054,.461,.035],.009)
    }
  }
  griddle(job)
  rotisserie(job)
}
// Iron contact grill held open part-way by the gas spring. The rows of
// ridges on both plates share a pitch and leave space for the drip tray.
function griddle(job:Job){
  const {g,fine}=job,a=yard(job.w,job.theme,fine),n=fine?18:8
  const x=-.931,z=-.564,h=1.193,p:V=[x,h,z]
  slab(g,iron,[x,1.072,-.399],1.719,.119,.525,.049)
  slab(g,soot,[x,1.14,-.378],1.53,.046,.436,.031)
  const theta=1.21,c=Math.cos(theta),s=Math.sin(theta)
  const axes:Axes=[[0,-c,s],X,[0,s,c]]
  const hinge=(u:number,y:number,d=0)=>at(p,axes,u,y,d)
  die(a,iron,hinge(0,.238,.014),axes,rect(1.487,.46),.102,.044,fine?3:1)
  die(a,pitch,hinge(0,.227,.036),axes,rect(1.393,.387),.037,.021,fine?3:1)
  const pitchX=fine?.047:.094
  for(let j=fine?-14:-7;j<=(fine?14:7);j++){
    const u=j*pitchX,stock=j%4===1?iron:black
    g.box(stock,[x+u,1.164,-.374],[.023,.022,.337],.008)
    g.box(stock,hinge(u,.229,.037),[.024,.024,.329],.007,axes)
  }
  // Discharge lip, removable grate and three stepped control knobs.
  for(let i=-1;i<=1;i++){
    const foot:V=[x+.327*i,1.074,-.14]
    g.band(soot,foot,-.02,.022,.049,0,.005,n,forward)
    g.band(lead,foot,.019,.057,.036,0,.006,n,forward)
    if(fine){
      const grip=clock(forward,.87*i+.3)
      g.box(walnut,at(foot,forward,0,0,.062),[.018,.024,.059],.006,grip)
      g.box(amber,at(foot,grip,0,.018,.071),[.004,.011,.009],.001,grip)
    }
  }
  g.pipe(tin,[x-.841,h,z],[x+.841,h,z],.041,n)
  for(const d of signs) {
    const b=side(d)
    const q=add(p,[.758*d,0,0])
    g.box(iron,add(q,[0,-.037,0]),[.113,.186,.161],.041)
    g.band(burnished,q,-.089,.059,.076,0,.009,n,b)
    const arm=hinge(.789*d,.322,-.033)
    g.beam(iron,add(q,[.033*d,0,0]),arm,.036,.057,.011)
    g.band(steel,arm,-.079,.033,.051,0,.008,n,b)
    const pin:V=[x+.809*d,1.12,-.194]
    ram(a,pin,arm,.027,iron,fine?5:0)
    g.band(steel,pin,-.022,.024,.042,0,.007,n,b)
    if(fine){
      screw(job,add(q,[.059*d,0,0]),b,.047)
      screw(job,add(arm,[.033*d,0,0]),b,.042)
      screw(job,add(pin,[.024*d,0,0]),b,.03)
      for(let k=0;k<4;k++){
        const t=.084+k*.069
        g.band(steel,add(p,[d*(.36+t),0,0]),-.022,.026,.054,.027,.004,n,b)
      }
    }
  }
  a.tube(furnace,[hinge(-.53,.42,-.051),hinge(-.53,.657,-.051),
    hinge(.53,.657,-.051),hinge(.53,.42,-.051)],.029,.064)
  g.pipe(walnut,hinge(-.268,.657,-.051),hinge(.268,.657,-.051),.041,n)
  for(const d of signs)g.band(steel,hinge(.259*d,.657,-.051),-.017,.023,.047,0,.005,n,side(1))
  if(fine){
    for(let j=0;j<6;j++) {
      const q=hinge(-.591+j*.233,.282,-.087)
      g.box(furnace,q,[.024,.091,.241],.009,axes)
    }
    for(let j=0;j<32;j++){
      const k=Math.floor(noise(j+.236)*27)-13
      const q=hinge(k*.047,.121+noise(j*.137)*.192,.049)
      chip(a,q,axes,.018,.04,31+j)
    }
  }
}
// A small vertical spit in front of a refractory windbreak. The broken
// cone is turned from sliced stock. Six vented radiant tiles stand behind
// it, backed by an open folded cover and a right-angle drive gearbox.
function rotisserie(job:Job) {
  const {g,fine}=job,a=yard(job.w,job.theme,fine),n=fine?24:12
  const x=1.162,z=-.308,p:V=[x,0,z]
  const point=(u:number,h:number,v=0):V=>[x+u,h,z+v]
  slab(g,furnace,point(0,1.07,-.064),1.371,.107,.536,.077)
  die(a,soot,point(0,1.557,-.275),forward,rect(1.242,.953),.096,.064,fine?4:1)
  const shield=metal.satin(0x644b3a)
  for(const s of signs){
    const sideX=s*.57
    const edge=point(s*.663,1.569,.137)
    g.pipe(iron,[edge[0],1.085,edge[2]],[edge[0],2.003,edge[2]],.026,n/2)
    const ang=.219*s,axes:Axes=[[Math.cos(ang),0,-Math.sin(ang)],
      [-Math.sin(ang),0,-Math.cos(ang)],Y]
    const q=point(s*.612,1.536,-.086)
    g.box(shield,q,[.049,.481,.879],.021,axes)
    for(let j=0;j<3;j++){
      const k=point(.279*s,1.263+.282*j,-.244)
      die(a,ash,k,forward,rect(.502,.266),.068,.019,fine?3:1)
      if(fine){
        for(let i=0;i<7;i++){
          const c=at(k,forward,0,-.096+i*.032)
          g.box(i%4?furnace:heatTile,c,[.451,.022,.019],.004)
          if(i%2===0) {
            for(let j=0;j<6;j++){
              g.box(soot,at(c,forward,(j-2.5)*.069,0,.009),[.046,.009,.005],.002)
            }
          }
        }
      }else g.box(furnace,k,[.423,.214,.016],.006)
    }
    if(fine) {
      g.band(steel,[edge[0],0,edge[2]],1.138,1.182,.034,.018,.006,10,vertical)
      g.band(steel,[edge[0],0,edge[2]],1.896,1.937,.034,.018,.006,10,vertical)
      for(const y of [1.203,1.819]) {
        g.beam(iron,point(sideX,y,-.251),point(edge[0]-x,y,.137),.068,.063,.009)
      }
    }
  }
  slab(g,iron,point(0,1.99,-.059),1.407,.107,.567,.082)
  slab(g,steel,point(0,2.049,-.081),.964,.052,.307,.047)
  g.band(gun,p,1.848,1.958,.109,0,.018,n,vertical)
  g.band(steel,p,1.817,1.864,.062,0,.009,n/2,vertical)
  g.band(tin,p,1.099,1.834,.019,0,.006,n/2,vertical)
  g.turn(iron,p,[[1.09,.021],[1.09,.163],[1.137,.252],[1.166,.239],[1.136,.168],[1.126,.011]],n,vertical)
  g.band(black,p,1.13,1.183,.098,0,.006,n,vertical)
  // Hand-packed redgrain. A coarse, dark crust follows both sides of
  // the stack. Keep the central shaft visible at the fork and the seal.
  const layerCount=fine?27:14,step=.547/layerCount
  for(let j=0;j<layerCount;j++) {
    const h=1.167+j*step,r=.104+.078*(j/layerCount)+.011*noise(j+.91)
    const q=point(.026*(noise(j*.61+17)-.5),h,.021*(noise(j*.39)-.5))
    const bread=tint(j%7===5?ash:j%3===0?biscuit:heatTile,.771+.308*noise(j*1.346))
    g.turn(bread,q,[[-step*.087,.014],[-step*.087,r*.96],[step*.62,r],[step*1.081,r*.855],
      [step*1.081,.013]],n,vertical)
    if(fine&&j%3===0)patina(job,q,.54*step,r,-.061*step,r*.96,n,.175,1.462,6+j,ash)
  }
  g.band(steel,p,1.71,1.741,.067,0,.005,n,vertical)
  for(const s of signs)g.pipe(iron,point(s*.052,1.729),point(s*.062,1.647),.009,6)
  // Ash rake and a grease pot under the side return.
  const cups:V=[.214,0,-.346]
  g.turn(iron,cups,[[1.028,0],[1.028,.139],[1.154,.171],[1.163,.169],[1.157,.149],[1.082,.127],[1.082,0]],n,vertical)
  g.band(pitch,cups,1.074,1.102,.137,0,.009,n,vertical)
  g.pipe(tin,[.241,1.089,-.329],[.271,1.381,-.389],.017,8)
  g.pipe(walnut,[.268,1.339,-.38],[.308,1.662,-.438],.024,10,.033)
  if(fine){
    for(let j=0;j<8;j++){
      const q=point((j-3.5)*.133,1.516,-.366)
      g.box(iron,q,[.101,.754,.038],.011)
      g.box(black,add(q,[0,-.041,-.019]),[.062,.533,.021],.006)
    }
    for(let i=0;i<5;i++)g.band(tin,cups,1.059+.019*i,1.066+.019*i,.151+i*.005,.13,.002,n,vertical)
    legend(job,point(.011,1.995,.229),'C 91',.286,.076,forward,paint)
    for(const s of signs)for(let j=0;j<4;j++) {
      const c=point((j-1.5)*.217,2.075,s*.104-.081)
      screw(job,c,top,.023)
    }
  }
}
const heatTile=metal.grit(0x774333)
