import { type Car, seal } from '../../../urban/fleet/schedule'
import { type V, sub, dot, cross, mul, unit } from '../../../vessel/geometry'
import { mix } from '../motor/die'
import { press } from '../motor/pressingDie'
import { ease, lerp } from './gtPlan'

// The press works in the car frame. An opening cuts the triangles of
// the side stamping itself. Along the reveal the two turned edges share
// exact vertices with the dark bed, even where they cross a diagonal.
type Point={p:V,n:V,d:number,u:number,i:number}
type Face={a:V,v:V,w:V,scale:number}
export type Seat=(z:number,y:number,depth:number)=>V

const distance=(y:number,z:number,u:number)=>{
  // Follow the two glass jambs over the shoulder. Below the
  // shoulder the side cut is a door on a vertical hinge, all the
  // way to the small production radius at the lower seal.
  const k=u*u
  const rear=lerp(-.626,-.527,k)
  const front=lerp(.915,1.144,k)
  const side=Math.min(z-rear,front-z)/(1+.56*u)
  const lower=y-.246
  const draw=Math.max(.014-Math.abs(side-lower),0)
  return Math.min(side,lower)-draw*draw/.056
}

function split(poly:Point[],limit:number,sign:number){
  const parts:Point[]=[]
  let a=poly[poly.length-1]
  for(const b of poly){
    if((a.d-limit)*(b.d-limit)<0){
      const k=(limit-a.d)/(b.d-a.d)
      parts.push({p:mix(a.p,b.p,k),n:unit(mix(a.n,b.n,k)),d:limit,u:lerp(a.u,b.u,k),i:-1})
    }
    if(sign*(b.d-limit)>=0)parts.push(b)
    a=b
  }
  return parts
}

