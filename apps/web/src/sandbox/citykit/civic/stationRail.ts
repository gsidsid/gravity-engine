// The ticket machine, changeover switch and fare gates are maintained on
// separate contracts. The brackets and building services belong to the stop.
import { metal } from '../../port/metalwork'
import { type V } from '../../vessel/geometry'
import { type Yard, nose, yard } from '../mobility/coachwork.ts'
import { cast, gun, dark, die, shade, steel, nickel, rect, side, back, rivet } from '../mobility/machining.ts'
import { stamp } from '../mobility/waybill.ts'
import { type Job, place, signs, slab, vertical } from './fabrication.ts'
import { cable, chalk, cord, rubber, tint, zinc } from './joinery.ts'
import { copper, oldRed, slate, salt, plate, vents, cylinder, ochre, verdigris } from './passengerHardware.ts'
import { noise, rust, seep, stepWear, strike } from './wear.ts'
import { guard } from './transfers.ts'
import { apron, drain, tactile } from './hardscape.ts'
import { gates } from './fareline.ts'
import { timetable } from './passengers.ts'
import { queue } from './ticketQueue.ts'
import { concourse, snowShed, windBreak } from './stationSpans.ts'

const grit=metal.grit(0x625e55), paint=metal.grit(0xafa483)
const slateGlass=metal.glass(0x172120), lining=metal.grit(0x464644)

// Two guide strips pass either side of the tactile band. The half-height
// barrier closes the space between the gate housings and the column boots.
function forecourt(job:Job) {
  const {g,ice,dry,fine}=job
  apron(job,7.007,5.138,.412)
  tactile(job,.047,1.759,4)
  const finish=dry?ochre:ice?salt:paint
  for(const s of signs) {
    drain(job,s*1.817,1.757,s<0?1.511:1.513)
    const x=.047+s*.739
    g.box(lining,[x,.037,1.251],[.106,.009,1.838])
    for(let j=0;j<6;j++){
      const z=.489+.305*j
      g.box(j===2&&s>0?grit:finish,[x,.041,z],[.057,.004,.272])
      if(fine)stepWear(job,[x,.043,z-.122],.052,.184,j+4.93*s)
    }
    guard(job,[.047+s*.998,.084,-.611],[.047+s*1.311,.084,-.612],1)
    guard(job,[.047+s*1.872,.079,-.984],[.047+s*2.952,.079,-.984],1)
    // A low kick plate protects the trunking where cases drag on the turn.
    const u=.047+s*1.497
    slab(g,grit,[u,.134,-.561],.587,.211,.998,.129)
    slab(g,gun,[u,.267,-.561],.512,.101,.836,.077)
    g.box(steel,[u,.224,-.082],[.301,.082,.064],.012)
    if(fine) {
      for(const d of signs)g.pipe(nickel,[u+.177*d,.217,-.231],[u+.177*d,.344,-.231],.024,6)
      seep(job,[u,.16,-.062],.341,.118,s+47,rust)
    }
  }
  // A painted line at the ticket queue keeps the path to B12 legible.
  g.box(grit,[-2.221,.039,.937],[1.094,.007,.084])
  for(let i=0;i<9;i++)g.box(i===1?grit:paint,[-2.7+i*.12,.042,.937],[.089,.003,.063])
  if(fine) {
    stepWear(job,[.12,.04,.434],.679,.782,.171)
    stepWear(job,[-.21,.04,-1.832],.35,.514,.583)
    stepWear(job,[-2.301,.04,.699],.546,.476,11)
  }
}

