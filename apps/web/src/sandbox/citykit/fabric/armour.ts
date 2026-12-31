import { metal } from '../../port/metalwork'
import { type V, type Coating, type Axes, X, Y, Z, sub, cross } from '../../vessel/geometry'
import { type Yard, sides, front, back, ink, rib, zinc } from '../../urban/admiralty/works'
import { inscription } from '../letterpress/cast'
import { arcade } from './transom.ts'

export const clinker=metal.grit(0x575650)
export const cast=metal.carbon(0x303338)
export const recess=metal.elastic(0x181c21)
export const weld=metal.satin(0x60666a)
export const treated=metal.enamel(0x454b4d)
export const terracotta=metal.enamel(0x814538)
export const safety=metal.amber(0xb8884c)
export const identity=metal.ceramic(0xc3bb9d)
export const signal=metal.optic(0xf25235)
export const lamp=metal.optic(0xe7c99a)
export const up:Axes=[Y,Z,X]

type Clips=[lowerLeft:number,lowerRight:number,upperRight:number,upperLeft:number]
type Cut=number|Clips
type Station=[inset:number,z:number,skin:Coating]
const oct=2-Math.SQRT2
export type Panel=[x:number,y:number,width:number,height:number,cut:Cut]
function loop([x,y,w,h,cut]:Panel,inset:number,z:number):V[]{
  const a=x-w*.5+inset,b=x+w*.5-inset
  const c=y-h*.5+inset,e=y+h*.5-inset
  const width=Math.min(b-a,e-c)*.475
  const f=(n:number)=>Math.min(width,Math.max(.020,n-oct*inset))
  const [p,q,r,s]=(typeof cut==='number'?[cut,cut,cut,cut]:cut).map(f)
  return [[a+p,c,z],[b-q,c,z],[b,c+q,z],[b,e-r,z],[b-r,e,z],[a+s,e,z],[a,e-s,z],[a,c+p,z]]
}

// Fold a pressed sheet either into the wall or out onto a return flange.
// Both ends of a diagonal move by the same normal distance as each jamb.
// Openings have no front cap. Their glazing and shutters are separate.
function returns(d:Yard,panel:Panel,stations:Station[],solid:boolean) {
  let row=loop(panel,stations[0][0],stations[0][1])
  if(solid)d.t.face(row,stations[0][2],back)
  for(let i=1;i<stations.length;i++) {
    const [offset,z,skin]=stations[i]
    const next=loop(panel,offset,z)
    for(let j=0;j<8;j++){
      const k=(j+1)%8
      const N=cross(sub(row[k],row[j]),sub(next[j],row[j]))
      d.t.face([row[j],row[k],next[k],next[j]],skin,N)
    }
    row=next
  }
  if(solid)d.t.face(row,stations[0][2],front)
}

export function slab(d:Yard,p:Panel,z0:number,z1:number,m:Coating,hem=0,edge=m) {
  const q=Math.min((z1-z0)*.64,p[2]*.112,p[3]*.112,hem)
  const stations:Station[]=[[0,z0,m],[0,z1-q,m]]
  if(q>0)stations.push([q,z1,edge])
  returns(d,p,stations,true)
}

// Drawn from the outside dimension. The front bevel, dark gasket and
// inner steel return are hard breaks that survive at cruise distance.
export function jamb(d:Yard,p:Panel,z:number,rise:number,border:number,m:Coating) {
  const k=Math.min(border*.196,rise*.39)
  const sections:Station[]=d.mid
    ? [[0,z,m],[0,z+rise-k,m],[k,z+rise,d.lip],[border-k,z+rise,m],
       [border,z+rise-k,rib],[border,z,ink]]
    : [[0,z,m],[0,z+rise,m],[border,z+rise,m],[border,z,ink]]
  returns(d,p,sections,false)
}

export function pad(d:Yard,x:number,z:number,L:number,D:number,lo:number,hi:number,
   cut:number,stock:Coating,lip=0) {
  const c=Math.min(cut,L*.431,D*.431)
  const r=Math.min(lip,c*.753,(hi-lo)*.452)
  const rows:[number,number,number,number][]=[[lo,D*.5,L*.5,c],[hi-r,D*.5,L*.5,c]]
  if(r)rows.push([hi,D*.5-r,L*.5-r,c-oct*r])
  d.t.loft(stock,rows,[x,0,z],up)
}

