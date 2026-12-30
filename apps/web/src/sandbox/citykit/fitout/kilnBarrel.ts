import { metal } from '../../port/metalwork'
import { Z, type V } from '../../vessel/geometry'
import { pair, seal, soot } from '../tenants/workbench'
import { brass, nickel, steel, coal, vertical } from '../merchants/diningRoom'
import { tradeStamp } from './kilnSlip'
import type { Bank } from './slipBanks'

const lacquer=metal.enamel(0x581e22),red=metal.enamel(0xa33a28)
const insert=metal.carbon(0x242832),slate=metal.enamel(0x415159)
const oxide=metal.satin(0x51473e),gun=metal.turned(0x464743)
const bright=metal.turned(0xb4b7ac),zinc=metal.satin(0x838d89)
const stamp=metal.ceramic(0xeabe87),ivory=metal.ceramic(0xb8b9a8)

// The pointer, dial and rolled bezel are three separate elevations.
// Each enamel graduation turns down into the dial at the outer edge.
// Leave a free arc below for the pivot shroud and the start stop.
function manometer(r:Bank,u:number,y:number) {
  const {t,at,box}=r
  const center=at(u,y,0),n=28
  t.turn(gun,center,[[.535,.164],[.639,.164]],n,r.view)
  t.turn(bright,center,[[.631,.162],[.654,.177],[.679,.165],
    [.68,.148],[.653,.145]],n,r.view)
  const point=(v:number,a:number,d:number):V=>at(u+v*Math.sin(a),y+v*Math.cos(a),d)
  const face=Array.from({length:n},(_,j)=>point(.15,2*Math.PI*j/n,.66))
  t.face(face,ivory,Z)
  for(let j=0;j<=24;j++){
    const a=-2.2+j*4.4/24,k=j%4===0?.037:.017
    const length=j%4===0?.096:.118
    t.face([point(.143,a-k,.6599),point(.143,a+k,.6599),
      point(length,a+k,.6625),point(length,a-k,.6625)],j>=21?red:soot,Z)
  }
  t.face([point(.057,3.498,.666),point(.055,4.11,.666),
    point(.132,.639,.666),point(.132,.688,.666)],lacquer,Z)
  t.turn(gun,center,[[.649,.023],[.67,.023],[.67,0]],10,r.view)
  box(soot,u-.001,y-.068,.661,.083,.024,.005)
  box(red,u+.02,y-.068,.663,.024,.012,.004)
}

// Pressure telltale and inspection bay share a seal over the recessed
// service panel. The two hinge leaves sit on the side facing the drum.
function control(r:Bank,u:number) {
  const {box,t,at,pan,wear}=r
  box(insert,u,1.764,.335,.564,1.51,.408)
  box(steel,u,1.86,.522,.526,1.244,.063)
  pan(slate,u+.011,1.958,.551,.483,.948,.077,.032)
  pan(coal,u-.008,2.138,.586,.395,.416,.031,.031)
  manometer(r,u-.008,2.141)
  const a=u-.239
  for(const y of [1.757,2.321]){
    box(gun,a,y,.581,.058,.152,.058)
    t.turn(zinc,at(a,0,.609),[[y-.083,.019],[y+.081,.019],
      [y+.081,0]],7,vertical)
  }
  // Parallel stainless rain lips seen from underneath. The machined
  // flat above receives the lip of the top blade.
  box(soot,u+.014,1.765,.575,.328,.218,.073)
  for(let j=0;j<4;j++){
    const y=1.683+.047*j
    t.face([at(u-.136,y+.047,.608),at(u+.158,y+.047,.608),
      at(u+.158,y,.644),at(u-.136,y,.644)],j===3?nickel:steel,[0,1,1])
  }
  box(lacquer,u+.022,1.558,.583,.383,.066,.047)
  box(brass,u-.074,1.558,.608,.061,.042,.018)
  // Captive return slot. The spring blade projects over the black
  // throat and the projecting sill returns below the receiving card.
  box(soot,u,1.304,.549,.422,.169,.071)
  box(gun,u,1.241,.612,.411,.038,.167)
  box(zinc,u-.021,1.339,.592,.304,.027,.043)
  box(oxide,u-.053,1.284,.616,.159,.044,.171)
  box(nickel,u-.061,1.283,.695,.126,.015,.02)
  wear(u,1.255,.6955,.335,.022,7,156)
  box(slate,u,1.117,.537,.476,.143,.049)
}

