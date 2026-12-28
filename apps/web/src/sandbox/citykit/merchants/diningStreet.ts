import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { type Bench, bench, pair, seal, soot, zinc } from '../tenants/workbench'
import { arcade } from './arcade'
import { merchant } from './shops'
import { diningRoom, type DiningRoom } from './diningPlan'
import { kitchen } from './diningKitchen'
import {
  ash, bar, brass, chalk, clay, coal, elm, flax, floor, jade, milk, nickel, olive,
  pendant, rust, steel, table, tea, warm,
} from './diningRoom'

function windows(b:Bench,p:DiningRoom){
  const {box,lod,ice,dry,fine,t,at,bolt}=b
  const {side:s,panes,depth:d,door,scheme}=p
  const frame=ice?steel:dry?clay:scheme===1?coal:ash
  const ledge=ice?nickel:dry?elm:brass
  const face=ice?jade:dry?flax:scheme===2?elm:olive
  const doorX=s*door
  // Each lite is individually replaceable. Register the rebate to the
  // optical edge and run the lower leg through the insulated curb.
  for(const [i,leaf] of panes.entries()){
    const {x,top,bottom,width}=leaf
    const u=s*x
    if(i!==1){
      box(face,u,bottom*.5+.003,d-.078,width+.049,bottom+.005,.223)
      box(soot,u,.076,d+.024,width-.013,.111,.049)
      box(ledge,u,bottom-.035,d-.015,width+.031,.084,.228)
      if(fine){
        box(seal,u,bottom-.081,d+.043,width-.042,.013,.076)
        if(ice)box(zinc,u,.156,d+.024,width-.161,.037,.048)
      }
    }else{
      box(steel,u,2.361,d-.024,width+.053,.174,.229)
      box(soot,u,2.339,d+.069,width-.097,.088,.062)
      box(warm,u,2.339,d+.101,.297,.028,.011)
    }
    box(frame,u,top+.058,d-.034,width+.035,.133,.172)
    box(coal,u,(top+3.304)*.5,d-.123,width+.052,3.261-top,.196)
    if(i>=2){
      if(ice||i===panes.length-1){
        box(ledge,u,top+.201,d-.017,width-.076,.161,.165)
        if(lod)for(let j=-1;j<=1;j++)box(soot,u,top+.201+j*.038,d+.069,width-.155,.018,.021)
      }else if(dry){
        for(let j=0;j<3;j++)box(j===0?ash:elm,u,top+.026+j*.079,d+.018,width-.021,.034,.191)
      }
    }
    if(!lod)continue
    for(const k of pair){
      const v=top-.012-(top-bottom-.026)*(k===1?1:0)
      box(seal,u,v,d,width+.023,.027,.063)
    }
    if(fine&&i!==1&&width>1.131){
      const n=Math.max(2,Math.floor(width/.56))
      for(let j=0;j<n;j++)bolt(u+width*((j+.5)/n-.5),bottom-.033,d+.099,.009)
    }
  }
  for(let i=0;i<=panes.length;i++){
    const a=i?panes[i-1].x+panes[i-1].panel.span*.5+.019:p.start
    const u=s*a,heavy=i===0||i===1||i===2||i===panes.length
    const width=heavy?.158:ice?.133:dry?.094:.083
    box(frame,u,1.569,d, width,3.132,heavy?.189:.119)
    if(!lod)continue
    box(heavy?ledge:seal,u,1.563,d+(heavy?.091:.054),width*.58,3.044,.048)
    if(fine&&heavy)for(const v of [.267,2.786])bolt(u,v,d+.115,.011)
  }
  // The glazed vestibule is held open. Fold each sliding leaf into its
  // pocket; neither the threshold plate nor a jamb crosses the path.
  box(nickel,doorX,.024,d-.116,1.437,.03,.436)
  for(const k of pair){
    const u=doorX+.783*k
    box(steel,u,1.193,d-.129,.107,2.381,.11)
    box(frame,u,1.093,d-.188,.081,.702,.089)
    if(lod){
      // A clear knuckle behind each grip, with both standoffs returning
      // through the channel rather than burying the pull in the cassette.
      t.pipe(ledge,at(u,.861,d-.298),at(u,1.334,d-.298),.018,9)
      for(const h of [.885,1.311])t.pipe(steel,at(u,h,d-.299),at(u,h,d-.209),.017,8)
      box(k===1?warm:milk,u,2.106,d+.116,.039,.134,.027)
    }
  }
}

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