// The projecting switch, meter or heat shield on this cabinet are drawn
// by the queue kit. Their datums match the width of the removable front.
function mains(job:Job,a:Yard) {
  const {g,fine,m,ice,dry}=job
  const stock=ice?slate:dry?copper:verdigris
  slab(g,grit,[2.297,.089,-.091],.786,.124,.606,.076)
  g.box(stock,[2.301,.713,-.117],[.679,1.163,.497],.048)
  g.box(dark,[2.296,.706,.137],[.583,1.012,.073],.029)
  g.box(cast,[2.292,.704,.146],[.563,.984,.099],.021)
  for(let j=0;j<8;j++){
    const y=1.117-j*.058
    g.box(dark,[2.301,y,.194],[.427,.037,.021])
    if(fine)g.box(j===2?zinc:steel,[2.3,y+.016,.205],[.406,.013,.038],.005)
  }
  g.box(gun,[2.303,.377,.199],[.391,.153,.041],.011)
  stamp(a,[2.297,.376,.2195],nose,'B12',.088,chalk)
  seep(job,[2.146,.303,.1955],.141,.073,.781,rust)
  // Separate elbows behind the cabinet keep both feeds clear of each other.
  for(const s of signs){
    const x=2.302+s*.155
    a.tube(s<0?cable:stock,[[x,.786,-.336],[x,.786,-.677-.071*s],[1.641,.786,-.677-.071*s],[1.641,1.277,-.682-.071*s]],.042,.119)
    g.band(steel,[x,.786,-.376],-.087,.038,.062,0,.008,9,nose)
    g.box(nickel,[2.302+s*.297,.886,.114],[.063,.212,.122],.009)
  }
  const q:V=[2.643,.795,-.105]
  vents(a,q,side(1),.263,.454,7)
  plate(a,[2.64,.419,-.105],side(1),.236,'HV 3',79)
  g.box(gun,[2.296,.981,-.378],[.531,.323,.064],.023)
  stamp(a,[2.296,.981,-.41],back,'HV',.097,m.trim)
  if(fine)cylinder(a,[2.296,.282,.1955],nose,.026)
}

function eye(a:Yard,x:number,y:number,z:number) {
  const {g,n,fine,m}=a
  const p:V=[x,y,z]
  g.band(shade,p,-.114,.003,.128,0,.014,n,nose)
  g.band(steel,p,-.005,.052,.107,.081,.007,n,nose)
  g.turn(slateGlass,p,[[0,.091],[.042,.089],[.057,.064],[.061,0]],n,nose)
  g.band(gun,p,.056,.072,.057,.031,.006,n,nose)
  g.band(m.signal,p,.059,.064,.023,0,.001,n,nose)
  if(fine)for(let i=0;i<4;i++){
    const t=i*Math.PI/2+.77
    rivet(a,[x+.095*Math.sin(t),y+.095*Math.cos(t),z+.052],nose,.007)
  }
}

// Directional light box. The exit face carries a different blind for the
// street. Replaceable reader heads sit under separate eyebrows at the ends.
function blind(job:Job,a:Yard) {
  const {g,m,fine,ice,dry,w}=job
  const stock=dry?oldRed:ice?slate:verdigris
  const y=ice?2.473:dry?2.444:2.469
  const z=ice?1.647:dry?.792:.392
  const h=ice?2.916:dry?3.036:3.08
  for(const s of signs) {
    const x=.047+s*1.092
    g.beam(cast,[x,y+.147,z-.18],[x,h,z-.314],.083,.086)
    g.beam(steel,[x,y+.064,z-.23],[x+.362*s,y+(ice?-.114:.321),ice?1.129:-.534],.096,.074)
    g.box(gun,[x,y+.248,z-.194],[.281,.159,.153],.013)
    cord(g,cable,[x,y+.118,z-.218],[x+s*.348,y+.126,z-.241],
      [x+.306*s,y-.129,ice?1.311:-.413],[x+s*.432,y+(ice?-.094:.199),ice?.969:-.616],.021,fine?13:6)
    g.box(gun,[x,y,z-.176],[.502,.41,.348],.033)
    eye(a,x,y+.017,z+.004)
    g.box(stock,[x,y+.163,z+.041],[.356,.048,.221],.012)
    g.box(steel,[x,y-.162,z-.001],[.341,.059,.039],.012)
    g.box(m.glow,[x,y-.171,z+.018],[.28,.023,.012])
    w.lamp([x,y-.194,z+.02],m.glow[0],1.063,-.527)
  }
  die(a,stock,[.047,y,z],nose,rect(1.883,.503),.411,.063,fine?3:1)
  g.box(shade,[.047,y,z+.004],[1.788,.406,.046],.018)
  g.box(slateGlass,[.047,y,z+.027],[1.667,.347,.017])
  g.box(steel,[.194,y,z+.036],[.013,.298,.004])
  stamp(a,[-.269,y+.021,z+.0355],nose,'RAIL',.189,chalk)
  stamp(a,[.534,y+.006,z+.0355],nose,'B12',.218,m.glow)
  g.box(dark,[.047,y,z-.408],[1.639,.361,.042],.015)
  stamp(a,[.047,y,z-.429],back,'STREET',.167,paint)
  if(fine){
    for(const s of signs){
      for(const d of signs)rivet(a,[.047+s*.872,y+d*.12,z+.027],nose,.013)
      g.box(zinc,[.047+.64*s,y+.246,z-.207],[.067,.041,.397],.004)
    }
    seep(job,[.711,y-.203,z],.189,.023,17,rust)
    seep(job,[-.817,y+.043,z+.027],.027,.208,63,rust)
    for(let i=0;i<7;i++)g.box(i===5?m.glow:steel,[-.533+.095*i,y-.111,z+.036],[.087,.011,.003])
  }
}

