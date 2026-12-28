import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import { Z } from '../../vessel/geometry'
import { type Bench, bench, pair, seal, soot, strip, zinc } from '../tenants/workbench'
import { ash, brass, chalk, clay, coal, elm, jade, milk, nickel, olive,
  paper, rust, steel, tea, warm } from './diningRoom'

// Back-to-back with the wash station. A latch plate at cart height and
// three concealed hinges keep the outer edges clear of passing loads.
function receiver(b:Bench){
  const {box,ice,dry,at,t,lod,fine,bolt}=b
  const x=-1.29,skin=ice?chalk:dry?elm:olive
  box(coal,x,1.298,.013,1.418,2.356,.084)
  box(ice?steel:dry?ash:tea,x,1.317,.063,1.336,2.261,.084)
  box(soot,x,1.389,.098,1.131,.921,.059)
  box(skin,x,1.405,.124,1.063,.834,.047)
  box(seal,x,.542,.112,1.171,.548,.058)
  box(nickel,x,.539,.142,1.11,.478,.036)
  box(steel,x,.261,.121,1.286,.041,.161)
  box(coal,x,1.106,.144,.788,.131,.038)
  for(const s of pair)box(nickel,x+.301*s,1.119,.166,.056,.087,.086)
  t.pipe(ice?brass:nickel,at(x-.384,1.117,.2),at(x+.384,1.117,.2),.022,lod?10:6)
  box(steel,x,1.967,.113,1.16,.062,.182)
  strip(b,x,1.917,.106,.983,ice?milk:warm)
  if(!lod)return
  box(ash,x+.106,1.592,.15,.286,.227,.027)
  box(paper,x+.107,1.58,.163,.201,.126,.013)
  box(soot,x+.116,1.559,.168,.152,.02,.01)
  for(const s of pair){
    box(steel,x+.496*s,1.354,.148,.073,.318,.047)
    if(fine)for(const a of pair)bolt(x+.496*s,1.353+a*.104,.1715,.012)
  }
  for(const h of [.464,1.046,1.752]){
    t.pipe(steel,at(x-.613,h-.112,.099),at(x-.613,h+.112,.099),.034,9)
    t.pipe(soot,at(x-.613,h+.028,.099),at(x-.613,h+.051,.099),.041,10)
  }
  for(let i=0;i<4;i++)box(i===1?jade:coal,x+.421,1.679-.04*i,.154,.044,.027,.029)
  if(fine){
    for(let j=0;j<6;j++)box(soot,x+.039+j*.015,1.602,.17,.008,.036,.006)
    b.wear(x,.758,.16,.89,.082,7,2.973)
    b.wear(x,1.793,.1475,.613,.052,5,5.11)
  }
}

// The outer face of the plenum can be serviced from the delivery court.
// Frost recovers heat through plated vertical passages, Copper collects
// grit in drop boxes, Range carries a rain cowl and a transverse drain.
function intake(b:Bench){
  const {box,at,t,ice,dry,lod,fine,bolt}=b
  const x=.918
  box(ice?steel:dry?clay:olive,x,1.822,.024,2.038,1.791,.121)
  box(seal,x,1.822,.089,1.852,1.561,.048)
  if(ice){
    const n=lod?15:8
    for(let i=0;i<n;i++){
      const u=x+1.678*(i/(n-1)-.5)
      box(i%3===0?nickel:steel,u,1.839,.131,.785/n,1.329,.1)
      if(fine)box(soot,u+.014,1.835,.181,.017,1.207,.016)
    }
    for(const s of pair){
      box(jade,x,1.824+.675*s,.158,1.82,.159,.099)
      box(chalk,x,1.82+.687*s,.211,1.399,.036,.024)
    }
    box(steel,x+.356,1.824,.187,.157,1.332,.057)
    box(coal,x+.35,1.391,.211,.111,.194,.031)
    if(lod)box(milk,x+.349,1.383,.228,.059,.024,.012)
  }else if(dry){
    for(let i=0;i<3;i++){
      const u=x+.59*(i-1)
      t.loft(i===2?ash:clay,[[1.224,.142,.034,.014],[1.504,.269,.062,.019],
        [2.486,.269,.068,.025]],at(u,0,.14),[[0,1,0],[1,0,0],[0,0,-1]])
      box(soot,u,2.026,.201,.428,.647,.021)
      const n=lod?7:3
      for(let j=0;j<n;j++)box(j%2?ash:elm,u,2.025+.553*(j/(n-1)-.5),.214,.441,.039,.024)
      box(brass,u,1.218,.147,.318,.104,.119)
      if(fine)for(const s of pair)bolt(u+.114*s,1.219,.2065,.011)
    }
  }else{
    box(tea,x,2.592,.118,2.008,.108,.215)
    const n=lod?10:5
    for(let i=0;i<n;i++){
      const y=1.842+1.198*(i/(n-1)-.5)
      box(olive,x,y,.139,1.764,.065,.104)
      box(i===0?zinc:tea,x,y-.032,.192,1.797,.027,.044)
    }
    t.pipe(nickel,at(x-.973,1.083,.129),at(x+.962,1.083,.129),.065,lod?11:6)
    t.pipe(steel,at(x-.744,.676,.142),at(x-.744,1.093,.142),.055,lod?11:6)
    for(const s of pair)box(zinc,x+s*.481,1.809,.193,.063,1.441,.052)
  }
  box(steel,x,.658,.051,1.839,.337,.118)
  box(ice?chalk:dry?rust:tea,x,.671,.113,1.67,.23,.049)
  box(soot,x-.379,.68,.141,.429,.067,.022)
  if(lod){
    for(const s of pair)box(nickel,x+s*.61,.682,.149,.109,.051,.043)
    if(fine)b.wear(x+.128,.748,.1375,.592,.061,8,3.28)
  }
}

export function deliveryFace(g:Works,theme:PortTheme,lod:number,wall:number){
  const b=bench(g,theme,lod,[0,0,wall],Z)
  const {box,ice,dry,t,at}=b
  receiver(b)
  intake(b)
  const x=-.341
  box(dry?elm:ice?jade:rust,x,1.538,.029,.338,2.61,.105)
  box(seal,x,1.275,.082,.265,.594,.074)
  box(nickel,x,1.298,.119,.207,.491,.039)
  box(soot,x,1.377,.143,.139,.144,.036)
  box(milk,x,1.362,.164,.056,.037,.016)
  if(lod){
    t.pipe(steel,at(x,1.557,.073),at(x,2.651,.073),.044,9)
    for(const y of [1.619,2.597])box(coal,x,y,.091,.187,.064,.083)
    t.pipe(soot,at(x,1.057,.111),at(x,1.057,.156),.045,9)
    b.bolt(x,1.172,.1385,.017)
  }
}
