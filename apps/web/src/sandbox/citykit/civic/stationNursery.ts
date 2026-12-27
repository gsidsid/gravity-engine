// The compact classroom versions of the potting bench, nested sieves and
// seed flat share a single water circuit. Leave the full public side open.
import { metal } from '../../port/metalwork'
import { type Yard, nose, yard } from '../mobility/coachwork.ts'
import { cast, gun, dark, steel, nickel, top, rivet } from '../mobility/machining.ts'
import { gauge, stamp } from '../mobility/waybill.ts'
import { type Job, place, signs, slab, vertical } from './fabrication.ts'
import { cord, rubber, tint, zinc } from './joinery.ts'
import { copper, slate, salt, plate, vents, ochre, verdigris } from './passengerHardware.ts'
import { noise, rust, seep, stepWear, strike } from './wear.ts'
import { apron, drain } from './hardscape.ts'
import { cone, germinator, pruning } from './plantRooms.ts'
import { laboratory } from './nurseryService.ts'
import { soil, shard, scatter } from './botany.ts'
import { arbor, coldHouse, shadeHouse } from './stationGardens.ts'

const mortar=metal.grit(0x59574e),wood=metal.grit(0x73513b),label=metal.grit(0xb2ac90)
const fibre=metal.grit(0x58483a),algae=metal.grit(0x454732), twine=metal.cord(0x806746)

function ground(job:Job,a:Yard) {
  const {g,fine,ice,dry}=job
  apron(job,7.456,5.207,.541)
  drain(job,-.166,.167,4.991)
  drain(job,2.989,.139,2.721,true)
  // Rubber work mats on the wet side. Each has a bevelled threshold,
  // open drainage grooves and a few clumps of escaped planting medium.
  for(const x of [-1.42,.619]){
    slab(g,gun,[x,.036,.733],1.686,.019,.799,.083)
    slab(g,ice?slate:dry?fibre:rubber,[x,.043,.733],1.619,.011,.748,.058)
    const n=fine?23:11
    for(let j=0;j<n;j++){
      const u=x+.711*(j/(n-1)*2-1)
      g.box(j===n-1?cast:tint(mortar,.74+.187*noise(j)),[u,.048,.729],[.666/n,.009,.614])
    }
    if(!fine)continue
    for(let i=0;i<13;i++) {
      const u=x+.691*Math.sin(i*3.78)
      shard(job,[u,.046,.413+.161*noise(i+x)],.012+.023*noise(x*3+i),i+x,i%3?soil:algae,.614)
    }
  }
  g.box(mortar,[2.192,.039,.327],[.257,.01,.118])
  stamp(a,[2.19,.044,.328],top,'C13',.063,label)
  if(fine) {
    stepWear(job,[-1.427,.04,1.216],.716,.837,23)
    stepWear(job,[.529,.04,1.307],.51,.678,19)
    stepWear(job,[2.013,.04,.447],.42,.908,71)
  }
}

// A heated cabinet keeps the germination medium above the wet side.
// The lower drawer has been left open to sort plugs and return sleeves.
function stock(job:Job,a:Yard) {
  const {g,fine,ice,dry}=job
  const finish=dry?wood:ice?slate:verdigris
  const x=.637
  for(const s of signs){
    const u=x+s*.526
    slab(g,mortar,[u,.124,-.711],.202,.176,.95,.037)
    for(const d of signs){
      const z=-.711+.342*d
      g.beam(finish,[u,.176,z],[u+.093*s,.894,z],.112,.093)
      g.box(steel,[u,.287,z],[.134,.157,.121],.013)
    }
    g.box(gun,[u,.554,-.711],[.126,.083,.759],.009)
    g.box(cast,[u,.294,-.663],[.077,.049,.846])
  }
  slab(g,steel,[x,.889,-.694],1.509,.101,1.166,.124)
  slab(g,dark,[x,.949,-.694],1.402,.057,1.073,.116)
  germinator(place(job,[x,.973,-.694]))
  g.box(gun,[x,.689,-.677],[1.026,.329,.794],.031)
  g.box(finish,[x,.699,-.272],[.914,.257,.053],.014)
  vents(a,[x-.209,.704,-.2455],nose,.314,.124,4)
  plate(a,[x+.219,.719,-.2455],nose,.217,'BED 3',332)
  g.box(steel,[x,.305,-.544],[1.027,.063,.879],.013)
  g.box(finish,[x,.383,-.135],[.941,.141,.077],.017)
  g.box(dark,[x,.392,-.089],[.319,.051,.061],.01)
  g.box(nickel,[x,.414,-.07],[.308,.017,.046],.005)
  for(const s of signs){
    g.box(cast,[x+.451*s,.379,-.547],[.033,.143,.774])
    if(fine)rivet(a,[x+.391*s,.386,-.0965],nose,.016)
  }
  for(let j=0;j<6;j++){
    const u=x+(j-2.5)*.139
    g.turn(j===3?copper:wood,[u,.336,-.238],[[0,.039],[.063,.056],[.093,.058],[.096,.048],[.022,.031],[.021,0]],fine?11:7,vertical)
    if(fine)g.band(j===2?salt:twine,[u,.412,-.238],-.009,.012,.061,.054,.003,9,vertical)
  }
  if(!fine)return
  strike(job,[x+.193,.396,-.0965],.091,.041,12)
  seep(job,[x+.238,.921,-.111],.312,.071,32,rust)
}

