// Sixty-one key street instrument. The player is on the -Z side, so
// pitch increases toward -X. The lower C is at the pitch-bend wheels.
import { type Axes, type V, tau } from '../../../vessel/geometry'
import { type Yard, pair, nose } from '../../mobility/coachwork.ts'
import { at, back, cast, charcoal, clock, dark, gun, mix, nickel, rivet, screw, side, steel, top } from '../../mobility/machining.ts'
import { docket } from '../../mobility/fleet.ts'
import { bleed, chip, fretting, rand } from '../../mobility/yardwear.ts'
import { stamp } from '../../mobility/waybill.ts'
import { cover, crank, dial, journal, slideWear } from '../../workshop/tooling.ts'
import { cone, horn } from './drivers.ts'
import { fader } from './console.ts'
import { amber, basalt, belt, brassplate, cable, felt, fray, hasp, ivory, knob, label, led, lens, oxide, shell, slate, socket, stage, tilt, timber, trim, wire } from './stock.ts'

const centre=.128, pitch=.0234
const incline=.342
const face:Axes=[[0,Math.sqrt(1-incline**2),-incline],[-1,0,0],[0,incline,Math.sqrt(1-incline**2)]]
const rear=.408
const mid:V=[0,.89,.29]

function manual(a:Yard) {
  const {g,fine}=a, next=rand(712)
  cover(a,basalt,[0,.826,.207],top,1.098,.377,.091,.027)
  cover(a,dark,[0,.834,.111],top,.891,.171,.027,.009)
  for(let i=0;i<36;i++) {
    const x=(17.5-i)*pitch,y=.863-(i===18?.0027:0)
    const cap=mix(ivory,label,i===12||i===21?.49:.17*next())
    g.box(cap,[x,y-.019,.113],[pitch-.0014,.038,.171],fine?.002:0)
    if(i<35&&[0,1,3,4,5].includes(i%7)) {
      const dx=(i%7===0?.0009:i%7===5?-.0009:0)
      g.box(i===10?basalt:dark,[x-pitch/2+dx,.872,.139],[.013,.026,.104],fine?.0025:0)
    }
    if(fine&&(i%8===4||i===17))fretting(a,[x,y,.056],top,.017,.007,3,17+i)
  }
  g.box(a.ice?trim(a):oxide,[0,.859,.194],[.854,.021,.012],.002)
  // Recessed, fluted bend wheels. Only the upper arc projects above
  // the mounting plate. The shaft is supported at both ends.
  for(const s of pair) {
    const q:V=[s*.484,.859,.113]
    cover(a,slate,q,top,.109,.174,.055,.012)
    if(s<0) {
      socket(a,[-.483,.859,.153],top,.022)
      knob(a,[-.485,.859,.082],top,.026,.768,trim(a))
      continue
    }
    for(const k of pair) {
      const p:V=[.485+k*.021,.846,.113]
      g.box(dark,[p[0],.858,.113],[.031,.006,.097],fine?.002:0)
      g.band(k<0?gun:belt,p,-.011,.011,.043,0,.003,fine?24:9)
      if(fine)for(let j=-4;j<=4;j++){
        const b=clock(side(1),j*.251)
        g.box(j===0?label:charcoal,at(p,b,0,.043),[.019,.004,.003],0,b)
      }
    }
  }
  for(const s of pair){
    const x=.574*s,b=side(s),p:V=[x,.834,.213]
    cover(a,a.ice?trim(a):a.dust?shell(a):timber,p,b,.417,.162,.048,.023)
    if(fine) {
      for(const k of pair) {
        const q=at(p,b,k*.159,.038)
        screw(a,q,b,.018)
        bleed(a,at(q,b,0,-.006),b,.06,.009,k+s+413)
      }
      slideWear(a,at(p,b,0,-.041),b,.245,.027,s+333)
      cover(a,cast,[x*.964,.922,.082],top,.03,.118,.024,.011)
    }
  }
}

