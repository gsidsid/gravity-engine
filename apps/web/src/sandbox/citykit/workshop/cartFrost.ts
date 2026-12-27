// Heated hose cabinet. The mouth faces the loose return. The rewind
// bell runs inside the opening in front of the insulated reel. Radii are
// measured about the actual winding axis, including the cold-wall liner.
import { type V } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard, nose, pair } from '../mobility/coachwork.ts'
import { at, brass, cast, charcoal, clock, dark, gun, nickel, rivet, screw,
  shade, side, steel, top } from '../mobility/machining.ts'
import { sector } from '../mobility/sectors.ts'
import { bleed, chip, fretting } from '../mobility/yardwear.ts'
import { stamp } from '../mobility/waybill.ts'
import { coat, cover, frame, hose, linen } from './tooling.ts'
import { chippedEdge, stain, union, wetBolt } from './repairWear.ts'

const ballast=metal.enamel(0x536772)
const frost=metal.grit(0x98a19f)
const lag=metal.cord(0x704831)
const ridge=metal.enamel(0x8a9186)

export function warmReel(a:Yard,p:V) {
  const {g,fine,tube}=a
  const lo=-2.674,hi=2.158,n=fine?38:16
  // Closed cut ends, bolted split line and a rolled outer return.
  sector(a,coat(a),p,nose,[[-.068,.168],[-.068,.184],[-.055,.194],
    [.097,.194],[.122,.178],[.122,.168]],lo,hi,42)
  sector(a,frame(a),p,nose,[[.105,.084],[.105,.178],[.124,.18],[.134,.164],[.134,.091]],lo+.016,hi-.015,42)
  g.band(ballast,p,.126,.158,.062,.021,fine?.005:0,n,nose)
  g.band(nickel,p,.149,.172,.041,.012,fine?.004:0,fine?24:9,nose)
  g.pipe(gun,at(p,nose,-.047,0,.168),at(p,nose,.047,0,.168),.016,fine?16:7)
  for(const s of pair){
    const x=-.158+s*.096
    g.beam(cast,[x,.364,.091],[x+s*.011,.422,.145],.038,.041,fine?.004:0)
  }
  tube(lag,[[-.074,.356,.198],[-.074,.407,.215],[-.016,.441,.229],
    [.033,.487,.176],[.017,.547,.158]],.009,.021)
  if(!fine)return
  sector(a,gun,p,nose,[[.126,.089],[.127,.1],[.138,.099],[.14,.091]],lo+.09,hi-.035,46)
  sector(a,steel,p,nose,[[.119,.163],[.122,.171],[.133,.169],[.136,.164]],lo+.12,hi-.13,44)
  sector(a,frost,p,nose,[[-.031,.193],[.069,.193],[.066,.196],[-.024,.197]],1.034,2.051,15)
  for(const angle of [lo+.178,-1.54,-.827,.096,.764,1.379,hi-.126]){
    const ax=clock(nose,angle),v=at(p,ax,.147,0,.134)
    screw(a,v,nose,.014,steel)
    g.box(stain,at(p,ax,.121,0,.134),[.002,.014,.005],.0006,ax)
  }
  for(let i=0;i<9;i++){
    const ax=clock(nose,-2.044+i*.103)
    g.box(dark,at(p,ax,.123,0,.134),[.004,.027,.008],.001,ax)
    g.box(i===5?brass:nickel,at(p,ax,.124,-.004,.136),[.0046,.031,.003],.0005,ax)
  }
  for(const d of [-.024,.032,.076]){
    sector(a,ballast,p,nose,[[d-.007,.19],[d-.007,.198],[d+.006,.198],[d+.006,.19]],-1.053,.937,21)
  }
  const temp=clock(nose,.187)
  cover(a,gun,at(p,temp,.129,0,.138),temp,.047,.079,.009,.006)
  for(let i=0;i<4;i++)g.box(i===3?stain:i===1?a.m.glow:cast,
    at(p,temp,.128,.012-i*.014,.138),[.004,.027,.008],.001,temp)
  stamp(a,at(p,temp,.129,.026,.138),temp,'TC',.012,linen)
  // Guide rollers at the exit are behind the hose's bend radius.
  for(const t of [lo,hi]) {
    const q=clock(nose,t)
    g.band(steel,at(p,q,.181,0),-.072,.136,.012,0,.002,12,nose)
    rivet(a,at(p,q,.181,0,.136),nose,.008,brass)
  }
  const connection:V=[.028,.525,.165]
  g.band(steel,connection,-.027,.012,.016,0,.002,12,top)
}

