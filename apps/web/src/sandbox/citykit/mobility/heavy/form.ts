import { type Axes, type V, type Coating, X, Y, Z, add, mul } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { type Car, iron, seal, sides, steel } from '../../../urban/fleet/schedule'

export const grit=metal.grit(0x444444),oil=metal.elastic(0x12161a)
export const rivet=metal.turned(0x9a9c94),rope=metal.cord(0x34302b)
export const amber=metal.amber(0xc08a43),white=metal.ceramic(0xcac7b7)
export const tail=metal.enamel(0x772822),copper=metal.turned(0x95684b)
export const hydraulic=metal.satin(0x566067)
export const front:Axes=[Z,X,Y],top:Axes=[Y,X,[0,0,-1]]
export const end=(s:number):Axes=>[[0,0,s],[s,0,0],Y]
export const flank=(s:number):Axes=>[[s,0,0],[0,0,-s],Y]
export const spot=(p:V,b:Axes,u:number,v:number,d:number):V=>
  add(p,add(mul(b[0],d),add(mul(b[1],u),mul(b[2],v))))

// The body press has independent shoulder and keel cuts. Stations run
// fore and aft or vertically in the supplied frame. All sections retain
// parallel 45 degree diagonals, so a change in width cannot twist a face.
export type Section=[at:number,half:number,low:number,high:number,lower:number,upper:number,x?:number]
export function shell(b:Car,m:Coating,rows:Section[],p:V=[0,0,0],axis:Axes=front,
  seams?:Coating[]){
  const {t}=b
  const finish=[m,m,m,m,m,m,m,m]
  const normals=[[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1]]
    .map(([u,v])=>add(mul(axis[1],u),mul(axis[2],v)))
  let previous:V[]=[]
  for(const [i,[z,w,l,h,a,c,x=0]] of rows.entries()){
    const at=(u:number,v:number)=>spot(p,axis,x+u,v,z)
    const ring=[at(-w+a,l),at(w-a,l),at(w,l+a),at(w,h-c),
      at(w-c,h),at(-w+c,h),at(-w,h-c),at(-w,l+a)]
    if(i===0)t.face(ring,m,mul(axis[0],-1))
    else for(let j=0;j<8;j++){
      const k=(j+1)%8
      t.face([previous[j],previous[k],ring[k],ring[j]],seams?.[j]??finish[j],normals[j])
    }
    previous=ring
  }
  t.face(previous,m,axis[0])
}

// A pressed insert starts inside the parent skin. 'p' is the exposed
// face datum so a latch, label or lens can start on this exact plane.
export function insert(b:Car,m:Coating,p:V,axis:Axes,w:number,h:number,k:number,d:number,
  bevel=0) {
  const a=w*.5,c=h*.5,f=Math.min(a*.64,c*.64,d*.54,k*.72,bevel)
  b.t.loft(m,f>0?[[-d,a,c,k],[-f,a,c,k],[0,a-f,c-f,k-.586*f]]:
    [[-d,a,c,k],[0,a,c,k]],p,axis)
}

// Replaceable cooling grilles. Cut the dark intake back inside its
// nickel lip and give each louvre a real inclined pressure surface.
export function vent(b:Car,p:V,axis:Axes,w:number,h:number,n:number,m:Coating=steel){
  const {t,mid,fine}=b
  const k=Math.min(w,h)*.119
  insert(b,m,p,axis,w,h,k,.067,mid?.008:0)
  const at=(u:number,v:number,d:number)=>spot(p,axis,u,v,d)
  insert(b,oil,at(0,0,.004),axis,w-k,h-k,k*.682,.022)
  const slots=fine?n:mid?Math.max(2,Math.ceil(n*.61)):2
  const pitch=(h-2*k)/slots
  const a=.5*w-1.13*k
  for(let j=0;j<slots;j++){
    const y=(j+.5-slots*.5)*pitch
    const lo=y-pitch*.192,hi=y+pitch*.168
    const z=Math.min(.022,pitch*.38)
    const c=at(-a,hi,-.002),v=at(a,hi,-.002)
    const r=at(a,lo,z),l=at(-a,lo,z)
    t.face([c,v,r,l],m,axis[0])
    t.face([r,l,at(-a,lo,-.004),at(a,lo,-.004)],iron,mul(axis[2],-1))
    if(fine&&pitch>.019)t.beam(hydraulic,l,r,.005,.006)
  }
}

export function pin(b:Car,p:V,f:Axes,r:number,m:Coating=rivet) {
  b.t.turn(m,p,[[-.42*r,0],[-.42*r,r],[.23*r,r],[.44*r,.778*r],[.44*r,0]],6,f,0,Math.PI*2,true)
}

// Rectangular pull, with the two folded feet entering the gasket.
export function handle(b:Car,p:V,f:Axes,w:number,h:number,m:Coating=steel){
  const at=(u:number,v:number,d:number)=>spot(p,f,u,v,d)
  insert(b,seal,p,f,w,h,h*.226,.069,b.mid?.007:0)
  for(const s of sides)b.t.box(iron,at(s*w*.352,.002,.011),[.048,.034,h*.677],0,f)
  b.t.box(m,at(0,.011,.035),[.024,w*.798,h*.324],b.fine?.004:0,f)
}
