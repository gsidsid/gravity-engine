// Three secure wheel channels from a street installation, and the old
// public tyre shop beside them. All tools stay behind the free fork clamp.
import { metal } from '../../port/metalwork'
import { type V, tau } from '../../vessel/geometry'
import { type Yard, nose, yard } from '../mobility/coachwork.ts'
import { cast, gun, dark, steel, nickel, top, side, rivet } from '../mobility/machining.ts'
import { gauge, stamp } from '../mobility/waybill.ts'
import { type Job, place, signs, slab, vertical } from './fabrication.ts'
import { cable, chalk, cord, rubber, tint, zinc } from './joinery.ts'
import { copper, oldRed, slate, salt, plate, bearing, cylinder, ochre, verdigris } from './passengerHardware.ts'
import { noise, rust, seep, stepWear, strike } from './wear.ts'
import { apron, drain } from './hardscape.ts'
import { repair } from './passengers.ts'
import { staple } from './streetServices.ts'
import { overhead, parked } from './lockedCycle.ts'
import { satchel, flask } from './belongings.ts'
import { brakeShop, heatedLockers, breakerYard } from './stationSheds.ts'

const stone=metal.grit(0x615d52),road=metal.grit(0xb0a47d),pitch=metal.grit(0x464540)
const mahogany=metal.grit(0x78533d), maroon=metal.enamel(0x703b32), oil=metal.satin(0x4b4b41)

function course(job:Job,a:Yard) {
  const {g,fine,ice,dry}=job
  apron(job,8.047,5.167,.658)
  drain(job,-1.637,1.877,3.291)
  drain(job,2.834,1.877,1.538)
  const paint=ice?salt:dry?ochre:road
  // Mark the run-in separately from the three pull-out stalls. Raise only
  // the centre of the well, leaving room for the bike to stand on its tyre.
  for(let j=0;j<4;j++){
    const x=-1.553+(j-1.5)*.923
    for(let k=0;k<3;k++) {
      const z=.247+.565*k
      g.box((j+k===2)?stone:paint,[x,.039,z],[.052,.007,.461])
      if(fine)stepWear(job,[x,.0425,z-.197],.051,.367,j*3+k+47)
    }
  }
  for(const s of signs){
    const x=1.713+s*.654
    g.box(pitch,[x,.039,1.146],[.092,.009,1.907])
    for(let j=0;j<7;j++)g.box(j===3?stone:paint,[x,.043,1.941-.269*j],[.053,.004,.218])
  }
  g.box(oil,[1.713,.036,1.054],[.149,.013,1.62])
  g.box(pitch,[1.713,.042,1.054],[.093,.004,1.592])
  g.box(gun,[.379,.038,.136],[.118,.016,3.483])
  for(let i=0;i<9;i++){
    const z=1.628-i*.37
    g.box(i===2?stone:paint,[.379,.046,z],[.083,.005,.297])
    if(fine)stepWear(job,[.379,.0485,z-.119],.079,.186,31+i)
  }
  // Old bay markings pre-date the extension. Retain the patched crossing.
  g.box(stone,[.721,.039,.966],[.423,.007,.676])
  stamp(a,[.721,.0425,.926],top,'04',.163,road)
  if(fine){
    for(const x of [-2.476,-1.553,-.63,1.237,2.125]){
      stepWear(job,[x,.04,.291],.182,1.303,47+x)
      stepWear(job,[x-.073,.04,1.257],.203,.469,43+x)
    }
  }
}