function controls(a:Yard) {
  const {g,fine,ice,dust}=a
  cover(a,shell(a),[0,0,0],nose,1.079,.208,.051,.018)
  cover(a,gun,[0,0,.004],nose,.941,.185,.018,.011)
  for(let i=0;i<8;i++) {
    const x=.163+.041*i
    fader(a,[-x,-.013,.004],.526+.327*Math.cos(i*3.1),i===2?oxide:label,.111)
    g.box(i===5?amber:cast,[-x,.067,.006],[.021,.015,.011],fine?.002:0)
    for(const k of pair)knob(a,[x,.041*k,.004],nose,.014,.3+1.24*Math.sin(i*1.58+k),k<0?belt:i===1?oxide:trim(a))
    if(fine) {
      g.box(dark,[x,.003,.005],[.022,.012,.006],.002)
      g.box(i===0||i===4?led:charcoal,[x,.003,.008],[.013,.004,.002])
    }
  }
  if(dust) {
    for(const s of pair)dial(a,[s*.059,.013,.018],nose,.053,'VU',s*.748,true)
    if(fine)stamp(a,[0,-.065,.004],nose,'FIELD SIX',.017,ivory)
  } else {
    cover(a,slate,[0,0,.014],nose,.228,.146,.019,.008)
    cover(a,lens,[0,.009,.018],nose,.204,.1,.011,.006)
    for(let i=0;i<(fine?17:7);i++) {
      const h=.045+.028*Math.sin(i*1.47)+.013*Math.cos(i*.311)
      g.box(i===1?amber:ice?led:label,[-.089+i*(fine?.011:.029),-.033+h*.5,.019],[fine?.005:.012,h,.003])
    }
    if(fine)for(let j=-2;j<=2;j++)g.box(j===1?oxide:steel,[j*.037,-.054,.015],[.028,.011,.008],.002)
  }
  if(!fine)return
  for(const s of pair) {
    for(const k of pair)screw(a,[s*.507,k*.069,0],nose,.013)
    fretting(a,[s*.301,-.083,.004],nose,.282,.009,9,187+s)
  }
}

// The insert bank remains accessible above the heater or under the
// rolled screen. The latched input enters the power box on the mat.
function connections(a:Yard) {
  const {g,fine,tube}=a
  cover(a,slate,[0,.843,rear],nose,1.077,.122,.065,.019)
  for(const s of pair) {
    const p:V=[s*.379,.84,rear+.007]
    cover(a,trim(a),p,nose,.271,.081,.018,.01)
    for(let i=0;i<(fine?5:3);i++) {
      const x=.277+i*(fine?.051:.102)
      socket(a,[s*x,.836,rear+.007],nose,.017,i===0&&s>0||s<0&&i===(fine?4:2))
      if(fine)g.box(i===0?oxide:gun,[s*x,.865,rear+.008],[.029,.007,.003])
    }
    if(fine) {
      screw(a,[s*.227,.871,rear],nose,.012)
      bleed(a,[s*.227,.863,rear],nose,.036,.01,s+174)
    }
  }
  // Rolled hinge knuckles above the insert. The two leaves meet on
  // a common pin so the control deck can be raised independently.
  g.pipe(steel,[-.515,.907,.408],[.514,.907,.408],.008,fine?12:7)
  for(const s of pair) {
    for(let i=0;i<(fine?4:2);i++){
      const x=s*(.183+i*(fine?.079:.186))
      g.band(i%2?gun:cast,[x,.907,.408],-.035,.035,.013,0,.001,fine?12:7)
      if(fine) {
        cover(a,steel,[x,.91,.41],nose,.056,.029,.023,.006)
        rivet(a,[x,.918,.41],nose,.004,gun)
      }
    }
  }
  docket(a,[0,.837,rear+.008],nose,.307,.069,a.dust?'TR 61':a.ice?'M 61':'K 61')
  const feed:V[]=[[-.481,.836,.448],[-.506,.812,.574],[-.69,.653,.561],
    [-.738,.21,.499],[-.721,.045,.405],[-.741,.042,.25],[-.806,.19,.136],[-.813,.214,.067]]
  tube(wire(a),feed,.009,.079)
  if(!fine)return
  const lead:V[]=a.ice?[[.301,.748,.537],[.498,.669,.545],[.592,.605,.48],
    [.58,.173,.296],[.563,.128,.197],[.401,.125,.148]]:[[.331,.767,.512],[.355,.642,.436],[.297,.116,.323]]
  tube(cable,[[.277,.836,.445],...lead,[.274,.043,.169],[.084,.04,.151],
    [-.063,.047,.108],[-.047,.064,.025]],.006,.059)
}

function instrument(a:Yard) {
  manual(a)
  controls(tilt(a,mid,face))
  connections(a)
}

