import type { PortTheme } from '../../berths/reserve'
import { clients, estateIndex, firstAddition } from '../../urban/estates/ledger'
import type { Collector } from '../tenants/returnsFilm'
import type { ReturnLight } from '../tenants/returnsPlan'
import { businesses } from './diningLeases'
import { merchant } from './shops'

type Light={x:number;bottom:number;top:number;width:number;panel:ReturnLight}
export type DiningRoom={
  index:number;side:number;word:string;front:number;start:number;end:number
  width:number;sign:number;depth:number;door:number;inner:number;outer:number;scheme:number
  panes:Light[]; seats:{x:number,w:number}[]; galley:number; pantry:number
}

// An exact tenant check. A grocer, grower or workshop is not a restaurant
// just because that building has a restaurant in the next tenancy.
export const diningTrade=(word:string)=>
  /^(BROTH|DINER|BISTRO|BAKERY|DINING|GRILL|PANTRY|BOWL|COFFEE|CAFE|APRICOT|CIDER|BREW|TEA|JUICE|DAILIES|FILTER BAR|INTERVAL|SPRING|WATER|BREAD|SIDECAR|HEARTH|MALT|BAKE|TERRACE|LOAF|MALLOW|CORNER|BLUE OAK|SALT|PLATES|POTS|SOUTH|ROAST|MEALS|LARK|LANE|BAKEHOUSE|OAK KITCHEN|MILL KITCHEN|SUPPER|CANTEEN|THE MESS|TEA ROOM|BREAD ROOM|DAY BREAD)$/.test(word)

export function hasDining(index:number,side:number){
  const lease=clients[index]
  if(!lease||(lease.use===3&&side===lease.direction))return false
  const word=businesses[index]?.[side===lease.direction?0:1]
  return !!word&&diningTrade(word)
}

// Both the street mesh and the transparent sheet renderer use this one
// survey. Dimensions are in the estate's coordinates, +Z at the street.
// Keep the inner 1.27 m clear from the customer threshold to the aisle.
function survey(theme:PortTheme,index:number,side:number):DiningRoom|undefined{
  if(!hasDining(index,side))return
  const lease=clients[index]
  const word=businesses[index][side===lease.direction?0:1]
  const business=merchant(theme,word).business
  const scheme=business==='tea'?0:business==='coffee'?1:business==='loaf'||business==='mill'?2:
    business==='galley'?3:4
  const residential=lease.use===0
  const start=residential?4.589:[4.44,6.18,5.42,4.07][lease.use]+(lease.plan==='vault'?.71:0)+.272
  const end=lease.size[0]-.6-(residential?2.963:3.035)
  const width=end-start
  if(width<6.716)return
  const front=lease.size[1]-2.85
  const sign=Math.min(width*(residential?.526:.521),residential?(word==='HEARTH'?8.362:9.83):
    lease.use===3?13.972:lease.use===1?12.231:9.716+index%3)
  const ice=theme==='ice',dust=theme==='badlands'
  const depth=ice?2.635:dust?2.541:2.583
  const inner=start+(scheme===0?1.579:scheme===4?1.36:.999),outer=inner+1.473
  const door=(inner+outer)*.5
  const panes:Light[]=[],seats:{x:number,w:number}[]=[]
  function light(a:number,b:number,bottom:number,top:number,reed=false){
    const width=b-a-.076,x=(a+b)*.5
    const panel:ReturnLight={name:'DINING',wall:0,liner:0,back:0,glass:0,
      height:top-bottom,head:top+.024,span:width+.038,sill:bottom-.031,reed,hatch:-1,bars:[0,1]}
    panes.push({x,bottom,top,width,panel})
  }
  light(start,inner,.419,ice?2.723:2.794,true)
  light(inner,outer,2.447,2.918)
  const length=end-outer,spacing=ice?2.236:dust?3.157:scheme===1?2.142:2.789
  const n=Math.max(2,Math.round(length/spacing))
  // Full-size joints, never random angles. Stagger major and minor
  // panes for the espresso bar and the heat-screened bakery.
  let last=outer
  for(let j=0;j<n;j++){
    const offset=j+1===n?0:scheme===1?(j%2?.169:-.169):scheme===2&&j===0?.289:0
    const next=outer+(j+1)*length/n+offset
    const rear=j===n-1
    const screen=(scheme===0||scheme===4)&&j===1||rear&&ice
    const bottom=rear&&n>2?.758:ice?.382:scheme===1?.511:.268
    const top=dust?2.626:ice?2.742:j%3===1&&scheme===2?2.634:2.914
    light(last,next,bottom,top,screen)
    if(!rear||n<=2)seats.push({x:(last+next)*.5,w:next-last})
    last=next
  }
  return {index,side,word,front,start,end,width,sign,depth,door,inner,outer,scheme,
    panes,seats,galley:outer+1.731,pantry:end-1.191}
}

// Stable pane identity prevents buffer replacement when only the viewer
// moves. The 94 m bound is just outside returnPanes' visibility falloff.
const plans:Record<PortTheme,Map<number,DiningRoom|undefined>>={
  alpine:new Map(),ice:new Map(),badlands:new Map(),
}
export function diningRoom(theme:PortTheme,index:number,side:number){
  const key=index*2+(side===1?1:0),cache=plans[theme]
  if(!cache.has(key))cache.set(key,survey(theme,index,side))
  return cache.get(key)
}
export function diningGlass(glazing:Collector,stakes:Float32Array,i:number,theme:PortTheme,f:number,k:number){
  if(f<16||(f>=46&&f<firstAddition))return
  const index=estateIndex(f)
  const j=i*16,c=stakes[j],s=stakes[j+8]
  const x=stakes[j+12],y=stakes[j+13],z=stakes[j+14]
  for(let side=-1;side<=1;side+=2){
    if(k===1&&((f===35&&side===1)||(f===37&&side===-1)))continue
    const p=diningRoom(theme,index,side)
    if(!p)continue
    const v=p.front+p.depth
    for(const q of p.panes){
      const u=side*q.x
      glazing.set(q.panel,x+c*u+s*v,y,z-s*u+c*v,-c,-s)
    }
  }
}
