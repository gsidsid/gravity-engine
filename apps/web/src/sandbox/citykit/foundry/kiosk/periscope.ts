// Frost district phototelegraph. The head reads the flood reserve
// through a rotating heated mirror. Optical cropping is done from the
// small ground-glass station below. The warm pedestal houses the card
// transport, battery and dye drums. No exposed wet process here.
import {
  add, cross, mul, X, Y, Z, type Axes, type V,
} from '../../../vessel/geometry'
import { metal, formedTube, milled } from '../../../port/metalwork'
import {
  alloy, carbon, forge, front, lateral, sides,
  socketHead, steel, tau, vertical,
} from '../form.ts'
import { cast, slag } from '../mineral.ts'
import { weep, scuff, weld } from '../wear.ts'
import {
  type Bench, black, boltSet, bronze, cord, dim, dust, frost, gland, glass,
  gum, iron, label, oiled, ox, panel, sector, side, slate, type as ink, up, vernier, wall,
} from './fixtures.ts'
import { proof } from './proof.ts'
import { transport } from './transport.ts'
import { loom } from './textile.ts'

const zinc=metal.satin(0x556168)
const tile=metal.ceramic(0x8e968e)
const prism=metal.glass(0x2f4451)
const shell=metal.enamel(0x364852)
const optical=metal.glass(0x344e50)
const dry=metal.elastic(0x2c2d2e)
const cabinet=metal.carbon(0x343739)
const resin=metal.grit(0x7b7b72)
const base:V=[-.209,0,-.102]
const mask:V=[-.337,1.466,.379]
const point=(x:number,y:number,z:number)=>add(base,[x,y,z])

function pillar(b:Bench){
  const {g,fine}=b,n=fine?47:11
  g.band(dry,base,0,.064,.744,0,.014,n,up)
  g.turn(iron,base,[
    [.046,0],[.046,.709],[.069,.731],[.134,.717],[.192,.61],
    [.215,.622],[.231,.596],[.24,.511],[.239,.23],
  ],n,up)
  g.turn(shell,base,[
    [.187,.392],[.193,.519],[.241,.57],[.276,.564],[.327,.476],
    [.675,.412],[.738,.429],[.902,.359],[.907,0],
  ],n,up)
  g.band(black,base,.29,.356,.523,.417,.011,n,up)
  g.band(lead,base,.681,.807,.463,.329,.013,n,up)
  g.band(gum,base,.754,.769,.47,.441,.003,n,up)
  // The mast sweeps away from the sill, balancing the front louvres.
  // A narrow cast wall behind it takes impact at trolley height.
  const mast=point(-.166,0,-.243)
  g.loft(shell,[
    [.623,.296,.275,.069],[.804,.327,.33,.044],
    [1.124,.298,.289,.051,.059,.042],[1.467,.21,.223,.051,.238,.164],
    [1.987,.156,.217,.037,.404,.162],[2.16,.203,.207,.034,.482,.112],
  ],mast,vertical)
  cast(g,slag,[.392,.751,-.821],wall,.518,1.461,.26,fine,
    {lot:87,ties:[1,4],batter:[.021,-.103]})
  const post:V=[.29,0,-.454]
  g.loft(fin,[
    [.013,.217,.145,.022],[.461,.207,.151,.029,.021],
    [1.232,.151,.151,.024,.113],[1.685,.102,.114,.021,.147,.005],
    [2.109,.137,.141,.029,.084,.011],
  ],post,vertical)
  // Hard brackets stay within the (visible) heel of the processor.
  g.beam(zinc,[.296,.229,-.42],[.391,.911,.346],.127,.156,.011)
  g.beam(blackened,[-.114,.764,.188],[.612,.848,.263],.166,.143,.008)
  g.loft(zinc,[
    [-.611,.196,.137,.016,-.204,.021],[-.317,.239,.266,.049,-.057,.039],
    [.044,.276,.263,.054,.027,-.014],[.288,.241,.217,.047,-.029,-.023],
    [.465,.215,.194,.041,-.038,-.044],
  ],[.42,.949,0],front)
  g.box(dry,[.38,.935,.47],[.418,.299,.089],.016)
  if(!fine)return
  for(let i=0;i<17;i++){
    const t=tau*i/17
    const x=.652*Math.sin(t),z=.652*Math.cos(t)
    const stud=point(x,.16,z)
    g.band(black,stud,-.044,.041,.037,0,.006,6,up)
    socketHead(g,add(stud,[0,.04,0]),Y,.018)
  }
  for(let i=0;i<23;i++){
    const angle=tau*i/23
    const radial:V=[Math.sin(angle),0,Math.cos(angle)]
    const p=add(point(0,.721,0),mul(radial,.462))
    socketHead(g,p,radial,.012)
  }
  // Shallow insulating fins over the return, pinched at the two collars.
  for(let i=0;i<16;i++){
    const a=.951+i*.271
    sector(g,i===4?oiled:zinc,base,[[.354,.41],[.354,.465],[.626,.45],[.634,.41]],
      5,up,a,a+.161)
  }
}

