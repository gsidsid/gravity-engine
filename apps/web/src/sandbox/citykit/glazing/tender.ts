import type { Airframe, Surface } from '../../view/airframe'
import { add, cross, mul, unit, type Axes, type Coating } from '../../vessel/geometry'
import { flightPaint as p } from '../../vessel/paint'
import { scanHead } from './tenderSensor'
import { boot, ceramic, eroded, forged, hands, keeper, shoe, stencil, witness } from './tenderTools'

export { tenderStage } from './tenderRotor'

// Aircraft coordinates, independent of lane, registration and operator
// colours. The underlying paint remains exposed between the repair strips.
const primer: Coating = [0x908b78,.66,.251]
const nickel: Coating = [0x9d9d93,.453,.667]
const ceramicCloth: Coating = [0x838884,.617,.301]

function station(g: Airframe, s: Surface, x: number, v: number, lift: number) {
  const { at, axes:[forward,up] } = g.frame(s,x,v)
  const face=unit(up)
  const across=unit(cross(face,forward))
  const right=mul(unit(cross(across,face)),Math.sign(v))
  const frame:Axes=[face,right,cross(face,right)]
  return { pos:add(at,mul(face,lift)),frame }
}

// Removable rain and gravel guards. The narrow land is sprung over the
// shoulder roll. Its fasteners are set normal to the taper, including on
// the more sharply curved nose. Keep the side registration panel clear.
function shoulder(g: Airframe, skin: Surface, s: number) {
  if(!g.fine)return
  const panels:[number,number,number,number,Coating][]=[
    [3.68,4.57,.154,.175,shoe],
    [4.608,5.449,.154,.175,eroded],
    [5.488,6.372,.154,.175,shoe],
    [6.411,7.021,.154,.175,nickel],
    [7.064,7.814,.154,.175,shoe],
    [7.947,8.769,.107,.142,primer],
    [8.809,9.228,.107,.142,ceramicCloth],
  ]
  for(const [a,b,v,t,coat] of panels){
    g.tile(skin,[a,b],[s*v,s*t],{coat,lift:.112,edge:.009,gap:.003})
    for(const x of [a+.063,b-.063]){
      const {pos,frame}=station(g,skin,x,s*.5*(v+t),.112)
      keeper(g,pos,.019,frame)
    }
  }
  // Two banks of pressure relief gills behind the forward thrust nozzles.
  const x=7.486
  const {pos,frame}=station(g,skin,x,s*.211,.098)
  const [n,long,tall]=frame
  const locate=(u: number,v: number,h: number)=>
    add(pos,add(mul(n,h),add(mul(long,u*s),mul(tall,v))))
  g.box(forged,pos,[.145,.641,.24],.026,frame)
  g.box(boot,locate(0,0,.069),[.034,.573,.174],.014,frame)
  const louvre:Axes=[add(mul(n,.922),mul(long,s*.387)),add(mul(long,.922),mul(n,-s*.387)),tall]
  for(let i=-3;i<=3;i++)
    g.box(i===3?eroded:shoe,locate(i*.076,0,.105),[.073,.02,.163],0,louvre)
  for(const i of hands)keeper(g,locate(.237*i,.099,.072),.012,frame)
  // A pair of sprung inspection latches on the outer surface of the shoe.
  for(const x of [4.962,6.794]){
    const {pos,frame}=station(g,skin,x,s*.164,.114)
    g.box(boot,pos,[.046,.18,.086],.009,frame)
    g.box(forged,add(pos,mul(frame[0],.028)),[.022,.148,.066],.009,frame)
    g.box(witness,add(pos,mul(frame[0],.04)),[.008,.089,.023],0,frame)
  }
}

function access(g: Airframe, skin: Surface, s: number) {
  if(!g.fine)return
  // Walk-on strip and a separate access hatch beside the crown aerial.
  // Leave the pressure canopy and the avionics air scoop unobstructed.
  const band:[number,number]=[.081*s,.128*s]
  g.tile(skin,[.964,2.139],band,{coat:ceramicCloth,lift:.112,gap:.009,edge:.016})
  const {pos,frame}=station(g,skin,1.545,.103*s,.136)
  const [n,right,up]=frame
  g.box(boot,pos,[.084,.71,.231],.017,frame)
  g.box(forged,add(pos,mul(n,.043)),[.032,.668,.204],.012,frame)
  stencil(g,add(pos,mul(n,.059)),frame,'NO STEP',.541,.112,ceramic)
  for(const u of hands){
    const p=station(g,skin,1.549+.476*u,.105*s,.112)
    keeper(g,p.pos,.034,p.frame)
    const q=add(pos,add(mul(right,.303*u),mul(up,-.061*u)))
    keeper(g,add(q,mul(n,.059)),.012,frame)
  }
  // A short lap returns towards the service trench behind the hatch.
  g.tile(skin,[-1.179,.623],[s*.103,s*.127],{coat:primer,lift:.104,edge:.009,gap:.007})
  for(const u of [-1.095,-.37,.521]){
    const p=station(g,skin,u,s*.115,.104)
    keeper(g,p.pos,.019,p.frame)
  }
  const lip=station(g,skin,.073,s*.115,.109)
  g.box(p.tungsten,lip.pos,[.048,.436,.106],.011,lip.frame)
  for(const u of [-1,0,1])
    g.box(boot,add(lip.pos,add(mul(lip.frame[0],.024),mul(lip.frame[1],u*.113))),[.009,.061,.072],0,lip.frame)
}

export function tenderDeck(g: Airframe, skin: Surface) {
  scanHead(g)
  for(const s of hands) {
    shoulder(g,skin,s)
    access(g,skin,s)
  }
}
