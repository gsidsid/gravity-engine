// Alpine cycle bench. The shelf folds on the left channel, above the
// pump pedal. A spring-return work lamp reaches over the open work tray.
import { type V, along, tau } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard, nose, pair } from '../mobility/coachwork.ts'
import { at, brass, burnish, cast, charcoal, clock, dark, gun, nickel, oxide,
  rivet, screw, side, steel, top } from '../mobility/machining.ts'
import { sector, skin } from '../mobility/sectors.ts'
import { bleed, chip, fretting, rand } from '../mobility/yardwear.ts'
import { stamp } from '../mobility/waybill.ts'
import { coat, cover, frame, grip, journal, linen, oil, winding } from './tooling.ts'
import { chippedEdge, ferric, stain, wetBolt } from './repairWear.ts'

const plum=metal.enamel(0x694236), rag=metal.cord(0x736854)
const cord=metal.cord(0x38312b),worn=metal.grit(0x614e40)
function reflector(a:Yard) {
  const {g,fine}=a
  const p:V=[-.349,1.458,.142], q:V=[-.246,1.292,.105], b=along(p,q)
  // Rolled lip, recessed reflector and a separate spun reflector cone.
  g.turn(frame(a),p,[[-.021,0],[-.021,.033],[.034,.04],[.077,.04],
    [.103,.066],[.125,.08],[.137,.08],[.137,.073],[.111,.064],
    [.079,.034],[.06,0]],fine?30:10,b)
  g.band(nickel,p,.124,.141,.084,.073,fine?.002:0,fine?30:10,b)
  g.turn(metal.optic(0xf2d096),p,[[.102,0],[.102,.056],[.117,.067],
    [.124,.068],[.126,.056],[.126,0]],fine?28:9,b)
  g.band(gun,p,-.039,.01,.023,.011,fine?.003:0,fine?16:7,b)
  if(!fine)return
  g.band(brass,p,.032,.061,.044,.036,.001,18,b)
  for(let i=0;i<12;i++){
    const c=clock(b,i*tau/12)
    g.box(i===1?stain:gun,at(p,c,.04,0,.046),[.039,.014,.006],.001,c)
  }
  for(let i=0;i<7;i++){
    const c=clock(b,(i+.16)*tau/7)
    const start=at(p,c,.08,0,.135),end=at(p,c,.029,0,.176)
    g.beam(steel,start,end,.004,.004)
    rivet(a,start,c,.004,brass)
  }
  g.band(cast,p,.171,.182,.032,.022,.002,20,b)
  g.band(charcoal,p,.078,.099,.058,.031,.002,18,b)
  g.pipe(oxide,at(p,b,-.028,0,.02),at(p,b,-.051,0,.02),.009,12)
}

function lamp(a:Yard){
  const {g,fine,tube}=a
  const mount:V=[-.232,.961,-.34],elbow:V=[-.392,1.488,-.336],nosePin:V=[-.375,1.533,.087]
  g.pipe(steel,[-.115,.961,-.34],mount,.036,fine?16:7)
  g.beam(gun,nosePin,[-.349,1.458,.142],.031,.031,fine?.004:0)
  for(const sign of pair){
    const lower:V=[mount[0],mount[1],mount[2]+sign*.031]
    const turn:V=[elbow[0],elbow[1]+sign*.017,elbow[2]+sign*.021]
    const high:V=[nosePin[0],nosePin[1]+sign*.024,nosePin[2]]
    g.beam(coat(a),lower,turn,.022,.029,fine?.003:0)
    g.beam(sign<0?steel:coat(a),turn,high,.023,.02,fine?.003:0)
  }
  for(const p of [mount,elbow,nosePin]){
    const axis=side(-1)
    g.band(cast,p,-.036,.031,.044,0,fine?.004:0,fine?18:8,axis)
    if(!fine)continue
    journal(a,at(p,axis,0,0,.03),axis,.025)
    screw(a,at(p,axis,0,0,-.036),side(1),.025)
  }
  tube(cord,[[-.144,.776,-.383],[-.195,.84,-.384],[-.246,.997,-.402],
    [-.408,1.47,-.397],[-.42,1.556,-.294],[-.412,1.589,.055],
    [-.419,1.522,.146],[-.369,1.475,.148]],.007,.044)
  reflector(a)
  if(!fine)return
  // The two anchors close the pull of the extension spring across the
  // lower parallelogram. The conductor takes the outside of both pivots.
  const u:V=[-.296,1.052,-.354],v:V=[-.383,1.387,-.345]
  g.pipe(brass,[-.237,1.051,-.354],u,.009,10)
  g.pipe(steel,[-.341,1.387,-.345],v,.008,10)
  g.pipe(dark,u,v,.01,10)
  winding(a,u,along(u,v),.007,.338,.011,.002,23,nickel)
  const tag:V=[-.381,1.527,-.177]
  cover(a,gun,tag,side(-1),.123,.028,.04,.004)
  stamp(a,tag,side(-1),'24V',.015,linen)
  for(const z of [-.25,.019]){
    g.box(stain,[-.392,1.545,z],[.053,.049,.019],.004)
    wetBolt(a,[-.4185,1.544,z],side(-1),.008,.007,342+Math.round(z*1000))
  }
}

