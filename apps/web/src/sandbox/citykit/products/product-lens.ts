import { type Axes, type V, tau } from '../../vessel/geometry'
import { type Plate, enamel, insert, lamp, line, resin, steel } from './plate'

// ORSINI's iris is open. Viewed down its axis, light catches the edge
// of each blade and the meniscus below the return of the retaining ring.
export function objective(p:Plate,o:V,axes:Axes,r:number,small=false){
  const {t,path}=p
  const [e,f,h]=axes
  const at=(x:number,radius:number,a:number):V=>{
    const y=radius*Math.cos(a),z=radius*Math.sin(a)
    return [
      o[0]+r*(x*e[0]+y*f[0]+z*h[0]),
      o[1]+r*(x*e[1]+y*f[1]+z*h[1]),
      o[2]+r*(x*e[2]+y*f[2]+z*h[2]),
    ]
  }
  const n=small?20:28
  function edge(x:number,d:number,a:number,b:number,w:number,power:number,tint:number){
    const count=Math.ceil((b-a)*n/tau)
    path(Array.from({length:count+1},(_,i)=>at(x,d,a+(b-a)*i/count)),w,power,tint)
  }
  t.turn(resin,o,[[-.1*r,.68*r],[-.1*r,.81*r],[.09*r,r],[.56*r,r],
    [.81*r,.75*r],[.81*r,.66*r],[.47*r,.61*r],[-.1*r,.68*r]],n,axes)
  t.band(enamel,o,.16*r,.28*r,1.044*r,.97*r,0,n,axes)
  t.turn(insert,o,[[.3*r,.68*r],[.43*r,.47*r],[.51*r,.23*r],[.53*r,0]],n,axes)
  t.turn(lamp,o,[[.48*r,.18*r],[.547*r,.12*r],[.584*r,0]],small?12:16,axes)
  for(let j=0;j<8;j++){
    const a=j*tau/8
    const A=at(.59,.63,a),B=at(.59,.63,a+.69)
    const C=at(.56,.43,a+1.13),D=at(.56,.43,a+.51)
    t.face([A,B,C],steel,e)
    t.face([A,C,D],steel,e)
    path([A,D],small?.23:.34,1.03,.64)
    if(small)continue
    t.beam(j%3?steel:line,at(.37,.97,a),at(.677,.89,a),.088*r,.121*r)
    edge(.23,1.052,a+.047,a+.681,.49,1.28,j%2?1:.74)
  }
  edge(.81,.729,0,tau,.75,1.27,.94)
  edge(.46,.341,0,tau,.6,1.5,.87)
  edge(.51,.233,-.4,2.68,.41,1.83,.19)
  edge(.53,.17,2.24,5.97,.48,1.71,.98)
}
