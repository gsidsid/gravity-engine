import { metal } from '../../port/metalwork'
import { type Bench, pair, seal, soot, zinc } from '../tenants/workbench'
import { ash, brass, coal, milk, nickel, steel, vertical, warm } from './diningRoom'
import { lightfall } from './diningLightfall'
import type { DiningRoom } from './diningPlan'
import { steamWorks } from './coleSteam'

const patina=metal.satin(0x4c5856),brushed=metal.satin(0x79766c),ink=metal.carbon(0x282b2b)
const red=metal.enamel(0x713a2d),glass=metal.ceramic(0x1e3535)
const canvas=metal.cord(0xac987b),bamboo=metal.grit(0xa87d4a),twine=metal.grit(0x6a422b)
const cream=metal.ceramic(0xbbad8d),teak=metal.grit(0x543722)

// Clear the wall for a double-action kitchen door. A narrow insulated
// return, a sprung push rail and a wired porthole face the public rail.
function returnDoor(b:Bench,x:number){
  const {t,at,box,view,fine}=b
  box(ink,x,1.238,.139,1.477,2.456,.149)
  box(steel,x,1.227,.201,1.329,2.368,.079)
  box(seal,x,1.195,.243,1.22,2.309,.031)
  box(patina,x,1.194,.264,1.168,2.238,.043)
  box(zinc,x,.252,.281,1.143,.331,.027)
  box(ink,x,1.032,.292,1.106,.173,.051)
  box(brushed,x+.093,1.024,.336,.786,.092,.054)
  for(const s of pair)box(zinc,x-.578,1.193+s*.845,.284,.058,.202,.069)
  const p=at(x,1.624,.268),n=fine?16:10
  t.turn(brushed,p,[[0,.243],[.044,.241],[.068,.212],[.066,.186],[.023,.179]],n,view)
  t.pipe(glass,at(x,1.624,.277),at(x,1.624,.313),.194,n)
  if(fine)for(let j=-1;j<2;j++)box(steel,x+j*.073,1.624,.314,.008,.341,.008)
  box(gunmetal,x,2.339,.244,.723,.095,.357)
  box(milk,x,2.288,.334,.491,.025,.091)
  if(fine){
    box(coal,x-.339,2.201,.321,.366,.102,.095)
    t.beam(zinc,at(x-.401,2.233,.328),at(x-.147,2.265,.448),.029,.031)
    t.beam(brushed,at(x-.152,2.263,.443),at(x+.083,2.338,.37),.036,.026)
    b.wear(x-.082,.182,.2945,.826,.08,9,24)
  }
}

const gunmetal=metal.grit(0x383634)

// A stacked pair of steel holding ovens. The gaskets continue under
// the landing lips. Real runners are visible through the dark mouth of
// the upper oven. Slotted intake sits above the panel with toggle guards.
function lockers(b:Bench,x:number){
  const {t,at,box,fine}=b
  const skin=b.dry?teak:b.ice?patina:ink
  box(soot,x,.106,.389,2.546,.187,.536)
  box(skin,x,1.154,.365,2.643,2.048,.579)
  const u=x+.563
  for(const s of pair){
    const y=1.061+s*.432
    box(seal,u,y,.654,1.391,.812,.083)
    box(brushed,u,y,.695,1.323,.759,.072)
    box(ink,u-.082,y,.739,1.023,.565,.043)
    box(s===1?soot:glass,u-.078,y,.761,.97,.504,.015)
    for(const k of pair){
      box(steel,u-.079,y+.084*k,.768,.951,.019,.016)
      box(ink,u+.549,y+.206*k,.737,.08,.09,.062)
    }
    box(nickel,u-.079,y+.313,.757,.883,.034,.094)
    if(fine){
      box(s===1?red:patina,u+.549,y+.202,.763,.048,.051,.024)
      box(zinc,u+.543,y,.738,.061,.069,.039)
    }
  }
  box(soot,u,2.018,.652,1.413,.173,.068)
  for(let j=0;j<3;j++)box(zinc,u,1.97+j*.048,.693,1.351,.019,.043)
  // Slide rails frame the deep bay for the insulated delivery bags.
  const a=x-.728
  box(ink,a,1.193,.652,1.084,1.854,.032)
  for(const s of pair){
    const y=1.046+s*.312
    box(brushed,a,y,.684,1.119,.062,.154)
    b.pan(s<0?teak:patina,a+.028*s,y+.253,.678,.882,.461,.111,.057)
    box(soot,a+.026*s,y+.372,.739,.846,.072,.031)
    box(canvas,a+.196*s,y+.249,.742,.139,.108,.017)
  }
  if(fine){
    t.pipe(gunmetal,at(x+.293,2.14,.32),at(x+.293,2.836,.32),.086,9)
    box(brushed,x+.294,2.569,.325,.216,.056,.212)
  }
}