// Keep the gutter narrow at inspection distance. The far model has no
// subpixel joints. The intermediate one cuts only the dark inset, while
// the near pressing turns both edges into the gasket by 1.42 mm.
export function doorStock(b:Car,q:number){
  const {t,mid,fine}=b
  const faces:Face[]=[]
  const gap=fine?.00431:.00459,bevel=fine?.00921:gap
  const cuts=fine?[-Infinity,-bevel,-gap,gap,bevel,Infinity]:[-Infinity,-gap,gap,Infinity]
  const steps=fine?[.132,.265,.42,.619,.823,1]:[.218,.426,.71,1]
  const stamp=(rows:V[][],first=0)=>{
    const initial=t.idx.length,base=t.pos.length/3
    press(b,b.ink,rows,-q,first)
    if(!mid)return
    const width=rows[0].length-first,count=width*rows.length
    const points=new Map<number,Point>()
    const column=(i:number):number=>{
      if(i-base<count)return (i-base)%width
      // Rare hard splits from the draw use a second normal on the
      // original point. Resolve those tips against their source ring.
      for(const r of rows)for(let j=first;j<r.length;j++){
        if(r[j][2]===t.pos[i*3+2]&&r[j][0]===t.pos[i*3]&&r[j][1]===t.pos[i*3+1])return j-first
      }
      return 0
    }
    const at=(i:number)=>{
      const cached=points.get(i)
      if(cached)return cached
      const p:V=[t.pos[3*i],t.pos[3*i+1],t.pos[3*i+2]]
      const n:V=[t.norm[3*i],t.norm[3*i+1],t.norm[3*i+2]]
      const u=first?0:steps[column(i)+steps.length-width]??0
      const v={p,n,d:distance(p[1],p[2],u),u,i}
      points.set(i,v)
      return v
    }
    const sink=(p:Point):V=>{
      if(!fine||Math.abs(p.d)>gap+1e-8)return p.p
      const k=.00142*ease((1-p.u)*6.26),r=p.u*1.32
      return [p.p[0]-q*k*Math.cos(r),p.p[1]-k*Math.sin(r),p.p[2]]
    }
    const submit=(v:Point[],dark:boolean,pressed:boolean)=>{
      const skin=dark?seal:b.ink
      const a=sink(v[0])
      for(let i=2;i<v.length;i++){
        const c=sink(v[i-1]),d=sink(v[i])
        const area=cross(sub(d,a),sub(c,a)),l=Math.hypot(...area)
        if(l<1e-11)continue
        const face=mul(area,1/l)
        const corner=(p:Point,position:V)=>{
          const n=dot(p.n,face)>.704?pressed?unit(mix(p.n,face,.725)):p.n:face
          return !dark&&!pressed&&p.i>=0&&n===p.n?p.i:t.vertex(position,n,skin)
        }
        t.idx.push(corner(v[0],a),corner(v[i-1],c),corner(v[i],d))
      }
    }
    const trim=(v:Point[],lo:number,hi:number)=>{
      for(let j=1;j<cuts.length;j++){
        const l=cuts[j-1],r=cuts[j]
        if(l>=hi||r<=lo)continue
        const part=split(split(v,l,1),r,-1)
        if(part.length>=3)submit(part,l===-gap&&r===gap,fine&&(r===-gap||l===gap))
      }
    }
    const source=t.idx.splice(initial)
    for(let i=0;i<source.length;i+=3){
      const a=source[i],c=source[i+1],d=source[i+2]
      const z0=t.pos[3*a+2],z1=t.pos[3*c+2],z2=t.pos[3*d+2]
      const left=Math.min(z0,z1,z2),right=Math.max(z0,z1,z2)
      if(right< -1.012||left>1.198){t.idx.push(a,c,d);continue}
      const v=[at(a),at(c),at(d)]
      if(!first&&((left<-.778)||(left< -.255&&right> -.537)||(right>.858&&left<1.101))){
        const p=v[0].p,u=sub(v[1].p,p),w=sub(v[2].p,p)
        const det=u[1]*w[2]-u[2]*w[1]
        if(Math.abs(det)>1e-10)faces.push({a:p,v:u,w,scale:1/det})
      }
      // Split each lower corner where the horizontal sill becomes
      // the vertical jamb. Interpolating min(side,lower) over a full
      // trapezoid would shorten the door and pinch the trailing seal.
      // Follow the split over the spring line into the adjoining face.
      if((left<-.6&&right>-.648||left<.937&&right>.895)&&
          v.some(p=>p.p[1]<=.3431)&&v.every(p=>p.u===0)){
        const gate=v.map(p=>({...p,d:Math.min(p.p[2]+.626,.915-p.p[2])-(p.p[1]-.246)}))
        if(gate.some(p=>p.d<0)&&gate.some(p=>p.d>0)){
          for(const side of [1,-1]){
            const part=split(gate,0,side).map(p=>({...p}))
            let lo=Infinity,hi=-Infinity
            for(const pt of part){
              pt.d=distance(pt.p[1],pt.p[2],0)
              lo=Math.min(lo,pt.d);hi=Math.max(hi,pt.d)
            }
            if(part.length>=3)trim(part,lo,hi)
          }
          continue
        }
      }
      const lo=Math.min(v[0].d,v[1].d,v[2].d),hi=Math.max(v[0].d,v[1].d,v[2].d)
      if(lo>=bevel||hi<=-bevel){t.idx.push(a,c,d);continue}
      trim(v,lo,hi)
    }
  }

  // Mount service covers and thumb pulls on the actual faceted die. The
  // analytic surface alone can miss the sheet between two stations by
  // several millimetres, enough to bury a thin detail while moving.
  const seat:Seat=(z,y,d)=>{
    let x=-Infinity
    for(const {a,v,w,scale} of faces){
      const h=y-a[1],k=z-a[2]
      const u=(h*w[2]-k*w[1])*scale
      if(u< -1e-6||u>1.000001)continue
      const t=(v[1]*k-v[2]*h)*scale
      if(t< -1e-6||u+t>1.000001)continue
      x=Math.max(x,q*(a[0]+u*v[0]+t*w[0]))
    }
    if(!Number.isFinite(x))throw Error('SEN accessory outside panel '+[q,z,y])
    return [q*(x+d),y,z]
  }
  return {stamp,seat}
}