function stool(a:Yard) {
  const {g,fine,ice,dust}=a
  const c:V=[centre,.036,-.425],count=ice?5:3
  const n=fine?32:10
  g.band(gun,c,.052,.305,.043,0,.007,fine?18:7,top)
  g.band(nickel,c,.285,.489,.028,0,.002,fine?18:7,top)
  g.band(trim(a),c,.177,.219,.052,0,.003,fine?18:7,top)
  for(let j=0;j<count;j++){
    const axis=clock(top,j*tau/count+(ice?.161:.966))
    const foot=at(c,axis,.204,0),q=at(foot,axis,0,0,.029)
    g.band(dark,foot,-.006,.031,.039,0,.006,fine?14:8,axis)
    g.beam(dust?brassplate:cast,q,at(c,axis,.008,0,.201),.031,.042,.004)
    if(!fine)continue
    g.pipe(steel,q,at(c,axis,.018,0,.077),.011,9)
    rivet(a,at(q,axis,.022,0,.002),axis,.008)
  }
  g.turn(slate,c,[[.403,.025],[.446,.043],[.464,.142],[.477,.178],[.49,.182],[.491,0]],n,top)
  const pad=ice?charcoal:dust?belt:felt
  g.turn(pad,c,[[.482,.162],[.491,.192],[.512,.196],[.542,.187],[.552,.164],
    [.557,.138],[.555,.107],[.55,.073],[.549,0]],n,top)
  g.band(trim(a),c,.488,.5,.194,.178,.003,n,top)
  if(!fine)return
  g.band(belt,c,.267,.302,.048,0,.004,16,top)
  for(let j=0;j<4;j++)g.band(charcoal,c,.266+j*.009,.271+j*.009,.051,.043,.001,16,top)
  g.pipe(steel,at(c,top,0,0,.437),at(c,top,.207,.06,.401),.009,12)
  g.box(oxide,at(c,top,.186,.054,.405),[.074,.025,.043],.009)
  for(let j=0;j<24;j++) {
    const b=clock(top,tau*j/24)
    g.box(j%6===2?fray:label,at(c,b,0,.157,.554),[.003,.023,.002],0,b)
    if(j%3===1)rivet(a,at(c,b,0,.192,.499),[b[2],b[0],b[1]],.007)
  }
}

function floor(a:Yard) {
  const {g,fine}=a
  cover(a,dark,[0,.023,0],top,1.851,1.357,.023,.127)
  cover(a,a.ice?slate:a.dust?fray:felt,[0,.036,0],top,1.789,1.291,.022,.113)
  for(const s of pair) {
    const x=.857*s
    cover(a,gun,[x,.041,0],top,.054,1.103,.015,.013)
    if(!fine)continue
    for(let j=-3;j<=3;j++) {
      screw(a,[x,.041,.167*j],top,.015)
      if(j!==3)g.box(j===0?oxide:steel,[x,.041,.167*j+.082],[.013,.004,.137])
    }
    for(let j=0;j<5;j++) {
      const z=(.594-.028*j)*s
      const span=s<0?.362:.697
      for(const k of pair){
        const r=k*(s<0?.569:.387)
        g.box(basalt,[r,.036,z],[span,.005,.009],.001)
      }
    }
    slideWear(a,[centre+.39*s,.036,-.291],top,.194,.14,152+s)
    fretting(a,[.118,.036,s*.581],top,.346,.143,17,909+s)
  }
  stool(a)
  // Captive sustain pedal with heel stop, tread and a jack at the toe.
  const x=.081
  cover(a,dark,[x,.066,-.114],top,.132,.251,.036,.019)
  cover(a,cast,[x,.102,-.028],top,.114,.063,.046,.014)
  g.pipe(steel,[x-.061,.072,-.19],[x+.061,.072,-.19],.014,fine?14:7)
  const b:Axes=[[0,Math.cos(.25),-Math.sin(.25)],[-1,0,0],[0,Math.sin(.25),Math.cos(.25)]]
  const heel:V=[x,.104,-.11]
  cover(a,nickel,heel,b,.087,.19,.023,.014)
  if(fine){
    for(const s of pair) {
      const q:V=[x+.101*s,.039,-.115]
      cover(a,dark,q,top,.046,.221,.011,.008)
      for(let i=0;i<8;i++)g.box(i%3?charcoal:cast,at(q,top,0,-.085+.024*i),[.006,.035,.008],.001,clock(top,s*.35))
    }
    socket(a,[x,.067,.0035],nose,.014,true)
    for(let j=-4;j<=4;j++)g.box(j===3?oxide:belt,at(heel,b,0,j*.018),[.007,.069,.009],.001,b)
    for(const s of pair)journal(a,[x+s*.061,.072,-.19],side(s),.014)
  }
}