// Recessed assistance phone on the left jamb. An armoured cord enters
// through a gland underneath the thumb-worn switch.
function phone(job:Job,a:Yard) {
  const {g,fine,m}=job
  const x=-1.378,y=1.269
  g.box(gun,[x,y,-.284],[.284,.588,.389],.034)
  die(a,job.dry?copper:job.ice?slate:verdigris,[x,y,-.071],nose,rect(.247,.537),.064,.022,2)
  vents(a,[x,y+.158,-.071],nose,.177,.113,5)
  stamp(a,[x,y+.032,-.071],nose,'HELP',.043,chalk)
  g.band(dark,[x,y-.087,-.071],-.01,.009,.057,0,.005,10,nose)
  g.band(oldRed,[x,y-.087,-.071],.003,.033,.044,0,.007,11,nose)
  g.box(m.signal,[x,y-.19,-.07],[.109,.016,.007])
  if(fine){
    for(const s of signs)rivet(a,[x+.099*s,y-.223,-.071],nose,.009)
    cord(g,rubber,[x-.091,1.066,-.177],[x-.224,.679,-.17],[x+.123,.901,-.141],[x+.136,.674,-.51],.019)
    strike(job,[x+.051,1.216,-.071],.059,.034,29)
  }
}

export function intake(job:Job) {
  const a=yard(job.w,job.theme,job.fine)
  forecourt(job)
  queue(job)
  gates(place(job,[.047,.037,-.413]))
  timetable(place(job,[-2.197,.036,.349]))
  if(job.ice)snowShed(job,a)
  else if(job.dry)windBreak(job,a)
  else concourse(job,a)
  mains(job,a)
  blind(job,a)
  phone(job,a)
  for(const s of signs){
    const x=.047+s*1.443
    const {g,ice,dry,fine}=job
    g.pipe(steel,[x,.281,-.823],[x,2.883,-.822],.071,10)
    for(let j=0;j<4;j++){
      const y=.474+j*.703
      g.band(cast,[x,y,-.823],-.041,.042,.09,0,.006,9,vertical)
      g.box(gun,[x,y,-.731],[.144,.067,.19])
    }
    // A short kick plate closes the gap at the guard return.
    g.beam(ice?slate:dry?copper:gun,[x,.172,-.771],[.047+s*1.908,.172,-.984],.159,.098)
    if(fine) {
      const u=.047+s*.727
      for(let i=0;i<4;i++){
        const z=-1.336-i*.191
        g.box(tint(grit,.831+.296*noise(s+i)),[u,.0393,z],[.109,.006,.169])
      }
    }
  }
}
