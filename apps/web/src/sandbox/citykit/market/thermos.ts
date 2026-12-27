import { type V, X, Z, tau } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Bench, sides, upright, coal, steel } from './craft.ts'
import { aged, ash, blueing, bolt, brass, buff, iron, label, nickel, scuffs } from './fabrication.ts'
import { linen, oxide, pewter, tar, webbing } from './salvage.ts'
import { letters } from './signs.ts'
import { cubic, sewn, strand } from './tailor.ts'
import { canteen, sealCup } from './supper.ts'
import { line } from './weave.ts'

const wood=metal.grit(0x694631), green=metal.enamel(0x33514a), navy=metal.enamel(0x344e61)
const bone=metal.ceramic(0x9d9e94), amber=metal.enamel(0x8e452a), copper=metal.satin(0x90583a)
const leather=metal.grit(0x544335), tea=metal.enamel(0x42261a), insert=metal.grit(0x786246)

function keeper(b:Bench){
  const {g,n,fine,tube}=b
  const cup:V=[.073,.028,.008]
  // Turned saddle rings lock the hot flask into a removable work belt.
  g.box(coal,[0,.006,.001],[.257,.012,.123],.005)
  g.box(aged(wood,.804),[0,.019,.002],[.267,.019,.156],.006)
  g.box(aged(green,.825),[-.055,.103,-.063],[.123,.166,.034],.009)
  canteen(b,[-.055,.028,.008])
  for(const y of [.07,.185]){
    g.band(aged(iron,.778),[-.055,y,.008],-.008,.008,.053,.045,.002,n*2,upright)
    g.box(aged(brass,.759),[-.055,y,.061],[.028,.021,.008],.002)
    bolt(b,[-.055,y,.065],.012)
  }
  tube(steel,[[-.117,.02,.012],[-.117,.222,.012],[-.117,.241,-.066],[-.117,.034,-.066]],.007,.025)
  g.pipe(aged(wood,.714),[-.117,.063,.012],[-.117,.183,.012],.011,n)
  g.turn(green,cup,[[0,0],[0,.037],[.007,.041],[.081,.041],[.089,.044],[.092,.043],[.093,.039],[.008,.037],[.007,0]],n*2,upright)
  g.band(nickel,cup,.088,.093,.044,.04,.001,n*2,upright)
  g.band(tea,cup,.056,.078,.038,0,.0005,n*2,upright)
  tube(pewter,[[.108,.101,.007],[.145,.101,.007],[.145,.045,.007],[.108,.045,.007]],.005,.016)
  g.band(aged(iron,.741),cup,-.002,.014,.047,.04,.002,n*2,upright)
  for(const s of sides)g.box(iron,[.073+s*.048,.033,.011],[.012,.041,.071],.002)
  if(fine){
    label(b,[.073,.079,.048],.029,.023,'9',buff,tar)
    scuffs(b,[-.113,.018,.08],X,Z,.209,.003,55,linen,9)
    for(const s of sides)bolt(b,[s*.108,.018,.08],.013)
  }
}

// The tank lies across the rack. A heated loop in the raised left saddle
// feeds a spout directly over the returned stainless drinking cup.
function decanter(b:Bench){
  const {g,n,m,fine,tube}=b
  const c:V=[-.018,.224,-.011]
  for(const s of sides)g.box(coal,[s*.095,.007,.006],[.059,.014,.157],.005)
  g.box(blueing,[0,.026,.003],[.27,.031,.181],.011)
  g.box(navy,[-.063,.114,-.019],[.149,.166,.129],.019)
  g.box(blueing,[-.071,.116,.046],[.119,.094,.019],.009)
  g.box(m.glass,[-.071,.131,.056],[.093,.042,.007],.002)
  letters(b,'52C',[-.071,.133,.061],.024,m.glow)
  for(const s of sides)g.box(s<0?amber:pewter,[-.071+s*.026,.09,.056],[.038,.021,.01],.002)
  g.band(bone,c,-.098,.088,.067,0,.012,n*2)
  for(const x of [-.083,.067]){
    g.band(aged(navy,.891),c,x-.014,x+.011,.073,.061,.004,n*2)
    g.box(aged(blueing,.791),[c[0]+x,.217,-.08],[.034,.079,.031],.008)
  }
  g.box(aged(navy,.741),[-.025,.228,.053],[.103,.044,.013],.005)
  label(b,[-.025,.229,.0595],.089,.026,'HX 02',linen,tar,true)
  if(fine)for(const x of [-.061,.02])g.band(aged(nickel,.883),c,x-.002,x+.002,.068,.064,0,n*2)
  g.band(blueing,c,-.121,-.092,.061,0,.006,n*2)
  g.band(pewter,c,-.127,-.118,.051,0,.002,n*2)
  g.band(blue,c,.081,.109,.056,0,.005,n*2)
  g.band(steel,c,.102,.136,.031,0,.004,n)
  g.pipe(aged(iron,.838),[.093,.206,-.014],[.093,.16,.018],.012,n)
  g.pipe(tea,[.093,.165,.014],[.093,.121,.018],.002,6)
  g.box(blueing,[.092,.26,-.011],[.027,.071,.026],.005)
  g.box(amber,[.092,.299,-.017],[.037,.018,.069],.005)
  tube(navy,[[-.102,.278,-.013],[-.102,.331,-.013],[.049,.331,-.013],[.049,.277,-.013]],.008,.021)
  g.pipe(coal,[-.063,.331,-.013],[.018,.331,-.013],.012,n)
  sealCup(b,[.088,.041,.016])
  g.band(steel,[.088,.041,.016],-.002,.009,.05,.041,.002,n*2,upright)
  if(fine){
    for(let j=0;j<12;j++){
      const a=j*tau/12
      g.pipe(iron,[-.138,c[1]+.06*Math.sin(a),c[2]+.06*Math.cos(a)],[-.112,c[1]+.06*Math.sin(a),c[2]+.06*Math.cos(a)],.003,6)
    }
    for(const s of sides)bolt(b,[s*.108,.026,.0935],.011)
  }
}
const blue=metal.enamel(0x3b5664)

