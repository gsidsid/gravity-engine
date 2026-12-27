import type { Axes, Shell, V } from '../../vessel/geometry'
import type { Exhibition } from './exhibition'

// A physical product uses a single isotropic scale inside each surveyed
// volume. The advertising type has an independent baseline below it.
type Sample={p:V,weight:number,rgb:number}
export function rig(e:Exhibition, center:V, [x,y,z]:Axes,scale=1){
  const ratio=e.site.width/e.site.height
  const rotate=([a,b,c]:V):V=>[x[0]*a+y[0]*b+z[0]*c,x[1]*a+y[1]*b+z[1]*c,x[2]*a+y[2]*b+z[2]*c]
  const place=(p:V):V=>{
    const [a,b,c]=rotate(p)
    return [center[0]+a*scale,center[1]+b*ratio*scale,center[2]+c*scale]
  }
  function skin(group:number,draw:(shell:Shell)=>void){
    e.skin(group,t=>{
      draw(t)
      for(let i=0;i<t.pos.length;i+=3){
        const a=place([t.pos[i],t.pos[i+1],t.pos[i+2]])
        const b=rotate([t.norm[i],t.norm[i+1],t.norm[i+2]])
        t.pos[i]=a[0];t.pos[i+1]=a[1];t.pos[i+2]=a[2]
        t.norm[i]=b[0];t.norm[i+1]=b[1]/ratio;t.norm[i+2]=b[2]
      }
    })
  }
  const line=(group:number,rgb:number,weight:number,points:V[])=>e.line(group,rgb,weight,points.map(place))
  function film(group:number,u:number,v:number,at:(s:number,t:number)=>Sample){
    e.film(group,u,v,(a,b)=>{
      const f=at(a,b)
      return {...f,p:place(f.p)}
    })
  }
  return {skin,line,film,theme:e.theme}
}
export type Rig=ReturnType<typeof rig>
