// Firn, the municipal ice courier. Both runners float on equal-length
// trailing links. The insulated hub and close-coupled snow shell take the
// place of exposed cells, fork and mudguards on the fair-weather machines.
import { type Axes,type Coating,type V, X,Y,Z,tau } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard, nose,pair } from './coachwork.ts'
import {
  at, burnish, cast, charcoal, clock, dark, die, gun, ivory, mix, nickel, oxide,
  ram, rect, rivet, screw, shade, shell, side, steel, top, type XY,
} from './machining.ts'
import { bleed,fretting } from './yardwear.ts'
import { sector } from './sectors.ts'

const snow=metal.ceramic(0x858983), lacquer=metal.enamel(0x39494a)
const carbon=metal.carbon(0x25282b), felt=metal.grit(0x2c3432)
const iceglass=metal.glass(0x1a2428)
const axis:Axes=[X,Y,Z], spindle:V=[0,.361,-.048]

// A cambered blade co-laminated around a sprung leaf. Narrow steel edges
// bite below the waxed base in two strips, leaving a channel between them.
function runner(a:Yard,s:number) {
  const {g,m,fine}=a,x=.292*s,base:V=[x,0,0]
  const edge=mix(steel,burnish,.36)
  const path:[number,number,number,number][]=[
    [-.416,.026,.041,.008],[-.401,.047,.031,.011],[-.33,.065,.017,.013],
    [-.246,.067,.015,.012],[.14,.057,.015,.012],[.239,.061,.021,.013],
    [.31,.068,.04,.015],[.374,.072,.072,.015],
    [.419,.061,.115,.013],[.448,.042,.159,.012],[.451,.027,.172,.008],
  ]
  g.loft(carbon,path.map(([z,w,y,t])=>[z,w,t,Math.min(t*.81,.008),0,y]),base,nose)
  g.loft(lacquer,path.map(([z,w,y,t])=>[z-.0017,w*.9,t*.45,t*.29,0,y+t*.98]),base,nose)
  for(const d of pair) {
    g.loft(edge,path.slice(0,9).map(([z,w,y])=>[z+.001,.0055,.0053,.0023,d*w*.766,y-.0097]),base,nose)
    if(!fine)continue
    g.loft(d<0?m.accent:nickel,path.slice(1,-1).map(([z,w,y,t])=>[
      z+.0004,.008,.0025,.001,d*w*.695,y+t*1.446,
    ]),base,nose)
  }
  // The toe bow doubles as the extraction handle and is fastened into
  // reinforced bosses on the third of the blade which clears the snow.
  a.tube(fine?m.accent:ivory,[[x,.067,.321],[x,.155,.329],[x,.204,.381],[x,.162,.439]],.011,.023)
  for(const [z,y] of [[.315,.066],[.44,.16]]) {
    g.pipe(cast,[x-.038,y,z],[x+.038,y,z],.016,fine?14:6)
    if(fine)for(const d of pair)screw(a,[x+d*.038,y,z],side(d),.015)
  }
  for(const z of [-.201,.078]) {
    const p:V=[x,.063,z]
    g.loft(gun,[[z-.068,.038,.012,.004,0,.04],[z-.022,.043,.031,.009,0,.056],
      [z+.017,.037,.033,.011,0,.057],[z+.063,.031,.011,.004,0,.042]],base,nose)
    g.pipe(nickel,[x-.059,p[1],z],[x+.059,p[1],z],.018,fine?16:8)
    for(const d of pair) {
      const foot:V=[x+.046*d,.064,z], arm:V=[x+.034*d-s*.037,.219,z-.086]
      g.beam(lacquer,foot,arm,.032,.019,fine?.004:0)
      if(fine) {
        const b=side(d)
        g.band(steel,p,.043,.057,.022,.016,.002,16,b)
        screw(a,[x+d*.059,.063,z],b,.019)
        g.pipe(steel,[arm[0]-.032,.219,arm[2]],[arm[0]+.032,.219,arm[2]],.019,16)
        g.pipe(nickel,[foot[0],.069,z-.051],[foot[0],.069,z+.043],.0047,8)
        g.beam(burnish,[foot[0],.026,z-.043],[foot[0],.068,z-.041],.012,.009,.002)
      }
    }
    g.beam(carbon,[s*.157,.328,z-.037],[x-s*.022,.219,z-.086],.053,.061,fine?.011:0)
  }
  const k:V=[x,.08,-.203],pivot:V=[s*.22,.274,-.089]
  if(fine)ram(a,pivot,k,.022,cast,6)
  else g.pipe(cast,pivot,k,.02,6)
  // Ratcheted heel cup and four serrated cross tubes hold a thick snow boot.
  const pos:V=[x-s*.007,.223,-.067]
  const path2:XY[]=[[-.079,-.201],[-.053,-.235],[.048,-.235],[.073,-.201],[.076,.176],
    [.048,.207],[-.045,.207],[-.081,.165]]
  if(fine)die(a,carbon,pos,top,path2,.041,.018,3)
  else g.box(carbon,[pos[0],.202,pos[2]],[.148,.041,.437],.008)
  g.loft(lacquer,[[-.292,.058,.023,.009,0,.233],[-.286,.064,.045,.012,0,.254],
    [-.265,.063,.043,.012,0,.253],[-.235,.057,.012,.007,0,.222]],base,nose)
  for(let j=0;j<(fine?7:3);j++){
    const z=-.218+j*(fine?.054:.154)
    g.box(fine?steel:charcoal,[pos[0],.225,z],[.132,.011,.027],fine?.003:0)
    if(fine)for(let i=-3;i<=3;i++)
      g.box((i+j)%4===0?burnish:charcoal,[pos[0]+i*.017,.232,z],[.01,.006,.017],.001)
  }
  if(fine) {
    const v:V=[x,.258,.098]
    a.tube(m.accent,[[x-.06,.222,.079],[x-.065,.295,.098],[x+.051,.295,.098],[x+.054,.222,.079]],.009,.023)
    g.pipe(carbon,[v[0]-.038,.295,.098],[v[0]+.032,.295,.098],.013,12)
    for(const d of pair)rivet(a,[pos[0]+.044*d,.266,-.29],[[0,0,-1],[-1,0,0],Y],.006)
  }
}