function pantry(b:Bench,x:number,w:number,scheme:number){
  const {box,ice,lod,fine}=b
  const count=Math.max(1,Math.floor(w/1.38))
  for(let i=0;i<count;i++){
    const u=x+w*((i+.5)/count-.5)
    const d=(i%2?.173:.343),h=scheme===1?1.48:2.263
    const paint=ice?steel:scheme===3?clay:scheme===0?tea:ash
    box(paint,u,h*.5+.006,d*.5+.078,w/count-.021,h-.009,d)
    box(zinc,u,h-.036,d+.082,w/count-.051,.108,.073)
    if(!lod)continue
    box(coal,u,h-.317,d+.073,w/count-.302,.119,.056)
    box(i%3?brass:milk,u,h-.308,d+.097,.181,.024,.021)
    for(const s of pair){
      box(seal,u+s*.094,.896,d+.083,.029,.431,.046)
      if(fine)box(nickel,u+s*.095,.813,d+.119,.022,.224,.033)
    }
  }
}

export function roomDrawing(b:Bench,p:DiningRoom){
  const {box,ice,dry,lod,fine}=b
  const {width:w,start,end,side:s,depth:d,scheme}=p
  const height=3.183,centre=(start+end)*.5*s
  floor(b,centre,w,d,height,dry?elm:ice?steel:ash)
  const top=3.277
  box(ice?steel:dry?clay:ash,centre,(top+5.993)*.5,.091,w-.023,6.023-top,.238)
  box(coal,centre,3.239,d*.5,w+.026,.115,d+.099)
  box(ice?nickel:brass,centre,3.205,d+.067,w+.035,.077,.075)
  for(const edge of [start,end]){
    const u=s*edge
    box(coal,u,1.603,d*.468,.171,3.189,d*.973)
    if(lod)box(ice?steel:dry?elm:flax,u,1.597,d*.533,.226,3.059,d*.866)
  }
  windows(b,p)
  kitchen(b,s*p.galley,scheme,height)
  if(end-p.galley>3.174)sink(b,s*(p.galley+2.069))
  const lo=p.galley+(end-p.galley>3.174?2.872:1.392)
  if(end-lo>1.26)pantry(b,s*(lo+end)*.5,end-lo-.322,scheme)
  const wing=start+p.sign
  const run=end-wing
  if(run>.647){
    const mid=(wing+end)*.5*s
    // The cooking extract is separate from the uphill outside-air intake.
    box(dry?clay:ice?steel:olive,mid,3.721,1.172,run-.066,.959,2.343)
    box(seal,mid,3.71,2.347,run-.182,.553,.131)
    const count=lod?6:3
    for(let i=0;i<count;i++)box(i%3===0?zinc:coal,mid,3.488+i*(lod?.083:.169),2.415,run-.248,.054,.108)
    if(fine)for(const k of pair)box(ice?nickel:brass,mid+k*(run*.46-.037),3.712,2.449,.073,.719,.119)
  }
  const seats=p.seats
  for(const [j,q] of seats.entries()){
    const u=s*q.x,wide=q.w>1.907
    if(!wide||scheme===1||(scheme===3&&j%2===1)){
      bar(b,u,q.w-.138,d-.291,scheme,q.w>2.748?3:q.w>1.631?2:1)
    }else table(b,u,q.w-.117,d-.553,scheme,j)
    if(j%2===0||scheme===0)pendant(b,u,ice?2.113:2.044,d-.643,height,scheme)
  }
  if(end-p.outer>5.667){
    // A sideboard behind the reeded pane leaves a turning space at
    // the last table and clean linen storage beside the hand basin.
    const last=p.panes[p.panes.length-1]
    if(seats[seats.length-1].x!==last.x){
      const x=s*last.x
      box(rust,x,.464,d-.454,last.width-.256,.914,.622)
      box(chalk,x,.924,d-.411,last.width-.197,.093,.724)
      box(coal,x,1.122,d-.416,.476,.319,.381)
      if(lod)box(nickel,x,1.236,d-.214,.418,.038,.066)
    }
  }
}

export function restaurant(g:Works,theme:PortTheme,index:number,side:number,lod:number){
  const p=diningRoom(theme,index,side)
  if(!p)return false
  const b=bench(g,theme,lod,[0,0,p.front],[0,0,1])
  roomDrawing(b,p)
  arcade(g,merchant(theme,p.word),[side*(p.start+p.sign*.5),0,p.front],p.sign,side,lod===2?2:0)
  return true
}