// Woven steam baskets stand on a hot water bench. A separate lid,
// burnt bindings and recessed feet distinguish the tiers at street scale.
function steamer(b:Bench,x:number,z:number,n:number){
  const {at,t,fine,box}=b
  const r=fine?14:9
  for(let i=0;i<n;i++){
    const y=.973+i*.105
    t.turn(i%2?bamboo:twine,at(x,y,z),[[-.006,0],[-.006,.172],[.019,.181],
      [.091,.184],[.112,.178],[.112,0]],r,vertical)
    if(fine)t.pipe(ash,at(x,y+.017,z),at(x,y+.027,z),.186,r)
  }
  const y=.973+n*.105
  t.turn(bamboo,at(x,y-.006,z),[[0,.172],[.034,.187],[.068,.116],[.074,0]],r,vertical)
  box(teak,x,y+.089,z,.127,.053,.043)
}

function pass(b:Bench,x:number){
  const {box,t,at,fine}=b
  const shell=b.ice?patina:b.dry?red:teak
  box(soot,x,.132,.358,3.397,.236,.495)
  box(shell,x,.534,.37,3.638,.749,.553)
  box(ink,x,.453,.648,3.566,.442,.049)
  for(const s of pair){
    const u=x+.888*s
    box(s===1?patina:teak,u,.467,.682,1.716,.381,.034)
    box(nickel,u-.504*s,.554,.697,.374,.032,.041)
  }
  box(zinc,x,.916,.434,3.693,.126,.689)
  box(ink,x,1.453,.102,3.652,1.15,.125)
  // Three dark tiled firebacks bedded in a single steel pressing.
  for(let j=-1;j<=1;j++){
    const u=x+j*1.186
    box(j===1?patina:glass,u,1.468,.169,1.172,1.051,.036)
    if(fine)for(const s of pair)box(ink,u,1.469+s*.174,.185,1.158,.009,.01)
  }
  box(ink,x+.582,.982,.472,1.588,.046,.463)
  steamer(b,x+.881,.469,3)
  steamer(b,x+.436,.443,1)
  // Copper rail, detachable bowl shelf and work docket rail under
  // the canopy. Keep the far end open for accepting a tray.
  box(ash,x-.633,.984,.442,1.064,.049,.489)
  const a=x-.68
  t.turn(cream,at(a,1.005,.481),[[0,0],[0,.087],[.114,.157],
    [.134,.157],[.135,.142],[.04,.078],[.034,0]],fine?14:9,vertical)
  for(const s of pair){
    const u=x+1.712*s
    box(patina,u,1.898,.28,.071,.607,.386)
    box(zinc,u,1.721,.429,.047,.05,.584)
  }
  box(teak,x,1.766,.45,3.574,.073,.506)
  box(ink,x,2.103,.368,3.694,.329,.55)
  box(shell,x,2.124,.649,3.641,.196,.093)
  box(zinc,x,1.955,.674,3.57,.039,.076)
  box(warm,x-.086,1.931,.593,2.926,.042,.103)
  box(gunmetal,x-.251,1.761,.697,2.873,.078,.073)
  if(!fine)return
  for(const [i,v] of [-1.318,-1.089,-.237,.018].entries()){
    const h=i===0?.247:i===2?.102:.184
    box(canvas,x+v,1.748-h*.5,.735,.164,h,.021)
    box(ink,x+v,1.739,.748,.129,.036,.026)
    box(teak,x+v-.021,1.701,.746,.071,.008,.01)
  }
  // Receiver shelf, folded canvas and a hanging ladle right at the
  // return. The handle dips behind its brass guide.
  box(canvas,x-1.367,.986,.521,.292,.067,.184)
  box(ash,x+.638,1.854,.396,.735,.124,.267)
  t.pipe(brass,at(x+1.489,1.216,.393),at(x+1.489,1.758,.392),.015,6)
  t.turn(brushed,at(x+1.489,1.202,.398),[[0,0],[.024,.06],[.112,.107],
    [.116,.095],[.04,.046],[.028,0]],10,vertical)
}

export function brothLine(b:Bench,p:DiningRoom){
  const start=b.t.pos.length/3
  pass(b,-13.521)
  lightfall(b,start,-13.607,1.907,.588,1.49)
  const next=b.t.pos.length/3
  returnDoor(b,-16.437)
  lockers(b,-18.828)
  lightfall(b,next,-16.437,2.267,.345,.9,true)
  steamWorks(b,p)
}
