import { indoors } from './shelter'
import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { type Bench, bench, pair, seal, soot, zinc } from '../tenants/workbench'
import { arcade } from './arcade'
import { merchant } from './shops'
import { diningRoom, type DiningRoom } from './diningPlan'
import { kitchen } from './diningKitchen'
import { streetWindows } from './diningJoinery'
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

export function roomDrawing(b:Bench,p:DiningRoom){
  const {box,ice,dry,lod}=b
  const {width:w,start,end,side:s,depth:d,scheme}=p
  const height=3.183,centre=(start+end)*.5*s
  indoors(b.g,()=>{
    floor(b,centre,w,d,height,dry?elm:ice?steel:ash)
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
    kitchen(b,s*p.galley,scheme,height,2.506,p.word)
    if(end-p.galley>3.174)sink(b,s*(p.galley+2.069))
    const lo=p.galley+(end-p.galley>3.174?2.872:1.392)
    stations(b,lo,end,s,scheme,p.index)
    plenum(b,start+p.sign,end,s,scheme)
    const seats=p.seats
    for(const [j,q] of seats.entries()){
      const u=s*q.x,wide=q.w>1.907
      const wait=seats.length>5&&j>0&&(j===Math.round(seats.length*.45)||
        seats.length>12&&j===seats.length-3)
      const rail=scheme===1?j%4!==1:scheme===3?j%3===1:scheme===2?j%4===2:scheme===4&&j%5===3
      if(wait)waitingBench(b,u,q.w-.119,d,scheme)
      else if(!wide||rail){
        const count=q.w>2.748?3:q.w>1.631?2:1
        bar(b,u,q.w-.138,d-.291,scheme,count,!j||(j+p.index)%3!==0)
      }else table(b,u,q.w-.117,d-.553,scheme,j)
      if(!j||!wait&&(j%3===1||scheme===0&&j%2===0))
        pendant(b,u,ice?2.113:2.044,d-.643,height,scheme)
    }
    if(end-p.outer>5.667){
      // A sideboard behind the reeded pane leaves a turning space at
      // the last table and clean linen storage beside the hand basin.
      const last=p.panes[p.bays-1]
      if(seats[seats.length-1].x!==last.x){
        const x=s*last.x
        box(rust,x,.464,d-.454,last.width-.256,.914,.622)
        box(chalk,x,.924,d-.411,last.width-.197,.093,.724)
        box(coal,x,1.122,d-.416,.476,.319,.381)
        if(lod)box(nickel,x,1.236,d-.214,.418,.038,.066)
      }
    }
  })
}

export function restaurant(g:Works,theme:PortTheme,index:number,side:number,lod:number){
  const p=diningRoom(theme,index,side)
  if(!p)return false
  const b=bench(g,theme,lod,[0,0,p.front],[0,0,1])
  roomDrawing(b,p)
  arcade(g,merchant(theme,p.word),[side*(p.start+p.sign*.5),0,p.front],p.sign,side,lod===2?2:0)
  return true
}