const fin=metal.carbon(0x292d31)
const lead=metal.satin(0x666960)
const blackened=metal.satin(0x2e3135)

function viewer(b:Bench){
  const {g,fine}=b,n=fine?31:8
  const p=(x:number,y:number,z:number)=>add(mask,[x,y,z])
  g.band(blackened,mask,-.724,-.326,.271,0,.023,n,front)
  g.band(alloy,mask,-.481,-.349,.312,0,.011,n,front)
  forge(g,fin,mask,front,[
    [-.417,.284,.249,-.004,.021],[-.321,.404,.324,.009,-.019,4.2],
    [-.107,.581,.403,0,-.006,6],[-.014,.556,.391,0,0,7],
  ],fine?48:14)
  g.box(ebon,p(0,-.004,-.016),[1.038,.746,.118],.019)
  // Five overlapping leaves. Snow blowing down the return edge misses
  // the recessed image. Hard black surround continues behind the paper.
  g.loft(tile,[
    [-.261,.452,.049,.006,0,-.066],[-.008,.578,.043,.008],
    [.258,.526,.04,.009,-.021,-.042],[.309,.466,.019,.006,-.044,-.053],
  ],p(0,.378,0),front)
  g.loft(lead,[
    [-.23,.487,.071,.013],[.072,.562,.056,.011],
    [.196,.453,.044,.008,.031,.022],
  ],p(0,-.349,0),front)
  for(const s of sides){
    const sidewall=p(s*.505,0,-.006)
    g.loft(shell,[
      [-.041,.053,.391,.013], [.103,.047,.368,.007,-.013*s],
      [.237,.029,.308,.009,-.061*s,.014],
    ],sidewall,front)
    const hinge=p(s*.556,-.036,-.101)
    g.band(black,hinge,-.111,.052,.128,0,.009,n,side(s))
    g.band(iron,hinge,.046,.089,.093,0,.012,n,side(s))
  }
  milled(g,prism,p(0,0,.053),.899,.591,.033,.034,.006,fine?8:1)
  // Pinned glass test at the native aspect ratio, backed by a silvered
  // mirror. The optically flat proof has no curvature.
  proof(b,'intake',p(0,.269,.0704),front,.814,.536,0,133)
  for(const s of sides){
    g.box(gum,p(.419*s,-.003,.069),[.037,.544,.024],.007)
    g.box(zinc,p(0,.282*s,.067),[.836,.031,.021],.006)
  }
  const lip=p(0,-.357,.191)
  g.box(blackened,lip,[.632,.107,.139],.012)
  g.box(shell,add(lip,[0,0,.051]),[.578,.081,.082],.009)
  for(let i=0;i<4;i++){
    const k=add(lip,[.031+i*.067,0,.099])
    g.box(i===1?ox:lead,k,[.059,.039,.038],.004)
  }
  label(b,add(lip,[-.134,0,.092]),'FRAME',.038)
  if(!fine)return
  for(const s of sides){
    socketHead(g,p(s*.645,-.036,-.101),[s,0,0],.041)
    for(let j=0;j<5;j++){
      const z=-.372+j*.193
      socketHead(g,p(z,.282*s,.0775),Z,.005)
    }
    const top=p(.431*s,.278,.139)
    g.pipe(iron,top,add(top,[.023*s,-.543,-.027]),.012,11)
  }
}
const ebon=metal.satin(0x24292d)
export function periscope(b:Bench){
  pillar(b)
  viewer(b)
  scanHead(b)
  gimbal(b)
  process(b)
  service(b)
  transport(b)
}