// Ceramic shoulders guide blown snow over the thermal envelope. The
// orange line follows a heated joint, interrupted at six latching ears.
function shroud(a:Yard) {
  const {m,g,fine}=a
  const arc=(paint:Coating,profile:XY[],lo:number,hi:number,n=40)=>
    sector(a,paint,spindle,axis,profile,lo,hi,n)
  arc(carbon,[[-.126,.388],[-.116,.4],[.116,.4],[.126,.388],[.119,.376],[-.119,.376]],-1.93,1.69)
  arc(snow,[[-.149,.394],[-.128,.425],[.122,.425],[.145,.394]],-1.82,1.51)
  for(const s of pair) {
    const wedge=(paint:Coating,profile:XY[],lo:number,hi:number,n=40)=>
      arc(paint,profile.map(([x,r])=>[s*x,r]),lo,hi,n)
    wedge(lacquer,[[.108,.262],[.115,.397],[.137,.411],[.202,.362],[.209,.217],[.183,.142],[.124,.151]],-2.19,1.995,48)
    wedge(snow,[[.119,.33],[.122,.425],[.153,.429],[.192,.413],
      [.216,.38],[.223,.289],[.194,.264],[.128,.268]],-1.62,1.743,52)
    const b=side(s)
    const motor:V=[.21*s,.361,-.048]
    g.turn(carbon,motor,[[-.128,0],[-.128,.068],[-.083,.088],[-.071,.155],
      [-.033,.177],[-.009,.181],[.008,.169],[.009,0]],fine?44:12,b)
    g.turn(lacquer,motor,[[-.017,.142],[.014,.154],[.026,.142],[.035,.104],[.038,0]],fine?48:12,b)
    g.turn(nickel,motor,[[.02,.073],[.035,.076],[.041,.067],[.041,.053],[.031,.053]],fine?36:10,b)
    if(!fine)continue
    wedge(charcoal,[[.185,.274],[.223,.294],[.224,.27],[.21,.254]],-1.583,1.668,44)
    wedge(m.accent,[[.219,.277],[.227,.278],[.227,.285],[.218,.287]],-1.56,1.644,44)
    wedge(m.inlay,[[.206,.32],[.225,.314],[.222,.351],[.209,.356]],-.82,.006,15)
    wedge(steel,[[.183,.409],[.191,.416],[.199,.411],[.195,.394]],-1.609,1.715,40)
    for(let i=0;i<6;i++){
      const theta=-1.385+i*.571
      const n=clock(axis,theta)
      const p=at(spindle,n,.283,0,s*.232)
      const c:Axes=[b[0],n[1],n[2].map(v=>s*v) as V]
      die(a,cast,p,c,rect(.079,.033),.019,.009,2)
      screw(a,at(p,c,.026,0),c,.014)
      die(a,steel,at(p,c,-.011,0,.003),c,rect(.043,.018),.005,.004,2)
    }
    g.turn(steel,motor,[[-.01,.167],[.012,.168],[.015,.163],[.011,.157],[.002,.155]],42,b)
    g.band(gun,motor,.032,.042,.05,0,.005,24,b)
    g.band(burnish,motor,.039,.046,.028,.011,.002,12,b)
    g.band(m.signal,motor,.038,.045,.012,0,.001,8,b)
    for(let j=0;j<14;j++){
      const q=clock(b,tau*j/14)
      const pin=at(motor,q,.16,0,.014)
      if(j%2)rivet(a,pin,q,.006,m.trim)
      else screw(a,pin,q,.012)
      // The fan blades are curved returns. Leave a break for draining ice.
      const t=tau*j/14,k=.217
      sector(a,carbon,motor,b,[[.02,.085],[.042,.09],[.041,.122],[.017,.139]],t,t+k,4)
      sector(a,burnish,motor,b,[[.035,.09],[.043,.093],[.042,.099],[.033,.101]],t+.005,t+k-.01,3)
    }
    for(let j=0;j<5;j++) {
      const theta=-.76+j*.166
      const q=clock(axis,theta),p=at(spindle,q,.333,0,s*.225)
      const c:Axes=[b[0],q[1],q[2].map(v=>s*v) as V]
      g.box(j<1?m.glow:charcoal,p,[.003,.024,.009],0,c)
    }
  }
}
export function firn(a:Yard) {
  shroud(a)
  for(const s of pair){runner(a,s);patch(a,s)}
  fairing(a)
  steering(a)
  seatAndTail(a)
  if(a.fine)deicer(a)
}
// Compound nacelle with the wind deflector running forward of the gloves.
// The trailing visor and the main cowl overlap below the wiper seal.
function fairing(a:Yard) {
  const {g,m,fine}=a, n=fine?32:10, o:V=[0,0,0]
  shell(a,snow,o,top,[
    [.478,.098,.027,0,-.354,.72],[.518,.137,.054,0,-.353,.71],
    [.602,.177,.089,0,-.342,.66],[.686,.171,.121,0,-.319,.61],
    [.823,.13,.112,0,-.313,.72],[.936,.155,.125,0,-.296,.65],
    [.986,.209,.128,0,-.282,.67],[1.015,.216,.112,0,-.279,.68],
    [1.035,.17,.091,0,-.274,.74],[1.041,.086,.052,0,-.274,.84],
  ],n)
  shell(a,carbon,o,top,[[.973,.207,.102,0,-.277,.67],[.992,.216,.127,0,-.284,.63],
    [1.012,.22,.122,0,-.284,.65],[1.022,.187,.091,0,-.281,.61]],n)
  shell(a,iceglass,o,top,[
    [.999,.209,.06,0,-.331,.21],[1.035,.224,.074,0,-.324,.24],
    [1.064,.215,.072,0,-.317,.26],[1.123,.194,.048,0,-.296,.28],
    [1.143,.173,.042,0,-.289,.29],[1.146,.156,.036,0,-.291,.28],
  ],n)
  brushBar(a)
  if(fine) {
    for(const s of pair){
      const metal:V=[s*.116,.718,.361]
      a.tube(steel,[metal,[s*.123,.72,.425],[s*.101,.82,.415],
        [s*.119,.916,.387],[s*.167,.961,.307]],.008,.026)
      a.tube(m.accent,[[s*.133,.716,.394],[s*.084,.792,.419],[s*.074,.89,.404],
        [s*.125,.959,.373],[s*.197,.984,.305]],.005,.042)
      // Stays are taken into the shell above the axle, not into the bars.
      a.tube(lacquer,[[s*.167,.541,.211],[s*.197,.651,.232],
        [s*.154,.739,.282],[s*.154,.741,.345]],.023,.048)
      const q:V=[s*.175,.661,.327]
      g.pipe(steel,[s*.152,.661,.327],q,.033,16)
      g.band(carbon,q,-.001,.012,.029,0,.0018,18,side(s))
      screw(a,at(q,side(s),0,0,.012),side(s),.028)
      for(let j=0;j<5;j++) {
        const z=.294+.015*j
        g.beam(charcoal,[s*(.12-(j-2)*.002),.78,z],[s*.134,.82,z+.011],.012,.008,.002)
      }
    }
    // Wiper rail with an exposed drive at the port end.
    a.tube(steel,[[-.18,1.084,.333],[-.132,1.098,.362],[0,1.114,.362],
      [.132,1.098,.362],[.18,1.084,.333]],.0055,.046)
    a.tube(charcoal,[[-.217,1.036,.278],[-.23,1.036,.368],[-.147,1.033,.406],
      [0,1.033,.42],[.147,1.033,.406],[.23,1.036,.368],[.217,1.036,.278]],.006,.053)
    const dashboard:Axes=[[0,.6,-.8],[-1,0,0],[0,.8,.6]]
    const c:V=[0,1.054,.186]
    die(a,lacquer,c,dashboard,rect(.228,.114),.102,.037,5)
    die(a,shade,at(c,dashboard,0,0,.006),dashboard,rect(.2,.094),.023,.027,4)
    for(let j=0;j<5;j++){
      const o=clock(dashboard,-.57+.29*j)
      g.box(j<4?m.signal:steel,at(c,o,0,.035,.007),[.005,.006,.01],0,o)
    }
    g.turn(nickel,c,[[.003,.027],[.009,.026],[.014,.022],[.012,.015]],20,dashboard)
    g.turn(m.glass,c,[[.006,.021],[.014,.019],[.015,0]],18,dashboard)
    const pointer=clock(dashboard,.627)
    g.box(m.glow,at(c,pointer,0,.005,.0155),[.002,.0025,.017],0,pointer)
    for(const s of pair) {
      g.turn(m.accent,at(c,dashboard,s*.074,0),[[.004,.019],[.014,.018],[.018,.014],[.018,0]],16,dashboard)
      g.box(steel,at(c,dashboard,s*.074,0,.019),[.004,.003,.02],0,dashboard)
    }
  }
  a.w.lamp([-.068,.665,.488],0xb1dded,.35,-.33)
}