// The sump is continuous below the return bed. The rear washout runs
// around the glazing to a standpipe outside the classroom on the right.
function water(job:Job,a:Yard) {
  const {g,fine,ice,dry}=job
  slab(g,mortar,[0,.143,-1.784],5.429,.219,.541,.104)
  slab(g,soil,[0,.239,-1.766],5.174,.167,.419,.043)
  const stock=ice?slate:dry?copper:verdigris
  for(const d of signs) {
    const z=-1.785+.234*d
    g.box(stock,[0,.259,z],[5.218,.151,.057],.013)
    g.box(cast,[0,.337,z],[5.269,.038,.079],.008)
  }
  g.box(gun,[.017,.191,-2.043],[.513,.264,.114],.034)
  a.tube(stock,[[-2.891,.732,-.766],[-2.891,.732,-2.126],[.047,.732,-2.126],[.047,.178,-2.104]],.061,.143)
  a.tube(copper,[[.177,.212,-2.041],[.177,.516,-2.128],[2.995,.516,-2.128],[2.995,.516,-1.768]],.042,.117)
  for(const s of signs) {
    const x=1.604*s
    g.box(steel,[x,.407,-2.056],[.087,.665,.107])
    g.band(steel,[x,s<0?.732:.516,-2.126],-.054,.051,s<0?.081:.062,0,.011,9)
  }
  slab(g,mortar,[2.995,.203,-1.623],.537,.33,.671,.077)
  g.turn(stock,[2.993,.293,-1.568],[[0,0],[.013,.117],[.121,.187],[.681,.189],[.769,.127],[.814,.061],[.824,0]],fine?16:9,vertical)
  for(const h of [.501,.889])g.band(gun,[2.993,h,-1.568],-.036,.04,.209,.174,.004,11,vertical)
  g.pipe(cast,[2.996,.338,-1.59],[2.991,.071,-1.139],.073,10)
  g.pipe(zinc,[2.973,.837,-1.569],[2.973,.837,-1.303],.047,8)
  gauge(a,[2.973,.837,-1.293],nose,.114)
  // A manual spray head is clipped to the service side of the bench.
  a.tube(gun,[[-.247,.188,-1.634],[-.247,.188,-.589],[-.247,.723,-.588],[-.247,.723,-.112]],.029,.111)
  g.box(stock,[-.239,.807,-.168],[.137,.187,.159],.026)
  g.box(gun,[-.239,.846,-.072],[.176,.051,.063])
  g.pipe(ochre,[-.269,.749,-.039],[-.212,1.065,-.106],.036,9)
  g.pipe(steel,[-.217,1.024,-.105],[-.17,1.184,-.124],.023,9)
  g.pipe(nickel,[-.17,1.184,-.126],[-.098,1.223,-.229],.027,9,.018)
  cord(g,rubber,[-.269,.774,-.043],[-.467,.139,-.022],[-.293,.181,-.183],[-.242,.699,-.221],.019,fine?15:9)
  if(fine){
    for(const s of signs) {
      const x=s*.311
      rivet(a,[x+.637,.739,-.2455],nose,.011)
    }
    for(let j=0;j<12;j++)scatter(job,[(j-5.5)*.414,.3225,-1.78],.132,j+42,8)
  }
}

export function nursery(job:Job) {
  const a=yard(job.w,job.theme,job.fine)
  ground(job,a)
  laboratory(job)
  pruning(place(job,[-1.414,.036,-.673]))
  cone(place(job,[2.287,.036,-.579]))
  stock(job,a)
  water(job,a)
  if(job.ice)coldHouse(job,a)
  else if(job.dry)shadeHouse(job,a)
  else arbor(job,a)
}
