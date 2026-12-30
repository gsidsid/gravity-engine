import { type V, Z } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { pair, seal, soot, zinc } from '../tenants/workbench'
import { ash, brass, chalk, clay, coal, elm, flax, jade, nickel, paper,
  rust, steel, tea, vertical } from '../merchants/diningRoom'
import { type Room, claywash, gun, kiln, opal, pearl, plaster, slate, soffit, taskbar, trestle } from './refectoryKit'

const biscuit=metal.grit(0xc69872),wax=metal.grit(0xf2e3cc)
const coil=metal.optic(0xf57432),graphite=metal.carbon(0x383231)

// The second workshop is a commercial firing service. Its electric kiln
// closes on a sprung refractory door, with the ware car running under it.
// The dampers are on the service gallery, well away from the ware table.
export function heatTreatment(r:Room,x:number){
  const {t,at,box,ice,dry}=r
  const enamel=ice?pearl:dry?tea:slate
  const door=ice?jade:dry?steel:rust
  box(soot,x,.21,.902,2.328,.395,1.436)
  box(gun,x,.399,.865,2.483,.143,1.527)
  r.pan(enamel,x,1.472,.786,2.29,2.054,1.399,.124)
  r.pan(graphite,x,1.456,1.501,1.983,1.859,.169,.098)
  r.pan(steel,x,1.464,1.593,1.817,1.686,.153,.083)
  r.pan(door,x,1.469,1.665,1.674,1.531,.117,.079)
  box(gun,x,1.207,1.718,1.483,.751,.056)
  box(kiln,x,1.215,1.748,1.382,.691,.036)
  box(door,x,1.206,1.774,1.242,.522,.061)
  // Raised fire inspection port, lip and a small witness aperture.
  t.turn(nickel,at(x,1.946,1.677),[[0,.159],[.089,.186],[.144,.166],
    [.153,.103],[.073,.091]],14,r.view)
  t.pipe(coal,at(x,1.946,1.711),at(x,1.946,1.793),.115,12)
  t.pipe(coil,at(x,1.946,1.776),at(x,1.946,1.809),.074,13)
  for(const s of pair){
    const u=x+.727*s
    t.pipe(steel,at(u,.081,.738),at(u,.081,2.561),.054,8)
    box(gun,u,.04,1.89,.173,.057,1.501)
    const y=1.471+.483*s
    box(zinc,x-.884,y,1.638,.411,.226,.163)
    t.pipe(brass,at(x-.989,y-.159,1.689),at(x-.989,y+.161,1.689),.074,10)
    box(gun,x+.869,y,1.678,.401,.102,.219)
    t.pipe(steel,at(x+.769,y,1.665),at(x+.769,y,1.901),.031,8)
    box(steel,x+s*.726,2.581,.728,.441,.31,.617)
  }
  t.pipe(nickel,at(x+.769,.963,1.884),at(x+.769,1.979,1.884),.052,9)
  t.pipe(seal,at(x+.769,1.247,1.884),at(x+.769,1.657,1.884),.071,9)
  box(steel,x,2.749,.698,1.853,.244,.636)
  t.loft(gun,[[2.847,.896,.277,.043],[3.043,.411,.243,.063],[soffit,.407,.246,.054]],
    at(x,0,.711),vertical)
  const u=x+1.578
  box(steel,u,1.352,.629,.619,2.661,.926)
  box(gun,u,1.501,1.144,.594,1.931,.139)
  box(ice?slate:steel,u,1.434,1.212,.502,1.582,.074)
  box(coal,u,1.816,1.251,.461,.231,.04)
  box(coil,u-.027,1.82,1.273,.293,.083,.019)
  for(const s of pair){
    t.pipe(s===1?rust:chalk,at(u+.106*s,1.406,1.246),at(u+.106*s,1.406,1.335),.077,9)
    t.pipe(nickel,at(u+.137*s,2.631,.729),at(u+.137*s,soffit,.729),.037,8)
  }
  for(let j=0;j<4;j++)box(seal,u,.828+j*.069,1.25,.347,.036,.022)
  taskbar(r,x+.093,2.109,2.267,2.72,true)
}

