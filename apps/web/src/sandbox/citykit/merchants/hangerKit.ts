import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { Y, type Axes, type Coating, type V } from '../../vessel/geometry'
import { datum, finishes } from './paint'
import type { Merchant } from './shops'

export const pair=[-1,1]
export const iron=metal.satin(0x41433c), nickel=metal.turned(0xa29c85)
export const bronze=metal.turned(0xb88752),rubber=metal.elastic(0x202320)

// All dimensions refer to the decorated face, including its spare
// margin. The two cheek normals point down the two sidewalk approaches.
const lanternRun=Math.hypot(.212,.488)
const dies={
  ledger:{x:.289,y:-.009,z:-.44,side:.656,print:.436,raise:.012},
  bezel:{x:.263,y:.004,z:-.47,side:.804,print:.356,raise:.016},
  cloth:{x:.21,y:-.023,z:-.548,side:.921,print:.429,raise:.004},
  sprig:{x:.258,y:-.008,z:-.48,side:.832,print:.552,raise:.012},
  orchard:{x:.225,y:.004,z:-.504,side:.858,print:.417,raise:.01},
  lantern:{x:.217,y:-.016,z:-.494,side:.488/lanternRun,print:.369,raise:.011},
  tray:{x:.301,y:.003,z:-.483,side:.661,print:.568,raise:.011},
}
function shape(m:Merchant){
  switch(m.business){
    case 'loaf':case 'loom':case 'textile':case 'tea':return 'cloth'
    case 'bindery':case 'news':return 'ledger'
    case 'nursery':return 'sprig'
    case 'produce':case 'dining':case 'galley':return 'orchard'
    case 'mill':case 'keys':case 'bank':case 'theatre':case 'sound':return 'bezel'
    case 'coffee':case 'spa':case 'optics':case 'cells':case 'medical':case 'dispensary':return 'lantern'
    default:return 'tray'
  }
}
export function sight(m:Merchant,x:number,y:number,s:number){
  const kind=shape(m)
  const die=dies[kind]
  const n:V=[s*die.side,0,Math.sqrt(1-die.side*die.side)]
  const u:V=[n[2],0,-n[0]]
  const at=datum([x+s*die.x,y+die.y,die.z],n)
  return {kind,n,u,at,die}
}
export function cheek(g:Works,m:Merchant,x:number,y:number,s:number) {
  const {kind,n,u,at,die}=sight(m,x,y,s)
  const t=g.g,axes:Axes=[u,Y,n]
  const box=(p:Coating,a:number,b:number,c:number,w:number,h:number,d:number)=>
    t.box(p,at(a,b,c),[w,h,d],0,axes)
  const pin=(p:Coating,a:number,b:number,c:number,r:number,l:number)=>
    t.pipe(p,at(a,b,c),at(a,b,c+l),r,8)
  // Two independent arms tuck into opposite sides of the common shoe.
  // Stop inside its steel so the underside of each arm remains clean.
  const arm=(height:number,reach:number,depth:number,gauge:number,upper=false)=>{
    const a:V=[x+s*.028,y+(upper?.284:height+die.y),upper?-.561:-.617]
    t.beam(iron,a,at(s*reach,height,depth),gauge,gauge*.831)
  }
  return {g,m,t,s,x,y,kind,n,u,at,die,box,pin,arm,...finishes(m)}
}
export type Cheek=ReturnType<typeof cheek>
export type Outline=[number,number][]

// Cut a convex shield from a sheet, retaining the heel and thickness of
// the cut. The perimeter is counter-clockwise in the maker's plane.
export function blank(b:Cheek,paint:Coating,edge:Coating,lo:number,hi:number,xy:Outline){
  const {at,n,u,t}=b
  const face=xy.map(([x,y])=>at(x,y,hi)),back=xy.map(([x,y])=>at(x,y,lo))
  t.face(face,paint,n)
  t.face(back,edge,[-n[0],0,-n[2]])
  for(let i=0;i<xy.length;i++){
    const j=(i+1)%xy.length,a=xy[j][1]-xy[i][1]
    t.face([face[i],face[j],back[j],back[i]],edge,[u[0]*a,xy[i][0]-xy[j][0],u[2]*a])
  }
}
