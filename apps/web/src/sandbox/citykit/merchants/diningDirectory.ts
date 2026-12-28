import type { Room } from '../../urban/estates/returns'
import type { V } from '../../vessel/geometry'
import { bench, type Bench, pair, seal, soot, strip } from '../tenants/workbench'
import { diningTrade } from './diningPlan'
import { trade } from './diningTrades'
import { ash, brass, chalk, clay, coal, elm, flax, jade, milk, nickel, olive,
  paper, rust, steel, tea, warm } from './diningRoom'

// An aluminium roller holds the half-drawn fabric on its upper edge.
// The weighted hem and the disengaged cord remain inside the reveal.
function blind(b:Bench,w:number,bottom:number){
  const {box,at,t,ice,dry}=b
  for(const s of pair)box(steel,s*w*.489,2.206,.041,.053,.141,.101)
  t.pipe(nickel,at(-w*.492,2.203,.056),at(w*.492,2.203,.056),.037,10)
  t.pipe(ice?chalk:dry?clay:olive,at(-w*.452,2.203,.056),at(w*.452,2.203,.056),.054,14)
  const h=2.212-bottom
  box(ice?jade:dry?elm:flax,0,bottom+h*.5,.091,w*.881,h,.031)
  box(steel,0,bottom,.103,w*.896,.039,.045)
  box(soot,w*.137,bottom-.028,.114,.195,.063,.022)
  t.pipe(ash,at(-w*.465,bottom-.085,.083),at(-w*.465,2.207,.083),.008,7)
  box(brass,-w*.465,bottom-.071,.082,.026,.089,.027)
}

// The short station shares a wall with the dish wash. A narrow towel
// reel lives above the sloping tray, with one apron and a rack of hooks.
function trays(b:Bench,w:number){
  const {box,at,t,ice,dry,bolt}=b
  const tint=ice?chalk:dry?clay:olive
  box(tint,0,1.283,.023,w-.049,.886,.061)
  box(coal,0,1.32,.061,w-.146,.39,.039)
  box(nickel,0,1.114,.067,w-.023,.094,.131)
  box(steel,0,1.508,.083,w-.135,.052,.106)
  box(soot,w*.206,1.638,.053,.147,.054,.039)
  box(milk,w*.213,1.64,.072,.054,.033,.016)
  for(const s of pair){
    const u=s*(w*.5-.083)
    box(steel,u,1.715,.021,.051,.924,.076)
    box(soot,u,1.957,.069,.077,.249,.057)
    bolt(u,1.902,.0975)
    t.pipe(brass,at(u,1.993,.046),at(u,1.993,.118),.032,9)
  }
  t.pipe(nickel,at(-w*.472,1.993,.091),at(w*.472,1.993,.091),.022,10)
  const x=-w*.218
  t.pipe(flax,at(x-.192,1.995,.092),at(x+.192,1.995,.092),.048,12)
  box(paper,x,1.873,.124,.361,.243,.021)
  box(ice?jade:dry?rust:tea,x,1.792,.132,.357,.017,.012)
  for(const r of [.047,.166,.356]){
    const u=w*r
    t.pipe(ash,at(u,1.857,.092),at(u,2.025,.092),.017,8)
    box(steel,u,1.867,.109,.029,.033,.055)
  }
  if(!ice)box(ash,w*.254,1.322,.088,.292,.164,.034)
  b.wear(0,1.147,.1325,w*.675,.017,6,4.39)
}

// Describe the receiving business with its actual hardware. There is
// one open slot and one loose document, leaving the remaining bays empty.
function pigeons(b:Bench,w:number){
  const {box,dry,ice,bolt}=b
  const casework=ice?steel:dry?ash:olive
  box(casework,0,1.501,.009,w-.031,1.35,.038)
  const start=-w*.431
  for(const x of [start,-w*.084,w*.16,-start])
    box(ice?nickel:elm,x,1.48,.05,.047,1.247,.093)
  for(const y of [.879,1.23,1.464,1.944,2.094]){
    box(casework,0,y,.057,w-.059,.051,.096)
    box(steel,0,y-.011,.102,w-.117,.021,.026)
  }
  for(const s of pair){
    box(flax,w*(.237+.064*s),1.711,.07,.078,.447,.051)
    box(ash,w*(.24+.064*s),1.782,.094,.039,.097,.019)
    bolt(w*.406*s,2.094,.115)
  }
  box(paper,-w*.224,1.312,.056,w*.23,.131,.076)
  box(ash,-w*.222,1.306,.091,w*.228,.034,.023)
  box(steel,w*.028,1.079,.044,w*.19,.262,.09)
  box(seal,w*.028,1.116,.09,.148,.051,.02)
}

function keys(b:Bench,w:number){
  const {box,t,at,ice}=b
  box(ice?steel:elm,0,1.517,.027,w-.052,.929,.074)
  box(soot,.173,1.642,.065,w*.334,.139,.041)
  strip(b,0,2.004,.044,w-.105,warm)
  for(const j of [-2,-1,1,2]){
    const u=j*w*.178,h=j===2||j===1?1.663:1.772
    t.pipe(nickel,at(u,h,.043),at(u,h,.104),.022,8)
    if(j===-1)continue
    t.pipe(brass,at(u,h-.059,.076),at(u,h-.059,.113),.061,12)
    box(j<0?coal:j===2?jade:rust,u,h-.134,.088,.081,.092,.021)
    box(nickel,u+.008,h-.221,.103,.028,.126,.019)
    box(steel,u+.029,h-.255,.101,.043,.031,.021)
  }
  box(coal,-w*.19,1.248,.081,.308,.212,.048)
  box(ice?chalk:brass,-w*.211,1.251,.104,.14,.064,.024)
}

export function marketReturn(u:Room,origin:V,n:V,width:number){
  const b=bench(u.d.g,u.d.theme,2,origin,n)
  const {stock,name}=trade(u)
  const w=width-.089
  b.box(soot,0,1.525,.001,w,1.446,.024)
  if(diningTrade(name))trays(b,w)
  else if(stock==='paper')pigeons(b,w)
  else if(stock==='repair')keys(b,w)
  else{
    const short=stock==='produce'
    blind(b,w,short?1.8:b.ice?1.144:1.348)
    if(short){
      for(const s of pair)b.box(nickel,s*w*.431,1.306,.031,.037,.713,.096)
      b.box(tea,0,1.327,.052,w-.11,.158,.071)
      b.box(steel,0,1.331,.081,w-.163,.076,.058)
      b.t.pipe(brass,b.at(.121,1.269,.09),b.at(.121,1.373,.09),.047,12)
    }else b.box(jade,0,1.01,.029,w*.829,.311,.086)
  }
}
