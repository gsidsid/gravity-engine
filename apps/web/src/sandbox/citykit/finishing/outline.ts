import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import { metal } from '../../port/metalwork'
import { X, Y, Z, unit, type Axes, type Coating, type V } from '../../vessel/geometry'
import { roundedHousing } from './machining.ts'

// Street outlines are thin instances. A family shares one bounded local
// model, then the street survey supplies its real dimensions and heading.
// A collar, tire or tank must be round before the instance transform.
export const vertical: Axes=[Y,Z,X], front: Axes=[Z,X,Y]
export const signs=[-1,1]
export const rubber=metal.elastic(0x182024), iron=metal.satin(0x444948)
export const weathered=metal.satin(0x787770), soot=metal.grit(0x413f38)
export const ink=metal.carbon(0x222827), bronze=metal.satin(0x80644c)
export const amber=metal.optic(0xd99056), tube=metal.optic(0xd7c492)
export const frost=metal.optic(0xa5bbc3), stop=metal.optic(0xd05330)
export const glass=metal.glass(0x20333b), paint=metal.enamel(0x6b4432)
export const tarmac=metal.grit(0x484b48), grey=metal.ceramic(0xa9adaa)
export const lime=metal.grit(0x98948b)

type Stock = { frame:Coating; flank:Coating; rib:Coating; trim:Coating; dark:Coating; shell:Coating }
export function outline(w:Works,theme:PortTheme,p:Stock) {
  const g=w.g, ice=theme==='ice', dust=theme==='badlands'
  const housing=ice?metal.ceramic(0x8294a0):dust?metal.grit(0x875941):metal.enamel(0x3c5551)
  const wood=metal.grit(ice?0x7e7a6a:dust?0x6b4c3a:0x77543e)
  const glow=ice?frost:dust?amber:tube
  const bar=(m:Coating,x:number,y:number,z:number,a:number,b:number,c:number)=>
    g.box(m,[x,y,z],[a,b,c])
  // A single cut per corner is a 45° land. Its previous tangent
  // normals made a planar die reflect like a quarter cylinder. Use
  // one normal per land, retaining the original corner join, UV route
  // and footprint. Wheel, valve and tank profiles use the normal shell.
  const die:typeof g=Object.create(g)
  die.face=(points,stock,out,normals,decal)=>{
    const normal=unit(out)
    g.face(points,stock,out,normals?.map(()=>normal),decal)
  }
  const cast=(m:Coating,x:number,y:number,z:number,a:number,b:number,c:number,r:number)=>
    roundedHousing(die,m,[x,y,z],[a,b,c],r,1)
  // Clipped rectangular perimeter at the foot. The head can step in
  // independently on each axis, with a lean along the front direction.
  const pier=(m:Coating,x:number,y:number,z:number,a:number,b:number,c:number,
    cut:number,topW=a,topD=c,dz=0,dx=0)=>
    g.loft(m,[[0,c*.5,a*.5,cut],[b,topD*.5,topW*.5,cut,dz,dx]],[x,y,z],vertical)
  const deck=(m:Coating,x:number,y:number,z:number,a:number,b:number,c:number,slope:number,
    nose=a,drop=b) => {
    // Clip only the lateral returns on an inclined sheet. The blade
    // keeps its pitch and the adjoining gasket stays on its face.
    const cut=Math.min(.047,a*.092,nose*.092,c*.173)
    const station=(t:number,inset:number):[number,number,number,number,number,number]=>
      [c*(t-.5),(a+t*(nose-a))*.5-inset,(b+t*(drop-b))*.5,0,0,slope*t]
    g.loft(m,[station(0,cut),station(cut/c,0),station(1-cut/c,0),station(1,cut)],[x,y,z],front)
  }
  const duct=(m:Coating,x:number,y:number,z:number,b:number,r:number,head=r,n=12)=>
    g.pipe(m,[x,y,z],[x,y+b,z],r,n,head)
  const brace=(m:Coating,a:V,b:V,h:number,d=h)=>g.beam(m,a,b,h,d)
  // Keep heat ranges on the owning Works even through a draw-local finish.
  const heatedFloor=(draw:()=>void)=>w.heatedFloor(draw)
  return {g,p,ice,dust,housing,wood,glow,bar,cast,pier,deck,duct,brace,heatedFloor}
}
export type Outline=ReturnType<typeof outline>

/** Precompensate a horizontal axle or a dial for a known survey ratio.
 * Only the newly appended vertices move. Preserve the radial normals
 * after nonuniform instancing by transforming their covectors inversely. */
export function compensate({g}:Outline,origin:V,scale:V,draw:()=>void) {
  const start=g.pos.length
  draw()
  for(let i=start;i<g.pos.length;i+=3) {
    for(let j=0;j<3;j++){
      g.pos[i+j]=origin[j]+(g.pos[i+j]-origin[j])*scale[j]
      g.norm[i+j]/=scale[j]
    }
    const inverse=1/Math.hypot(g.norm[i],g.norm[i+1],g.norm[i+2])
    for(let j=0;j<3;j++)g.norm[i+j]*=inverse
  }
}
