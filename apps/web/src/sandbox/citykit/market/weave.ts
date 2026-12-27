import {type Coating, type V, Y, add, mul, sub, unit, cross, tau} from '../../vessel/geometry'
import {type Bench} from './craft.ts'
import {skin, type Cut} from './tailor.ts'
import {alphabet} from './signs.ts'

// A textile pattern uses an angle around the object and a seam height.
// A print, patch or rib should follow the drawn triangle exactly, including
// in the reduced mesh. Evaluate in the same triangular grid as skin().
export type Fabric=(angle:number,y:number,standOff?:number)=>V
type Wrinkle=(a:number,y:number,row:number)=>[radial:number,vertical?:number,dx?:number,dz?:number]

export function bag(
  b:Bench,stock:Coating,cuts:Cut[],exponent:number,
  distortion:Wrinkle,columns:number,open=false,
):Fabric{
  const rows=cuts.map(([y,d,w,z=0,x=0],i)=>Array.from({length:columns},(_,j):V=>{
    const a=tau*j/columns,u=Math.sin(a),v=Math.cos(a)
    const q=(Math.abs(u)**exponent+Math.abs(v)**exponent)**(-1/exponent)
    const [h,l=0,dx=0,dz=0]=distortion(a,y,i)
    return [x+(w*q+h)*u+dx,y+l,z+(d*q+h)*v+dz]
  }))
  skin(b,stock,rows)
  for(const i of open?[0]:[0,rows.length-1]){
    const [, , ,z=0,x=0]=cuts[i]
    const c:V=[x,cuts[i][0],z]
    for(let j=0;j<columns;j++)b.g.face([c,rows[i][j],rows[i][(j+1)%columns]],stock,i?Y:mul(Y,-1))
  }
  return (a,y,h=0)=>{
    let i=0
    while(i+2<cuts.length&&cuts[i+1][0]<y)i++
    const u=(a/tau%1+1)%1*columns,j=Math.floor(u),k=(j+1)%columns,s=u-j
    const t=(y-cuts[i][0])/(cuts[i+1][0]-cuts[i][0])
    const p=rows[i][j],q=rows[i+1][k],r=s>t?rows[i][k]:rows[i+1][j]
    return add(add(mul(p,1-Math.max(t,s)),mul(q,Math.min(t,s))),
      add(mul(r,Math.abs(s-t)),[Math.sin(a)*h,0,Math.cos(a)*h]))
  }
}

export const line=(count:number,point:(t:number)=>V)=>Array.from({length:count+1},(_,i)=>point(i/count))
export const fold=(d:number,w:number)=>Math.exp(-(d*d)/(w*w))

// Embroidered repairs and crimped seals have real thickness. Sew the
// return of each edge under its substrate to avoid loose details.
export type Pattern=(u:number,v:number,h:number)=>V
export function covering(
  b:Bench,finish:Coating,sample:Pattern,cols:number,rows:number,
  height:number,bite=.0015,
){
  const grid=Array.from({length:rows+1},(_,i)=>line(cols,u=>sample(u,i/rows,height)))
  skin(b,finish,grid,false)
  const ends=(n:number,p:(t:number,h:number)=>V)=>{
    const lower=line(n,t=>p(t,-bite)),upper=line(n,t=>p(t,height))
    skin(b,finish,[upper,lower],false)
  }
  ends(rows,(t,h)=>sample(0,t,h));ends(rows,(t,h)=>sample(1,1-t,h))
  ends(cols,(t,h)=>sample(1-t,0,h));ends(cols,(t,h)=>sample(t,1,h))
}

// Follow the folds, even through a printed character. Shoulder vertices
// are split along the long strokes so the ink never bridges a deep pleat.
export function stencil(
  {g,fine}:Bench,stock:Coating,word:string,cap:number,project:Pattern,
){
  if(!fine)return
  for(let i=0;i<word.length;i++){
    const dx=(i-(word.length-1)/2)*7.3*cap/8
    for(const {rim,start,end} of alphabet[word[i]]??[]){
      const at=(left:boolean,t:number,h:number)=>{
        const [x,y]=rim[left?0:3],[u,v]=rim[left?1:2]
        return project(dx+(x+(u-x)*t)*cap/8,(y+(v-y)*t)*cap/8,h)
      }
      const count=Math.ceil(Math.hypot(rim[1][0]-rim[0][0],rim[1][1]-rim[0][1])*cap/.057)
      const step=(a:V,b:V,c:V,d:V)=>{
        const normal=unit(cross(sub(b,a),sub(d,a)))
        g.face([a,b,c],stock,normal)
        g.face([a,c,d],stock,normal)
      }
      const top=(t:number)=>[at(true,t,.00083),at(false,t,.00083),at(true,t,-.00125),at(false,t,-.00125)]
      for(let j=0;j<count;j++){
        const [a,b,p,q]=top(j/count),[c,d,u,v]=top((j+1)/count)
        step(a,c,d,b)
        step(p,u,c,a)
        step(d,v,q,b)
        if(j===0&&start)step(p,a,b,q)
        if(j===count-1&&end)step(c,u,v,d)
      }
    }
  }
}
// A free flap needs an underside as well as the turned edges. Its two
// faces use the same stations, allowing a piping cord to follow either.
export function flap(b:Bench,outer:Coating,lining:Coating,sample:Pattern,cols:number,rows:number,t:number){
  covering(b,outer,sample,cols,rows,0,t)
  skin(b,lining,Array.from({length:rows+1},(_,i)=>line(cols,u=>sample(1-u,i/rows,-t))),false)
}
// Stamp a curved part using the same triangular interpolation as the
// finished fabric. This matters along a hem that turns sharply over itself.
export function fitted(raw:Pattern,cols:number,rows:number):Pattern{
  return (u,v,h)=>{
    const i=Math.min(cols-1,Math.floor(u*cols)),j=Math.min(rows-1,Math.floor(v*rows))
    const a=u*cols-i,c=v*rows-j
    const p=raw(i/cols,j/rows,h),q=raw((i+1)/cols,(j+1)/rows,h)
    const z=a>c?raw((i+1)/cols,j/rows,h):raw(i/cols,(j+1)/rows,h)
    return add(add(mul(p,1-Math.max(a,c)),mul(q,Math.min(a,c))),mul(z,Math.abs(a-c)))
  }
}
