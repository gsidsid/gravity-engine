// Reuse the original workshop air main as a datum in three different
// building sections. Hoses connect on the service side of the fourth bay.
import { metal } from '../../port/metalwork'
import { type V, unit } from '../../vessel/geometry'
import { type Yard, nose } from '../mobility/coachwork.ts'
import { gun, steel, dark, cast, nickel, back, rivet } from '../mobility/machining.ts'
import { stamp } from '../mobility/waybill.ts'
import { type Job, signs, slab, vertical } from './fabrication.ts'
import { cable, chalk, cord, fold, rubber, tint, zinc } from './joinery.ts'
import { copper, slate, salt, oldRed, verdigris, ochre, plate } from './passengerHardware.ts'
import { noise, rust, seep } from './wear.ts'

const worn=metal.grit(0x676358), lime=metal.grit(0x817b6a), slateRoof=metal.satin(0x4b554e)
const felt=metal.grit(0x433f3a), clay=metal.grit(0x805445), oxidized=metal.satin(0x84583f)

function main(job:Job) {
  const {g,fine,ice,dry}=job
  g.box(gun,[0,2.63,-1.329],[6.711,.201,.163],.021)
  g.pipe(ice?zinc:dry?oxidized:copper,[-3.414,2.637,-1.157],[3.424,2.637,-1.157],.069,11)
  for(let j=0;j<11;j++){
    const x=(j-5)*.634
    g.box(cast,[x,2.627,-1.241],[.058,.189,.214])
    g.pipe(steel,[x-.048,2.637,-1.157],[x+.062,2.637,-1.157],.089,9)
    if(fine)g.pipe(j===3?ochre:nickel,[x-.012,2.637,-1.157],[x+.021,2.637,-1.157],.094,10)
  }
}

// The upper store hangs from a pair of rolled joists. Broken clay brick
// courses and a welded screen remain from the back of the original shop.
export function brakeShop(job:Job,a:Yard) {
  main(job)
  const {g,fine}=job
  for(const x of [-3.31,.276,3.346]) {
    slab(g,worn,[x,.181,-1.621],.498,.297,.815,.091)
    g.box(gun,[x,1.541,-1.57],[.116,2.611,.487])
    for(const s of signs){
      const z=-1.568+s*.228
      g.box(cast,[x,1.541,z],[.286,2.674,.052])
      g.box(steel,[x,.397,z],[.308,.166,.081])
      if(fine&&s===1)for(const d of signs)rivet(a,[x+.102*d,.401,-1.299],nose,.021)
    }
    g.beam(cast,[x,1.85,-1.445],[x,2.618,-.861],.13,.099,.013)
    g.box(verdigris,[x,2.62,-1.362],[.31,.246,1.097],.026)
    g.box(steel,[x,2.676,-1.689],[.241,.116,.54])
  }
  slab(g,worn,[-1.517,.297,-1.672],3.54,.521,.366,.048)
  const count=fine?8:5
  g.box(felt,[-1.493,.773,-1.719],[3.398,.446,.211])
  for(let i=0;i<5;i++){
    const y=.575+i*.093
    const step=3.381/count
    for(let j=0;j<count;j++){
      const x=-1.503+(j-(count-1)/2)*step+.07*(i%2-.5)
      g.box(tint(j===1?lime:worn,.723+.336*noise(j+7*i)),[x,y,-1.718],[step-.009,.089,.238])
    }
  }
  g.box(gun,[-1.51,1.027,-1.703],[3.429,.109,.281])
  g.box(steel,[-1.501,2.466,-1.703],[3.468,.083,.097])
  for(let i=0;i<12;i++){
    const x=-3.081+i*.293
    g.beam(i===5?copper:cast,[x,1.041,-1.706],[x,2.476,-1.701],.019,.027)
  }
  for(let j=0;j<7;j++)g.box(j===1?oxidized:cast,[-1.495,1.196+j*.192,-1.688],[3.419,.019,.022])
  for(const x of [-2.451,-.527]){
    g.beam(steel,[x-.737,1.051,-1.665],[x+.736,2.469,-1.662],.048,.057)
    g.beam(steel,[x-.737,2.469,-1.719],[x+.736,1.051,-1.726],.039,.061)
  }
  // The service bay carries a deeper awning than the old tyre store.
  for(const x of [.393,3.261]){
    g.beam(gun,[x,2.032,-1.58],[x,3.53,.228],.116,.123,.013)
    g.beam(cast,[x,2.598,-1.629],[x,3.241,-1.861],.157,.146,.011)
    g.beam(steel,[x,3.161,-1.963],[x,3.682,.509],.141,.147)
    for(const z of [-1.831,-.439,.347]) {
      const y=3.16+.206*(z+1.97)
      g.box(verdigris,[x,y,z],[.217,.177,.204],.021)
    }
  }
  g.box(cast,[1.786,3.276,-1.821],[3.348,.136,.193])
  for(let j=0;j<10;j++){
    const x=1.812+(j-4.5)*.327
    g.beam(tint(j===4?copper:slateRoof,.843+.249*noise(j)),[x,3.261,-1.931],[x,3.806,.641],.079,.318)
    g.beam(gun,[x+.147,3.318,-1.909],[x+.147,3.85,.621],.068,.026)
  }
  g.box(gun,[1.826,3.698,.597],[3.348,.293,.143],.023)
  g.box(verdigris,[1.835,3.718,.671],[3.076,.221,.034])
  stamp(a,[1.832,3.721,.688],nose,'CYCLE SERVICE',.136,chalk)
  for(const s of signs) {
    g.box(oldRed,[1.83+1.324*s,3.71,.691],[.218,.063,.009])
    if(fine)seep(job,[1.83+s,3.759,.688],.117,.139,s+41,rust)
  }
  g.box(steel,[1.794,3.219,-1.94],[3.416,.137,.183],.017)
  a.tube(copper,[[3.191,3.252,-1.946],[3.191,.211,-1.951],[3.194,.126,-1.834]],.065,.147)
  g.box(gun,[3.192,.109,-1.911],[.269,.142,.314],.015)
}

