import { type Axes, type Coating, type V, X, Y, Z } from '../../../vessel/geometry'
import type { Rig } from '../../../motorpool/shop'
import { metal } from '../../../port/metalwork'
import { castText } from '../../letterpress/cast'

const left:V=[-1,0,0],rear:V=[0,0,-1]
// U runs to the right of an observer standing on the road behind the
// machine. V is vertical on an end plate or forward along the deck.
export const deck:Axes=[Y,left,Z],aft:Axes=[rear,left,Y],long:Axes=[Z,X,Y]
export const dark=metal.carbon(0x343d42),stove=metal.carbon(0x505b5d)
export const iron=metal.satin(0x727e7f),lip=metal.turned(0xadb2ae)
export const oil=metal.elastic(0x172021),rubber=metal.cord(0x272c2b)
export const mark=metal.ceramic(0xe6e0cd),amber=metal.enamel(0xe2a04a)
export const bronze=metal.satin(0xb48148)

type Skin=[number,number,number,number,Coating?]

// Fold a return over a machined land in either work plane. Small flat
// panels use square corners, the cast housings and insulated lids have
// independent corner radii. Dimensions are measured over the flanges.
export function draw(r:Rig,ax:Axes,c:V,m:Coating,profile:Skin[],steps=2,back=true){
  const [d,u,v]=ax,t=r.g.g
  const rings=profile.map(([h,w,l,rad])=>{
    const row:V[]=[]
    const n=rad>0?steps:0
    const x=w*.5-rad,y=l*.5-rad
    for(let j=0;j<4;j++){
      const x0=j===0||j===3?x:-x,y0=j<2?y:-y
      for(let i=0;i<=n;i++){
        const a=(j+i/(n||1))*Math.PI*.5
        const p=x0+rad*Math.cos(a),q=y0+rad*Math.sin(a)
        row.push([c[0]+u[0]*p+v[0]*q+d[0]*h,c[1]+u[1]*p+v[1]*q+d[1]*h,
          c[2]+u[2]*p+v[2]*q+d[2]*h])
      }
    }
    return row
  })
  if(back)t.face(rings[0],m,[-d[0],-d[1],-d[2]])
  for(let i=1;i<rings.length;i++){
    const a=rings[i-1],b=rings[i]
    for(let j=0;j<a.length;j++){
      const k=(j+1)%a.length,p=a[j],q=a[k],z=b[j]
      const dx=q[0]-p[0],dy=q[1]-p[1],dz=q[2]-p[2]
      const sx=z[0]-p[0],sy=z[1]-p[1],sz=z[2]-p[2]
      t.face([p,q,b[k],z],profile[i][4]??m,[dy*sz-dz*sy,dz*sx-dx*sz,dx*sy-dy*sx])
    }
  }
  t.face(rings.at(-1)!,profile.at(-1)![4]??m,d)
}

export function panel(r:Rig,ax:Axes,p:V,m:Coating,w:number,h:number,d:number,rad:number,lip=.009){
  const f=Math.min(d*.51,rad*.765,lip)
  if(!r.near){
    r.g.g.box(m,[p[0]-ax[0][0]*d*.5,p[1]-ax[0][1]*d*.5,p[2]-ax[0][2]*d*.5],[d,w,h],0,ax)
    return
  }
  draw(r,ax,p,m,[[-d,w,h,rad],[-f,w,h,rad],[0,w-f*2,h-f*2,rad-f]],rad>.029?2:1)
}

// Six flats on a low head stop at a narrow turned edge.
export function head(r:Rig,p:V,ax:Axes,radius:number,m:Coating=lip){
  const t=r.g.g
  t.turn(m,p,[[-.254*radius,radius],[.296*radius,radius],[.5*radius,.737*radius],[.5*radius,0]],
    6,ax,0,Math.PI*2,true)
}

export function stamp(r:Rig,p:V,ax:Axes,txt:string,w:number,h:number,m:Coating=mark){
  const [d,u,v]=ax
  castText(r.g.g,'flight',txt,w,h,m,d,(x,y,z)=>[
    p[0]+u[0]*x+v[0]*y+d[0]*z,p[1]+u[1]*x+v[1]*y+d[1]*z,
    p[2]+u[2]*x+v[2]*y+d[2]*z,
  ],.0035,stove,true)
}
