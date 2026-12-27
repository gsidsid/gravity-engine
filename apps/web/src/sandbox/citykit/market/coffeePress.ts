import { type V, X, Z, tau } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Bench, sides, upright, forward, coal, steel } from './craft.ts'
import { aged, ash, blueing, bolt, brass, iron, label, nickel, plate, scuffs } from './fabrication.ts'
import { linen, oxide, pewter, runoff, tar } from './salvage.ts'
import { letters } from './signs.ts'
import { dial } from './service.ts'
import { sealCup } from './mugs.ts'
import { line } from './weave.ts'
import { strand } from './tailor.ts'

const wood=metal.grit(0x584031), dark=metal.carbon(0x302b26), green=metal.enamel(0x314841)
const blue=metal.enamel(0x344c5f), snow=metal.ceramic(0x9aa5a7), orange=metal.enamel(0xa64b29)
const russet=metal.enamel(0x733c2c), copper=metal.satin(0x855233), coffee=metal.enamel(0x402718)

// Loose removable grid, with a drain below the cup seat. The coffee
// stream meets the surface of the drink, leaving a thin crema ring.
function drain(b:Bench,[x,y,z]:V){
  const {g,n}=b
  g.band(coal,[x,y,z],-.011,.001,.061,0,.002,n*2,upright)
  g.band(aged(iron,.787),[x,y,z],-.003,.007,.06,.054,.001,n*2,upright)
  for(let j=-4;j<=4;j++){
    const dx=j*.012,dz=Math.sqrt(.055*.055-dx*dx)
    g.box(j%2?steel:aged(nickel,.851),[x+dx,y+.002,z],[.008,.006,dz*2],.001)
  }
  sealCup(b,[x,y+.005,z])
}

function siphon(b:Bench){
  const {g,n,fine,tube}=b
  const boiler:V=[.061,0,-.022]
  for(const s of sides)g.box(coal,[s*.101,.007,.001],[.044,.014,.144],.005)
  g.box(aged(green,.82),[0,.023,.001],[.273,.027,.183],.007)
  g.box(walnut,[0,.038,.091],[.249,.021,.016],.004)
  drain(b,[-.065,.036,.009])
  g.turn(green,boiler,[[.034,0],[.034,.067],[.048,.067],[.056,.059],[.207,.059],[.225,.056],[.24,.047],[.248,.024],[.248,0]],n*2,upright)
  for(const y of [.061,.201])g.band(aged(brass,.761),boiler,y-.007,y+.007,.062,.056,.002,n*2,upright)
  g.band(blueing,boiler,.202,.215,.061,.052,.002,n*2,upright)
  g.band(pewter,boiler,.236,.256,.026,0,.003,n,upright)
  g.band(walnut,boiler,.252,.275,.031,0,.004,n,upright)
  // A braided return and the steam riser have separate valves.
  tube(copper,[[.021,.203,.001],[.021,.309,.001],[-.065,.309,.009],[-.065,.208,.009]],.008,.029)
  tube(aged(brass,.748),[[.038,.209,-.049],[.038,.323,-.049],[-.065,.323,-.042],[-.065,.228,-.042],[-.065,.228,.011]],.005,.021)
  tube(wood,[[.09,.193,-.021],[.146,.193,-.021],[.146,.077,-.021],[.092,.077,-.021]],.009,.022)
  g.band(iron,[-.065,.22,.009],-.026,.021,.033,0,.004,n*2,upright)
  g.turn(aged(brass,.88),[-.065,.207,.009],[[-.036,.009],[-.029,.009],[-.02,.023],[-.019,.036],[-.011,.037],[-.009,.03]],n*2,upright)
  g.pipe(coffee,[-.065,.129,.009],[-.065,.179,.009],.0026,7,.0031)
  dial(b,[.064,.162,.036],.038)
  g.band(blueing,[.064,.091,.035],0,.027,.016,0,.003,n,forward)
  g.box(aged(wood,.792),[.064,.091,.059],[.059,.017,.017],.004)
  bolt(b,[.064,.091,.0675],.011)
  if(fine){
    for(let j=0;j<14;j++){
      const a=tau*j/14
      g.pipe(aged(wood,1.046),[.061+.03*Math.sin(a),.257,-.022+.03*Math.cos(a)],[.061+.03*Math.sin(a),.27,-.022+.03*Math.cos(a)],.0021,5)
    }
    for(const s of sides)bolt(b,[s*.099,.037,.099],.01)
    scuffs(b,[-.08,.043,.099],X,Z,.172,.003,57,linen,7)
  }
}
const walnut=metal.grit(0x623d2a)