function harness(b:Bench){
  const {g,fine,n}=b
  // Flat leather-covered infusion flask. The helical binding sits in
  // the seams of the bellied body and the cork is tethered to its neck.
  const c:V=[-.031,.024,-.012]
  g.box(aged(oxide,.818),[0,.012,0],[.28,.024,.163],.008)
  sewn(b,metal.satin(0x83543c),c,[[0,.043,.065],[.011,.058,.079],[.039,.068,.087],[.182,.068,.087],
    [.206,.063,.08],[.226,.049,.064],[.237,.03,.034],[.251,.024,.024]],upright,n*2,undefined,true)
  sewn(b,leather,c,[[.026,.064,.082],[.041,.071,.09],[.177,.071,.09],[.196,.065,.084]],upright,n*2)
  for(const h of [.048,.152]){
    sewn(b,aged(insert,.82),c,[[h,.069,.087],[h+.003,.074,.093],[h+.022,.074,.093],[h+.025,.069,.087]],upright,n*2)
    g.box(copper,[c[0],c[1]+h+.013,.061],[.032,.023,.007],.002)
    bolt(b,[c[0],c[1]+h+.013,.0645],.011)
  }
  const cork:V=[-.031,.258,-.012]
  g.band(aged(brass,.744),cork,-.005,.024,.034,0,.003,n,upright)
  g.band(aged(wood,.841),cork,.02,.057,.029,0,.004,n,upright)
  g.pipe(aged(iron,.792),[-.065,.302,-.012],[.001,.302,-.012],.007,n)
  strand(b,webbing,cubic([-.062,.301,-.012],[-.163,.303,-.02],[-.148,.166,-.041],[-.094,.181,-.012],fine?18:9),.005,6)
  for(const s of sides){
    const x=c[0]+.082*s
    g.box(aged(oxide,.922),[x,.082,-.044],[.025,.138,.083],.005)
    g.box(aged(iron,.764),[x,.122,-.09],[.017,.061,.015],.003)
    g.pipe(pewter,[x,.114,-.059],[x,.114,.014],.009,n)
  }
  for(const h of [.049,.139]){
    g.box(aged(copper,.794),[-.116,h,-.038],[.033,.015,.097],.004)
    bolt(b,[-.1325,h,-.043],.011,[-1,0,0])
  }
  g.box(aged(insert,.921),[c[0],.131,.058],[.076,.052,.007],.004)
  label(b,[c[0],.131,.0615],.059,.038,'T 9',linen,tar)
  // Nestable brass cups separated by a pressed shoulder on each wall.
  const x=.099
  for(let i=0;i<3;i++){
    const p:V=[x,.024+i*.024,.017]
    g.turn(i===2?copper:aged(brass,.731+.094*i),p,[[0,0],[0,.029],[.067,.042],[.071,.043],[.074,.04],[.009,.028],[.006,0]],n*2,upright)
    if(i)g.band(aged(copper,.941),p,.044,.052,.042,.035,.001,n*2,upright)
    g.band(aged(ash,.821),p,.065,.069,.043,.04,.0007,n*2,upright)
  }
  g.band(tea,[x,.072,.017],.043,.061,.038,0,.0006,n*2,upright)
  if(fine){
    strand(b,aged(webbing,1.422),line(99,t=>{
      const a=t*tau*3
      return [c[0]+.09*Math.sin(a),.104+t*.067,c[2]+.071*Math.cos(a)]
    }),.0025,6)
    scuffs(b,[-.124,.012,.0815],X,Z,.24,.004,31,insert,9)
  }
}

export function brew(b:Bench){
  if(b.theme==='alpine')keeper(b)
  else if(b.theme==='ice')decanter(b)
  else harness(b)
}