function supply(a:Yard) {
  const {g,fine,ice,dust}=a
  const x=-.686
  cover(a,shell(a),[x,.374,-.117],top,.274,.299,.35,.028)
  cover(a,slate,[x,.237,.041],nose,.235,.159,.018,.016)
  socket(a,[x,.214,.041],nose,.017,true)
  for(const s of pair)socket(a,[x+.069*s,.214,.041],nose,.019,s<0&&!ice&&!dust)
  cover(a,gun,[x,.226,-.272],back,.237,.201,.029,.017)
  for(let j=0;j<(fine?7:4);j++) {
    g.box(j===2?cast:steel,[x,.15+j*(fine?.019:.036),-.276],[.184,.01,.018],.002)
  }
  if(fine) {
    for(const s of pair) {
      const p:V=[x+s*.145,.187,-.118]
      cover(a,steel,p,side(s),.164,.199,.015,.011)
      hasp(a,at(p,side(s),0,0,.016),side(s),.936)
      chip(a,[x+s*.085,.14,-.272],back,.023,.014,14+s)
    }
    docket(a,[x,.102,-.273],back,.156,.036,'24 V')
    g.box(led,[x-.046,.279,.042],[.073,.009,.003])
  }
  if(ice||dust) {
    const p:V=[x,.389,-.116]
    cover(a,trim(a),p,top,.283,.312,.049,.023)
    if(ice) {
      cover(a,lens,[x,.395,-.168],top,.214,.101,.015,.011)
      for(let i=0;i<6;i++)g.box(i<5?led:amber,[x-.084+i*.031,.396,-.168],[.021,.003,.049])
      for(const s of pair)knob(a,[x+.064*s,.389,-.047],top,.032,.72*s,gun)
    } else {
      dial(a,[x,.412,-.092],top,.089,'V',-.421,true)
      for(const s of pair)socket(a,[x+.076*s,.389,-.212],top,.024)
    }
    return
  }
  // Timber side fill has its own small horn above the screened cone.
  cover(a,timber,[x,.834,-.116],top,.293,.328,.471,.028)
  const f=tilt(a,[x,.607,-.289],back)
  cover(f,slate,[0,0,0],nose,.256,.417,.024,.021)
  cone(f,[0,-.058,0],.107,true,true)
  horn(f,[0,.118,0],.189,.089)
  for(const s of pair) {
    cover(a,steel,[x+.121*s,.847,-.116],top,.031,.331,.033,.008)
    if(fine){
      screw(a,[x+.121*s,.847,-.222],top,.014)
      bleed(f,[s*.106,.174,0],nose,.069,.013,472+s)
      screw(f,[s*.106,.181,0],nose,.012)
    }
  }
  if(fine) {
    cover(a,cast,[x,.614,.055],nose,.234,.333,.027,.012)
    cover(a,basalt,[x,.674,.061],nose,.208,.166,.019,.01)
    for(let i=0;i<6;i++)g.box(steel,[x,.61+i*.024,.066],[.168,.01,.023],.002)
    docket(a,[x,.551,.064],nose,.172,.041,'FILL 2')
    socket(a,[x-.054,.496,.055],nose,.018,true)
    a.tube(cable,[[x-.054,.496,.087],[x-.063,.476,.152],[x-.111,.29,.15],
      [x-.104,.202,.117],[x-.069,.214,.078]],.007,.044)
    for(const s of pair) {
      const p:V=[x+s*.1465,.603,-.107]
      screw(a,at(p,side(s),0,.145),side(s),.017)
      bleed(a,at(p,side(s),0,.137),side(s),.086,.012,s+637)
      cover(a,cast,at(p,side(s),0,0,.007),side(s),.214,.089,.021,.012)
      cover(a,dark,at(p,side(s),0,0,.01),side(s),.179,.061,.017,.009)
      g.box(steel,at(p,side(s),0,.004,.02),[.021,.201,.021],.003,side(s))
      slideWear(a,at(p,side(s),0,-.094),side(s),.189,.052,s+513)
    }
    slideWear(a,[x,.834,-.121],top,.173,.163,91)
  }
}


function runners(a:Yard,stance:number) {
  const {g,fine}=a
  for(const s of pair) {
    const x=centre+stance*s
    g.pipe(steel,[x,.079,-.078],[x,.079,.509],.029,fine?14:7)
    g.pipe(slate,[x,.735,.021],[x,.735,.409],.024,fine?14:7)
    for(const k of pair){
      const p:V=[x,.079,.216+.264*k]
      g.band(charcoal,p,-.047,.047,.046,0,.006,fine?16:7,nose)
      g.band(trim(a),p,-.051,.054,.035,0,.003,fine?14:6,nose)
      if(fine)for(let j=-2;j<=2;j++)g.band(belt,p,.014*j-.003,.014*j+.003,.048,.038,.001,16,nose)
    }
  }
}