export function screw(d:Yard,x:number,y:number,z:number,r:number) {
  d.t.pipe(zinc,[x,y,z-.317*r],[x,y,z+.641*r],r,6)
}

// A weather louvre with a deep black chase and pressed blades. The
// stitch plates lock the ends to the raised jamb. No mapped stripe.
export function intake(d:Yard,x:number,y:number,z:number,w:number,h:number,blades:number,lip=d.lip){
  const {mid,fine,box,t}=d
  const k=Math.min(w,h), rim=k*.076, cut=k*.154, depth=Math.min(1.174,k*.128)
  const p:Panel=[x,y,w,h,cut]
  slab(d,p,z-depth*.39,z+depth*.163,recess)
  if(!mid)return
  jamb(d,[x,y,w+.159*rim,h+.162*rim,cut*.952],z,depth,rim,lip)
  const n=fine?blades:Math.min(7,blades)
  const pitch=(h-rim*2.34)/n
  const dims:Axes=[X,[0,.8,.6],[0,-.6,.8]]
  const height=Math.min(pitch*.37,.134*depth)
  for(let j=0;j<n;j++){
    const last=j===n-1||j===0
    const u=y+pitch*(j-(n-1)*.5)
    t.box(j===0?lip:treated,[x,u,z+depth*.473],
      [w-(last?2.07*cut:rim*2.29),height,Math.min(pitch*.936,depth*.857)],0,dims)
  }
  const braces=Math.max(1,Math.min(7,Math.round(w/Math.min(k*1.17,6.37))))
  for(let j=0;j<=braces;j++){
    const q=x+(w-2*cut)*(j/braces-.5)
    box(cast,q,y,z+depth*.493,.61*rim,h-1.14*rim,.972*depth)
  }
  if(fine)for(const s of sides)for(const b of sides)
    screw(d,x+s*(w*.5-rim*.5),y+b*(h*.5-cut),z+depth,rim*.213)
}

// A glazed air traffic or repair gallery, with a load bearing strip
// behind it. The wall stops before the inner surface of the glass.
export function rooms(d:Yard,x:number,y:number,z:number,w:number,h:number,seed:number,ops=true) {
  arcade(d,[x-w*.5,y-h*.5,z],[x+w*.5,y-h*.5,z],[x+w*.5,y+h*.5,z],
    [x-w*.5,y+h*.5,z],front,seed,ops?'operations':'public')
}

// Individual ceramic letterforms held by the mounting sheet. The block
// identifier is large enough to be read from the reciprocal stand.
export function legend(d:Yard,text:string,x:number,y:number,z:number,width:number,height:number,m=identity) {
  // Approach drawings keep the face of large port identifiers at the
  // exact depth of the raised letters. The subpixel sides can wait.
  if(!d.mid && (d.standard!=='flight' || height<8))return
  // Express the letter depth at the scale of its host. Keep small type
  // tight to its tray and let a tower's cast caps read in raking light.
  const projection=Math.min(.63,Math.max(0,(height-1.25)*.038))
  if(!d.mid)return inscription(d.g,text,[x,y,z+projection],width,height,m,false,true,0,d.standard)
  inscription(d.g,text,[x,y,z],width,height,m,true,true,projection,d.standard)
}

export function beacon(d:Yard,x:number,y:number,z:number,r:number,phase=1) {
  const {fine,mid,t,g}=d
  const H=3.76*r
  const n=fine?16:mid?10:6
  t.pipe(cast,[x,y-.093*r,z],[x,y+r*1.59,z],1.194*r,n,.958*r)
  t.pipe(signal,[x,y+1.502*r,z],[x,y+H,z],.894*r,n)
  if(mid)t.pipe(weld,[x,y+H-.29*r,z],[x,y+H+.076*r,z],.964*r,n,.81*r)
  if(fine)for(const a of [0,Math.PI*.5,Math.PI,Math.PI*1.5]) {
    const p=x+Math.sin(a)*.955*r,q=z+Math.cos(a)*.955*r
    t.pipe(zinc,[p,y+.948*r,q],[p,y+H-.126*r,q],r*.098,6)
  }
  g.lamp([x,y+2.79*r,z],signal[0],Math.max(1.86,r*5.59),phase)
}
