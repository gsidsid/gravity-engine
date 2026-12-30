import type { Axes, Coating, V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { type Car, alloy, iron, seal, steel, sides } from '../../../urban/fleet/schedule'
import { castText } from '../../letterpress/cast'
import { draw, panel } from '../heavy/pintleKit'
import { pin, spot } from '../heavy/form'

export const coal=metal.carbon(0x21292b),stove=metal.carbon(0x555e5c)
export const insertMetal=metal.satin(0x888b83),nickel=metal.turned(0xbec1b9)
export const chalk=metal.cord(0xd9d7c4),signal=metal.amber(0xd5973d)
export const garnet=metal.glass(0x871e1b),glass=metal.glass(0x203036)

export function edge(b:Car,c:V,plane:Axes,m:Coating,w:number,h:number,d:number,r=.014){
  panel(b.rig,plane,c,m,w,h,d,r)
}

// The quoted face is the highest part of the return. Roll the flange
// back into the panel, right down to the unpainted clamp bed. There is
// no second solid lid on the plane of a recess.
export function dish(b:Car,c:V,f:Axes,m:Coating,w:number,h:number,d:number,
  rim:number,pan:Coating,depth:number){
  const radius=Math.min(Math.min(w,h)*.29,rim*2)
  if(!b.mid){
    b.t.box(m,spot(c,f,0,0,-.5*d),[d,w,h],0,f)
    return
  }
  const k=rim*.24
  draw(b.rig,f,c,m,[
    [-d,w,h,radius],[-k,w,h,radius],[0,w-2*k,h-2*k,radius-k],
    [0,w-rim,h-rim,radius*.73],[-depth,w-rim*2,h-rim*2,radius*.55,pan],
  ],b.fine?3:1)
}

export function type(b:Car,c:V,f:Axes,words:string,w:number,h:number,m:Coating=chalk){
  if(!b.fine)return
  castText(b.t,b.theme,words,w,h,m,f[0],(x,y,z)=>spot(c,f,x,y,z+.004),.005,iron,true)
}

// Sparse abrasion follows a real step nosing, door skid or fairlead.
// Each facet runs into the parent surface and chips through to a cut
// metal edge. Salt and oxidised copper linger at the sides of the nick.
export function scrub(b:Car,c:V,f:Axes,w:number,h:number,seed:number){
  if(!b.fine)return
  const dust=metal.grit(b.theme==='ice'?0xa4a9a4:b.theme==='badlands'?0x905737:0x726553)
  const n=b.theme==='badlands'?9:6
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>9)/8388608
  for(let j=0;j<n;j++){
    const x=w*((j+.25+.18*random())/n-.5),y=h*(random()-.5)*.64
    const length=w*(.25+.53*random())/n,r=h*(.044+.162*random())
    const a=spot(c,f,x-length*.5,y,-.001),d=spot(c,f,x+length*.53,y+r*.37,-.001)
    const p=spot(c,f,x-length*.18,y+r,.0022),q=spot(c,f,x+length*.36,y-r*.13,.0025)
    b.t.face([a,p,q],j%3===1?insertMetal:dust,f[0])
    b.t.face([p,d,q],j%4===0?alloy:dust,f[0])
  }
}

export function latch(b:Car,c:V,f:Axes,wide=.218){
  const at=(u:number,v:number,d:number)=>spot(c,f,u,v,d)
  dish(b,c,f,stove,wide,.096,.049,.013,seal,.017)
  if(!b.mid)return
  for(const s of sides) b.t.box(iron,at(s*wide*.307,.01,-.004),[.04,.028,.029],.004,f)
  edge(b,at(0,.007,.023),f,steel,wide*.751,.026,.025,.007)
  if(b.fine){
    pin(b,at(0,-.021,-.014),f,.011)
    scrub(b,at(0,.01,.023),f,wide*.6,.014,23)
  }
}

// Corrosion-proof pins in an offset strap hinge. Bolt heads sit in
// the ears and the moving knuckle keeps a gap to each fixed half.
export function hinge(b:Car,c:V,f:Axes,m:Coating=steel){
  const at=(u:number,v:number,d:number)=>spot(c,f,u,v,d)
  edge(b,c,f,m,.114,.121,.039,.015)
  if(!b.mid)return
  for(const s of sides) {
    b.t.pipe(m,at(0,s*.023,.012),at(0,s*.075,.012),.019,b.fine?12:6)
    if(b.fine)for(const q of sides)pin(b,at(.039*q,.036*s,0),f,.009)
  }
  b.t.pipe(coal,at(0,-.066,.012),at(0,.067,.012),.013,8)
  b.t.pipe(nickel,at(0,-.019,.012),at(0,.019,.012),.021,b.fine?12:7)
}
