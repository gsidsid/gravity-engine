import { indoors } from './shelter'
import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { type Bench, bench, pair, seal, soot, zinc } from '../tenants/workbench'
import { diningSign } from './diningSign'
import { merchant } from './shops'
import { diningRoom, type DiningRoom } from './diningPlan'
import { kitchen } from './diningKitchen'
import { streetWindows } from './diningJoinery'
import { lightfall,welcome } from './diningLightfall'
import { settle } from './diningSeams'
import { portrait } from './diningPortrait'
import { estateIndex } from '../../urban/estates/ledger'
import { brothLine } from './coleBack'
import { mealRail, packingBench, cage, lining, benchSeat, lunch } from './coleWindow'
import { dresser, waitingRail } from './diningVeneer'
import { plenum, stations, waitingBench } from './diningStations'
import {
  ash, bar, brass, chalk, clay, coal, elm, flax, floor, nickel,
  pendant, rust, steel, table, tea, warm,
} from './diningRoom'

// Recessed crockery wash. Rail, caddy and utensil rinsing head form
// one assembly behind the short end of an open kitchen, under its vent.
function sink(b:Bench,x:number){
  const {at,t,box,fine,lod}=b
  box(steel,x,.496,.348,1.42,.955,.632)
  box(soot,x,.328,.659,1.192,.316,.043)
  for(const s of pair){
    box(zinc,x+.303*s,.512,.656,.567,.609,.052)
    box(ash,x+.303*s,.716,.677,.267,.029,.021)
  }
  box(nickel,x,.938,.386,1.451,.149,.687)
  box(seal,x,1.017,.368,.937,.023,.386)
  t.pipe(brass,at(x-.087,.98,.209),at(x-.087,1.517,.209),.034,lod?10:6)
  t.pipe(brass,at(x-.087,1.491,.192),at(x-.087,1.491,.497),.032,lod?10:6)
  t.pipe(nickel,at(x-.087,1.451,.483),at(x-.087,1.511,.483),.043,7)
  box(tea,x,2.218,.256,1.404,.658,.507)
  if(lod){
    box(warm,x,1.89,.333,1.113,.049,.139)
    for(const s of pair)box(ash,x+.348*s,2.241,.508,.661,.529,.041)
  }
  if(fine)for(let j=0;j<6;j++)box(steel,x+.521+.031*j,1.015,.412,.014,.019,.396)
}

// A short room has a proprietor's pair at the first bay. Longer
// establishments mix service furniture with sheltered waiting places.
type Cover='chairs'|'booth'|'rail'|'settle'|'wait'
const house:Record<DiningRoom['sash'],Cover[]>={
  bread:['chairs','booth','rail','settle','chairs'],
  tea:['chairs','settle','rail','booth','chairs','settle'],
  steam:['rail','chairs','booth','rail','settle'],
  bistro:['booth','chairs','settle','chairs','booth','rail'],
  coffee:['rail','settle','chairs','rail','booth'],
  grill:['booth','rail','chairs','booth','settle','rail'],
}
export function cover(p:DiningRoom,j:number):Cover{
  const n=p.seats.length,types=house[p.sash]
  if(n>5&&j>0&&(j===Math.round(n*.45)||n>12&&j===n-3))return 'wait'
  const choice=types[(j+(j>4?p.index%3:0))%types.length]
  if(p.seats[j].w<=1.907)return j%3===1&&p.seats[j].w>1.391?'settle':'rail'
  return choice
}

export function roomDrawing(b:Bench,p:DiningRoom){
  const {box,ice,dry,lod}=b
  const {width:w,start,end,side:s,depth:d,scheme}=p
  const height=3.183,centre=(start+end)*.5*s
  const cole=p.word==='CORNER'&&s===-1&&p.index===estateIndex(127)
  indoors(b.g,()=>{
    if(cole)lining(b,centre,w,d,height)
    else floor(b,centre,w,d,height,dry?elm:ice?steel:ash)
  })
  const top=3.277
  box(ice?steel:dry?clay:ash,centre,(top+5.993)*.5,.091,w-.023,6.023-top,.238)
  box(coal,centre,3.239,d*.5,w+.026,.115,d+.099)
  box(ice?nickel:brass,centre,3.205,d+.067,w+.035,.077,.075)
  for(const edge of [start,end]){
    const u=s*edge
    box(coal,u,1.603,d*.468,.171,3.189,d*.973)
    if(lod)box(ice?steel:dry?elm:flax,u,1.597,d*.533,.226,3.059,d*.866)
  }
  streetWindows(b,p)
  indoors(b.g,()=>{
    welcome(b,s*p.door,1.966,scheme===0?tea:scheme===2?elm:ice?steel:flax,dry?brass:steel)
    portrait(b,p)
    if(cole)brothLine(b,p)
    else{
      const first=b.t.pos.length/3
      kitchen(b,s*p.galley,scheme,height,2.506,p.word)
      lightfall(b,first,s*p.galley,2.062,.646,1.062)
      if(end-p.galley>3.174)sink(b,s*(p.galley+2.069))
      const lo=p.galley+(end-p.galley>3.174?2.872:1.392)
      stations(b,lo,end,s,scheme,p.index)
      plenum(b,start+p.sign,end,s,scheme)
    }
    const seats=p.seats
    for(const [j,q] of seats.entries()){
      const u=s*q.x,fit=cover(p,j),seed=p.index*7+j
      const high=ice?2.113:2.044,lamp=d-.643
      const lit=j===0||fit!=='wait'&&(j%3===1||scheme===0&&j%2===0)
      const start=b.t.pos.length/3
      if(fit==='wait'){
        waitingBench(b,u,q.w-.119,d,scheme)
        waitingRail(b,u,q.w-.119,d,p.sash)
      }else if(fit==='rail'){
        const count=q.w>2.748?3:q.w>1.631?2:1
        if(cole)mealRail(b,u,q.w-.173,d,count,j>0)
        else bar(b,u,q.w-.138,d-.291,scheme,count,!j||(j+p.index)%3!==0,seed)
      }else if(fit==='settle'){
        if(cole)benchSeat(b,u,q.w-.119,d)
        else settle(b,u,q.w-.119,d,scheme,seed,p.sash)
      }else if(cole)lunch(b,u,q.w-.117,d-.553,seed,fit==='booth')
      else table(b,u,q.w-.117,d-.553,scheme,seed,fit==='booth')
      if(lit){
        lightfall(b,start,u,high,lamp,scheme===1?.984:.817)
        if(cole)cage(b,u,high,lamp,j===0)
        else pendant(b,u,high,lamp,height,scheme)
      }
    }
    if(end-p.outer>5.667){
      // A sideboard behind the reeded pane leaves a turning space at
      // the last table and clean linen storage beside the hand basin.
      const last=p.panes[p.bays-1]
      if(seats[seats.length-1].x!==last.x){
        const x=s*last.x
        if(cole)return packingBench(b,x,d,last.width)
        box(rust,x,.464,d-.454,last.width-.256,.914,.622)
        box(chalk,x,.924,d-.411,last.width-.197,.093,.724)
        box(coal,x,1.122,d-.416,.476,.319,.381)
        if(lod)box(nickel,x,1.236,d-.214,.418,.038,.066)
        dresser(b,p,x,last.width)
      }
    }
  })
}

export function restaurant(g:Works,theme:PortTheme,index:number,side:number,lod:number){
  const p=diningRoom(theme,index,side)
  if(!p)return false
  const b=bench(g,theme,lod,[0,0,p.front],[0,0,1])
  roomDrawing(b,p)
  diningSign(g,p,merchant(theme,p.word),lod)
  return true
}
