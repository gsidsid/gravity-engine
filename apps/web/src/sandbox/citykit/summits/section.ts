import { tile } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type V, type Coating, X, Y, Z, sub, cross, mul } from '../../vessel/geometry'
import { type Yard, ink, down } from '../../urban/admiralty/works'

// High contrast where the warm machinery meets the wind jacket. All
// metallic surfaces inherit the same weather map as the terminal hull.
export const trench = metal.carbon(0x202b33)
export const basalt = metal.grit(0x454f56)
export const marine = metal.enamel(0x294452)
export const chalk = metal.ceramic(0xc2c5bf)
export const seal = metal.elastic(0x11191d)
export const rescue = metal.amber(0xbb5f29)
export const sodium = metal.optic(0xffb974)
export const cold = metal.optic(0xb1d2d7)
export const nickel = metal.satin(0x8c9aa0)

type Bounds = [left:number, right:number, floor:number, roof:number, back:number, front:number]
type Side = 'front' | 'east' | 'rear' | 'west'
type Fixture = 'office' | 'return' | 'view' | 'shutter'
type Opening = [sill:number, head:number, use?:Fixture, margin?:number]
type Sections = Partial<Record<Side,Opening[]>>
const wallNames: Side[] = ['rear','east','front','west']
const outward: V[] = [[0,0,-1], X, Z, [-1,0,0]]

// Simple stock for insulated covers and bearing shoes. The cross-cut
// follows the broad plane of the piece. All dimensions are absolute.
export function coat(d:Yard,m:Coating,[l,r,b,h,v,f]:Bounds,cut=0) {
  const u=(r-l)/2,w=(h-b)/2
  d.t.loft(m,[[v,w,u,cut],[f,w,u,cut]],[(l+r)/2,(b+h)/2,0],[Z,Y,X])
}

export function seat(d:Yard,m:Coating,[l,r,b,h,v,f]:Bounds,cut=0) {
  const u=(r-l)/2,w=(f-v)/2
  d.t.loft(m,[[b,w,u,cut],[h,w,u,cut]],[(l+r)/2,0,(f+v)/2],[Y,Z,X])
}

/** Shop drawing for a convex cut plate. The visible skin and each return
 * share the same station. Counter-clockwise order as seen from the apron. */
export function web(d:Yard,m:Coating,path:[number,number][],back:number,front:number,edge=d.lip) {
  const loop=(z:number)=>path.map(([x,y]):V=>[x,y,z])
  const a=loop(back),b=loop(front)
  d.t.face(a,trench,[0,0,-1])
  d.t.face(b,m,Z)
  for(let i=0;i<a.length;i++){
    const j=(i+1)%a.length
    const n=cross(sub(a[j],a[i]),Z)
    d.t.face([a[i],a[j],b[j],b[i]],n[1]<0?ink:edge,n)
  }
}

