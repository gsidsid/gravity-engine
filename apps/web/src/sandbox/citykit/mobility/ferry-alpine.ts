// Lock Seven. An ex-mill lighter with a welded clerestory over the seat
// row, a half-width standing well and a manual recovery capstan. Foot
// clearance under the gutter and the worker's aisle are measured separately.
import { type V,type Axes,X } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard,nose,pair,wire } from './coachwork.ts'
import { at,back,cast,charcoal,clock,dark,die,gun,ivory,mix,nickel,oxide,rect,
  rivet,screw,shade,side,steel,top } from './machining.ts'
import { bleed,fretting,rand } from './yardwear.ts'
import { stamp } from './waybill.ts'
import { bitt,fare,launchSeat,ring } from './dockside.ts'
import { capstan } from './haul.ts'
import { floatation } from './floatation.ts'

const hull=metal.enamel(0x3f514d),oil=metal.grit(0x483c34),yellow=metal.enamel(0xb08942)
const alloy=metal.satin(0x737672),deck=.5625
const pitch=Math.atan(.171)
const tilted:Axes=[[0,Math.cos(pitch),-Math.sin(pitch)],X,[0,-Math.sin(pitch),-Math.cos(pitch)]]

function bulwark(a:Yard,s:number) {
  const {g,fine,m,tube}=a
  const x=s*1.867,b=side(s),hullFace:V=[s*1.932,1.004,-.162]
  g.loft(hull,[[-1.484,.049,.343,.015,0,.916],[-1.246,.064,.362,.031,0,.903],
    [.897,.046,.315,.016,0,.852],[1.439,.052,.219,.02,0,.746]], [x,0,0],nose)
  g.beam(shade,[x,1.261,-1.438],[x,1.147,.911],.063,.152,fine?.01:0)
  g.beam(steel,[x,1.151,.884],[x,.961,1.453],.061,.122,fine?.006:0)
  g.pipe(nickel,[x,1.592,-1.367],[x,1.592,1.39],.031,fine?16:7)
  for(const z of [-1.326,-.586,.236,1.369]){
    const u=x-s*.038
    g.pipe(steel,[u,.722,z],[x,1.592,z],.032,fine?12:6)
    if(!fine)continue
    g.band(gun,[x,1.592,z],-.063,.065,.046,.029,.005,16,nose)
    g.box(cast,[x+s*.041,.871,z],[.069,.502,.097],.007)
    for(const y of [.68,.921])screw(a,[x+s*.0755,y,z],b,.023)
  }
  tube(steel,[[x,1.592,1.258],[x,1.592,1.407],[.711*s,1.592,1.407],
    [.693*s,1.388,1.407],[.693*s,.584,1.407]],.034,.088)
  g.box(gun,[s*1.234,.794,1.432],[1.151,.486,.083],fine?.009:0)
  g.pipe(nickel,[s*.694,1.045,1.435],[x,1.045,1.435],.037,fine?16:7)
  g.pipe(cast,[s*1.245,.601,1.44],[s*1.245,1.592,1.41],.033,fine?14:6)
  if(!fine)return
  die(a,steel,hullFace,b,rect(.657,.176),.052,.012,3)
  stamp(a,hullFace,b,s>0?'MILL 7':'CUT 17',.073,gun)
  for(const d of pair) {
    rivet(a,at(hullFace,b,d*.297,.04),b,.014)
    bleed(a,at(hullFace,b,d*.297,.038),b,.105,.031,37+d)
  }
  fretting(a,at(hullFace,b,0,-.071),b,.555,.012,13,159)
  // Retired rubber wheel used as a fender. The two suspension tails
  // enter the bonded pocket above its centre, over a horizontal shackle.
  const f:V=[s*2.017,.728,-.686]
  g.turn(charcoal,f,[[-.089,.158],[-.086,.207],[-.064,.247],[-.041,.255],
    [.048,.255],[.07,.246],[.087,.209],[.087,.163],[.072,.149],
    [.058,.146],[-.063,.146],[-.089,.158]],38,b)
  g.turn(shade,f,[[.085,.178],[.091,.181],[.091,.199],[.084,.205]],38,b)
  for(let i=0;i<22;i++){
    const q=clock(b,i*Math.PI/11)
    g.box(dark,at(f,q,.254,0),[.115,.008,.017],.001,q)
  }
  for(const d of pair){
    const q=at(f,b,d*.091,.194,.016)
    tube(wire,[q,at(f,b,d*.094,.351,.032),at(f,b,d*.114,.623,-.063),
      at(f,b,d*.114,.612,-.194),at(f,b,d*.139,.493,-.236)],.017,.047)
  }
  // Drain troughs and welded-on doubler where a former opening was cut.
  const doubler:V=[s*1.937,.781,.55]
  die(a,oil,doubler,b,rect(.398,.246),.049,.004,2)
  for(const d of pair)for(const k of pair)rivet(a,at(doubler,b,.179*k,.107*d),b,.01)
  bleed(a,at(doubler,b,.164,.083),b,.168,.045,242)
  fretting(a,at(doubler,b,0,-.103),b,.312,.012,14,817)
  for(const z of [-1.146,.988,1.192]){
    const p:V=[s*1.934,.669,z]
    g.turn(cast,p,[[-.072,.035],[.018,.035],[.038,.031],[.038,.024],[0,.021],[0,0]],14,b)
  }
  g.box(m.trim,[s*.709,1.213,1.407],[.073,.082,.094],.008)
  screw(a,[s*.709,1.213,1.454],nose,.017)
  g.box(cast,[s*1.248,.667,1.497],[.556,.079,.058],.005)
  for(let j=0;j<5;j++) {
    const x=s*(1.017+.119*j)
    g.box(j===4?m.accent:shade,[x,.668,1.527],[.078,.052,.007],0,clock(nose,.13))
  }
}