// The cut-down head carries only the isolation block and removable
// brass badge. A short throw actuator sits to its right, with its
// steel follower running back to the pressure line.
function head(r:Bank,a:number,z:number){
  const {at,t,box,wear}=r
  // Receiver, insulating break, bonnet. Their cheeks meet inside
  // the plate rather than closing off the top of the barrel.
  t.turn(seal,at(a,0,z),[[2.055,.234],[2.091,.259],[2.18,.259]],24,vertical)
  t.turn(zinc,at(a,0,z),[[2.119,.246],[2.137,.288],[2.181,.288]],24,vertical)
  box(steel,a+.022,2.212,.424,1.088,.132,.612)
  box(soot,a+.023,2.198,.716,1.123,.043,.064)
  box(bright,a-.074,2.218,.742,.822,.015,.025)
  box(slate,a-.132,2.375,.393,.821,.208,.57)
  box(oxide,a-.13,2.452,.583,.872,.063,.269)
  box(gun,a-.136,2.369,.681,.822,.246,.145)
  // Preserve the sign plane and field of view under the work light.
  r.pan(lacquer,a-.132,2.373,.747,.792,.221,.044,.026)
  tradeStamp(r,a-.128,2.372,.769,.628,.166,stamp)
  for(const s of pair)t.turn(bright,at(a-.132+s*.362,2.374,0),
    [[.766,.012],[.775,.012],[.775,0]],6,r.view,0,Math.PI*2,true)
  wear(a-.135,2.48,.769,.667,.009,9,46)
  box(coal,a+.392,2.369,.388,.204,.192,.426)
  t.turn(oxide,at(a+.388,2.366,0),[[.547,.083],[.674,.083],
    [.688,.066],[.688,0]],12,r.view)
  t.turn(brass,at(a+.388,2.366,0),[[.671,.046],[.704,.046],[.704,0]],8,r.view)
  box(gun,a+.388,2.366,.706,.052,.009,.015)
  box(zinc,a+.402,2.26,.578,.271,.017,.163)
  t.turn(steel,at(a+.043,0,.258),[[2.446,.175],[3.301,.175]],12,vertical)
  t.turn(gun,at(a+.043,0,.258),[[2.822,.169],[2.837,.205],
    [2.989,.205],[3.004,.169]],12,vertical)
}

// Vacuum dispatch carrier. Rolled stainless ends crimp onto the dark
// anodised barrel. A full-width bent handle locks over the hatch seam
// between two bronze bearings. Latch, handle and lid stay inside the
// front jamb even with the latching tongue in its released position.
function carrier(r:Bank,a:number,z:number){
  const {at,t,box}=r
  const axis=at(a,0,z)
  // The shoe, contact foot, pressure jacket, piston and bell meet along
  // the same vertical axis. The hard-edged V rings capture both ends.
  t.turn(gun,axis,[[1.2,.301],[1.28,.301],[1.308,.27],[1.309,.234]],24,vertical)
  // Use matching stations through the shoe, jacket and locking rings.
  // Mismatched phases would leave serrations along the sealed joint.
  t.turn(oxide,axis,[[1.309,.234],[2.055,.234]],24,vertical)
  for(const s of pair){
    const y=1.682+s*.311
    t.turn(zinc,axis,[[y-.043,.229],[y-.027,.255],[y+.027,.255],
      [y+.042,.229]],24,vertical)
    // The hinge spine and opposite spring clip have different reaches.
    box(gun,a-.039,y,.692,.292,.063,.078)
    box(lacquer,a+.119,y,.651,.094,.065,.071)
    box(zinc,a-.03,y,.727,.176,.039,.038)
  }
  // A recessed backplate behind two linked over-centre catches.
  r.pan(slate,a-.02,1.686,.673,.174,.508,.057,.021)
  box(coal,a-.012,1.69,.699,.079,.449,.023)
  for(const y of [1.502,1.865]){
    box(gun,a-.079,y,.726,.126,.062,.113)
    box(brass,a-.029,y,.759,.071,.045,.112)
    t.turn(nickel,at(0,y,.785),[[a-.084,.021],[a+.025,.021],
      [a+.025,0]],9,r.across)
  }
  t.turn(seal,at(a-.028,0,.792),[[1.489,.023],[1.879,.023]],9,vertical)
  box(steel,a+.138,1.699,.653,.081,.345,.082)
  t.turn(bright,at(a+.139,1.711,0),[[.685,.048],[.723,.048],[.723,0]],12,r.view)
  // The pivot straddles the guide shoe without entering the knuckles.
  t.beam(red,at(a+.137,1.708,.719),at(a+.189,1.813,.726),.022,.025)
  t.turn(gun,at(a+.139,1.711,0),[[.716,.012],[.736,.012],[.736,0]],8,r.view)
}

export function capsule(r:Bank){
  const {box,t,at,lamp}=r
  const x=2.326,z=.461,a=x-.306
  box(steel,x,1.813,.144,2.071,1.749,.247)
  box(insert,x-.201,1.782,.264,1.548,1.26,.116)
  // Sliding plinth with replaceable polymer stops. The stationary
  // guides carry the upper inlet and leave the carrier entirely free.
  box(slate,a,1.104,.423,1.038,.213,.709)
  box(seal,a,1.118,.776,.963,.11,.056)
  box(zinc,a-.154,1.125,.803,.527,.055,.019)
  box(soot,a-.143,1.121,.811,.484,.019,.011)
  box(brass,a-.279,1.125,.819,.078,.036,.022)
  box(gun,a+.302,1.126,.806,.22,.076,.036)
  for(const s of pair){
    const p=a+s*.432
    box(gun,p,1.744,.32,.144,1.208,.168)
    t.turn(zinc,at(p,0,.411),[[1.224,.029],[2.19,.029]],9,vertical)
    box(steel,p,1.268,.465,.141,.142,.38)
    box(oxide,p,1.28,.638,.11,.069,.068)
    box(lacquer,p+.008,1.31,.591,.07,.026,.186)
    box(s<0?brass:red,a+.298+.053*s,1.126,.823,.042,.016,.012)
  }
  carrier(r,a,z)
  head(r,a,z)
  control(r,x+.661)
  for(const p of [1.631,3.112])box(steel,p,2.812,.315,.075,.112,.589)
  lamp(2.323,2.665,.538,1.697,1.405)
}
