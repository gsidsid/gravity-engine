import { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type V, type Axes, type Coating, X, Y, Z, tau } from '../../vessel/geometry'

// Real stock is retained in the model for neutral inspection. Projected
// metal, ceramic, glass and enamel have different optical densities.
export const steel=metal.satin(0x829190)
export const line=metal.turned(0xa2b4b5)
export const resin=metal.carbon(0x334043)
export const enamel=metal.enamel(0xb7673f)
export const insert=metal.glass(0x477778)
export const pearl=metal.ceramic(0xd3d2bd)
export const lamp=metal.optic(0xf0bd68)
export const vertical:Axes=[Y,Z,X]
export const face:Axes=[Z,X,Y]

export type Stroke={points:V[], thickness:number, power:number, tint:number}
export function plate(works:Works) {
  const strokes:Stroke[]=[]
  const t=works.g

  // Draft selected contours only. Triangulation diagonals and internal
  // contact lines never acquire their own light.
  function path(points:V[],thickness=.48,power=1,tint=0) {
    strokes.push({points,thickness,power,tint})
  }
  function rim(x:number,y:number,z:number,halfWidth:number,halfHeight:number,cut:number,
    thickness=.48,power=1,tint=0,axes:Axes=face){
    const a=halfWidth,b=halfHeight
    const dots:V[]=[]
    for(const [u,v] of [[a-cut,b],[a,b-cut],[a,-b+cut],[a-cut,-b],
      [-a+cut,-b],[-a,-b+cut],[-a,b-cut],[-a+cut,b],[a-cut,b]]){
      const [,e,f]=axes
      dots.push([x+u*e[0]+v*f[0],y+u*e[1]+v*f[1],z+u*e[2]+v*f[2]])
    }
    path(dots,thickness,power,tint)
  }
  function arc(x:number,y:number,z:number,r:number,a:number,b:number,
    thickness=.52,power=1,tint=0){
    const n=Math.ceil(48*(b-a)/tau)
    path(Array.from({length:n+1},(_,i):V=>{
      const angle=a+(b-a)*i/n
      return [x,y+r*Math.cos(angle),z+r*Math.sin(angle)]
    }),thickness,power,tint)
  }
  function cover(stock:Coating,x:number,y:number,z:number,w:number,h:number,d:number,cut:number){
    const u=w*.5,v=h*.5
    t.loft(stock,[[-.5*d,u,v,cut],[.5*d,u,v,cut]],[x,y,z],face)
  }
  function ribbon(stock:Coating,x:number,y:number,z:number,w:number,h:number,d:number,cut:number){
    t.loft(stock,[[-h*.5,d*.5,w*.5,cut],[h*.5,d*.5,w*.5,cut]],[x,y,z],vertical)
  }
  return {t,strokes,path,rim,arc,cover,ribbon}
}
export type Plate=ReturnType<typeof plate>