// The ice court is a hot-wall installation. An isolated glycol loop
// climbs to the snow melt vault. Removable heater drawers open to -Z.
export function heatedLockers(job:Job,a:Yard) {
  const {g,m,fine}=job
  main(job)
  slab(g,worn,[0,.184,-1.693],6.994,.302,.636,.092)
  g.box(gun,[0,.501,-1.641],[6.921,.471,.381],.023)
  g.box(slate,[0,2.397,-1.669],[6.705,.332,.416],.059)
  for(let j=0;j<7;j++){
    const x=(j-3)*1.031
    g.box(resin,[x,1.436,-1.605],[.139,2.278,.409],fine?.017:0)
    g.box(steel,[x,.872,-1.539],[.193,.382,.399],fine?.034:0)
    g.box(steel,[x,2.113,-1.564],[.216,.264,.443],fine?.017:0)
    if(j===6)continue
    const u=x+.5155
    g.box(j===3||j===5?slate:m.glass,[u,1.492,-1.579],[.941,1.602,.164],fine?.028:0)
    for(const y of [.933,1.883])g.box(steel,[u,y,-1.493],[.916,.056,.064])
    g.box(slate,[u,1.547,-1.471],[.891,.139,.081],fine?.014:0)
    if(fine){
      for(let k=0;k<6;k++)g.box(k===3?zinc:cast,[u,1.071+.063*k,-1.491],[.857,.017,.029])
      for(const s of signs)rivet(a,[u+s*.389,1.551,-1.4305],nose,.019)
    }
    g.box(gun,[u,1.316,-1.756],[.927,1.304,.246],fine?.036:0)
    g.box(j===2?resin:slate,[u,1.319,-1.887],[.817,1.192,.061],fine?.018:0)
    g.box(dark,[u,1.529,-1.918],[.647,.491,.013])
    const slots=fine?9:5
    for(let i=0;i<slots;i++)g.box(i===3?nickel:cast,[u,1.53+.447*((i+.5)/slots-.5),-1.93],[.606,.207/slots,.029])
    g.box(steel,[u,1.051,-1.928],[.327,.099,.073],fine?.014:0)
    if(fine&&j%2===1)plate(a,[u,.881,-1.918],back,.24,'HX '+(j+1),23+j)
  }
  for(const s of signs) {
    const x=3.371*s
    g.loft(resin,[[.211,.297,.183,.063],[.413,.319,.221,.058],[2.418,.304,.202,.061],
      [2.821,.512,.188,.071,.17],[3.197,.578,.162,.081,.498]], [x,0,-1.557],vertical)
    g.box(gun,[x,2.994,-.853],[.37,.302,.963],.056)
    g.box(salt,[x,1.72,-1.197],[.219,.923,.238],.049)
    for(const d of signs) {
      const u=x+.087*d
      g.pipe(steel,[u,.363,-1.271],[u,2.625,-1.234],.056,9)
      for(const y of [.633,1.238,2.301])g.band(nickel,[u,y,-1.253],-.047,.038,.086,0,.009,10,vertical)
    }
    g.box(gun,[x,1.813,-1.075],[.149,.47,.031],.012)
    g.box(m.glow,[x,1.844,-1.056],[.077,.147,.021])
    // Retractable nose cantilevers end at different depths over the
    // repair lane and the cycle racks. Neither carries a floor leg.
    const z=s>0?.938:.413
    g.beam(slate,[x,3.011,-.711],[x,3.114,z],.136,.13,.017)
    g.beam(steel,[x,2.147,-1.311],[x,3.063,z-.147],.081,.093)
    g.box(gun,[x,3.107,z],[.203,.147,.211],.027)
  }
  // Continuous plated eave with silicone joints at the existing ribs.
  for(let j=0;j<6;j++){
    const x=(j-2.5)*1.031
    const z=.458+j*.105
    g.beam(j===1?resin:tint(salt,.851+.144*noise(j)),[x,3.314,-.434],[x,3.153,z],.106,1.018)
    g.beam(gun,[x+.487,3.372,-.434],[x+.487,3.219,z],.063,.052)
    g.box(slate,[x,3.094,z],[1.027,.207,.141],fine?.021:0)
    g.box(gun,[x,3.042,z+.07],[.946,.071,.046],fine?.007:0)
    g.box(m.glow,[x,3.044,z+.096],[.832,.041,.013])
    if(fine)for(const d of signs)rivet(a,[x+.435*d,3.146,z+.07],nose,.014)
  }
  for(const s of signs) {
    const x=3.208*s
    g.box(cast,[x,3.136,s>0?.955:.454],[.406,.126,.164])
    a.tube(copper,[[x,3.12,s>0?.952:.433],[x,3.396,-.434],[x,3.162,-1.42],[x,2.386,-1.677]],.041,.122)
    g.box(resin,[x,3.258,-.461],[.287,.281,.247],.039)
  }
  // Snow guards and insulated return line.
  for(const z of [-1.208,-.845]) {
    const y=z< -1?2.946:3.259
    g.pipe(steel,[-3.149,y,z],[3.161,y,z],.051,10)
    for(let k=-3;k<=3;k++)g.box(cast,[k*1.031,y-.053,z],[.106,.212,.082],fine?.013:0)
  }
  // The drying circuit exhausts above the service lane through a
  // replaceable demister. The gallery beneath remains clear of drips.
  g.loft(slate,[[2.78,.333,.493,.074],[3.184,.396,.567,.048],[3.476,.334,.533,.059,-.286],
    [3.742,.361,.551,.084,-.341]],[1.699,0,-.966],vertical)
  g.box(gun,[1.699,3.714,-1.154],[1.364,.301,1.346],.057)
  g.box(resin,[1.699,3.866,-1.204],[1.467,.123,1.374],.027)
  g.box(slate,[1.698,3.699,-.482],[1.237,.246,.059])
  stamp(a,[1.698,3.703,-.4525],nose,'AIR 04',.139,chalk)
  for(let i=0;i<6;i++)g.box(i===4?zinc:cast,[1.699,3.614+i*.037,-1.84],[1.217,.018,.086])
  for(const s of signs) {
    const x=1.699+.567*s
    g.box(nickel,[x,3.906,-1.182],[.069,.09,1.407])
    g.beam(steel,[x,3.237,-.661],[x,3.611,-.542],.073,.077)
  }
}
const resin=metal.enamel(0x526871)