function trestle(a:Yard) {
  const {g,fine,tube}=a
  runners(a,.369)
  for(const s of pair){
    const z=.203+s*.031,x=centre+s*.369
    g.beam(s>0?cast:shell(a),[x,.077,z],[centre-s*.369,.739,z],.051,.05,.006)
    if(!fine)continue
    g.beam(s>0?steel:gun,[x,.081,z],[centre+s*.136,.286,z],.059,.056,.004)
    for(let j=0;j<5;j++){
      const t=.678+.051*j
      const q:V=[centre+s*.369*(1-2*t),.077+.662*t,z-.025]
      rivet(a,q,back,.007,j===3?nickel:gun)
    }
  }
  const p:V=[centre,.408,.203]
  g.band(gun,p,-.089,.092,.068,0,.006,fine?20:8,nose)
  for(const s of pair)journal(a,at(p,nose,0,0,s*.089),s<0?back:nose,.049)
  tube(cast,[[centre,.41,.111],[centre-.034,.439,.089],[centre-.148,.447,.088]],.011,.018)
  if(fine) {
    g.pipe(belt,[centre-.072,.446,.088],[centre-.16,.447,.088],.019,14)
    for(let i=0;i<10;i++) {
      const q=clock(nose,i*tau/10)
      rivet(a,at(p,q,.056,0,.092),q,.005)
    }
  }
}

function radiator(a:Yard) {
  const {g,fine,tube}=a
  for(const s of pair) {
    const x=centre+.478*s
    cover(a,slate,[x,.1,.25],top,.172,.661,.069,.034)
    g.loft(shell(a),[[.088,.077,.191,.029],[.216,.046,.108,.027,0,-.04],
      [.538,.047,.106,.026,0,-.037],[.697,.061,.167,.028],[.746,.072,.188,.026]],[x,0,.221],top)
    tube(trim(a),[[x,.079,.024],[x+s*.04,.158,.089],[x+s*.034,.638,.127],[x,.758,.067]],.029,.049)
    if(fine) {
      for(const z of [-.036,.527])screw(a,[x,.1,z],top,.023)
      journal(a,[x+s*.061,.687,.236],side(s),.054)
    }
  }
  cover(a,slate,[centre,.407,.521],nose,1.083,.587,.149,.039)
  cover(a,trim(a),[centre,.399,.344],back,.898,.392,.069,.027)
  cover(a,gun,[centre,.405,.337],back,.836,.294,.016,.016)
  for(let j=0;j<(fine?13:7);j++) {
    const x=centre-.366+j*(fine?.061:.122)
    g.box(j===3?amber:brassplate,[x,.404,.336],[.021,.249,.008],fine?.003:0)
    g.box(steel,[x+.029,.407,.327],[.014,.258,.042],.003)
  }
  for(let j=-2;j<=2;j++)g.box(cast,[centre,.399+j*.057,.307],[.862,.013,.019],.003)
  for(const s of pair){
    const x=centre+.415*s
    if(fine&&s>0) {
      cover(a,steel,[centre+.491,.67,.553],nose,.072,.061,.053,.009)
      screw(a,[centre+.491,.656,.553],nose,.014)
      g.pipe(belt,[centre+.474,.678,.545],[centre+.519,.651,.536],.013,12)
    }
    cover(a,trim(a),[x,.408,.534],nose,.217,.495,.044,.019)
    hasp(a,[x,.472,.547],nose)
    if(!fine)continue
    for(let j=0;j<6;j++)g.box(gun,[x,.236+.022*j,.535],[.142,.012,.008],.002)
    for(const k of pair) {
      screw(a,[x+.075*k,.618,.534],nose,.016)
      bleed(a,[x+.075*k,.604,.534],nose,.106,.012,k+s+52)
    }
    slideWear(a,[x,.384,.534],nose,.118,.035,836+s)
  }
  cover(a,gun,[centre,.405,.53],nose,.561,.402,.021,.018)
  for(let j=0;j<(fine?9:5);j++)g.box(j===5?cast:steel,[centre,.248+j*(fine?.037:.074),.536],[.479,.021,.039],.004)
  if(fine)docket(a,[centre,.651,.532],nose,.34,.061,'RADIANT 6')
  // Paired sounders on the hinge rail above the manual avoid the
  // instrument's insert and power connections at the back.
  for(const s of pair) {
    const x=centre+.347*s,p:V=[x,1.026,.354]
    g.beam(cast,[x,.896,.37],[x,1.009,.38],.082,.072,.011)
    const f=tilt(a,p,back)
    cover(f,shell(a),[0,0,0],nose,.312,.181,.13,.032)
    cone(f,[.062*s,0,0],.068,true,true)
    horn(f,[-.079*s,0,0],.081,.104)
    if(fine) {
      journal(a,[x+s*.156,1.025,.413],side(s),.039)
      cover(a,cast,[x,1.012,.491],nose,.21,.096,.018,.011)
      for(let j=-4;j<=4;j++)g.box(slate,[x+.021*j,1.012,.492],[.012,.061,.01],.001)
      for(const k of pair)screw(a,[x+.129*k,1.041,.484],nose,.016)
      slideWear(a,[x,1.078,.484],nose,.197,.025,s+139)
    }
  }
}