// An insulated readout hood opens toward the operator. A heated
// return is crimped to the vane on the lee side of the dial housing.
function visor(a:Yard) {
  const {g,fine,tube}=a
  const p:V=[.091,.915,-.019]
  g.loft(ballast,[[-.133,.13,.021,.009,0,-.018],[-.086,.16,.029,.014,0,-.004],
    [.082,.17,.018,.009],[.108,.161,.009,.005,0,-.01]],p,nose)
  cover(a,frame(a),[.091,.828,-.035],nose,.271,.18,.052,.026)
  for(const s of pair) {
    const x=.091+s*.12
    g.beam(ballast,[x,.747,.011],[x,.876,-.058],.028,.022,fine?.004:0)
    g.pipe(nickel,[x,.787,-.057],[x,.915,-.071],.012,fine?14:7)
    if(fine)screw(a,[x,.82,-.035],nose,.017)
  }
  tube(hose,[[.207,.894,-.114],[.238,.823,-.145],[.238,.617,-.158],[.183,.563,-.146],
    [.091,.539,-.163]],.008,.036)
  if(!fine)return
  cover(a,shade,[.091,.913,.087],nose,.24,.027,.028,.004)
  g.box(a.m.glow,[.091,.911,.088],[.213,.006,.004],.001)
  for(let j=0;j<7;j++)g.box(ridge,[.091+(j-3)*.041,.937,-.061],[.012,.015,.098],.002)
  chippedEdge(a,[.104,.92,.087],nose,.169,.005,314)
  const p0:V=[.237,.724,-.156]
  g.band(nickel,p0,-.022,.022,.017,.005,.003,14,top)
}
// The shoes project ahead of the heater box. Hardened trailing edges
// lose their finish first and the two warm channels collect mineral crust.
export function frostCart(a:Yard){
  const {g,fine,tube}=a
  visor(a)
  const returnPath:V[]=[[-.322,.188,-.038],[-.382,.188,-.038],[-.382,.188,-.209],
    [-.33,.286,-.338],[-.187,.361,-.296],[-.067,.452,-.209],[-.058,.686,-.135],
    [.015,.719,-.006]]
  tube(lag,returnPath,.013,.042)
  union(a,[-.339,.188,-.038],side(-1),.013)
  for(const s of pair) {
    const x=.263*s
    const b=side(s)
    const l:V=[s*.33,.059,.017]
    g.loft(steel,[[-.329,.053,.008,.003,0,-.047],[.251,.061,.009,.004,0,-.048],
      [.36,.061,.009,.004,0,.004],[.395,.055,.01,.004,0,.041]],l,nose)
    // Retaining spring and over-centre clamp for the replaceable shoe.
    g.beam(gun,[x+s*.019,.099,.219],[x+s*.078,.177,.152],.035,.03,fine?.004:0)
    g.pipe(cast,[x+s*.034,.143,.174],[x+s*.089,.143,.174],.015,fine?14:7)
    if(!fine)continue
    for(const k of pair){
      g.box(charcoal,[x+s*.013,.042,.01+k*.167],[.127,.058,.025],.004)
      wetBolt(a,[s*.322,.031,.01+k*.167],b,.011,.018,217+s*2+k)
    }
    for(let i=0;i<13;i++){
      const z=.267-i*.043
      g.box(i%4?gun:stain,[x+s*.059,.049,z],[.009,.011,.022],.0008)
    }
    for(let i=0;i<4;i++) {
      const q:V=[x+s*.001,.084,.046*i-.19]
      g.box(frost,q,[.08,.027,.023],.002)
    }
    g.band(nickel,[x,.143,.174],.083,.094,.024,0,.004,16,b)
    rivet(a,[x+s*.094,.143,.174],b,.011)
    bleed(a,[s*.342,.176,.034],b,.059,.026,456+s)
    chippedEdge(a,[s*.342,.142,-.024],b,.16,.017,344+s)
    fretting(a,[s*.322,.023,.013],b,.418,.015,19,945+s)
  }
  if(!fine)return
  cover(a,frame(a),[0,.479,-.198],nose,.195,.162,.057,.023)
  for(let i=0;i<8;i++) {
    const x=(i-3.5)*.02
    g.box(i===0?nickel:cast,[x,.474,-.191],[.01,.11,.021],.001)
  }
  for(const s of pair){
    g.box(steel,[.071*s,.413,-.218],[.021,.135,.051],.007)
    wetBolt(a,[.069*s,.53,-.198],nose,.009,.027,727+s)
  }
  chip(a,[.154,.289,.316],nose,.048,.026,504)
  for(let j=0;j<4;j++)bleed(a,[.133-j*.087,.193,.316],nose,.029,.013,831+j)
}
// Twin low-temperature diaphragm sensors above the body. A single
// gasket protects both capillary scales and the heater cut-in relay.
export function thermalMeter(a:Yard) {
  const {g,fine}=a
  const p:V=[.091,.826,.045]
  cover(a,coat(a),p,nose,.256,.132,.091,.009)
  cover(a,dark,at(p,nose,-.013,0,.006),nose,.191,.108,.025,.007)
  cover(a,metal.glass(0x22353b),at(p,nose,-.013,0,.008),nose,.177,.096,.007,.006)
  const pips=metal.optic(0xc2b77d)
  for(const k of pair){
    const x=.078+k*.041
    g.box(k<0?pips:ridge,[x,.824,.053],[.065,.006,.002])
    if(!fine)continue
    stamp(a,[x,.847,.053],nose,k<0?'113':'048',.017,k<0?pips:linen)
    stamp(a,[x,.797,.053],nose,k<0?'IN':'OUT',.011,ridge)
    for(let j=0;j<9;j++){
      const f=j<(k<0?7:4)
      g.box(f?(k<0?frost:linen):gun,[x+.0072*(j-4),.814,.053],[.0049,.006,.001])
    }
    wetBolt(a,[.197,.826+.046*k,.045],nose,.008,.01,k+91)
    rivet(a,[-.029,.826+.04*k,.045],nose,.004)
  }
  g.box(gun,[.197,.825,.045],[.021,.055,.021],.003)
  if(!fine)return
  g.box(brass,[.197,.839,.055],[.014,.013,.009],.001)
  for(let i=0;i<3;i++)g.box(ridge,[.197,.806+i*.008,.055],[.014,.003,.004])
  g.box(stain,[.079,.827,.053],[.002,.084,.002])
  chippedEdge(a,[.064,.769,.045],nose,.14,.005,791)
}