function truss(a:Yard,s:number) {
  const {g,m,fine}=a,x=1.8*s,b=side(s)
  const rear:V=[x,1.093,-1.331],ear:V=[x,2.766,-1.142]
  const toe:V=[x,1.043,-.427],knee:V=[x,2.193,-.876],head:V=[x,3.064,.417]
  g.beam(hull,rear,ear,.162,.129,fine?.009:0)
  g.beam(steel,toe,knee,.111,.117,fine?.007:0)
  g.beam(hull,knee,head,.116,.133,fine?.009:0)
  g.beam(cast,[x,2.733,-1.496],head,.084,.182,fine?.008:0)
  g.pipe(steel,[x,1.924,-1.283],[x,2.859,-.23],.039,fine?16:6)
  // Gussets at the real reaction points preserve the division between the
  // folded structure and the light sheets of the cantilever.
  if(!fine)return
  for(const p of [ear,knee,head]) {
    const plate=at(p,b,0,0,.107)
    die(a,gun,plate,b,[[-.14,-.064],[-.067,-.114],[.076,-.117],[.133,.068],[.043,.1],[-.133,.082]],.073,.011,2)
    for(const d of pair)for(const k of pair)screw(a,at(plate,b,k*.053,d*.061),b,.023)
  }
  g.beam(steel,[s*1.861,1.586,-.637],[s*1.871,2.258,-.859],.016,.035,.003)
  a.tube(dark,[[x,1.459,-1.327],[x,2.174,-1.218],[x,2.337,-1.103],
    [x,2.841,-.31],[x,3.031,.25]],.017,.069)
  g.pipe(m.frame,[x,2.145,-1.162],[x,2.221,-1.066],.051,14)
  g.pipe(oxide,[x,2.202,-1.094],[x,2.228,-1.053],.052,14)
}