function tools(a:Yard) {
  const {g,fine}=a
  // Grease cup, bent tyre lever and a short reversible ratchet.
  const cup:V=[-.43,.825,-.152]
  g.band(nickel,cup,-.006,.068,.061,0,fine?.005:0,fine?22:8,top)
  g.band(plum,cup,.008,.053,.063,.057,fine?.001:0,fine?20:8,top)
  g.band(oil,cup,.063,.072,.054,0,fine?.002:0,fine?16:7,top)
  const p:V=[-.418,.856,-.074]
  g.pipe(nickel,[-.418,.856,-.067],[-.418,.856,.127],.012,fine?14:6)
  grip(a,p,nose,.103,.021,ferric)
  const head:V=[-.418,.85,.137]
  g.band(cast,head,-.023,.031,.036,.014,.003,fine?20:7,top)
  g.band(nickel,head,-.024,.039,.022,0,.002,fine?14:6,top)
  if(!fine)return
  g.band(steel,cup,.058,.075,.061,.051,.002,24,top)
  const q:V=[-.43,.858,-.088]
  cover(a,tallowInk,q,nose,.063,.029,.011,.004)
  stamp(a,q,nose,'GRE',.014,linen)
  g.band(stain,head,.038,.043,.016,.009,.001,16,top)
  g.box(charcoal,[-.42,.893,.146],[.016,.014,.034],.002)
  g.band(nickel,head,.04,.051,.009,0,.001,8,top)
  for(const x of [-.325,-.352]){
    a.tube(x<-.34?steel:burnish,[[x,.84,-.113],[x,.836,-.012],[x,.866,.132],[x,.884,.163]],.009,.022)
    g.beam(gun,[x,.842,-.176],[x,.839,-.073],.021,.019,.002)
    g.box(steel,[x,.883,.161],[.021,.013,.042],.003)
  }
  const c:V=[-.501,.842,.135]
  sector(a,steel,c,top,[[-.012,.021],[-.009,.037],[.008,.037],[.012,.021]],-.84,3.95,19)
  g.beam(nickel,[-.5,.842,.117],[-.507,.843,-.04],.017,.021,.003)
  g.band(nickel,[-.507,.842,-.036],-.011,.009,.022,.014,.001,16,top)
  const roll=rand(701)
  for(let i=0;i<11;i++){
    g.band(oil,[-.532+.202*roll(),.832,-.124+.17*roll()],-.0012-i*.00011,.00137+i*.00016,
      .004+.005*roll(),0,0,7,top)
  }
}
const tallowInk=metal.grit(0x54493b)
function shelf(a:Yard) {
  const {g,fine}=a
  // Channel saddle and front stay. The two arms return to the upright,
  // independently of the moving silver carriage.
  const x=-.412,z=-.016
  cover(a,gun,[-.169,.756,-.356],side(-1),.129,.292,.067,.012)
  g.beam(frame(a),[-.145,.808,-.356],[x,.805,-.174],.048,.051,fine?.006:0)
  g.beam(cast,[-.158,.634,-.357],[-.398,.779,.081],.027,.031,fine?.004:0)
  g.pipe(steel,[-.54,.796,-.214],[-.321,.796,-.214],.021,fine?16:7)
  cover(a,frame(a),[x,.827,z],top,.309,.46,.037,.022)
  cover(a,worn,[x,.833,z],top,.271,.419,.019,.013)
  cover(a,coat(a),[x,.832,.219],nose,.304,.073,.023,.009)
  for(const s of pair) {
    const u=x+s*.147
    g.box(charcoal,[u,.85,z],[.012,.057,.447],fine?.003:0)
    if(!fine)continue
    const p:V=[x+s*.124,.849,.219]
    wetBolt(a,p,nose,.01,.032,499+s)
    wetBolt(a,[-.169,.756+s*.108,-.356],side(-1),.016,.021,s+99)
    rivet(a,[u,.8785,.152],top,.005)
  }
  tools(a)
  // A wiped rag drapes over the near channel. The selvage follows the
  // creased surface down the vertical return and curls away from the pan.
  const fabric=(u:number,v:number):V=>{
    const t=Math.max(0,v-.21)/.79
    const k=Math.min(1,v/.21)
    const x=-.474-.096*k-.007*Math.sin(u*16+v*1.83)-.008*t
    const y=.861+.031*Math.sin(.57*Math.PI*k)-.207*t+.006*Math.cos(11*u+v*3)-.019*u*t
    const z=-.163+.171*u+.019*t*Math.sin(3*u+.8)
    return [x,y,z]
  }
  skin(a,rag,worn,fabric,14,15,.005)
  if(!fine)return
  for(const u of [.068,.912]){
    const line=Array.from({length:13},(_,j)=>fabric(u,j/12))
    a.tube(stain,line,.002,.0035)
  }
  chippedEdge(a,[x,.809,.219],nose,.241,.016,186)
  stamp(a,[x-.01,.84,.219],nose,'TC 19',.025,linen)
  bleed(a,[-.332,.853,.219],nose,.039,.016,717)
  fretting(a,[x,.86,.219],nose,.218,.009,13,87)
}

