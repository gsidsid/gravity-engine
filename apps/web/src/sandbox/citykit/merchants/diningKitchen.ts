import { formedTube } from '../../port/metalwork'
import type { PortTheme } from '../../berths/reserve'
import { type Bench, edge, pair, seal, soot, zinc } from '../tenants/workbench'
import { ash, brass, chalk, clay, coal, elm, jade, milk, nickel, olive,
  paper, rust, steel, tea, vertical, warm } from './diningRoom'
import { extraction, type Line } from './diningExtraction'
import { griddle, kettleBar, proofer, saute, stockpot } from './diningBurners'
import { merchant } from './shops'

// Side streets and arcades use the same merchant assignment as the main
// dining survey. Climate determines construction and insulation only.
export function cuisine(theme:PortTheme,word:string){
  const b=merchant(theme,word).business
  return b==='tea'?0:b==='coffee'?1:b==='loaf'||b==='mill'?2:b==='galley'?3:4
}
export function equipment(scheme:number,word:string):Line{
  if(scheme===0)return 'tea'
  if(scheme===1)return 'espresso'
  if(scheme===2)return 'oven'
  if(scheme===3)return word==='BROTH'?'cauldron':'stockpot'
  return /^(DINER|GRILL|PANTRY|BLUE OAK|DINING)$/.test(word)?'griddle':'saute'
}

export function kitchen(b:Bench,x:number,scheme:number,h:number,width=2.506,word=''){
  const {t,at,lod,fine,dry,ice,box,pan,bolt,view}=b
  const line=equipment(scheme,word),a=width*.5
  extraction(b,x,a,h,line)
  if(line==='tea')return kettleBar(b,x,a)
  if(line==='griddle')return griddle(b,x,a)
  if(line==='saute')return saute(b,x,a)
  if(line==='stockpot')return stockpot(b,x,a)
  const metal=dry?brass:ice?steel:line==='oven'?ash:tea
  const skin=dry?clay:ice?chalk:line==='oven'?elm:olive
  const n=fine?16:lod?10:7
  const z=x-a*.386
  if(line==='oven'){
    // The refractory lining is visible between the two raised loading
    // lips. Retain a dark opening instead of glowing retail bulbs.
    pan(ash,z,1.331,.355,a+.043,.818,.516,.082)
    pan(steel,z,1.338,.611,a-.057,.673,.059,.056)
    box(seal,z,1.377,.644,a-.144,.39,.029)
    box(rust,z,1.391,.663,a-.223,.184,.027)
    box(soot,z,1.376,.679,a-.276,.132,.019)
    box(warm,z,1.301,.678,a-.323,.028,.026)
    box(nickel,z,1.17,.658,a-.064,.055,.169)
    box(coal,z,1.657,.637,a-.096,.036,.042)
    if(lod){
      for(const s of pair)t.pipe(brass,at(z+a*.306*s,1.061,.594),at(z+a*.306*s,1.061,.688),.054,n)
      if(fine)for(let j=-3;j<=3;j++)box(ash,z+.091*j,1.356,.689,.054,.016,.008)
    }
    return proofer(b,x,a)
  }else if(line==='cauldron'){
    // Copper jacket and split lid. Both valve seats meet the supply
    // riser, leaving enough space underneath for a serving bowl.
    const u=z-.036
    t.turn(metal,at(u,.904,.408),[[0,0],[0,.158],[.077,.238],[.606,.238],
      [.667,.216],[.715,.108],[.715,0]],n,vertical)
    for(const d of [1.021,1.462])t.pipe(brass,at(u,d,.408),at(u,d+.047,.408),.246,n)
    box(soot,u,1.304,.635,.318,.152,.039)
    box(chalk,u,1.312,.651,.186,.073,.026)
    t.pipe(steel,at(u,1.597,.408),at(u,1.731,.408),.071,n)
    formedTube(t,brass,[at(u,1.704,.408),at(u+.481,1.704,.408),
      at(u+.481,1.218,.408)],.026,.082,n)
    t.pipe(coal,at(u+.481,1.298,.408),at(u+.481,1.193,.408),.053,n)
    t.turn(chalk,at(u+.481,.922,.406),[[0,0],[0,.071],[.132,.109],[.139,.082],[.022,.069],[.022,0]],n,vertical)
    const a0=x+a*.606
    box(ice?steel:ash,a0,.975,.432,.536,.116,.374)
    box(metal,a0,1.357,.329,.319,.68,.216)
    box(soot,a0,1.424,.436,.244,.319,.048)
    box(milk,a0,1.492,.46,.133,.044,.023)
    const v=at(a0,1.032,.485)
    t.turn(chalk,v,[[0,0],[0,.069],[.17,.134],[.177,.121],[.034,.058],[.021,0]],n,vertical)
    if(lod)t.pipe(brass,at(a0,1.322,.446),at(a0,1.326,.6),.036,n)
    return
  }else{
    // Two group heads, a removable tray and an offset bean hopper.
    pan(metal,z,1.333,.29,a-.047,.809,.407,.061)
    pan(nickel,z,1.611,.417,a+.043,.239,.417,.058)
    box(soot,z,1.568,.626,a-.076,.092,.023)
    box(steel,z,.993,.423,a-.116,.144,.413)
    for(const s of pair){
      const u=z+s*.209
      t.pipe(coal,at(u,1.388,.545),at(u,1.511,.545),.087,n)
      t.pipe(nickel,at(u,1.366,.545),at(u,1.409,.545),.054,n)
      box(nickel,u,1.58,.633,.141,.032,.027)
      if(s===-1)t.turn(chalk,at(u,1.061,.533),[[0,0],[0,.048],[.107,.073],[.118,.064],
        [.079,.051],[.024,.042],[.024,0]],n,vertical)
      if(lod)t.pipe(soot,at(u,1.434,.587),at(u+.121*s,1.434,.682),.022,8)
    }
    if(lod)for(let j=-3;j<=3;j++)box(soot,z+.084*j,.988,.63,.051,.02,.017)
  }
  // Only the coffee counter leases a bean grinder.
  const q=x+a*.606
  box(steel,q,1.26,.277,.429,.672,.409)
  box(skin,q,1.483,.38,.497,.281,.344)
  box(nickel,q,1.338,.493,.352,.047,.181)
  box(soot,q,1.463,.55,.391,.101,.031)
  t.turn(scheme%2?tea:jade,at(q,1.599,.367),
    [[0,.109],[.181,.208],[.306,.208],[.318,.174],[.318,0]],n,vertical)
  t.pipe(nickel,at(q,1.891,.367),at(q,1.963,.367),.217,n)
  // The service dial and two small task lamps are visible at shop range.
  t.pipe(zinc,at(q,1.196,.417),at(q,1.196,.534),.099,n)
  t.band(chalk,at(q,1.196,0),.527,.538,.085,0,0,n,view)
  if(lod){
    t.beam(seal,at(q,1.196,.539),at(q-.042,1.239,.539),.009,.012)
    for(const s of pair)box(s<0?milk:rust,q+.107*s,1.46,.566,.124,.033,.013)
    box(paper,q,1.036,.473,.213,.077,.029)
    bolt(q,1.029,.4875,.012)
    if(fine){
      for(let i=0;i<6;i++)box(edge,q-.105+.042*i,1.547,.552,.026,.023,.009)
    }
  }
}
