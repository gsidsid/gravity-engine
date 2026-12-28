import { type Coating, type V } from '../../../vessel/geometry'
import { type Yard, back, ink, rib, sides } from '../../../urban/admiralty/works'
import type { Use } from '../../../urban/admiralty/decks'
import type { Bay } from '../../spine/bays'
import { arcade } from '../../fabric/transom'
import { cast, identity, legend, slab, weld } from '../../fabric/armour'
import { inland } from '../reveal'
import { type Deck, cart, clear, decks, exitLeft, exitRight, head, levels, slots } from './plan'

const [well,egress]=slots

/** The outer octagon is unchanged. Split its cap at the four straight
 * edges of each well and bridge the short distance between the openings.
 * A deep return at each cut carries the edge of the interrupted slab. */
export function cutSlab(d:Yard,ring:V[],m:Coating,n:V){
  const [,y,b]=ring[0],f=ring[4][2]
  const p=(x:number,z:number):V=>[x,y,z]
  const plane=(l:number,r:number,u:number,v:number)=>
    d.t.face([p(l,u),p(r,u),p(r,v),p(l,v)],m,n)
  d.t.face([ring[0],p(egress[0],b),p(egress[0],f),ring[5],ring[6],ring[7]],m,n)
  d.t.face([p(well[1],b),ring[1],ring[2],ring[3],ring[4],p(well[1],f)],m,n)
  plane(egress[1],well[0],b,f)
  for(const [l,r,u,v] of slots){
    plane(l,r,b,u)
    plane(l,r,v,f)
    for(const x of [l,r])d.box(rib,x,y-.12*n[1],(u+v)*.5,.29,1.22,v-u+.66)
    for(const z of [u,v])d.box(weld,(l+r)*.5,y-.08*n[1],z,r-l+.11,1.45,.33)
  }
}

/** Keep the complete return under the gallery except where a hoist
 * or fire stair passes through. Bearing strips run right into the rims. */
export function girder(l:number,r:number,at:number,alongX:boolean,half:number){
  let spans=[[l,r]]
  for(const [x1,x2,z1,z2] of slots){
    const [a,b,q,t]=alongX?[x1,x2,z1,z2]:[z1,z2,x1,x2]
    if(at+half<q||at-half>t)continue
    spans=spans.flatMap(([u,v])=>[[u,Math.min(a,v)],[Math.max(u,b),v]])
      .filter(([u,v])=>v>u+.05)
  }
  return spans
}

// Signs are read from the approach, looking along +Z through the rear
// face. Keep the raised letter depth inside the reserved weather skin.
function header(d:Yard,x:number,y:number,z:number,w:number,h:number,name:string){
  const q=inland(d,x,z)
  slab(q,[0,y,w,h,h*.176],-.113,.296,ink,.053,weld)
  legend({...q,mid:true},name,0,y,.301,w*.874,h*.711,identity)
  q.box(d.light,0,y+h*.426,.299,w*.823,h*.058,.068)
}

export function loadingFace(d:Yard,l:number,r:number,b:number,t:number,z:number,seed:number,
  use:Use,deck:Deck){
  const y=levels[deck],end=-727.78,start=-771.06
  const face=(left:number,right:number,lo:number,hi:number,c:Coating)=>
    d.t.face([[left,lo,z],[right,lo,z],[right,hi,z],[left,hi,z]],c,back)
  const bays=(a:number,h:number,k:number)=>
    arcade(d,[a,b,z],[h,b,z],[h,t,z],[a,t,z],back,seed+k,use)
  bays(l,start,0)
  bays(end,r,23)
  if(y>b+.00001)face(start,end,b,y,d.spine)
  face(start,exitLeft,y,t,d.hull)
  face(exitRight,cart[0],y,t,d.spine)
  face(cart[1],end,y,t,d.hull)
  face(exitLeft,exitRight,y+head,t,d.lip)
  face(cart[0],cart[1],y+clear,t,d.service)
  for(const [a,p,h] of [[exitLeft,exitRight,head],[cart[0],cart[1],clear]]){
    const x=(a+p)*.5,w=p-a
    for(const s of sides) {
      const k=x+s*(w*.5+.438)
      d.box(cast,k,y+h*.5,z-.422,.865,h+.323,1.201,.083)
      d.box(d.feature,k,y+1.418,z-1.054,.593,2.729,.16)
      d.box(d.light,k,y+h-.924,z-1.063,.339,.382,.177)
      if(!d.mid)continue
      d.box(weld,k,y+h*.5,z-1.059,.357,h*.37,.189)
      if(d.fine)for(const j of [0,1,2]){
        const v=y+.482+j*.846
        d.box(ink,k,v,z-1.138,.624,.221,.11)
      }
    }
    d.box(d.lip,x,y+h+.351,z-.427,w+1.991,.687,1.413,.089)
    d.box(d.fire,x,y+h+.106,z-1.102,w*.81,.099,.154)
  }
  header(d,-740,y+14.053,z,17.36,2.304,deck==='lower'?'CARGO A':'CARGO B')
  header(d,-766.3,y+4.888,z,4.37,1.039,'EXIT')
  if(!d.mid)return
  for(const x of [-760.88,-757.92,-754.96,-752]){
    const h=Math.min(16,t-y-.436)
    d.box(rib,x,y+.5*h,z-.192,1.11,h,.784,.11)
    d.box(d.service,x,y+.473*h,z-.618,.532,h*.842,.198)
    if(d.fine)for(let i=0;i<4;i++)d.box(weld,x,y+1.7+i*2.56,z-.683,.831,.149,.167)
  }
  const shelf=y+15.73
  if(t>shelf+1.73){
    d.box(d.service,(start+end)*.5,shelf,z-.343,end-start,.49,1.328,.069)
    const n=Math.ceil((end-start)/5.72)
    for(let i=0;i<n;i++){
      const x=start+(i+.5)*(end-start)/n
      d.box(i%3?d.lip:cast,x,(t+shelf)*.5,z-.228,1.128,t-shelf-.074,.633)
    }
  }
}

/** The bank keeps the ordinary command-spine shell. Only these two
 * infills, both on its -Z face, have been commissioned as loading doors. */
export function shaftFace(f:Bay):boolean {
  if(f.side!==0)return false
  const [l,b,z]=f.at(0,0),t=b+f.h
  for(const k of decks){
    if(levels[k]<=b||levels[k]+15.6>=t)continue
    loadingFace(f.d,l,l+f.w,b,t,z,f.key,'hangar',k)
    return true
  }
  return false
}
