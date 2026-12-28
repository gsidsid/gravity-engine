import { type V, type Coating, X, Y, Z, dot } from '../../../vessel/geometry'
import type { Car } from '../../../urban/fleet/schedule'
import { type End, casting } from './die'

// A whole metal panel has one tangent field. Break that field at the hem,
// at a seam, or at a change of stock. Sampling on both sides with equal
// weight keeps the broad panels from overwhelming the small bend radii.
function bisect(out:V,a:V,p:V,c:V) {
  if(a===p){diff(out,c,p);return}
  if(c===p){diff(out,p,a);return}
  const x=p[0]-a[0],y=p[1]-a[1],z=p[2]-a[2]
  const u=c[0]-p[0],v=c[1]-p[1],w=c[2]-p[2]
  const left=1/Math.max(1e-12,Math.sqrt(x*x+y*y+z*z))
  const right=1/Math.max(1e-12,Math.sqrt(u*u+v*v+w*w))
  out[0]=x*left+u*right
  out[1]=y*left+v*right
  out[2]=z*left+w*right
}

function diff(out:V,a:V,c:V) {
  out[0]=a[0]-c[0]
  out[1]=a[1]-c[1]
  out[2]=a[2]-c[2]
  return dot(out,out)
}

export function press(b:Car,finish:Coating,rows:V[][],hand:number,start=0,stop=rows[0].length-1) {
  const {t}=b
  const closed=start===0&&rows[0][0]===rows[0][stop]
  const last=rows.length-1, width=stop-start+(closed?0:1), base=t.pos.length/3
  // Shell.vertex copies its inputs. Keep the three construction vectors
  // local to this panel so the rings and individual faces allocate none.
  const along:V=[0,0,0],across:V=[0,0,0],normal:V=[0,0,0]
  const orient=()=>{
    const x=along[1]*across[2]-along[2]*across[1]
    const y=along[2]*across[0]-along[0]*across[2]
    const z=along[0]*across[1]-along[1]*across[0]
    const k=hand/Math.max(1e-12,Math.sqrt(x*x+y*y+z*z))
    normal[0]=x*k
    normal[1]=y*k
    normal[2]=z*k
  }
  for(let i=0;i<=last;i++){
    const section=rows[i],a=rows[i?i-1:0],c=rows[i===last?i:i+1]
    for(let j=start;j<start+width;j++){
      const p=section[j]
      const l=section[j===start?(closed?stop-1:start):j-1]
      const r=section[j===stop?stop:j+1]
      bisect(along,a[j],p,c[j])
      bisect(across,l,p,r)
      orient()
      t.vertex(p,normal,finish)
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
    diff(along,r,p)
    diff(across,q,p)
    orient()
    const u=corner(i,p,normal),v=corner(j,q,normal),w=corner(k,r,normal)
    t.idx.push(u,hand>0?v:w,hand>0?w:v)
  }
  for(let i=0;i<last;i++)for(let k=start;k<stop;k++){
    const p=rows[i][k],q=rows[i][k+1],r=rows[i+1][k+1],s=rows[i+1][k]
    const first=base+i*width,a=first+k-start,c=a+width
    const next=closed&&k===stop-1?first:a+1
    if(diff(along,r,p)<diff(across,s,q)){
      triangle(p,q,r,a,next,next+width)
      triangle(p,r,s,a,next+width,c)
    }else{
      triangle(p,q,s,a,next,c)
      triangle(q,r,s,next,next+width,c)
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