// Windward store. Used casings are sorted by section on an axle above
// the locks. A torn roller shutter stops grit from blowing through them.
export function breakerYard(job:Job,a:Yard) {
  main(job)
  const {g,fine}=job
  for(const x of [-3.36,.036,3.298]){
    slab(g,clay,[x,.216,-1.637],.487,.363,.823,.062)
    const cap:V=[x*.945,2.799,-1.441]
    g.beam(oxidized,[x,.25,-1.693],cap,.151,.229,.013)
    g.beam(gun,[x,.236,-1.385],cap,.107,.09)
    for(let j=0;j<3;j++){
      const u=x*(1-.017*j)
      g.box(cast,[u,.511+j*.773,-1.517],[.279,.089,.442])
      if(fine)g.pipe(nickel,[u,.51+j*.773,-1.406],[u,.51+j*.773,-1.271],.032,6)
    }
    g.box(steel,cap,[.317,.411,.479],.028)
  }
  // Canted spars carry a folded metal baffle above the roller casing.
  for(const x of [-3.173,-.148]){
    g.beam(gun,[x,2.058,-1.573],[x,3.628,-1.757],.123,.158)
    g.beam(copper,[x,2.579,-1.467],[x,3.801,-.353],.112,.113,.013)
    g.beam(steel,[x,3.571,-1.967],[x,3.813,-.265],.114,.157)
    g.pipe(steel,[x,.326,-1.687],[x,3.231,-1.794],.061,9)
  }
  for(let j=0;j<7;j++){
    const x=-1.66+(j-3)*.484
    const y=(z:number)=>3.67+.147*(z+1.87)
    const rows=Array.from({length:7},(_,k)=>{
      const u=x+.079*(k-3),z=k%2?-.325:-.341
      const h=k%2?.041:-.012
      return {a:[u,y(-1.91)+h,-1.91] as V,b:[u,y(z)+h,z] as V,n:unit([0,1,-.147])}
    })
    fold(g,tint(j===3?oldRed:oxidized,.916+.143*noise(j)),felt,rows,.026)
  }
  g.box(gun,[-1.683,3.719,-.352],[3.432,.123,.126])
  g.box(steel,[-1.681,3.648,-1.886],[3.43,.101,.113])
  const axis:V=[-1.661,3.363,-.928]
  g.pipe(gun,[-3.303,3.363,-.928],[.157,3.363,-.928],.081,11)
  for(const d of signs){
    g.box(copper,[-1.664+1.501*d,3.307,-.984],[.207,.222,.56],.017)
    g.beam(gun,[-1.664+1.501*d,2.726,-1.346],[-1.664+1.501*d,3.335,-.97],.111,.138)
  }
  for(let i=0;i<12;i++){
    const u=(i-5.5)*.203
    if(i===4||i===9)continue
    const r=.322+.067*noise(i)
    const p:V=[axis[0]+u,axis[1]-(r-.204),axis[2]]
    // Each casing hangs from its inner bead on the spindle.
    g.band(i===6?felt:rubber,p,-.065,.071,r,r-.069,fine?.02:0,fine?18:10)
    g.band(i===1?oldRed:cast,p,-.051,.048,r-.061,r-.13,0,fine?14:9)
    if(fine)g.band(i===5?copper:dark,p,-.021,.022,r+.004,r-.021,0,16)
  }
  // Slats hang from the rear roller, stopping short of the open channels.
  g.pipe(cast,[-3.247,2.436,-1.737],[.084,2.436,-1.737],.147,11)
  for(let i=0;i<9;i++){
    const y=2.26-i*.179
    g.box(tint(i===2?clay:oxidized,.77+.24*noise(i)),[-1.656,y,-1.755],[3.311,.171,.076],.011)
    g.box(i===4?oldRed:gun,[-1.654,y-.078,-1.789],[3.284,.028,.041])
  }
  for(const x of [-2.932,-1.289,-.361]){
    g.box(gun,[x,1.514,-1.813],[.072,1.851,.066])
    if(fine)for(let j=0;j<6;j++)g.pipe(nickel,[x,.817+j*.295,-1.819],[x,.817+j*.295,-1.869],.019,6)
  }
  g.box(copper,[-2.037,1.891,-1.823],[1.306,.376,.079],.019)
  stamp(a,[-2.037,1.884,-1.8625],back,'TYRES',.177,chalk)
  g.pipe(gun,[.09,2.699,-1.405],[3.122,2.814,-1.292],.101,11)
  // The offside storm stays pass behind the workbench.
  for(const z of [-1.568,-1.476]){
    cord(g,z< -1.5?cable:rubber,[-.108,3.531,z],[1.611,2.671,z],[2.716,3.079,.651],
      [2.91,3.914,1.371],.018,fine?17:9)
  }
  g.box(gun,[3.203,2.598,-1.271],[.471,.227,.417],.037)
}
