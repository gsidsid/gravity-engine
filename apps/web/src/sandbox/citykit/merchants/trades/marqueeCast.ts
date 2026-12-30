import { metal } from '../../../port/metalwork'
import { type Coating, Z } from '../../../vessel/geometry'
import { impression, signature } from '../lettering'
import { type Rig, gun } from './kit'

export const black=metal.carbon(0x1b2022),birch=metal.ceramic(0xe4cdaa)
export const copper=metal.satin(0xb97441),verdigris=metal.satin(0x54877a)
export const taillight=metal.optic(0xc95934),oilskin=metal.grit(0x7e512f)
export const butter=metal.optic(0xb48849),mist=metal.optic(0x528d9b)

// All offsets are measured from the installed row of window heads. Set
// out the negative space first. The device gets its own return nearer
// one jamb. Neither the mark nor its brackets occupy the clear opening.
export function survey(b:Rig){
  const {p,mid,span,ice,dry}=b
  const d=p.depth
  const stage=p.m.business==='theatre',green=p.use==='florist'
  const variant=(p.index+Math.floor(p.index/7)+(p.side<0?2:0))%3
  const dir=variant===2?-p.hand:p.hand
  const h=stage?(ice?.552:dry?.523:.581):green?(dry?.493:.518):ice?.573:.515
  const limit=Math.min(stage?4.152:green?3.322:3.693,span*.488)
  const form=impression(p.m,limit,h,'name')
  const run=form.width,free=span-run
  const offset=free*(variant===0?.209:variant===1?.124:.275)
  const x=mid+dir*offset
  const u=green?mid-dir*(span*.5-.864):x-dir*(run*.5+(stage?1.007:.951))
  const y=stage?(ice?3.928:3.954):green?3.971:dry?4.009:3.941
  const z=d+(stage?.099:green?.041:.064)
  const seal=stage?.586:green?.677:.548
  return {d,variant,dir,x,u,y,z,limit,h,form,run,seal}
}
export type Setout=ReturnType<typeof survey>

// Type cast from the same master as the owner’s existing door marks.
export function applied(b:Rig,q:Setout,m:Coating,depth=.036){
  signature(b.g,b.p.m,b.at(q.x,q.y,q.z),q.limit,q.h,depth,b.fine?2:0,'name',Z,m)
}
export function seal(b:Rig,q:Setout,y:number,z:number,ink:Coating){
  signature(b.g,b.p.m,b.at(q.u,y,z),q.seal,q.seal,.039,b.fine?2:0,'seal',Z,ink)
}

// Open channel letters have no rectangular billboard. Take a steel pin
// to the first keyed wall of every distinct contour, including the dot on
// the i. The extrusion runs from the return to the enamel cap on both
// hands of the lease. Keep the web behind the face in the street view.
export function channel(b:Rig,q:Setout,m:Coating,railY:number,railZ:number){
  applied(b,q,m,.087)
  const {p,scale}=q.form
  const [x,y,z]=b.at(q.x,q.y,q.z)
  let n=0
  for(const {origin,form:[,xy,ends]} of p.sorts){
    let start=0
    for(const end of ends){
      const j=start*2
      const a=x+scale*(origin+(xy[j]+xy[j+2])*.5)
      const v=y+scale*((xy[j+1]+xy[j+3])*.5-p.middle)
      b.t.beam(gun,[a,v,z-.077],[a+(n++%2?.024:-.026),railY,b.p.front+railZ],.018,.017)
      start=end
    }
  }
}