function eaves(a:Yard) {
  const {g,m,fine,tube}=a
  for(const s of pair)truss(a,s)
  const p:V=[0,2.946,-.512]
  g.box(gun,p,[.082,3.946,2.143],fine?.017:0,tilted)
  for(const d of pair){
    const z=d<0?-1.528:.479,y=d<0?2.772:3.119
    g.beam(d<0?hull:cast,[-2.009,y,z],[2.009,y,z],.097,.154,fine?.007:0)
  }
  g.beam(dark,[-1.832,2.736,-1.435],[1.832,2.736,-1.435],.119,.196,fine?.006:0)
  g.pipe(m.glow,[-1.142,2.833,-.627],[1.142,2.833,-.627],.022,fine?14:6)
  g.box(steel,[0,2.869,-.634],[2.496,.059,.189],fine?.009:0)
  for(const s of pair)g.pipe(steel,[s*1.777,2.667,-1.417],[s*1.777,1.105,-1.348],.051,fine?14:6)
  if(!fine)return
  const roll=rand(2871)
  for(let i=0;i<11;i++) {
    const u=(i-5)*.354,v=at(p,tilted,u,0,.045)
    const stock=i===1?oil:mix(hull,shade,roll()*.37)
    g.box(stock,v,[.029,.337,2.091],.005,tilted)
    g.box(i%4?steel:alloy,at(v,tilted,.172,0,.01),[.043,.036,2.021],.004,tilted)
    for(const s of pair) {
      const pos=at(v,tilted,.174,s*.858,.0315)
      rivet(a,pos,tilted,.012)
      fretting(a,at(v,tilted,-.049,s*.733,.0145),tilted,.127,.009,5,i+s*16)
    }
  }
  // Run-off is collected behind the standing well. Only the port side has
  // a downpipe. The other end is blanked with a flanged inspection plug.
  g.pipe(steel,[-2.053,2.703,-1.582],[2.054,2.703,-1.582],.078,20)
  for(let i=0;i<8;i++)g.band(cast,[-1.903+i*.541,2.703,-1.582],-.023,.023,.087,.067,.004,14)
  tube(cast,[[-1.917,2.714,-1.577],[-1.917,2.536,-1.607],[-1.812,2.369,-1.617],
    [-1.812,.787,-1.622],[-1.461,.586,-1.568]],.048,.101)
  for(let j=0;j<4;j++)g.band(j===2?m.trim:steel,[-1.812,.92+j*.396,-1.622],-.024,.028,.061,.038,.002,16,top)
  for(const x of [-1.144,1.144]) {
    g.box(m.frame,[x,2.833,-.625],[.094,.086,.151],.009)
    g.beam(nickel,[x,2.851,-.551],[x,2.981,-.49],.032,.041,.004)
  }
}
// One high, fixed destination drum and two hinged mechanical shutters.
// The lamp is a narrow service signal set behind the folding drip edge.
function signalBox(a:Yard) {
  const {g,m,fine,tube}=a
  const p:V=[.926,2.801,.571]
  g.box(gun,[.926,2.805,.438],[1.554,.318,.216],fine?.019:0)
  g.box(dark,p,[1.448,.229,.094],fine?.009:0)
  for(const x of [.282,1.529]) {
    g.box(steel,[x,3.009,.457],[.123,.259,.213],fine?.011:0)
    g.box(cast,[x,2.802,.618],[.047,.206,.028],fine?.006:0)
  }
  g.box(yellow,[.311,2.801,.615],[.158,.188,.042],fine?.007:0)
  if(fine) {
    stamp(a,[.311,2.803,.636],nose,'7',.116,gun)
    stamp(a,[.94,2.82,.618],nose,'CROSSCUT',.114,m.glow)
    g.box(nickel,[.947,2.728,.618],[.916,.009,.005])
    tube(wire,[[.764,2.811,.384],[.404,2.674,.318],[.131,2.753,.279],
      [-.118,2.909,.222],[-.163,3.056,.348]],.011,.074)
    bleed(a,[1.57,2.93,.546],nose,.127,.047,19)
  } else g.box(m.glow,[.943,2.817,.62],[.912,.064,.018])
  g.box(hull,[.924,2.934,.575],[1.568,.054,.233],fine?.006:0)
  g.box(steel,[.918,2.673,.563],[1.563,.037,.196],fine?.006:0)
}

