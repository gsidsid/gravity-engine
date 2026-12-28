import { type V, type Coating, X, Y, Z, add, sub, mul, unit, dot, cross } from '../../../vessel/geometry'
import type { Car } from '../../../urban/fleet/schedule'
import { type End, casting } from './die'

// A whole metal panel has one tangent field. Break that field at the hem,
// at a seam, or at a change of stock. Sampling on both sides with equal
// weight keeps the broad panels from overwhelming the small bend radii.
function bisect(a:V,p:V,c:V) {
  if(a===p)return sub(c,p)
  if(c===p)return sub(p,a)
  return add(unit(sub(p,a)),unit(sub(c,p)))
}

export function press(b:Car,finish:Coating,rows:V[][],hand:number,start=0,stop=rows[0].length-1) {
  const {t}=b
  const last=rows.length-1, width=stop-start+1, base=t.pos.length/3
  const closed=start===0&&rows[0][0]===rows[0][stop]
  for(let i=0;i<=last;i++){
    const section=rows[i],a=rows[i?i-1:0],c=rows[i===last?i:i+1]
    for(let j=start;j<=stop;j++){
      const p=section[j]
      const l=section[j===start?(closed?stop-1:start):j-1]
      const r=section[j===stop?(closed?1:stop):j+1]
      const n=unit(cross(bisect(a[j],p,c[j]),bisect(l,p,r)))
      t.vertex(p,hand>0?n:mul(n,-1),finish)
    }
  }
  // In a deep compound draw the inside of a bend can fold faster than
  // the opposite edge. Stop the highlight there instead of continuing
  // the normal around the corner and into the back of the pressing.
  const corner=(i:number,p:V,n:V)=>{
    const k=3*i,v=t.norm
    return n[0]*v[k]+n[1]*v[k+1]+n[2]*v[k+2]>.64 ? i : t.vertex(p,n,finish)
  }
  const triangle=(p:V,q:V,r:V,i:number,j:number,k:number)=>{
    const a=unit(cross(sub(r,p),sub(q,p)))
    const n=hand>0?a:mul(a,-1)
    const u=corner(i,p,n),v=corner(j,q,n),w=corner(k,r,n)
    t.idx.push(u,hand>0?v:w,hand>0?w:v)
  }
  for(let i=0;i<last;i++)for(let k=start;k<stop;k++){
    const p=rows[i][k],q=rows[i][k+1],r=rows[i+1][k+1],s=rows[i+1][k]
    const a=base+i*width+k-start,c=a+width
    const pr=sub(r,p),qs=sub(s,q)
    if(dot(pr,pr)<dot(qs,qs)){
      triangle(p,q,r,a,a+1,c+1)
      triangle(p,r,s,a,c+1,c)
    }else{
      triangle(p,q,s,a,a+1,c)
      triangle(q,r,s,a+1,c+1,c)
    }
  }
}

// Station, half width, half depth, corner radius, offset and elevation.
export type Landing=[number,number,number,number,number,number]

// Monotone cubic between measured stations. Each field stops at a local
// extremum, so the shoulder never grows past the original weld land.
export function blend(ribs:Landing[],i:number,t:number):Landing {
  const a=ribs[i],b=ribs[i+1],h=b[0]-a[0],u=1-t
  const slope=(j:number,k:number)=>(ribs[j+1][k]-ribs[j][k])/(ribs[j+1][0]-ribs[j][0])
  const turn=(x:number,y:number)=>x*y>0?2*x*y/(x+y):0
  const field=(k:number)=>{
    const m=(b[k]-a[k])/h
    const l=i?turn(slope(i-1,k),m):m
    const r=i+2<ribs.length?turn(m,slope(i+1,k)):m
    return u*u*((1+2*t)*a[k]+h*t*l)+t*t*((1+2*u)*b[k]-h*u*r)
  }
  return [a[0]+t*h,field(1),field(2),field(3),field(4),field(5)]
}

// A wide radius where the draw enters the top of the tool and a tight,
// turned-under edge at the bottom. The middle of the broad land is
// crowned, including on the nearly flat brow between the lights.
export function roll(b:Car,m:Coating,ribs:Landing[],brow=false) {
  if(!b.mid)return b.t.loft(m,ribs,[0,0,0],[Z,X,Y])
  const high=b.fine
  const sign=Math.sign(ribs[1][0]-ribs[0][0])
  const section=([z,w,h,r,x,y]:Landing)=>{
    const k=Math.min(r,.84*h,.58*w)
    const rx=Math.min(w*.83,brow?1.54*k:Math.max(2.14*k,.58*w))
    const ry=Math.min(.92*h,1.43*k)
    const crown=Math.min(h*.154,w*.048,.008)
    const p=(u:number,v:number):V=>[x+u,y+v,z]
    const top=(u:number,draw:number)=>p(u,h-ry*draw-crown*(u*u)/(w*w))
    const left:V[]=[top(-w,1)]
    if(high)left.push(top(-w+rx*.114,.414))
    left.push(top(-w+rx*(high?.392:.263),high?.094:.208),top(-w+rx,0))
    const row=[...left,p(0,h),...left.reverse().map(([u,v]):V=>[2*x-u,v,z])]
    row.push(p(w,-h+k))
    if(high)row.push(p(w-.263*k,-h+.263*k))
    row.push(p(w-k,-h),p(k-w,-h))
    if(high)row.push(p(-w+.263*k,-h+.263*k))
    row.push(p(-w,-h+k),row[0])
    return row
  }
  const rows:V[][]=[]
  for(let j=0;j<ribs.length-1;j++){
    rows.push(section(ribs[j]))
    if(high&&Math.hypot(ribs[j+1][0]-ribs[j][0],ribs[j+1][5]-ribs[j][5])>.257)
      rows.push(section(blend(ribs,j,.5)))
  }
  rows.push(section(ribs.at(-1)!))
  press(b,m,rows,sign)
  for(const i of [0,rows.length-1])b.t.face(rows[i].slice(0,-1),m,[0,0,i?sign:-sign])
}

export function noseRoll(b:Car,s:number,m:Coating,rows:End[]){
  if(!b.mid||b.model===3)return casting(b,s,m,rows)
  roll(b,m,rows.map(([d,w,y,h,r,x=0])=>[s*(b.nose-d),w*.5,h*.5,r,x,y]),true)
}
