import type { Works } from '../../port/kit'
import { add, mul, sub, unit, Y, type Coating, type V } from '../../vessel/geometry'

export type Tier = [x:number, z:number, halfWidth:number, halfDepth:number,
  bottom:number, top:number, taper?:number, lean?:number]

/**
 * Four full atlas faces, four exposed metal corners, one shared roof.
 * Dimensions refer to the enclosing rectangle. Signed lean is along X.
 * Pass the original tier's ends and sheet IDs. A zero return preserves
 * the original four corners. Leave flush joined walls rectangular there.
 *
 * Stock units are the skyline drawing's coordinates, before the caller
 * transforms them to the final dimensions. The same corner setback on
 * both courses retains planar faces under simultaneous taper and lean.
 */
export function clippedTier(w:Works,s:Tier,frame:Coating,roof:Coating,glass:number,end=0,cut?:number) {
  const [x,z,u,v,lo,hi,choke=0,dx=0]=s
  const small=Math.min(u,v,u-choke,v-choke,(hi-lo)*.5)
  const c=Math.max(0,Math.min(.34*small,cut ?? Math.min(.92,.17*small)))
  const row=(top:boolean) => {
    const width=top?u-choke:u,depth=top?v-choke:v
    const y=top?hi:lo,cx=top?x+dx:x
    const corners:V[]=[[cx-width,y,z-depth],[cx+width,y,z-depth],[cx+width,y,z+depth],[cx-width,y,z+depth]]
    const sides:V[][]=[]
    for (let i=0;i<4;i++) {
      const a=corners[i],b=corners[(i+1)%4]
      const d=mul(unit(sub(b,a)),c)
      sides.push([add(a,d),sub(b,d)])
    }
    return sides
  }
  const head=row(true),base=row(false)
  const normals:V[]=[[0,0,-1],[1,0,0],[0,0,1],[-1,0,0]]
  for (let i=0;i<4;i++) {
    const j=(i+1)%4
    const p=[head[i][0],head[i][1],base[i][1],base[i][0]]
    const material=i%2===1?end:glass
    if (material) w.sheet(material,0xffffff,p,normals[i])
    else w.g.face(p,frame,normals[i])
    if (c>0) w.g.face([head[i][1],head[j][0],base[j][0],base[i][1]],frame,add(normals[i],normals[j]))
  }
  w.g.face(c>0?head.flat():head.map(([a])=>a),roof,Y)
}
