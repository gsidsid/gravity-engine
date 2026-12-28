import {type Coating, type V, Y, add, mul, sub, unit, cross, tau} from '../../vessel/geometry'
import {type Bench} from './craft.ts'
import {skin, type Cut} from './tailor.ts'
import { creases, impressions } from '../letterpress/folds'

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
  {g,fine,theme}:Bench,stock:Coating,word:string,cap:number,project:Pattern,
){
  if(!fine)return
  impressions(theme,word,(word.length*.9125-.131)*cap,cap,triangle=>{
    creases(triangle,'x',.009,column=>creases(column,'y',.009,path=>{
      const lid=path.map(({x,y})=>project(x,y,.00083))
      for(let i=1;i<lid.length-1;i++){
        const a=lid[0],b=lid[i],c=lid[i+1]
        const normal=cross(sub(b,a),sub(c,a))
        if(Math.hypot(...normal)>1e-11)g.face([a,b,c],stock,unit(normal))
      }
      for(let i=0;i<path.length;i++)if(path[i].edge){
        const j=(i+1)%path.length,a=lid[i],b=lid[j]
        const e=project(path[i].x,path[i].y,-.00125)
        const c=project(path[j].x,path[j].y,-.00125)
        const normal=cross(sub(e,a),sub(b,a))
        if(Math.hypot(...normal)>1e-10)g.face([e,c,b,a],stock,unit(normal))
      }
    }))
  })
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