export function ferryAlpine(a:Yard) {
  const {g,m,fine,tube}=a
  floatation(a)
  for(const s of pair)bulwark(a,s)
  g.box(hull,[0,.964,-1.424],[3.784,.814,.123],fine?.019:0)
  g.pipe(steel,[-1.883,1.588,-1.385],[1.884,1.588,-1.385],.034,fine?15:7)
  for(const x of [-1.597,-.795,.112,.937,1.54]){
    g.beam(gun,[x,1.054,-1.417],[x,1.605,-1.385],.064,.061,fine?.007:0)
  }
  for(const x of [-1.384,-.697,.007])launchSeat(a,[x,deck,-1.034])
  fare(a,[1.18,deck,.854],1.023,'BOARD','07')
  bitt(a,[-1.661,deck,.617])
  capstan(a,[1.45,deck,-.915])
  ring(a,[-1.229,1.228,1.588],nose)
  tube(gun,[[-1.244,1.317,1.388],[-1.231,1.612,1.384],
    [-1.231,1.629,1.577],[-1.231,1.546,1.606]],.022,.044)
  eaves(a)
  if(fine)workGear(a)
  signalBox(a)
  if(fine) {
    const sidecar:V=[.811,1.027,-1.502]
    die(a,steel,sidecar,back,rect(1.176,.391),.063,.017)
    stamp(a,sidecar,back,'CUT 17',.136,gun)
    for(const s of pair) {
      screw(a,at(sidecar,back,s*.54,.141),back,.021)
      bleed(a,at(sidecar,back,s*.54,.123),back,.207,.055,43+s)
      const c:V=[s*.717,1.39,1.456]
      g.box(dark,c,[.093,.197,.103],.008)
      g.box(s<0?m.signal:m.glow,at(c,nose,0,0,.05),[.044,.121,.013],.003)
    }
    g.box(gun,[.852,.841,-1.222],[.553,.561,.458],.017)
    die(a,ironSkin,[.851,.904,-.982],nose,rect(.494,.349),.045,.011)
    stamp(a,[.8,.94,-.982],nose,'LINE',.039,ivory)
    g.box(oxide,[.999,.906,-.977],[.051,.088,.016],.004)
    g.pipe(dark,[1.228,.81,-1.147],[1.036,.935,-1.184],.037,14)
    for(const s of pair) {
      g.box(m.frame,[1.321,1.399+s*.087,-1.317],[.568,.071,.109],.007)
    }
    g.beam(steel,[.595,1.397,-1.422],[1.523,1.391,-1.376],.049,.043,.004)
    // Hand-operated stop pull. It can be reached from the seat row.
    tube(yellow,[[-1.599,1.567,-1.172],[-1.594,2.598,-1.091],
      [-1.493,2.713,-1.211],[-1.317,2.788,-1.211]],.016,.062)
    g.band(cast,[-1.598,1.652,-1.176],-.052,.063,.025,.013,.004,14,top)
    g.band(oxide,[-1.599,1.502,-1.173],-.018,.018,.083,.061,.005,20,nose)
    g.pipe(cast,[-1.6,1.582,-1.179],[-1.591,1.582,-1.42],.021,12)
  }
  a.w.lamp([.014,2.778,-.6],0xeed3a1,1.32,-.14)
}
const ironSkin=metal.satin(0x5b574d)
// Rusted tool lockers, a coiled hawser waiting on the bitt and the two
// sliding gate pockets. The hand line stays outside the boarding width.
function workGear(a:Yard) {
  const {g,m,tube}=a
  const rope=metal.cord(0x807053), pocket=metal.carbon(0x333435)
  const p:V=[-1.247,.578,.432]
  const points:V[]=[]
  for(let i=0;i<=170;i++){
    const t=i*Math.PI/14,r=.259-.0011*i
    points.push([p[0]+r*Math.sin(t),p[1]+.005*i/170,p[2]+r*Math.cos(t)])
  }
  tube(rope,points,.0156,.026)
  tube(rope,[points[0],[-1.48,.611,.752],[-1.745,.697,.694],
    [-1.779,.699,.578],[-1.609,.698,.548],[-1.46,.625,.671],
    [-1.121,.617,.614],[-1.155,.602,.478],points.at(-1)!],.015,.061)
  for(const s of pair) {
    const x=1.257*s
    const c:V=[x,.911,1.491]
    die(a,pocket,c,nose,rect(1.014,.198),.041,.011,2)
    for(let j=-4;j<=4;j++){
      const f=at(c,nose,j*.104,0)
      if(s<0||j===-4||j===4) {
        g.box(steel,f,[.066,.141,.018],.004)
        g.box(shade,at(f,nose,0,.011,.009),[.039,.082,.006],.001)
        screw(a,at(f,nose,0,-.052,.009),nose,.011)
      }
    }
    for(const d of pair){
      const u=x+.476*d
      g.pipe(cast,[u,.601,1.513],[u,1.087,1.513],.021,12)
      g.band(steel,[u,.974,1.513],-.016,.022,.03,.016,.004,14,top)
      bleed(a,at(c,nose,.462*d,.066),nose,.148,.026,68)
      fretting(a,at(c,nose,.22*d,.083),nose,.294,.007,11,34+d)
    }
    g.box(steel,[x,1.067,1.455],[1.063,.031,.112],.007)
    // Flood drain, folded lining and inner stiffener at the stern.
    g.box(pocket,[1.806*s,.76,-.277],[.089,.236,.417],.009)
    for(let i=0;i<5;i++)g.box(m.trim,[s*1.761,.677+i*.041,-.303],[.015,.019,.286],.002)
    g.box(oxide,[s*.771,1.196,1.433],[.051,.122,.066],.004)
    g.pipe(steel,[s*.708,1.228,1.453],[s*.825,1.228,1.453],.016,10)
    const b=side(s),k:V=[s*1.973,.778,-1.097]
    die(a,gun,k,b,rect(.276,.145),.071,.008,2)
    for(let j=0;j<8;j++) {
      const q=at(k,b,(j-3.5)*.03,.004)
      g.box(j%3?cast:oil,q,[.021,.012,.106],0,b)
    }
  }
  stamp(a,[1.27,.923,1.491],nose,'CLEAR',.071,ivory)
  g.box(yellow,[1.283,.853,1.491],[.515,.012,.004])
  g.box(alloy,[.816,1.205,-1.167],[.415,.38,.28],.016)
  die(a,gun,[.808,1.231,-1.012],nose,rect(.363,.233),.048,.009,3)
  for(const x of [.715,.892]){
    g.pipe(charcoal,[x,1.247,-1.052],[x,1.247,-.988],.067,24)
    g.pipe(steel,[x,1.247,-.993],[x,1.247,-.976],.058,20)
    g.pipe(dark,[x,1.247,-.98],[x,1.247,-.968],.048,18)
    g.beam(m.glow,[x-.019,1.238,-.968],[x+.03,1.266,-.968],.006,.003)
    tube(wire,[[x,1.376,-1.143],[x,1.516,-1.154],[x+.13,1.539,-1.242],[x+.149,1.405,-1.311]],.014,.042)
  }
  stamp(a,[.808,1.149,-1.012],nose,'WINCH 3',.031,ivory)
  for(let j=0;j<7;j++)g.box(j===4?m.accent:steel,[.646+j*.041,1.014,-.978],[.017,.051,.014],.002)
  // Tie the overhead destination unit into the starboard truss. A few
  // loops hang low at the connections where it folds down for servicing.
  tube(dark,[[1.643,2.886,.422],[1.752,2.685,.344],[1.823,2.632,.173],
    [1.809,2.716,-.119],[1.792,2.533,-.386],[1.813,1.988,-.763],[1.815,1.122,-.546]],.019,.081)
  g.pipe(alloy,[1.819,2.592,-.279],[1.819,2.655,-.16],.029,16)
}