function cabinet(b:Bench){
  const {g,m,n,fine}=b
  g.box(coal,[.004,.008,0],[.253,.016,.173],.006)
  g.box(blueing,[.001,.029,0],[.281,.036,.207],.009)
  // Wraparound heater, reservoir and the overhanging insulated group.
  g.loft(blue,[[.033,.095,.07,.021],[.126,.082,.069,.018],[.205,.093,.068,.017],[.296,.087,.066,.021]],[.071,0,-.006],upright)
  g.box(blue,[-.061,.149,-.075],[.146,.241,.051],.009)
  g.box(aged(m.glass,1.168),[-.062,.131,-.051],[.109,.133,.015],.006)
  g.box(snow,[-.128,.15,-.061],[.029,.221,.076],.009)
  drain(b,[-.066,.047,.013])
  g.box(ash,[-.04,.221,-.001],[.196,.036,.169],.011)
  g.box(snow,[-.006,.271,-.003],[.277,.104,.196],.021)
  g.box(aged(blue,.737),[.014,.321,-.001],[.223,.018,.172],.007)
  plate(b,[-.019,.272,.095],.187,.067,.015,blueing,.009)
  plate(b,[-.044,.272,.103],.115,.045,.006,m.glass,.006)
  letters(b,'08S',[-.044,.272,.107],.023,m.signal)
  g.band(nickel,[.045,.271,.102],-.002,.008,.021,0,.002,n,forward)
  g.band(orange,[.045,.271,.109],-.002,.004,.016,0,.002,n,forward)
  const head:V=[-.066,.202,.013]
  g.turn(nickel,head,[[-.037,.01],[-.03,.011],[-.026,.025],[-.022,.037],[.012,.037],[.013,0]],n*2,upright)
  g.band(coal,head,-.014,-.006,.039,.034,.001,n*2,upright)
  plate(b,[.074,.134,.076],.118,.135,.028,snow,.017)
  g.box(blueing,[.074,.138,.091],[.089,.081,.009],.003)
  for(let i=0;i<5;i++)g.box(i===1?m.glow:pewter,[.074,.113+i*.013,.095],[.071,.006,.009],.001)
  if(fine){
    for(const s of sides){
      bolt(b,[.074+s*.043,.084,.09],.01)
      g.box(steel,[-.017+s*.072,.331,-.013],[.021,.004,.113],.001)
    }
    g.box(m.glow,[-.064,.204,.069],[.081,.009,.011])
    for(let j=0;j<7;j++)g.box(blueing,[-.144,.114+j*.011,-.055],[.007,.006,.041])
    scuffs(b,[-.114,.035,.1035],X,Z,.186,.005,71,nickel,7)
  }
}

// No heater in the hand press. A return spring lifts the piston while a
// yoke pinned to the rear column transmits the load to the casting.
function lever(b:Bench){
  const {g,n,fine}=b
  g.box(aged(wood,.872),[-.004,.015,.001],[.276,.03,.176],.008)
  g.box(aged(iron,.772),[.069,.042,-.015],[.119,.037,.145],.009)
  drain(b,[-.059,.03,.012])
  const stem:V=[.078,.047,-.023],barrel:V=[-.059,.153,.012]
  g.band(pewter,stem,0,.224,.022,0,.004,n*2,upright)
  for(const y of [.059,.19,.253])g.band(aged(oxide,.846),[.078,y,-.023],-.014,.023,.032,0,.004,n,upright)
  g.beam(russet,[-.062,.181,-.002],[.079,.182,-.022],.037,.053,.005)
  g.turn(copper,barrel,[[-.022,.009],[-.014,.014],[-.009,.039],[.006,.046],[.077,.046],[.081,.04],[.081,0]],n*2,upright)
  for(const y of [.001,.069])g.band(aged(iron,.746),barrel,y-.006,y+.006,.049,.044,.002,n*2,upright)
  g.band(steel,barrel,.073,.163,.013,0,.002,n,upright)
  strand(b,aged(nickel,.893),line(fine?78:45,t=>{
    const a=tau*5*t
    return [barrel[0]+.02*Math.sin(a),.23+.065*t,barrel[2]+.02*Math.cos(a)]
  }),.004,6)
  g.pipe(dark,[.077,.268,-.073],[.077,.268,.052],.029,n)
  g.pipe(iron,[-.059,.308,-.032],[-.059,.308,.064],.018,n)
  for(const s of sides){
    const z=.011+s*.029
    g.beam(aged(russet,.923),[.079,.267,z],[-.1,.323,z],.017,.014,.002)
  }
  g.beam(iron,[-.089,.321,.01],[-.141,.34,.024],.024,.059,.003)
  g.pipe(wood,[-.138,.34,-.037],[-.138,.34,.091],.016,n)
  bolt(b,[.077,.268,.052],.026)
  bolt(b,[-.059,.308,.064],.018)
  label(b,[.071,.043,.0575],.072,.024,'P 6',linen,tar)
  if(fine){
    runoff(b,[.08,.056,.0575],Z,.019,.016,oxide,29,4)
    for(const s of sides)bolt(b,[s*.117,.015,.089],.012)
    scuffs(b,[-.092,.016,.089],X,Z,.168,.005,48,linen,9)
  }
}

export function coffeeRig(b:Bench){
  if(b.theme==='alpine')siphon(b)
  else if(b.theme==='ice')cabinet(b)
  else lever(b)
}