// Long folded optical path. Upper drum rotates in azimuth. The fore
// element faces the dam across the street.
// The thermal cover has a wiper arm and a parked scraper at its heel.
function scanHead(b:Bench){
  const {g,fine}=b,n=fine?39:10
  const p:V=[.087,2.09,-.381]
  const at=(x:number,y:number,z:number)=>add(p,[x,y,z])
  g.band(blackened,p,-.116,.063,.359,0,.019,n,up)
  g.band(iron,p,.047,.134,.297,0,.011,n,up)
  g.band(gum,p,.072,.105,.319,.262,.012,n,up)
  g.band(zinc,p,.117,.494,.231,0,.026,n,up)
  g.band(cabinet,p,.441,.547,.28,0,.019,n,up)
  g.band(steel,p,.508,.596,.241,0,.009,n,up)
  g.band(black,p,.589,.655,.194,0,.008,n,up)
  g.band(dry,p,.632,.659,.141,0,.004,n,up)
  const axle=at(-.163,.33,0)
  g.band(fin,axle,-.61,.034,.201,0,.018,n,lateral)
  g.band(shell,axle,-.593,-.163,.233,.162,.016,n,lateral)
  g.band(steel,axle,-.681,-.564,.218,.146,.009,n,lateral)
  g.band(blackened,axle,-.728,-.647,.209,.133,.011,n,lateral)
  g.turn(optical,axle,[
    [-.646,.149],[-.689,.146],[-.721,.119],[-.741,.066],[-.748,0],
  ],n,lateral)
  // Concentric heater foil, behind a screw-off rim with a dark seal.
  g.band(bronze,axle,-.719,-.584,.148,.135,.003,n,lateral)
  g.band(dry,axle,-.742,-.706,.165,.139,.004,n,lateral)
  g.loft(tile,[
    [-.94,.044,.249,.013,-.014,-.017],[-.701,.076,.264,.017],
    [-.243,.098,.267,.027,.017],[.056,.044,.206,.014,.034],
  ],add(axle,[0,.246,0]),lateral)
  const housing=at(.419,.259,0)
  g.loft(zinc,[
    [-.286,.259,.278,.043],[-.132,.264,.298,.051],
    [.216,.241,.267,.031],[.289,.179,.211,.023,-.031,-.014],
  ],housing,lateral)
  g.box(shell,add(housing,[.214,.007,.002]),[.152,.412,.511],.024)
  const vent=add(housing,[.289,.011,-.036])
  g.box(ebon,vent,[.052,.314,.322],.013)
  for(let i=-3;i<=3;i++){
    g.loft(i===2?oiled:lead,[[-.152,.011,.015,.003,.012],[.136,.011,.016,.003,-.012]],
      add(vent,[.031,.038*i,0]),front)
  }
  for(const s of sides){
    const stud=add(axle,[-.466,.187,.2*s])
    g.band(black,stud,-.046,.07,.074,0,.004,n,s>0?front:wall)
    g.box(zinc,add(stud,[-.024,-.113,.03*s]),[.096,.279,.083],.008)
    if(fine)socketHead(g,add(stud,[0,0,.07*s]),[0,0,s],.026)
    const port=at(.423,.282,.295*s)
    g.box(black,port,[.278,.236,.057],.009)
    g.box(s>0?ox:dry,add(port,[0,0,.031*s]),[.212,.186,.044],.008)
    if(fine)boltSet(g,add(port,[0,0,.0285*s]),.241,.199,.007,s>0?front:wall)
  }
  const route:V[]=[at(.543,.12,-.233),at(.641,-.081,-.369),at(.473,-.574,-.426),at(.351,-.783,-.218)]
  loom(b,route,.043)
  const pulse=at(-.023,.65,0)
  if(!fine)return
  for(let i=0;i<12;i++){
    const t=tau*i/12,radial:V=[0,Math.cos(t),Math.sin(t)]
    const u=add(add(axle,[-.728,0,0]),mul(radial,.184))
    socketHead(g,u,[-1,0,0],.011)
    const point=add(pulse,[.102*Math.sin(t),.009,.102*Math.cos(t)])
    socketHead(g,point,Y,.009)
  }
  for(let i=0;i<7;i++){
    const x=-.579+.033*i
    g.band(i===4?lead:blackened,axle,x,x+.019,.249,.216,.005,n,lateral)
  }
  const boss=add(axle,[-.714,-.119,-.156])
  g.band(black,boss,-.081,.068,.047,0,.009,n,lateral)
  const arm=add(boss,[-.068,0,0])
  const tip=add(boss,[-.078,.263,.038])
  g.beam(iron,arm,tip,.021,.014)
  g.beam(lead,tip,add(tip,[.022,.013,.011]),.016,.016)
  g.pipe(dry,add(tip,[.026,-.134,.011]),add(tip,[.022,.013,.011]),.009,8)
  socketHead(g,add(boss,[-.081,0,0]),[-1,0,0],.024)
  label(b,at(.423,.282,.348),'18',.086)
  const eye=add(housing,[.006,.214,.033])
  formedTube(g,alloy,[eye,add(eye,[0,.156,0]),add(eye,[-.219,.161,0]),
    add(eye,[-.219,0,0])],.02,.048,14)
  for(let i=0;i<23;i++){
    const a=tau*i/23
    const q=at(.318*Math.cos(a),.091,.318*Math.sin(a))
    g.pipe(iron,add(q,[0,-.016,0]),add(q,[0,.017,0]),.009,7)
  }
  const pin=at(-.084,.328,.209)
  g.band(iron,pin,-.04,.051,.118,0,.007,n,front)
  g.band(black,pin,.037,.076,.077,0,.007,n,front)
  socketHead(g,add(pin,[0,0,.076]),Z,.039)
}