// Elevation of a straight wall in local coordinates. The pane is the
// inner skin of the wall itself. Cut a 45° shoulder and a deep vertical
// return into the opaque mass before installing the ribbon or shutter.
function wall(d:Yard,m:Coating,from:V,to:V,n:V,a:number,b:number,ports:Opening[]) {
  const u=cross(Y,n),w=Math.hypot(...sub(to,from))
  const p=(x:number,y:number,t=0):V=>[from[0]+x*u[0]+n[0]*t,y,from[2]+x*u[2]+n[2]*t]
  const band=(l:number,r:number,base:number,top:number,q=0)=>
    [p(l,top,q),p(r,top,q),p(r,base,q),p(l,base,q)]
  const surface=(l:number,r:number,lo:number,hi:number)=>{
    if(hi>lo)d.t.face(band(l,r,lo,hi),m,n)
  }
  const join=(outer:V[],inner:V[],flare:boolean)=>{
    const normals=[down,mul(u,-1),Y,u]
    for(let j=0;j<4;j++){
      const k=(j+1)%4
      const stock=flare ? [d.service,d.spine,nickel,d.lip] : [seal,ink,d.service,trench]
      d.t.face([outer[j],outer[k],inner[k],inner[j]],stock[j],normals[j])
    }
  }
  let prev=a
  for(const [base,top,use='view',margin=2.3] of ports){
    const h=top-base,edge=Math.min(1.85,h*.134,(w-margin*2)*.09)
    const q=Math.min(h*.43,use==='return'?4.3:3.67)
    const l=margin+edge,r=w-l,lo=base+edge,hi=top-edge
    surface(0,w,prev,base)
    surface(0,margin,base,top)
    surface(w-margin,w,base,top)
    const outer=band(margin,w-margin,base,top)
    const throat=band(l,r,lo,hi,-edge)
    const pane=band(l,r,lo,hi,-q)
    join(outer,throat,true)
    join(throat,pane,false)
    if(use==='return'){
      d.t.face(pane,seal,n)
      const leaves=Math.max(2,Math.floor((hi-lo)/3.6))
      for(let i=1;i<=leaves;i++){
        const y=lo+(hi-lo)*i/(leaves+1)
        d.t.beam(i===leaves?d.spine:d.service,p(l-.07,y,-q*.58),p(r+.07,y,-q*.58),
          .29*(hi-lo)/(leaves+1),q*.54)
      }
    }else{
      const id=use==='shutter'?tile.shutter:use==='office'?tile.offices:tile.ribbon
      d.g.sheet(id,use==='shutter'?0x68767c:use==='office'?0x738994:0x91a4ac,pane,n)
      if(d.mid&&use!=='shutter'){
        const count=Math.max(1,Math.round((r-l)/(use==='view'?14:9.8)))
        for(let i=1;i<count;i++){
          const x=l+(r-l)*i/count
          const width=i%4===0?.94:.48
          d.t.box(d.lip,p(x,(lo+hi)/2,-q*.68),[width,hi-lo+.34,q*.61],0,[u,Y,n])
        }
        if(d.fine) {
          d.t.beam(ink,p(l-.11,hi-.48,-q*.65),p(r+.11,hi-.48,-q*.65),.42,q*.54)
          const x=l+(r-l)*.2
          d.t.beam(d.dim,p(x,hi-.703,-q*.57),p(x+Math.min(7.4,(r-l)*.41),hi-.703,-q*.57),.084,.127)
        }
      }
    }
    prev=top
  }
  surface(0,w,prev,b)
}

/** A vertical bearing with machined corners. Reduce a 45° diagonal's
 * cut by (2 − √2) times the inset to maintain a 45° roof return. */
export function pier(d:Yard,m:Coating,[l,r,lo,hi,v,f]:Bounds,cut:number,edge:number,slots:Sections={}) {
  const path=(y:number,e:number):V[]=>{
    const k=cut-(2-Math.SQRT2)*e
    return [[l+e+k,y,v+e],[r-e-k,y,v+e],[r-e,y,v+e+k],[r-e,y,f-e-k],
      [r-e-k,y,f-e],[l+e+k,y,f-e],[l+e,y,f-e-k],[l+e,y,v+e+k]]
  }
  const floor=path(lo,lo===0?0:edge),roof=path(hi,edge)
  const y0=lo===0?lo:lo+edge,y1=hi-edge
  const base=path(y0,0),top=path(y1,0)
  if(lo>0)d.t.face(floor,trench,down)
  d.t.face(roof,m,Y)
  for(let i=0;i<8;i++){
    const j=(i+1)%8
    const n=cross(Y,sub(base[j],base[i]))
    const sheet=(u:V[],v:V[],t:Coating)=>d.t.face([u[i],u[j],v[j],v[i]],t,n)
    if(lo>0&&edge)sheet(floor,base,d.service)
    const ports=slots[wallNames[i/2]]
    if(!(i%2)&&ports?.length)wall(d,m,base[j],base[i],outward[i/2],y0,y1,ports)
    else sheet(base,top,i%2?d.lip:m)
    if(edge)sheet(top,roof,i%2?d.spine:nickel)
  }
}
