import type { Coating, V } from '../../vessel/geometry'
import { X,Y,Z,cross,sub } from '../../vessel/geometry'
import type { Rig } from '../../motorpool/shop'
import { metal } from '../../port/metalwork'

// Datum is the cab's centreline. A badlands R1 can share a Range
// chassis, so the district on its civic plate determines its fittings.
export type Pilot = {
  r:Rig
  t:Rig['g']['g']
  ice:boolean
  sand:boolean
  line:Coating
  body:Coating
  shell:Coating
}

export const ironwork=metal.grit(0x474c4f),rubber=metal.elastic(0x171c20)
export const sill=metal.carbon(0x30373d),rim=metal.satin(0x959f9d)
export const edge=metal.turned(0xaeb5b0),inside=metal.grate(0x24282a)

export function plate({t}:Pilot,m:Coating,x:number,y:number,w:number,h:number,
  clip:number,back:number,front:number){
  t.loft(m,[[back,w*.5,h*.5,clip],[front,w*.5,h*.5,clip]],[x,y,0],[Z,X,Y])
}

// Fold a strip of sheet from the mounting flange over the rim and
// down into the aperture. The last section meets a separate insert.
// All straight corners are mitred at 45 degrees. Equal-Z stations
// are the narrow in-plane lands, not an extra plate over the opening.
type Fold=[z:number,width:number,height:number,clip:number,finish:Coating]
export function reveal({t}:Pilot,x:number,y:number,stations:Fold[]){
  let prior:V[]|undefined
  for(const [z,w,h,d,finish] of stations){
    const a=w*.5,b=h*.5
    const ring:V[]=[
      [x+a,y+b-d,z],[x+a-d,y+b,z],[x-a+d,y+b,z],[x-a,y+b-d,z],
      [x-a,y-b+d,z],[x-a+d,y-b,z],[x+a-d,y-b,z],[x+a,y-b+d,z],
    ]
    if(prior)for(let j=0;j<8;j++){
      const k=(j+1)%8,l=prior[j],r=prior[k]
      t.face([l,r,ring[k],ring[j]],finish,cross(sub(r,l),sub(ring[k],l)))
    }
    prior=ring
  }
}