// Tilt and yaw are deliberately different controls. The gloved tilt grip
// follows the ground-glass carrier. The stepped crank clears the side
// guard through the entire forward stroke.
function gimbal(b:Bench){
  const {g,fine}=b,n=fine?32:9
  const axis=add(mask,[-.631,-.036,-.101])
  const arc=side(-1)
  const tilt=add(axis,[-.052,0,0])
  const d:V=[0,Math.sin(-.679),Math.cos(-.679)]
  const rim=add(tilt,mul(d,.373))
  g.band(blackened,axis,-.034,.094,.117,0,.012,n,arc)
  g.band(lead,axis,.083,.105,.127,0,.008,n,arc)
  g.loft(shell,[
    [.026,.069,.062,.007],[.159,.044,.031,.006],[.312,.036,.028,.004],
    [.392,.056,.051,.01],
  ],tilt,[d,arc[0],cross(d,arc[0])])
  sector(g,lead,axis,[[.024,.218],[.024,.284],[.073,.284],[.073,.218]],
    fine?29:10,arc,-2.78,-.37)
  const pin=add(axis,[.027,0,0])
  for(const t of [-2.614,-.482]){
    const at=add(pin,[0,.251*Math.cos(t),-.251*Math.sin(t)])
    g.band(black,at,-.172,.111,.052,0,.007,n,arc)
    if(fine)socketHead(g,add(at,[-.111,0,0]),[-1,0,0],.024)
  }
  g.band(ebon,rim,-.098,.039,.05,0,.008,n,lateral)
  g.band(dry,rim,.023,.172,.043,0,.007,n,lateral)
  g.band(ox,rim,.141,.188,.054,0,.008,n,lateral)
  const crank=point(-.029,.844,.528)
  g.box(cabinet,add(crank,[0,.034,-.116]),[.33,.232,.303],.026)
  g.band(black,crank,-.051,.061,.131,0,.014,n,front)
  g.band(steel,crank,.042,.096,.104,0,.005,n,front)
  g.band(ebon,crank,.076,.123,.077,0,.005,n,front)
  const grip=add(crank,[.135,-.083,.156])
  g.beam(iron,add(crank,[0,0,.099]),grip,.068,.046,.004)
  g.band(black,grip,-.029,.122,.033,0,.005,n,front)
  g.band(dry,grip,.031,.164,.043,0,.006,n,front)
  if(!fine)return
  const hub=add(axis,[-.105,0,0])
  socketHead(g,hub,[-1,0,0],.043)
  socketHead(g,add(grip,[0,0,.164]),Z,.02)
  for(let j=0;j<9;j++){
    const t=j*.011
    g.band(black,rim,t+.032,t+.037,.046,.033,.001,14,lateral)
  }
  for(let j=0;j<22;j++){
    const a=-2.409+j*.086
    const r:V=[0,Math.cos(a),-Math.sin(a)]
    const q=add(axis,[-.073,0,0])
    g.pipe(j===11?ox:ink,add(q,mul(r,.233)),add(q,mul(r,j%4?.255:.273)),.0027,5)
  }
  const stop:V=point(-.019,.764,.422)
  g.box(lead,stop,[.598,.138,.138],.013)
  const bell=add(mask,[-.492,-.239,.129])
  const boot=add(mask,[-.531,.273,-.076])
  formedTube(g,black,[bell,add(bell,[-.094,-.023,.044]),add(boot,[-.057,.016,.183]),boot],
    .024,.063,14)
  for(const s of sides)socketHead(g,add(stop,[s*.197,0,.069]),Z,.013)
  // Heater slats sit on their own stepped rail over the glass, with
  // pilot LEDs visible only below the visor.
  for(let j=0;j<5;j++){
    const p=add(mask,[0,.373,-.124+.078*j])
    g.loft(j===1?lead:iron,[
      [-.441,.011,.021,.002],[.429,.011,.021,.002],
    ],add(p,[0,[.017,.034,.039,.023,.011][j],0]),lateral)
  }
  g.box(black,add(mask,[0,.286,.246]),[.548,.051,.06],.004)
  g.box(frost,add(mask,[0,.268,.256]),[.471,.029,.031],.003)
}

