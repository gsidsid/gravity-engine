// Street-market fittings use the port's physical stock classes. Glazing here is
// black-backed, so a fixture and its display can be batched into one Works.
import { metal, formedTube } from '../../port/metalwork'
import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import { X, Y, Z, type V, type Coating, type Axes } from '../../vessel/geometry'
import { palette } from '../asset.ts'

export const upright: Axes = [Y, Z, X], forward: Axes = [Z, X, Y]
export const sides = [-1, 1] as const
export const milk = metal.ceramic(0xc9c5b5), coal = metal.elastic(0x181e20)
export const steel = metal.satin(0x939997), tin = metal.turned(0xc1bbab)
export const stamp = metal.enamel(0x8c392a), gum = metal.enamel(0x415f56)
export const slip = metal.grit(0xb19970), cord = metal.cord(0x484845)
export const lamp = metal.optic(0xffd59d), led = metal.optic(0x94e5cb)
export const cloth = metal.grit(0x323f48), reed = metal.grit(0x815538)
export const carbon = metal.carbon(0x303d41)

// Exterior panels are enamel on formed steel, interiors use open-grain
// ceramics and oiled hardwoods. Keep each theme's bright rescue pigment
// for interlocks, badges, warning zones and replaceable wear items.
const weathered={
  alpine:{...palette('alpine'),panel:metal.enamel(0x405752),inlay:metal.grit(0x805637),
    trim:metal.satin(0xa18761),accent:metal.enamel(0xac4734),frame:metal.carbon(0x253033)},
  ice:{...palette('ice'),panel:metal.ceramic(0xbac4c4),inlay:metal.enamel(0x315866),
    trim:metal.turned(0x9fa9ae),accent:metal.amber(0xc96d34),frame:metal.satin(0x3f4f5b)},
  badlands:{...palette('badlands'),panel:metal.ceramic(0x925637),inlay:metal.enamel(0x424358),
    trim:metal.satin(0x9b6952),accent:metal.enamel(0xd5a746),frame:metal.carbon(0x3d3534)},
}

export function bench(w: Works, theme: PortTheme, fine: boolean) {
  const g = w.g
  // Curvature budgets scale independently of layout and active mechanisms.
  const n = fine ? 16 : 8
  const tube = (m: Coating, path: V[], radius: number, bend: number) =>
    formedTube(g, m, path, radius, bend, fine ? 8 : 6)
  return { w, g, theme, fine, m: weathered[theme], n, tube }
}

export type Bench = ReturnType<typeof bench>

// Each shoe overlaps its substrate by 1 mm. Sharp leading edges stay legible
// at distance while the relieved corners and edge rolls belong to the near mesh.
export function parcel({g,m,fine}: Bench, [x,y,z]: V, width: number, h: number, depth: number, wrap = slip) {
  g.box(wrap,[x,y+h/2,z],[width,h,depth],fine ? .014 : .005)
  g.box(m.inlay,[x,y+h-.002,z],[width*.133,.009,depth+.006],.002)
  g.box(m.inlay,[x,y+h*.55,z+depth/2],[width*.129,h*.9,.009])
  g.box(milk,[x-width*.251,y+h*.595,z+depth/2],[width*.27,h*.35,.005])
  if(fine){
    for (let i=0;i<6;i++)
      g.box(coal,[x-width*(.342-.029*i),y+h*.623,z+depth/2+.003],[width*(i%3?.011:.02),h*.179,.002])
    g.box(stamp,[x+width*.3,y+h*.29,z+depth/2],[width*.147,h*.16,.006])
  }
}

// Handles share a hem and seat plane across a family of double-wall flasks.
// Body and lid have separately rolled shoulders and a visible gasket between.
export function flask({g,m,n,fine,theme}:Bench,[x,y,z]:V,r:number,h:number,body:Coating){
  const c:V=[x,y,z]
  g.turn(body,c,[[0,0],[0,r*.84],[.05*h,r],[.72*h,r],[.8*h,r*.713],[.84*h,r*.713],[.84*h,0]],n,upright)
  g.band(coal,c,h*.82,h*.9,r*.764,0,0,n,upright)
  g.band(m.trim,c,h*.89,h,r*.8,0,fine?.006:0,n,upright)
  if(theme==='alpine'){
    g.band(reed,c,h*.23,h*.56,r*1.024,r*.988,0,n,upright)
    if(fine)for(const y of [.273,.524])g.band(m.trim,c,y*h,(y+.032)*h,r*1.04,r*1.015,0,n,upright)
  }else if(theme==='ice'){
    g.band(m.inlay,c,h*.13,h*.64,r*1.111,r*.959,fine?.006:0,n,upright)
    g.box(m.accent,[x,y+h*.435,z+1.11*r],[r*.458,h*.18,.008],fine?.002:0)
  }else{
    g.band(cord,c,h*.173,h*.607,r*1.031,r*.968,0,n,upright)
    for(const s of sides)for(let j=0;j<4;j++){
      const lace=(i:number):V=>{
        const a=(i-2)*.495, radial=r*(s<0?1.072:1.172)
        return [x+s*radial*Math.sin(a),y+h*(.18+i*.103),z+radial*Math.cos(a)]
      }
      g.pipe(m.trim,lace(j),lace(j+1),r*.062,6)
    }
  }
}

// A continuous folded strap in the YZ plane, mitred through every change of
// direction. The cross-section at a fold belongs to both adjoining lengths.
export function web({g}:Bench,finish:Coating,x:number,width:number,thickness:number,path:[number,number][]){
  const steps=path.slice(1).map(([y,z],i)=>{
    const dy=y-path[i][0],dz=z-path[i][1],d=Math.hypot(dy,dz)
    return [-dz/d,dy/d] as const
  })
  const stations=path.map(([y,z],i)=>{
    const [a,b]=steps[Math.max(0,i-1)], [c,d]=steps[Math.min(steps.length-1,i)]
    const t=thickness*.5/(1+a*c+b*d)
    return (s:number,l:number):V=>[x+s*width*.5, y+l*t*(a+c),z+l*t*(b+d)]
  })
  for(const [i,[ny,nz]] of steps.entries()){
    const a=stations[i],b=stations[i+1]
    for(const s of sides){
      g.face([a(s,-1),b(s,-1),b(s,1),a(s,1)],finish,[s,0,0])
      g.face([a(-1,s),a(1,s),b(1,s),b(-1,s)],finish,[0,s*ny,s*nz])
    }
  }
  for(const s of sides){
    const i=s<0?0:steps.length-1, [ny,nz]=steps[i], c=stations[s<0?0:steps.length]
    g.face([c(-1,-1),c(1,-1),c(1,1),c(-1,1)],finish,[0,s*nz,-s*ny])
  }
}