// An old pressure receiver still feeds the hoist. There are no hoses
// spanning either the neighbouring lock or the customer's working area.
function air(job:Job,a:Yard) {
  const {g,fine,ice,dry}=job
  const n=fine?22:11
  const shell:V=[1.689,.519,-1.119]
  const stock=dry?maroon:ice?slate:verdigris
  slab(g,stone,[1.689,.122,-1.143],1.227,.176,.617,.073)
  for(const d of signs){
    const x=1.689+d*.343
    g.box(cast,[x,.249,-1.111],[.137,.303,.53],.022)
    g.band(gun,[x,.519,-1.119],-.058,.064,.319,.277,.013,n)
    g.band(nickel,[x,.519,-1.119],-.023,.027,.326,.31,.006,n)
    if(fine)g.pipe(steel,[x,.186,-.856],[x,.277,-.856],.029,6)
  }
  g.turn(stock,shell,[[-.653,0],[-.653,.114],[-.602,.201],[-.522,.269],[-.43,.302],
    [.423,.302],[.52,.273],[.603,.188],[.626,.111],[.626,0]],n)
  g.band(gun,shell,-.694,-.627,.115,0,.018,10)
  g.band(copper,shell,-.731,-.687,.067,0,.009,8)
  g.box(gun,[1.681,.511,-.83],[.452,.186,.079],.019)
  stamp(a,[1.681,.513,-.7905],nose,'AIR 06',.064,chalk)
  g.band(steel,[1.223,.781,-1.103],-.133,.092,.077,0,.007,10,vertical)
  a.tube(copper,[[1.223,.841,-1.103],[1.223,2.631,-1.103],[2.863,2.631,-1.103]],.042,.131)
  a.tube(gun,[[1.779,.628,-1.082],[1.779,.872,-.985],[1.785,.872,-.651],[1.785,.101,-.506]],.036,.085)
  for(const y of [.951,1.413,1.767,2.158,2.493]){
    g.band(cast,[1.223,y,-1.103],-.038,.043,.069,0,.007,9,vertical)
    if(fine)g.band(zinc,[1.223,y,-1.103],-.018,.017,.072,0,.003,8,vertical)
  }
  const dial:V=[1.221,1.231,-.926]
  g.pipe(gun,[1.221,1.232,-1.117],dial,.073,10)
  gauge(a,dial,nose,.132)
  if(fine){
    g.box(steel,[1.202,1.52,-1.103],[.208,.073,.101],.011)
    a.tube(cable,[[1.121,1.511,-1.105],[.953,1.512,-1.104],[.953,.541,-1.115],[1.032,.512,-1.112]],.018,.074)
    plate(a,[1.019,.523,-1.122],side(-1),.127,'K09',29)
  }
}

// Self-retracting hose. The outside turns clear the two end cheeks. The
// loose end hangs in the clip above the bench, within reach from the bay.
function reel(job:Job,a:Yard) {
  const {g,fine,ice,dry,m,w}=job
  const n=fine?18:9,p:V=[2.514,1.978,-.878]
  const stock=ice?salt:dry?copper:maroon
  g.pipe(gun,[2.514,1.971,-1.381],p,.117,10)
  g.box(steel,[2.511,2.217,-1.217],[.186,.822,.164],.015)
  g.band(gun,p,-.157,.144,.181,0,.009,n,nose)
  for(const d of signs) {
    g.band(stock,p,.133*d-.022,.133*d+.021,.281,.157,.009,n,nose)
    g.band(nickel,p,.133*d-.01,.133*d+.014,.286,.279,.002,n,nose)
  }
  for(let j=0;j<5;j++)g.band(j===3?oil:rubber,p,-.109+j*.044,-.068+j*.044,.245,.179,fine?.011:0,n,nose)
  for(let k=0;k<6;k++){
    const t=tau*k/6
    const q:V=[2.514+.212*Math.cos(t),1.978+.212*Math.sin(t),-.724]
    g.pipe(dark,[q[0],q[1],q[2]-.008],[q[0],q[1],q[2]+.003],.039,8)
    if(fine)rivet(a,[2.514+.26*Math.cos(t),1.978+.26*Math.sin(t),-.724],nose,.009)
  }
  bearing(a,[2.514,1.978,-.734],nose,.121)
  cord(g,rubber,[2.302,2.036,-.811],[2.083,1.268,-.807],[2.25,1.051,-.624],[2.436,1.299,-.639],.023,fine?16:8)
  g.beam(steel,[2.478,1.326,-1.021],[2.514,1.933,-1.173],.072,.079)
  g.box(gun,[2.47,1.326,-.842],[.146,.144,.463],.021)
  g.pipe(ochre,[2.409,1.254,-.651],[2.535,1.488,-.614],.036,9)
  g.pipe(steel,[2.51,1.449,-.616],[2.596,1.596,-.631],.018,8)
  // Offset inspection light clears the axle and the repair stand.
  for(const s of signs)g.beam(cast,[1.649+s*.435,2.557,-1.279],[1.649+s*.435,2.38,-.576],.074,.097)
  g.box(gun,[1.649,2.391,-.579],[1.217,.169,.309],.019)
  g.box(m.glow,[1.649,2.311,-.562],[1.09,.04,.212])
  for(let j=0;j<6;j++)g.box(steel,[1.649+.189*(j-2.5),2.32,-.561],[.024,.071,.278])
  w.lamp([1.649,2.272,-.527],m.glow[0],1.44,-.431)
}