function rolltop(a:Yard) {
  const {g,fine,tube}=a
  runners(a,.462)
  for(const s of pair) {
    const x=centre+s*.462
    const rail=centre+s*.625
    tube(brassplate,[[x,.079,.476],[rail,.227,.501],[rail,1.187,.455],[rail-s*.182,1.195,.455]],.027,.049)
    for(const k of pair)g.beam(k===1?steel:shell(a),[x+.026*k,.081,.201+k*.208],
      [x+.026*k,.737,.201-k*.178],.038,.034,.004)
    g.pipe(cast,[x-.059,.433,.216],[x+.059,.433,.216],.026,fine?14:7)
    journal(a,[x+.059*s,.433,.216],side(s),.042)
    tube(steel,[[x,.737,.067],[rail,.786,.066],[rail,.797,.478]],.021,.041)
    if(fine) {
      for(const y of [.428,.832]) {
        const z=.501-.046*(y-.227)/.96
        g.band(gun,[rail,y,z],-.053,.053,.034,0,.004,16,top)
        rivet(a,[rail,y,z+.034],nose,.009)
      }
      journal(a,[rail,.794,.478],side(s),.035)
    }
  }
  const p:V=[centre,1.182,.46]
  g.band(steel,p,-.682,.702,.037,0,.004,fine?18:8)
  g.band(fray,p,-.584,.584,.083,0,.009,fine?24:10)
  for(const s of pair) {
    g.band(gun,p,s*.596-.018,s*.596+.018,.097,.029,.004,fine?24:10)
    g.band(oxide,p,s*.377-.027,s*.377+.027,.091,.079,.003,fine?24:10)
    journal(a,[centre+s*.65,p[1],p[2]],side(s),.058)
  }
  crank(a,[centre-.71,p[1],p[2]],side(-1),.091,-.54,brassplate)
  // Canvas is partly wound. Each pressed fold hangs from the roll
  // by its trailing lip. A weighted lower hem keeps it off the jacks.
  cover(a,fray,[centre,1.058,.533],nose,1.154,.219,.019,.009)
  const folds=fine?5:3
  for(let j=0;j<folds;j++) {
    const y=.981+j*(fine?.044:.085)
    const stock=mix(fray,timber,j*.086)
    g.loft(stock,[[y-.024,.569,.006,.004],[y-.011,.572,.014,.004,0,-.005],
      [y+.009,.571,.014,.004,0,-.012],[y+.023,.57,.006,.004,0,-.013]],[centre,0,.531],top)
  }
  g.pipe(gun,[-.471,.947,.531],[.731,.947,.531],.019,fine?14:7)
  for(const s of pair) {
    const x=centre+s*.384
    tube(belt,[[x-.052,.944,.534],[x-.039,.886,.539],[x+.045,.886,.539],[x+.05,.948,.53]],.009,.022)
    cover(a,belt,[x,1.062,.559],nose,.045,.237,.032,.009)
    if(fine) {
      for(const y of [.965,1.112,1.158])rivet(a,[x,y,.559],nose,.007)
      fretting(a,[x,1.029,.559],clock(nose,Math.PI*.5),.111,.028,8,s+131)
    }
  }
}

export const booth=stage(a=>{
  floor(a)
  supply(a)
  instrument(tilt(a,[centre,0,0],nose))
  if(a.ice)radiator(a)
  else if(a.dust)rolltop(a)
  else trestle(a)
})
