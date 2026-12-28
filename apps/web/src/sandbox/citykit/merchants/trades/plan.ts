import { clients, estateIndex, firstAddition, familyLimit } from '../../../urban/estates/ledger'
import type { PortTheme } from '../../../berths/reserve'
import type { ReturnLight } from '../../tenants/returnsPlan'
import type { Collector } from '../../tenants/returnsFilm'
import { businesses } from '../diningLeases'
import { hasDining } from '../diningPlan'
import { merchant, publicOffice, type Merchant } from '../shops'

// One survey for the street model, the actual clear openings, and the
// walking route. X increases away from the main entrance on either hand.
export type Use='audio'|'instrument'|'press'|'cloth'|'florist'|'grocer'|'repair'|'dispatch'
export type Lite={l:number,r:number,sill:number,lintel:number,pane:ReturnLight}
export type Shop={
  theme:PortTheme,index:number,side:number,word:string,m:Merchant,use:Use
  start:number,end:number,front:number,w:number,depth:number,door:number,
  left:number,right:number,bays:Lite[],entry:number,hand:number,scheme:number
}

const useOf=(m:Merchant):Use=>{
  switch(m.business){
    case 'theatre':case 'sound':return 'audio'
    case 'keys': case 'optics':case 'cells':return 'instrument'
    case 'news':case 'bindery':return 'press'
    case 'loom':case 'textile':case 'spa':return 'cloth'
    case 'nursery':return 'florist'
    case 'produce':case 'mill':return 'grocer'
    case 'lease':case 'shop':case 'metal':case 'supply':return 'repair'
    default:return 'dispatch'
  }
}
const span:Record<Use,number>={audio:3.88,instrument:2.154,press:3.18,cloth:3.83,
  florist:2.363,grocer:3.16,repair:3.128,dispatch:2.338}

function survey(theme:PortTheme,index:number,side:number):Shop|undefined{
  const l=clients[index]
  if(!l||hasDining(index,side)||(l.use===3&&side===l.direction))return
  const word=businesses[index][side===l.direction?0:1]
  if(publicOffice(word))return
  const m=merchant(theme,word,'supply')
  const use=useOf(m)
  const home=l.use===0
  const start=home?4.589:[4.44,6.18,5.42,4.07][l.use]+(l.plan==='vault'?.71:0)+.272
  const end=l.size[0]-.6-(home?2.963:3.035)
  // The neighbouring colonnade, raised industrial exhibits and service
  // shutters keep their original width and structural grid.
  const w=home?Math.min((end-start)*.526,10.922):
    Math.min((end-start)*.521,l.use===3?13.972:l.use===1?12.231:9.716+index%3)
  const front=l.size[1]-2.85,scheme=(index+(side>0?1:0)+word.charCodeAt(0))%3
  const depth=(theme==='ice'?2.581:theme==='badlands'?2.338:2.464)
    +(use==='florist'?.046:use==='press'?-.035:0)
  const hand=use==='florist'||use==='cloth'||scheme===1?-1:1
  const entry=use==='repair'||use==='florist'?1.777:theme==='ice'?1.591:1.515
  const outset=use==='audio'?.709:use==='instrument'?1.217:use==='press'?.942:.481
  const inner=outset+entry*.5
  const door=hand===1?inner:w-inner
  const left=hand===1?outset+entry:0,right=hand===1?w:w-outset-entry
  const width=right-left
  const bays:Lite[]=[]
  function opening(l:number,r:number,sill:number,lintel:number,reed=false){
    const pane:ReturnLight={name:'SASH',wall:0,liner:0,back:0,glass:0,span:r-l-.056,
      sill:sill-.031,head:lintel+.024,height:lintel-sill,reed,hatch:-1,bars:[0,1]}
    bays.push({l,r,sill,lintel,pane})
  }
  const n=Math.max(2,Math.round(width/(span[use]*(theme==='ice'?.842:1))))
  let prev=left
  for(let j=1;j<=n;j++){
    const shift=j===n?0:use==='instrument'&&j===1?.28:use==='cloth'&&j===2?.31:0
    const q=left+width*j/n+shift
    const sill=use==='audio'?.454:use==='florist'?.114:use==='instrument'?.81:
      use==='cloth'?.197:use==='grocer'?.529:use==='repair'?.74:use==='press'?.322:.694
    const lintel=use==='audio'?2.567:use==='instrument'?2.291:
      theme==='badlands'?2.578:use==='cloth'||use==='florist'?2.987:2.747
    opening(prev,q,sill,lintel,use==='dispatch'||use==='cloth'&&j===n||use==='instrument'&&j!==1)
    prev=q
  }
  return {theme,index,side,word,m,use,start,end,front,w,depth,door,left,right,bays,entry,hand,scheme}
}

const cached:Record<PortTheme,Map<number,Shop|undefined>>={alpine:new Map(),ice:new Map(),badlands:new Map()}
export function tenancy(theme:PortTheme,index:number,side:number){
  const key=2*index+(side===1?1:0)
  const cache=cached[theme]
  if(!cache.has(key))cache.set(key,survey(theme,index,side))
  return cache.get(key)
}

export function clearShops(glazing:Collector,stakes:Float32Array,i:number,theme:PortTheme,f:number,k:number){
  if(f<16||(f>=46&&f<firstAddition)||f>=familyLimit)return
  const j=i*16,c=stakes[j],s=stakes[j+8],index=estateIndex(f)
  const x=stakes[j+12],y=stakes[j+13],z=stakes[j+14]
  for(let hand=-1;hand<=1;hand+=2){
    if(k===1&&((f===35&&hand===1)||(f===37&&hand===-1)))continue
    const a=tenancy(theme,index,hand)
    if(!a)continue
    for(const b of a.bays){
      const v=a.front+a.depth,u=hand*(a.start+(b.l+b.r)*.5)
      glazing.set(b.pane,x+c*u+s*v,y,z-s*u+c*v,-c,-s)
    }
  }
}
