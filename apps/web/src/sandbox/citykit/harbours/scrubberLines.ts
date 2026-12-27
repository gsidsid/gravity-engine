import type { Yard } from '../../urban/admiralty/works'
import { metal } from '../../port/metalwork'
import { X, Y, Z, add, sub, mul, unit, dot, cross, type V, type Coating } from '../../vessel/geometry'
import { interval, type Volume } from './plan'
import { seal, trench } from '../summits/section'

export const floor=-17
export const scale=metal.grit(0x594b41)
export const caliche=metal.grit(0x90816e)
export const residue=metal.grit(0x6f6151)
export const nickel=metal.satin(0x8e8c83)
export const cinder=metal.grit(0x414444)
export const iron=metal.turned(0x585b5a)
export const oxide=metal.enamel(0x744834)
export const header=metal.enamel(0x314e50)
export const liner=metal.ceramic(0xaca999)
export const glowing=metal.optic(0xd48a4c)
export const pilot=metal.optic(0xffd296)
export const steps=(d:Yard)=>d.fine?24:d.mid?18:12

// Each spool is laid out in its own bend plane. Shear the ring to the
// actual bisector at both ends, so neither open caps nor separate elbow
// balls show through the compound mitre. A bend has two short 45° turns.
export function pipeway(d:Yard,m:Coating,path:V[],r:number,u:V) {
  const n=steps(d)
  const axes:V[]=path.slice(1).map((q,i)=>unit(sub(q,path[i])))
  const stations=path.map((p,i)=>{
    const a=axes[Math.max(0,i-1)],b=axes[Math.min(axes.length-1,i)]
    const t=unit(add(a,b)),v=unit(cross(a,u))
    const skew=sub(v,mul(a,dot(t,v)/dot(t,a)))
    return Array.from({length:n},(_,j)=>{
      const h=j*2*Math.PI/n
      return add(p,add(mul(u,r*Math.cos(h)),mul(skew,r*Math.sin(h))))
    })
  })
  d.t.face(stations[0],seal,mul(axes[0],-1))
  d.t.face(stations[stations.length-1],seal,axes[axes.length-1])
  for(let i=0;i<axes.length;i++){
    const a=stations[i],b=stations[i+1],v=unit(cross(axes[i],u))
    const ns=a.map((_,j)=>add(mul(u,Math.cos(j*2*Math.PI/n)),mul(v,Math.sin(j*2*Math.PI/n))))
    for(let j=0;j<n;j++){
      const k=(j+1)%n,q=ns[j],t=ns[k]
      d.t.face([a[j],a[k],b[k],b[j]],m,add(q,t),[q,t,t,q])
    }
    const l=Math.hypot(...sub(path[i],path[i+1]))
    if(l<r*3)continue
    const count=Math.max(1,Math.round(l/(r*7.5)))
    const p=(h:number)=>add(path[i],mul(axes[i],h))
    for(let k=0;k<count;k++){
      const h=(k+.5)*l/count
      d.t.pipe(i%2?iron:trench,p(h-r*.21),p(h+r*.21),r*1.154,n)
      if(d.mid)d.t.pipe(nickel,p(h-r*.069),p(h+r*.069),r*1.187,n)
    }
  }
}

type Circuit = [material:Coating,r:number,axis:V,path:V[]]
const circuits:Circuit[]=[
  // Heated wet-gas feed. An independent cold return is exposed just
  // below the primary feed, with its own flanges at the service deck.
  [iron,14,X,[[1184,248,-388],[1184,248,-277],[1184,189,-218],[1184,189,-97]]],
  [header,9.36,X,[[1154,210,-404],[1154,210,-293],[1154,164,-247],[1154,164,-89]]],
  [oxide,11.1,X,[[1370,137,-434],[1370,137,-274],[1370,102,-239],[1370,102,-92]]],
  // Bypass from the separator into the dry filter bank.
  [scale,13.6,Z,[[1400,219,-464],[1439,219,-464],[1474,184,-464],[1518,184,-464]]],
  [nickel,8.1,Y,[[1231,150,-433],[1287,150,-433],[1319,150,-465],[1343,150,-465]]],
  // Two service lines leave room beneath for the hot vessel carrier.
  [header,8.9,X,[[1579,95,-361],[1579,95,-209],[1579,39,-153],[1579,39,-103]]],
  [iron,7.2,X,[[1666,82,-368],[1666,82,-227],[1666,37,-182],[1666,37,-96]]],
  [header,8.3,Z,[[1470,31,-55],[1502,31,-55],[1521,12,-55],[1551,12,-55]]],
]

// Survey a bend as separate runs, leaving the road open through the
// space below the high sections of the transfer lines.
export function supplyBoxes():Volume[] {
  const volumes:Volume[]=[]
  for(const [,r,,path] of circuits){
    const e=1.192*r
    for(let i=1;i<path.length;i++){
      const [x,y,z]=path[i-1],[a,b,c]=path[i]
      volumes.push(interval(Math.min(a,x)-e,Math.max(a,x)+e,Math.min(z,c)-e,Math.max(z,c)+e,
        Math.min(y,b)-e,Math.max(y,b)+e))
    }
  }
  return volumes
}

export function supply(d:Yard) {
  for(const [m,r,u,path] of circuits)pipeway(d,m,path,r,u)
}
