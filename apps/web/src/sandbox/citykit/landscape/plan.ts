import type { PortTheme } from '../../berths/reserve'
import { address, type Capital, type Ward } from '../../urban/chart'
import { clients, estateIndex, firstAddition, familyLimit } from '../../urban/estates/ledger'
import type { Piece } from '../../urban/fittings'

type Book = (p:Piece, x:number, z:number, turn:number) => boolean
type Plot = { x:number; z:number; u:number; v:number }
type Field = { left:number; right:number; rear:number; front:number }

// A maintenance cart can pass either side of the root cells. The additional
// 6 m at the outside is the deck-edge service walk and a lane to its stairs.
export const towpath = 2.2
const small=12+2*towpath, long=28+2*towpath
function large(a:number, b:number) {
  return Math.min(a,b)>=small && Math.max(a,b)>=long
}

// Keep both ways around a door or pier. A simple disjoint partition cuts the
// garden in two every time a tiny bollard intrudes into one side of a field.
function take(fields:Field[], p:Plot) {
  const l=p.x-p.u-.05, r=p.x+p.u+.05, b=p.z-p.v-.05, f=p.z+p.v+.05
  const next:Field[]=[]
  function keep(left:number,right:number,rear:number,front:number) {
    if(!large(right-left,front-rear))return
    for(let i=next.length-1;i>=0;--i){
      const q=next[i]
      if(q.left<=left&&q.right>=right&&q.rear<=rear&&q.front>=front)return
      if(q.left>=left&&q.right<=right&&q.rear>=rear&&q.front<=front)next.splice(i,1)
    }
    next.push({left,right,rear,front})
  }
  for(const q of fields) {
    const {left:L,right:R,rear:B,front:F}=q
    if(l>=R||r<=L||b>=F||f<=B)keep(L,R,B,F)
    else {
      keep(L,l,B,F);keep(r,R,B,F)
      keep(L,R,B,b);keep(L,R,f,F)
    }
  }
  return next
}

export function plantBacklots(theme:PortTheme,c:Capital,w:Ward,stock:Piece[],
  lots:Plot[],reserved:Plot[],walks:Plot[],book:Book) {
  const [,,u,v,,,,,first,n,use,packed]=w
  if(use<4||use>=12||!n||!stock.length)return
  let foot=0, homes=0
  for(let i=first;i<first+n;i++){
    const [,,a,b,h,f]=address(c,i)
    foot+=a*b
    if(f<=2||h<82&&((f>=16&&f<46)||(f>=firstAddition&&f<familyLimit))&&clients[estateIndex(f)]?.use===0)homes++
  }
  const open=1-foot/(u*v)
  if(!homes||open<.52)return
  let state=(packed>>>2)^Math.imul(first,0x631a255)
  const roll=()=>((state=(Math.imul(state,1664525)+1013904223)|0)>>>0)/4294967296
  const cover=(theme==='ice'?.185:theme==='alpine'?.34:.226)*(.59+.41*roll())
  let goal=4*u*v*cover*open*Math.min(1,homes*2/n)
  // Public road, junction, edge links and all four corner entries stay open.
  let fields:Field[]=[]
  for(const i of [-1,1])for(const j of [-1,1]) {
    const left=i===1?15:-u+6,right=i===1?u-6:-15
    const rear=j===1?17:-v+6,front=j===1?v-6:-17
    if(large(right-left,front-rear))fields.push({left,right,rear,front})
  }
  for(const list of [lots,walks,reserved]){
    for(const p of list) {
      if(!fields.length)return
      fields=take(fields,p)
    }
  }
  let last:Piece|undefined
  const limit=theme==='alpine'?9:theme==='ice'?5:7
  const used=new Map<Piece,number>()
  const course=roll()<.68?0:1
  for(let j=0;goal>150&&j<limit&&fields.length;j++){
    // Choose a long run first. Alternate varieties, favouring a site
    // with room for several parallel swales over a single narrow slot.
    let pick:Piece|undefined, best=0, a=0, b=0, axis=0, field:Field|undefined
    for(const space of fields){
      const w=space.right-space.left,d=space.front-space.rear
      for(const p of stock){
        for(let k=0;k<2;k++){
          const dx=(k?p.depth:p.width)+2*towpath,dz=(k?p.width:p.depth)+2*towpath
          if(dx>w||dz>d)continue
          const score=dx*dz*(.57+.73*roll())*(p===last?.18:1)*(k===course?1.29:1)*
            (1+.36*Math.min(1,dz/dx*w/d,dx/dz*d/w))/(1+1.08*(used.get(p)??0))
          if(score>best){pick=p;field=space;best=score;a=dx;b=dz;axis=k}
        }
      }
    }
    if(!pick||!field)return
    const settle=()=>roll()<.5?.1*roll():1-.1*roll()
    const x=field.left+a/2+(field.right-field.left-a)*settle()
    const z=field.rear+b/2+(field.front-field.rear-b)*settle()
    const turn=axis+(roll()<.5?2:0)
    if(book(pick,x,z,turn)){
      goal-=pick.width*pick.depth
      used.set(pick,1+(used.get(pick)??0))
      last=pick
    }
    fields=take(fields,{x,z,u:a/2,v:b/2})
  }
}
