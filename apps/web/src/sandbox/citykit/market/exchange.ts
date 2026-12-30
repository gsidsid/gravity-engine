// A deposit station for refill stock. Empty bottles stand on a drain,
// roll through the frost hatch or wait under the salvage compactor.
import { type V, type Axes, type Coating, X, Z, add, mul } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Bench, sides, forward, upright, web, coal } from './craft.ts'
import { aged, ash, blueing, bolt, boltSet, capHook, iron, label, latch, nickel, plate, scuffs, vent } from './fabrication.ts'
import { harness, haze, linen, mesh, mill, oxide, patch, pewter, runoff, scale, tar } from './salvage.ts'
import { flaps, punch, shoe } from './machinery.ts'
import { arch } from './architecture.ts'
import { letters } from './signs.ts'
import { pressHead, striker } from './printRoom.ts'
import { russet } from './wearKit.ts'
import { wheel } from './editions.ts'

const amber=metal.glass(0x573c2a), green=metal.glass(0x2b4a3b),grey=metal.glass(0x3b4347)

export function empty(b:Bench,c:V,body:Coating,axis:Axes=upright){
  const {g,fine,n}=b
  // Hollow finish, with a thicker punt and an actual rolled mouth. The
  // label is paper in the wet zone and an etched neck on sideways stock.
  g.turn(body,c,[[0,0],[0,.049],[.009,.061],[.196,.061],[.214,.054],[.239,.031],[.292,.024],[.301,.029],[.308,.028],[.31,.019],[.274,.018],[.241,.025],[.202,.05],[.032,.052],[.017,0]],n,axis)
  g.band(aged(linen,.849),c,.063,.159,.0627,.059,0,n,axis)
  g.band(mill,c,.178,.191,.063,.06,0,n,axis)
  if(fine){
    g.band(aged(nickel,.713),c,.273,.29,.0266,.022,0,n,axis)
    if(axis===upright){
      const p=add(c,mul(Z,.061))
      g.box(aged(linen,.922),add(p,[0,.116,0]),[.071,.066,.013],.004)
      label(b,add(p,[0,.116,.0065]),.062,.056,'D',linen,tar,true)
    }
  }
}

function wetRack(b:Bench){
  const {g,m,fine,tube}=b
  shoe(b,0,-.019,1.238,.889,.146,mill)
  g.box(m.frame,[0,.451,-.146],[1.012,.689,.526],.026)
  g.box(iron,[0,.801,-.016],[1.157,.112,.788],.019)
  for(const s of sides){
    const x=s*.534
    g.box(aged(m.inlay,.657),[x,.511,.127],[.117,.626,.529],.013)
    g.box(blueing,[x,.331,.146],[.134,.078,.551],.011)
    g.box(iron,[x,.641,.163],[.134,.077,.526],.01)
    g.box(mill,[x,1.113,-.183],[.091,.742,.141],.009)
    tube(aged(m.trim,.693),[[x,1.485,-.141],[x,1.247,.199],[x,.882,.199]],.023,.071)
    if(fine){
      bolt(b,[x,.318,.4215],.026)
      bolt(b,[x,.645,.426],.027)
      runoff(b,[x,.617,.3915],Z,.058,.21,oxide,34+s)
    }
  }
  g.box(aged(m.panel,.715),[0,.48,.158],[.913,.508,.159],.024)
  g.box(blueing,[0,.51,.247],[.831,.379,.053],.014)
  capHook(b,[0,.578,.2735],.477,.091)
  label(b,[0,.414,.2735],.387,.103,'DRAIN',linen,tar,true)
  for(const s of sides)latch(b,[s*.33,.491,.2735])
  for(let i=-6;i<=6;i++)g.box(i%3?aged(pewter,.82):iron,[i*.077,.859,.05],[.061,.019,.594],.004)
  for(let i=-2;i<=1;i++){
    const x=.15*i-.098
    empty(b,[x,.867,(i%2?.143:.112)],i===1?amber:i===0?grey:green)
  }
  g.box(aged(m.panel,.697),[0,1.293,-.226],[1.054,.86,.286],.025)
  g.box(tar,[-.201,1.041,-.081],[.578,.404,.074],.014)
  for(const s of sides)g.box(nickel,[-.201+s*.303,1.045,-.056],[.027,.382,.136],.008)
  g.box(iron,[.311,1.139,-.023],[.369,.551,.246],.021)
  g.pipe(mill,[.307,1.073,.082],[.307,1.073,.166],.071,10)
  wheel(b,[.307,1.073,.192],.142)
  label(b,[.31,1.306,.1],.239,.065,'TURN',linen,tar,true)
  flaps(b,[-.239,1.459,-.083],.139,'004')
  punch(b,[.219,1.514,-.083],'04')
  web(b,m.frame,0,1.177,.031,[[1.671,-.389],[1.776,-.051],[1.716,.26],[1.677,.272]])
  if(fine){
    for(const s of sides)patch(b,[s*.527,1.48,-.215],[s,0,0],.187,.293,mill)
    g.box(haze,[0,.825,.386],[.974,.079,.038],.008)
    runoff(b,[0,.849,.405],Z,.823,.065,tar,17,25)
    scuffs(b,[-.428,.817,.405],X,Z,.822,.017,47,nickel,17)
  }
}