export function pumpBench(a:Yard) {
  lamp(a)
  shelf(a)
  if(!a.fine)return
  const {g}=a
  // A sprung tooth backs up the hydraulic seal. Its small release lug
  // faces the pedal so a failed check valve cannot drop the carriage.
  const c:V=[.163,1.135,-.331]
  g.band(stain,c,-.037,.017,.052,.013,.003,18)
  g.band(nickel,c,-.042,.053,.018,0,.002,14)
  g.beam(cast,c,[.194,1.051,-.294],.028,.026,.004)
  g.pipe(brass,[.177,1.068,-.314],[.113,1.073,-.328],.016,12)
  g.beam(oxide,[.196,1.057,-.292],[.24,1.105,-.261],.019,.021,.002)
  g.pipe(gun,[.232,1.098,-.267],[.255,1.121,-.253],.014,14)
  screw(a,[.216,1.135,-.331],side(1),.024)
  for(const s of pair){
    const x=s*.128
    wetBolt(a,[x,.3,-.3035],nose,.012,.059,241+s)
    bleed(a,[x,.372,-.3035],nose,.077,.022,944+s)
    for(const j of [0,1])chippedEdge(a,[x,.66+.167*j,-.3035],clock(nose,Math.PI/2),.12,.024,241+8*j+s)
    chip(a,[x,.752,-.3035],nose,.027,.094,54+s)
    const u=.293*s
    g.band(stain,[u,.145,-.346],-.003,.012,.029,.012,.001,16,top)
    rivet(a,[u,.157,-.346],top,.015,steel)
    g.beam(tallowInk,[u,.113,-.037],[u,.104,.195],.016,.035,.002)
  }
}