function cabinet(job:Job,a:Yard) {
  const {g,fine,ice,dry}=job
  const stock=dry?copper:ice?slate:verdigris
  slab(g,stone,[2.94,.097,-.287],1.137,.129,1.111,.113)
  slab(g,gun,[2.936,.305,-.293],1.076,.374,1.037,.062)
  slab(g,cast,[2.936,.483,-.293],1.141,.087,1.147,.129)
  for(let i=0;i<6;i++){
    const x=2.943+.169*(i-2.5)
    g.box(tint(i===3?steel:ice?salt:mahogany,.911+.118*noise(i)),[x,.549,-.279],[.154,.07,1.017],.014)
    if(fine)for(const s of signs)g.pipe(nickel,[x,.572,-.269+s*.43],[x,.587,-.269+s*.43],.019,7)
  }
  for(const s of signs){
    const x=2.936+s*.233
    g.box(stock,[x,.301,.237],[.447,.273,.077],.017)
    g.box(gun,[x,.336,.279],[.293,.063,.031],.011)
    g.box(zinc,[x,.358,.294],[.249,.019,.027],.005)
    cylinder(a,[x+.156,.275,.2755],nose,.033)
    stamp(a,[x-.05,.235,.2755],nose,s===1?'A14':'A13',.048,chalk)
    if(fine){
      strike(job,[x+.117,.229,.2755],.059,.064,44+s)
      seep(job,[x-.092,.301,.2755],.177,.088,31*s,rust)
    }
  }
  satchel(job,[2.998,.593,-.178])
  flask(job,[2.722,.584,-.392])
  // Two rows of cartridges rest in angle irons. The three ring spanners
  // hang on separate pegs above the top row.
  g.box(gun,[3.034,1.519,-1.165],[.713,1.967,.089],.027)
  g.box(stock,[3.033,1.711,-1.109],[.657,1.377,.063],.012)
  for(const y of [1.094,1.535]){
    g.box(steel,[3.062,y,-.961],[.623,.056,.289],.006)
    g.box(gun,[3.062,y+.042,-.827],[.601,.072,.022])
    for(let j=0;j<4;j++){
      const x=2.849+j*.146
      const h=.233+.083*noise(j-y)
      const p:V=[x,y+.025,-.965]
      g.turn(j===1?oldRed:j===2?oil:zinc,p,[[0,.056],[.021,.062],[h-.039,.062],[h,.044],[h,.021]],fine?10:7,vertical)
      g.band(gun,p,h-.008,h+.047,.033,0,.005,8,vertical)
      if(fine)g.band(j%2?copper:salt,p,.091,.126,.063,.059,0,9,vertical)
    }
  }
  for(let j=0;j<3;j++){
    const x=2.844+j*.183,y=2.249-j*.016
    g.pipe(cast,[x,y,-1.12],[x,y,-.98],.019,8)
    g.band(zinc,[x,y-.025,-1.031],-.016,.014,.054,.04,.003,9,nose)
    g.pipe(steel,[x,y-.061,-1.031],[x,y-.246,-1.028],.02,7)
    g.pipe(j===1?ochre:maroon,[x,y-.169,-1.028],[x,y-.273,-1.028],.028,7)
  }
}

function stalls(job:Job,a:Yard) {
  const {g,m,fine,dry,ice}=job
  const stock=dry?copper:ice?slate:verdigris
  for(let j=0;j<3;j++){
    const x=-1.553+(j-1)*.923
    const z=ice?-.663:dry?-1.186:-.858
    const y=ice?1.921:dry?2.074:2.189
    g.beam(gun,[x,2.68,-1.283],[x,y+.049,z-.167],.104,.095)
    g.box(stock,[x,y,z-.124],[.682,.351,.239],.048)
    g.box(dark,[x,y,z],[.636,.307,.021],.007)
    stamp(a,[x-.071,y+.019,z+.0105],nose,'A'+(j+1),.182,chalk)
    g.box(gun,[x+.205,y,z+.011],[.096,.247,.013])
    for(const s of signs){
      const lit=(s===1)===(j===0)
      const p:V=[x+.203,y+s*.057,z+.017]
      g.band(lit?(j===0?m.glow:m.signal):oil,p,-.003,.011,.033,0,.004,9,nose)
    }
    if(fine) {
      g.box(steel,[x,y+.183,z-.078],[.731,.027,.287],.009)
      g.box(dry?maroon:stock,[x-.067,y-.107,z+.011],[.328,.013,.004])
      cord(g,cable,[x+.102,2.579,-1.258],[x+.292,2.413,-1.164],
        [x+.268,y+.133,z-.168],[x+.184,y+.113,z-.186],.017)
    }
  }
}

export function tyreBay(job:Job) {
  const a=yard(job.w,job.theme,job.fine)
  course(job,a)
  staple(place(job,[-1.553,.036,-.676]))
  parked(place(job,[-2.476,0,0]))
  overhead(job)
  repair(place(job,[1.713,.036,-.313]))
  air(job,a)
  reel(job,a)
  cabinet(job,a)
  stalls(job,a)
  if(job.ice)heatedLockers(job,a)
  else if(job.dry)breakerYard(job,a)
  else brakeShop(job,a)
}