function seal(b:Bench){
  const {g,m,n,fine}=b
  const c:V=[0,0,-.095]
  g.turn(aged(m.frame,.891),c,[[0,0],[0,.385],[.137,.385],[.192,.348],[.687,.302],[.776,.35],[.845,.365],[.875,0]],n*2,upright)
  g.band(aged(m.panel,.819),c,.232,.591,.352,.313,.022,n*2,upright)
  g.band(m.inlay,c,.521,.564,.367,.337,.006,n,upright)
  g.box(blueing,[0,.381,.237],[.364,.186,.107],.023)
  label(b,[.046,.398,.2905],.189,.084,'ICE BOX',linen,tar,true)
  latch(b,[-.099,.381,.2905])
  const throat:V=[0,1.133,-.061]
  g.band(m.inlay,throat,-.406,.27,.414,0,.047,n*2,forward)
  g.turn(aged(m.panel,.891),throat,[[.216,.397],[.329,.419],[.379,.384],[.381,.271],[.336,.238],[.236,.223]],n*2,forward)
  g.band(tar,throat,.248,.282,.252,0,.007,n,forward)
  g.band(iron,throat,.276,.381,.216,.178,.008,n,forward)
  for(const s of sides){
    g.box(aged(m.frame,.834),[.394*s,1.095,-.09],[.193,.581,.531],.052)
    g.box(ash,[.394*s,1.096,.161],[.11,.367,.104],.022)
    g.box(coal,[.394*s,1.097,.212],[.073,.296,.03],.008)
    g.box(m.glow,[.394*s,1.092,.226],[.017,.258,.009])
    g.pipe(nickel,[.063*s,1.041,.201],[.063*s,1.041,.491],.043,n)
    if(fine)patch(b,[s*.4905,1.098,-.094],[s,0,0],.351,.347,aged(m.inlay,.772))
  }
  empty(b,[0,1.119,.535],aged(m.panel,.626),[[0,0,-1],[0,1,0],X])
  g.box(mill,[0,1.603,-.121],[.719,.334,.467],.045)
  plate(b,[0,1.625,.128],.601,.208,.106,blueing,.023)
  g.box(m.glass,[0,1.629,.173],[.492,.154,.049],.01)
  letters(b,'SCAN 2',[0,1.628,.199],.083,m.signal)
  if(fine){
    boltSet(b,[0,1.625,.181],.527,.148,.025)
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6
      bolt(b,[.316*Math.sin(a),1.133+.316*Math.cos(a),.319],.026)
    }
  }
}

function crush(b:Bench){
  const {g,m,n,fine}=b
  shoe(b,0,-.048,1.086,.778,.143,aged(scale,.747))
  g.box(aged(russet,.795),[0,.424,-.071],[.877,.626,.645],.027)
  g.box(aged(iron,.861),[0,.784,-.059],[1.023,.154,.683],.019)
  vent(b,[-.149,.447,.2515],.398,.332,mill,5)
  g.box(mill,[.218,.455,.257],[.274,.41,.069],.019)
  label(b,[.217,.545,.2915],.19,.073,'ALU',linen,tar,true)
  latch(b,[.22,.393,.2915])
  const path:[number,number][]=[[-.358,.811],[-.358,1.389],[-.249,1.548],[.237,1.548],[.351,1.415],[.351,.799]]
  arch(b,aged(m.frame,.835),path,-.128,.156,.317)
  arch(b,aged(nickel,.731),path.slice(1,-1),.034,.102,.045)
  g.box(ash,[0,1.151,-.261],[.619,.67,.178],.011)
  const ram:V=[.012,0,-.016]
  pressHead(b,ram)
  g.band(aged(russet,.937),ram,1.416,1.799,.176,0,.017,n,upright)
  g.band(metal.turned(0xaaa695),ram,1.277,1.691,.103,0,.009,n,upright)
  g.band(aged(nickel,.784),ram,1.218,1.307,.181,.051,.008,n,upright)
  g.band(aged(iron,.646),ram,1.716,1.783,.193,.135,.006,n,upright)
  g.box(iron,[.009,.897,-.022],[.464,.081,.344],.013)
  empty(b,[.017,.937,-.016],pewter)
  g.pipe(aged(iron,.709),[.317,1.477,-.084],[.596,1.477,-.084],.077,fine?24:n)
  g.beam(aged(nickel,.846),[.512,1.474,-.084],[.515,1.279,.347],.069,.038,.007)
  g.pipe(metal.elastic(0x292726),[.479,1.291,.344],[.517,1.184,.488],.037,fine?20:10)
  bolt(b,[.596,1.477,-.084],.047,X)
  mesh(b,[.01,1.199,.244],Z,.782,.549,.087,aged(nickel,.846))
  g.box(aged(iron,.594),[-.141,1.462,.24],[.41,.128,.099],.016)
  label(b,[-.141,1.46,.2895],.339,.081,'KEEP OUT',aged(linen,1.034),tar)
  g.box(blueing,[-.377,1.236,.082],[.154,.598,.348],.012)
  latch(b,[-.303,1.184,.263])
  striker(b)
  harness(b,[-.321,.777,-.31],[.163,1.574,-.241],.138,oxide,2,.022)
  if(fine){
    g.box(ash,[0,.784,.279],[.942,.113,.04],.007)
    scuffs(b,[-.371,.783,.299],X,Z,.743,.03,34,nickel,15)
    boltSet(b,[0,.784,.299],.884,.064,.028)
    for(const s of sides)patch(b,[.4385*s,.416,-.077],[s,0,0],.457,.347,aged(oxide,.821))
  }
}

export function exchange(b:Bench){
  if(b.theme==='alpine')wetRack(b)
  else if(b.theme==='ice')seal(b)
  else crush(b)
}