// Two thermal ribbon rolls live under the registration drum. The
// selector, counter and side radiator are reached from +X, where the
// returning feed loop will not pass in front of the viewing glass.
function process(b:Bench){
  const {g,fine}=b,n=fine?27:9
  const p:V=[.637,1.189,.192]
  const at=(x:number,y:number,z:number)=>add(p,[x,y,z])
  g.loft(shell,[
    [-.446,.236,.261,.043,-.057,.014],[-.148,.243,.242,.031],
    [.191,.189,.199,.024,.019,-.032],[.323,.163,.191,.022,.044,-.049],
  ],p,front)
  const latch=at(.032,.014,.321)
  milled(g,fin,latch,.277,.498,.104,.039,.009,fine?4:1)
  const button=add(latch,[.023,-.079,.067])
  vernier(b,button,.087,-1.92,alloy)
  g.box(ebon,add(latch,[0,.088,.069]),[.227,.133,.078],.008)
  g.box(glass,add(latch,[0,.091,.11]),[.186,.093,.028],.005)
  label(b,add(latch,[0,.091,.124]),'COPY',.038,frost)
  g.box(dim,add(latch,[0,.051,.122]),[.083,.009,.009])
  const pan=at(.02,-.247,-.031)
  g.box(ebon,pan,[.586,.119,.681],.013)
  g.box(iron,at(.053,-.456,-.072),[.448,.339,.509],.016)
  for(const s of sides){
    const spindle=at(.031,-.464,s*.139-.077)
    const ax:Axes=[X,Y,Z]
    g.band(black,spindle,.153,.224,.122,0,.008,n,ax)
    g.band(steel,spindle,.209,.273,.089,0,.007,n,ax)
    g.band(s===1?zinc:panel,spindle,.259,.291,.061,0,.008,6,ax)
    if(fine){
      socketHead(g,add(spindle,[.291,0,0]),X,.021)
      const hub=add(spindle,[.248,0,0])
      for(let i=0;i<8;i++){
        const t=tau*i/8
        const u:V=[0,Math.cos(t),Math.sin(t)]
        const v=add(hub,mul(u,.081))
        g.pipe(lead,v,add(v,[.026,0,0]),.008,7)
      }
    }
  }
  const profile:V=[.86,1.208,.135]
  g.box(steel,profile,[.136,.451,.429],.021)
  g.box(blackened,add(profile,[.063,0,0]),[.071,.397,.371],.018)
  for(let j=-3;j<=3;j++){
    g.box(j===-2?ox:lead,add(profile,[.094,.05*j,-.009]),[.071,.019,.312],.004)
  }
  const support:V=[.787,1.312,-.237]
  g.box(black,support,[.141,.283,.125],.013)
  gland(b,support,X,.039)
  const inlet=add(support,[.091,0,0])
  formedTube(g,cord,[inlet,[1.059,1.33,-.243],[1.083,.729,-.346],[.743,.734,-.152]],.037,.123,b.n)
  const terminal=at(.001,-.448,-.304)
  g.band(lead,terminal,-.143,.042,.091,0,.011,n,front)
  g.band(ebon,terminal,-.156,-.111,.077,0,.006,8,front)
  if(!fine)return
  for(const s of sides)for(const t of sides)socketHead(g,add(latch,[.103*s,.211*t,.052]),Z,.007)
  const a=at(.053,-.421,.179)
  g.box(carbon,a,[.294,.187,.044],.009)
  label(b,add(a,[0,0,.022]),'DYE',.064)
  weep(g,add(latch,[-.102,.22,.052]),[.005,-.382,0],Z,.021,47)
  scuff(g,add(latch,[.116,-.177,.052]),add(latch,[.118,.086,.052]),Z,.006,27)
  const lug=at(.31,-.12,-.264)
  g.box(blackened,lug,[.222,.096,.077],.014)
  g.beam(iron,add(lug,[-.093,0,0]),[.741,.944,-.136],.039,.061)
  socketHead(g,add(lug,[.111,0,0]),X,.022)
  g.box(ox,[.371,.775,.458],[.261,.124,.057],.012)
  label(b,[.371,.78,.4865],'400',.06)
}