// A recirculating clay reclaim tank with gravity filter tray and the
// gate of a small pugmill. The drain falls directly into the slop pail.
export function reclaim(r:Room,x:number,z:number){
  const {at,t,box}=r
  trestle(r,x,z,1.731,.744,steel,.796,true)
  const a=x+.202
  box(tea,a,.849,z,.964,.219,.563)
  t.pipe(gun,at(a-.697,1.137,z),at(a+.396,1.137,z),.221,12)
  t.pipe(nickel,at(a+.334,1.137,z),at(a+.426,1.137,z),.234,12)
  t.pipe(claywash,at(a-.874,1.137,z),at(a-.676,1.137,z),.128,11)
  t.loft(steel,[[1.274,.147,.139,.022],[1.461,.154,.154,.031],
    [1.717,.363,.276,.029],[1.756,.364,.278,.022]],at(a,0,z),vertical)
  box(kiln,a,1.751,z,.624,.023,.466)
  box(chalk,a,1.106,z+.217,.428,.146,.046)
  t.pipe(rust,at(a+.127,1.115,z+.234),at(a+.127,1.115,z+.281),.047,8)
  t.turn(flax,at(x-.547,.737,z),[[0,0],[0,.129],[.283,.176],[.316,.187],[.325,.158],
    [.061,.109],[.059,0]],12,vertical)
  t.pipe(ash,at(x-.547,.791,z),at(x-.547,.93,z),.127,11)
  taskbar(r,x,z+.129,1.703,2.363,true)
}

// Portable board rack on casters, with a heavy canvas skin draped back
// off the drying area. Tangent folds touch the rail at different depths.
export function dryer(r:Room,x:number,z:number){
  const {box,t,at}=r
  for(const s of pair){
    const u=x+.916*s
    for(const k of pair){
      const v=z+.329*k
      t.pipe(gun,at(u-.061,.099,v),at(u+.057,.099,v),.089,9)
      box(steel,u,1.378,v,.067,2.538,.065)
    }
    t.beam(nickel,at(u,.251,z-.322),at(u,2.524,z+.324),.04,.054)
  }
  box(gun,x,2.604,z,2.014,.099,.748)
  for(const [j,y] of [.224,.748,1.363,2.09].entries()){
    box(j%2?elm:ash,x,y,z,1.977,.076,.732)
    if(j===3)continue
    const a=x-.181+j*.316
    box(j===0?flax:paper,a,y+.094,z,.586,.138,.58)
    t.turn(j===1?biscuit:plaster,at(a,y+.149,z),[[0,0],[.015,.094],[.18,.146],
      [.283,.114],[.31,.069],[.313,.042],[.206,.069],[.197,0]],10,vertical)
  }
  const tip=(i:number,j:number):V=>at(x-.977+.107*i-.027*j,
    j===0?2.591:j===1?1.529:.401+.217*Math.cos(i*.241),
    z+.427+Math.sin(i*2.175)*.037-(j===0?.076:0))
  for(let i=0;i<5;i++)for(let j=0;j<2;j++)
    t.face([tip(i,j),tip(i+1,j),tip(i+1,j+1),tip(i,j+1)],i%2?flax:wax,Z)
  box(steel,x-.757,2.563,z+.362,.604,.097,.109)
  box(opal,x+.231,2.547,z+.266,1.243,.043,.101)
  r.light(x+.193,2.521,z+.363,.89,.972)
}

// Cold-side cooling racks on porcelain insulators. Channels take a tray
// without any of the cart wheels crossing the firing rails.
export function coolingRack(r:Room,x:number){
  const {box,t,at}=r
  box(slate,x,1.311,.146,2.315,2.599,.141)
  for(const s of pair){
    box(steel,x+s*.976,1.435,.353,.107,2.139,.494)
    for(const y of [.571,1.177,1.771]){
      t.pipe(chalk,at(x+s*.825,y,.18),at(x+s*.825,y,.571),.067,8)
      box(coal,x+s*.86,y,.473,.232,.043,.071)
    }
  }
  for(const [j,y] of [.616,1.226,1.817].entries()){
    box(j%2?steel:claywash,x,y,.503,1.847,.051,.572)
    if(j===2)continue
    const u=x+(j===1?.483:-.206)
    box(clay,u,y+.089,.49,.782,.151,.454)
    box(biscuit,u+.054,y+.192,.508,.619,.081,.498)
  }
  box(gun,x,2.489,.471,2.15,.179,.759)
  box(r.lamp,x,2.389,.617,1.715,.041,.156)
  r.light(x,2.359,.723,1.359,1.075)
}
