// Fit a strip of trim, a split line or a gasket to the *faceted* blank.
// Interpolating between corresponding corners of two die stations keeps
// the fit even for small fittings on a highly tapered or swept shell.
import { add, cross, mul, sub, unit, type Axes, type Coating, type Shell, type V } from '../../vessel/geometry'
import { coordinate, skin, tau, type Die } from './form.ts'

export type Mould = ReturnType<typeof mould>
export type Bead = [distance:number, standOff:number]

export function mould(at: V, axes: Axes, cuts: Die[], n: number) {
  function vertex(i:number,k:number) {
    const [d,w,h,a=0,b=0,power=3.5]=cuts[i]
    const angle=tau*k/n
    const c=Math.cos(angle),s=Math.sin(angle)
    const r=(Math.abs(c)**power+Math.abs(s)**power)**(-1/power)
    return coordinate(at,axes,d,a+w*r*c,b+h*r*s)
  }
  function locate(distance:number, k:number, height=0):V{
    let i=0
    while(i+2<cuts.length && distance>cuts[i+1][0])i++
    const v=vertex(i,k),next=vertex(i+1,k)
    const d=(distance-cuts[i][0])/(cuts[i+1][0]-cuts[i][0])
    const surface=add(v,mul(sub(next,v),d))
    if(!height)return surface
    const backward=sub(vertex(i,k-1),v),forward=sub(vertex(i,k+1),v)
    const delta=sub(unit(forward),unit(backward))
    const normal=unit(cross(delta,axes[0]))
    return add(surface,mul(normal,height))
  }
  function edging(g:Shell, stock:Coating, profile:Bead[], start=0,count=n, shift?:(k:number)=>number){
    const loop=count===n
    const rows=profile.map(([d,offset])=>Array.from({length:loop?n:count+1},(_,index)=>{
      const k=index+start
      return locate(d+(shift?.(k)??0),k,offset)
    }))
    skin(g,rows,stock,loop)
    if(!loop){
      for(const s of [0,count]){
        const points=rows.map(row=>row[s])
        const normal=sub(points[0],rows[0][s===0?1:s-1])
        if(points.length>=3)g.face(points,stock,normal)
      }
    }
  }
  return { locate, edging }
}