function steering(a:Yard) {
  const {g,m,fine,tube}=a
  for(const s of pair) {
    const b=side(s),p:V=[s*.176,1.001,.211]
    // Open on the seat side, the ceramic wind guards sweep behind the grip
    // at the outside ends. An actual gap is left behind the covering shell.
    const cap:V=[s*.152,1.009,.284]
    shell(a,lacquer,cap,b,[
      [-.009,.058,.034,0,0,.56],[.033,.054,.067,0,.005,.69],
      [.104,.048,.071,-s*.009,.008,.73],[.174,.046,.066,0,.009,.65],
      [.19,.042,.054,s*.032,.008,.76],[.208,.051,.048,s*.064,.004,.75],
      [.214,.039,.031,s*.071,.002,.82],
    ],fine?26:9)
    g.pipe(steel,[s*.103,1.001,.211],[s*.35,1.001,.211],.016,fine?16:6)
    g.turn(charcoal,p,[[.026,.013],[.027,.028],[.037,.03],[.047,.025],[.158,.027],[.167,.031],[.175,.023],[.175,0]],fine?20:7,b)
    if(fine){
      for(let j=0;j<6;j++) {
        g.turn(felt,p,[[.05+.018*j,.024],[.051+.018*j,.027],[.062+.018*j,.027],[.063+.018*j,.024]],14,b)
      }
      g.band(m.accent,p,.026,.033,.031,.025,.001,16,b)
      tube(steel,[[s*.193,.991,.202],[s*.201,.97,.234],[s*.312,.968,.232]],.006,.012)
      g.pipe(nickel,[s*.294,.968,.232],[s*.321,.968,.232],.008,9,.006)
      tube(charcoal,[[s*.126,.971,.187],[s*.156,.95,.282],[s*.264,.955,.306],[s*.334,.966,.267],
        [s*.365,.968,.201],[s*.361,1.031,.184]],.007,.033)
      g.pipe(steel,[s*.348,1.001,.207],[s*.37,1.001,.207],.018,14)
      screw(a,[s*.371,1.001,.207],b,.017)
      g.beam(m.accent,[s*.2,1.006,.332],[s*.337,1.016,.311],.013,.012,.003)
      for(let j=0;j<4;j++){
        const p:V=[(.214+.023*j)*s,1.026,.341-j*.0035]
        g.box(steel,p,[.014,.006,.028],.0011)
      }
    }
  }
}
function seatAndTail(a:Yard) {
  const {g,m,fine}=a, n=fine?32:10,p:V=[0,0,0]
  // Lift the rear bolster out of the heated bucket in a rising sweep.
  // Each change of section has its own bias to preserve a clear mounting
  // step between the pommel and the dashboard.
  shell(a,carbon,p,nose,[
    [-.39,.136,.033,0,.689,.73],[-.365,.169,.073,0,.709,.65],
    [-.277,.187,.078,0,.767,.64],[-.15,.186,.069,0,.81,.64],
    [.03,.136,.045,0,.809,.72],[.122,.076,.028,0,.79,.75],[.133,.048,.019,0,.786],
  ],n)
  shell(a,lacquer,p,nose,[
    [-.378,.152,.042,0,.747,.7],[-.334,.191,.071,0,.799,.7],
    [-.274,.193,.069,0,.816,.63],[-.159,.172,.043,0,.838,.72],
    [.032,.141,.032,0,.827,.67],[.118,.097,.022,0,.813,.76],
    [.146,.039,.014,0,.811],
  ],n)
  shell(a,felt,p,nose,[
    [-.354,.1,.023,0,.898,.8],[-.331,.169,.052,0,.899,.62],
    [-.278,.189,.05,0,.888,.56],[-.239,.183,.044,0,.878,.65],
    [-.176,.151,.041,0,.865,.67],[-.068,.125,.036,0,.864,.76],
    [.027,.106,.038,0,.869,.71],[.091,.069,.038,0,.876,.76],
    [.128,.046,.029,0,.874,.81],[.144,.021,.009,0,.871],
  ],n)
  const rear:Axes=[[0,0,-1],[-1,0,0],Y]
  const o:V=[0,.63,-.377]
  g.loft(carbon,[[-.391,.114,.037,.028,0,.63],[-.368,.137,.055,.033,0,.64],
    [-.327,.144,.028,.021,0,.676]],p,nose)
  g.box(metal.optic(0xfa613e),[0,.634,-.391],[.202,.021,.012],.005)
  if(!fine)return
  // Retain a continuous tail-lamp datum even when service cases are fitted.
  die(a,snow,at(o,rear,0,.041,.0142),rear,rect(.183,.024),.019,.009,4)
  for(let j=-5;j<=5;j++){
    g.box(oxide,[j*.018,.618,-.392],[.01,.004,.006],.0006)
  }
  for(const s of pair) {
    const x=s*.188
    a.tube(charcoal,[[s*.113,.876,-.348],[x,.867,-.278],[s*.159,.854,-.185],
      [s*.127,.852,-.083],[s*.109,.857,.024],[s*.073,.86,.09],[s*.034,.868,.125]],.0045,.037)
    a.tube(nickel,[[s*.147,.777,-.196],[s*.209,.798,-.252],[s*.204,.842,-.395],
      [s*.135,.82,-.428],[s*.09,.759,-.358]],.012,.051)
    g.pipe(m.accent,[s*.204,.821,-.328],[s*.204,.84,-.387],.015,12)
    // Battery canisters withdraw to the rear without lifting the seat.
    const c:V=[s*.182,.673,-.359]
    shell(a,snow,c,nose,[[-.083,.031,.046,0,0,.67],[-.071,.056,.067,0,0,.69],
      [.036,.054,.069,0,.023,.7],[.095,.039,.055,0,.037,.71],[.132,.027,.037,0,.046,.75]],24)
    g.turn(carbon,c,[[.063,.026],[.076,.041],[.089,.041],[.093,.027],[.092,0]],20,rear)
    g.turn(m.trim,c,[[.086,.036],[.098,.037],[.1,.029],[.101,.018],[.09,.013]],20,rear)
    g.pipe(lacquer,at(c,rear,0,0,.09),at(c,rear,0,0,.104),.02,8)
    g.box(m.accent,at(c,rear,0,0,.104),[.03,.006,.008],.0015)
    for(let j=0;j<3;j++) {
      const z=-.378+.027*j
      g.box(steel,[s*.234,.67+j*.005,z],[.011,.033,.008],.002)
    }
  }
  for(let j=0;j<6;j++) {
    const z=-.171+.045*j,w=.14-j*.012
    const y=[.904,.901,.9,.901,.905,.913][j]
    a.tube(charcoal,[[-w,y-.033,z],[-w*.59,y-.005,z-.008],
      [0,y,z-.012],[w*.59,y-.005,z-.008],[w,y-.033,z]],.0027,.031)
  }
}
// Hatch access is from the front with the steering cables in place. Three
// open channels feed warm air from behind the optic up to the windscreen.
function deicer(a:Yard) {
  const {g,m,tube}=a
  const twist:Axes=[[0,.118,Math.sqrt(1-.118*.118)],X,[0,Math.sqrt(1-.118*.118),-.118]]
  const o:V=[0,.833,.436]
  const panel:XY[]=[[-.107,-.086],[.107,-.086],[.094,.052],[.065,.109],[-.065,.109],[-.094,.052]]
  die(a,mix(steel,carbon,.39),o,twist,panel,.067,.019,4)
  const inside=at(o,twist,0,0,.004)
  die(a,lacquer,inside,twist,panel.map(([x,y])=>[x*.929,y*.913]),.017,.013,3)
  for(let j=0;j<7;j++){
    const p=at(inside,twist,0,.073-j*.017,.002)
    const w=.042+.005*j
    g.box(shade,p,[.006,w*2,.01],0,twist)
    g.beam(j===1?m.accent:nickel,at(p,twist,-w-.0015,.006,.002),at(p,twist,w+.0015,.006,.002),.004,.011,.001)
    if(j>1)g.box(j===5?m.signal:steel,at(p,twist,.016-w,.001,.004),[.003,.013,.003],0,twist)
  }
  for(const s of pair){
    screw(a,at(inside,twist,s*.065,.066),twist,.012)
    screw(a,at(inside,twist,s*.083,-.058),twist,.012)
    for(let i=0;i<4;i++) {
      const p:V=[s*(.256+.024*i),.998,.337-.004*i]
      g.beam(carbon,[p[0],p[1]-.02,p[2]-.015],[p[0]+s*.008,p[1]+.046,p[2]-.006],.013,.009,.002)
    }
    const b=side(s),boss:V=[s*.364,1.019,.219]
    g.turn(nickel,boss,[[-.019,.035],[.001,.036],[.004,.029],[.004,.017],[-.003,.011]],22,b)
    g.band(shade,boss,0,.0068,.024,.01,.001,18,b)
    screw(a,at(boss,b,0,0,.005),b,.017)
    // Tie the shield to the mitt shell and route a small heating line.
    tube(carbon,[[s*.12,1.12,.279],[s*.195,1.065,.278],[s*.24,1.045,.29],
      [s*.252,.985,.32],[s*.189,.966,.281]],.009,.022)
    tube(steel,[[s*.083,1.127,.31],[s*.147,1.098,.352],[s*.201,1.051,.36],
      [s*.206,1.019,.339]],.004,.021)
    g.pipe(steel,[s*.204,.982,.322],[s*.204,1.046,.322],.012,12)
    screw(a,[s*.204,1.046,.322],top,.016)
    // Two extraction latches enter the cavity above the thermal cell.
    const x=s*.239
    die(a,carbon,[x,.668,-.36],b,rect(.121,.043),.026,.016,4)
    die(a,nickel,[x+s*.003,.667,-.36],b,rect(.092,.022),.007,.009,3)
    g.box(m.accent,[x+s*.005,.666,-.376],[.005,.018,.018],.001)
    for(let j=0;j<2;j++)rivet(a,[x+s*.003,.667,-.311-.098*j],b,.0048)
  }
  // The diagnostic socket sits behind the tubular crash hoop. The blind cover has a lanyard, three tension lugs and a key.
  const p:V=[-.008,.538,.418]
  g.turn(shade,p,[[-.028,0],[-.028,.046],[.01,.048],[.015,.04],[.015,0]],24,nose)
  g.turn(steel,p,[[.009,.042],[.017,.041],[.022,.037],[.022,.027],[.014,.026]],24,nose)
  g.turn(lacquer,p,[[.014,.029],[.024,.028],[.027,.018],[.027,0]],20,nose)
  for(let k=0;k<3;k++){
    const d=clock(nose,k*tau/3+.27)
    g.box(nickel,at(p,d,.03,0,.024),[.014,.023,.007],.0017,d)
  }
  g.box(m.accent,at(p,nose,0,0,.028),[.01,.033,.007],.002,nose)
  tube(charcoal,[[.035,.532,.422],[.062,.506,.432],[.019,.486,.453],[.004,.519,.443]],.004,.014)
}
// Standard impact member with one insert replaced in the field. Two
// long cheek straps continue down to the shoulder pivots, leaving a
// recess for the one replaceable rectangular sealed-beam unit.
function brushBar(a:Yard) {
  const {m,g,fine}=a
  const rail=metal.carbon(0x262929), cover=metal.enamel(0x56534a)
  const light=metal.optic(0xcecbaf)
  g.loft(rail,[[.311,.152,.086,.028,0,.657],[.411,.2,.084,.02,0,.653],
    [.451,.187,.078,.014,0,.654],[.46,.18,.073,.013,0,.654]], [0,0,0],nose)
  g.box(dark,[-.067,.669,.458],[.204,.096,.023],fine?.004:0)
  g.box(iceglass,[-.064,.67,.47],[.179,.083,.014],fine?.003:0)
  g.box(light,[-.067,.676,.477],[.158,.034,.004])
  g.box(cover,[.102,.654,.461],[.121,.135,.031],fine?.008:0)
  g.beam(gun,[-.179,.714,.479],[.048,.714,.479],.018,.027,fine?.003:0)
  for(const s of pair) {
    const b=side(s),x=s*.195
    a.tube(rail,[[s*.172,.516,.208],[s*.196,.643,.226],
      [s*.192,.703,.365],[s*.186,.67,.419],[s*.13,.474,.431]],.018,.045)
    g.beam(s===-1?cast:lacquer,[x,.574,.254],[x,.663,.399],.07,.04,fine?.005:0)
    const o:V=[s*.211,.687,.361]
    g.pipe(steel,[s*.153,.687,.361],o,.024,fine?16:8)
    if(fine){
      screw(a,o,b,.023)
      const c:V=[s*.157,.536,.449]
      g.box(cast,c,[.04,.107,.04],.006)
      g.box(rail,[s*.157,.522,.471],[.029,.036,.017],.005)
      screw(a,[s*.157,.565,.469],nose,.013)
      g.pipe(steel,[s*.195,.682,.224],[s*.166,.729,.311],.016,12)
      g.pipe(lacquer,[s*.194,.675,.224],[s*.191,.632,.257],.025,16)
      g.pipe(steel,[s*.149,1.124,.326],[s*.157,1.124,.35],.016,12)
      screw(a,[s*.157,1.124,.35],nose,.013)
    }
  }
  a.tube(m.frame,[[-.174,.565,.41],[-.182,.476,.466],[.186,.476,.466],[.176,.584,.405]],.015,.039)
  g.beam(rail,[-.184,1.133,.329],[.184,1.133,.329],.035,.048,fine?.005:0)
  if(!fine)return
  // Welds and abrasion are made from the same local datums as the pressings.
  for(let i=0;i<4;i++){
    const x=-.141+.05*i
    g.beam(forgedColor,[x,.622,.47],[x+.012,.71,.485],.009,.01,.0018)
  }
  for(let i=0;i<6;i++){
    g.box(shade,[.07+.012*i,.661,.476],[.007,.065,.008],.0011)
  }
  for(const x of [.061,.142])for(const y of [.608,.7])screw(a,[x,y,.4765],nose,.011)
  g.box(m.accent,[.113,.617,.477],[.039,.009,.003])
  g.box(rail,[-.069,.618,.467],[.184,.025,.017],.002)
  g.box(nickel,[-.047,.618,.475],[.043,.007,.004])
  for(let i=0;i<3;i++)g.box(i===0?m.glow:steel,[-.133+i*.014,.618,.476],[.009,.009,.003])
  fretting(a,[.005,1.144,.353],nose,.342,.006,11,216)
  fretting(a,[-.069,.716,.4925],nose,.173,.003,8,93)
  fretting(a,[-.078,.611,.4755],nose,.117,.004,6,386)
  bleed(a,[.059,.696,.4765],nose,.063,.009,22)
  bleed(a,[.145,.698,.4765],nose,.037,.012,130)
}
const forgedColor=metal.satin(0x353536)
// Riveted snow-plough repair. The port shoulder has lost its inspection
// door, and a flat bar bridges the old fractured casting in its place.
function patch(a:Yard,s:number) {
  const {g,m,fine}=a, b=side(s)
  const r=clock(axis,s<0?.698:.991)
  const p=at(spindle,r,.322,0,s*.234)
  const plane:Axes=[b[0],r[1],r[2].map(v=>s*v) as V]
  const q=(x:number,y:number,z=0)=>at(p,plane,x,y,z)
  const rust=metal.satin(0x62503f),salvage=metal.carbon(0x383c3e)
  if(!fine) {
    g.box(salvage,q(0,0,-.009),[.026,.079,.151],.003,plane)
    return
  }
  const pattern:XY[]=[[-.039,-.074],[.03,-.074],[.049,-.056],[.049,.063],[.022,.084],[-.039,.083]]
  die(a,gun,q(0,0,-.006),plane,pattern,.023,.005,2)
  die(a,s<0?salvage:rust,p,plane,pattern.map(([x,y])=>[x*.904,y*.955]),.012,.002,2,steel)
  for(const d of pair) {
    screw(a,q(-.026,d*.052),plane,.011)
    screw(a,q(.027,d*.047),plane,.012)
    bleed(a,q(.027,d*.046),plane,.016,.007,41+d)
  }
  if(s<0) {
    g.box(m.tread,q(.003,0,.001),[.004,.044,.074],0,plane)
    for(let j=-2;j<=2;j++){
      g.box(j===-2?m.accent:dark,q(.005,j*.012,.003),[.003,.038,.007],0,plane)
    }
  } else {
    const angle=clock(plane,.134)
    g.box(nickel,p,[.011,.007,.13],.001,angle)
    g.box(m.tread,q(.016,0,.001),[.005,.012,.058],.001,plane)
  }
  fretting(a,q(-.029,.004),clock(plane,Math.PI*.5),.092,.005,11,617)
  fretting(a,q(.031,.002),clock(plane,Math.PI*.5),.069,.007,8,22)
}