function service(b:Bench){
  const {g,fine}=b,n=fine?21:8
  const anchor:V=[-.467,1.097,-.54]
  const at=(x:number,y:number,z:number)=>add(anchor,[x,y,z])
  g.box(blackened,anchor,[.561,.699,.296],.036)
  g.box(shell,at(.006,.021,-.167),[.508,.636,.185],.016)
  const port=at(-.036,.074,-.237)
  g.band(black,port,-.064,.037,.198,0,.011,n,front)
  g.band(steel,port,-.096,-.044,.176,0,.011,n,front)
  g.band(carbon,port,-.123,-.077,.132,0,.006,8,front)
  const line:V[]=[at(.044,.201,-.219),at(.186,.656,-.224),[.294,1.959,-.581],[.298,1.427,-.502]]
  formedTube(g,iron,line,.046,.137,n)
  for(let j=0;j<3;j++){
    const a=add(port,[.212,.014-.146*j,.006])
    g.band(j===2?ox:lead,a,-.061,.018,.046,0,.005,b.n,wall)
    g.band(black,a,-.038,.064,.031,0,.005,b.n,wall)
  }
  // Powered pivot and a split service link tie the viewer into the
  // bearing pedestal. Flat quadrant follows the angle of the support.
  const pivot:V=[-.668,1.196,-.159]
  const h:V=[-.934,1.452,.192]
  g.band(lead,pivot,-.124,.219,.133,0,.008,n,lateral)
  g.band(black,pivot,-.168,-.096,.116,0,.013,n,lateral)
  g.beam(iron,add(pivot,[-.079,0,.011]),h,.083,.059,.007)
  g.beam(ebon,add(pivot,[-.113,0,.018]),[-.591,.894,-.139],.113,.087)
  const battery:V=[.19,.467,-.727]
  g.box(lead,battery,[.616,.437,.257],.019)
  g.box(cabinet,add(battery,[.016,0,-.116]),[.563,.349,.097],.012)
  if(!fine)return
  socketHead(g,add(pivot,[-.168,0,0]),[-1,0,0],.043)
  socketHead(g,add(port,[0,0,-.123]),wall[0],.049)
  const heat:V=[-.041,.479,-.843]
  for(let j=0;j<8;j++){
    const p=add(heat,[.216,-.128+.035*j,-.052])
    g.box(j===3?slate:zinc,p,[.387,.022,.056],.004)
  }
  boltSet(g,add(battery,[.016,0,-.1645]),.498,.31,.012,wall)
  const tab=at(-.077,-.189,-.262)
  g.box(resin,tab,[.246,.081,.035],.007)
  for(let j=0;j<20;j++){
    const p=add(tab,[-.102+.01*j,0,-.017])
    g.box(j%5?black:dust,p,[j%3?.003:.007,.046,.003])
  }
  weld(g,at(-.217,-.269,-.2595),at(.185,-.269,-.2595),wall[0],.005)
  for(let i=0;i<16;i++){
    const t=tau*i/16
    const a=add(port,[.15*Math.cos(t),.15*Math.sin(t),-.096])
    socketHead(g,a,wall[0],.009)
  }
}
