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

export function plate({t,r}:Pilot,m:Coating,x:number,y:number,w:number,h:number,
  clip:number,back:number,front:number){
  const k=r.near?clip:0
  t.loft(m,[[back,w*.5,h*.5,k],[front,w*.5,h*.5,k]],[x,y,0],[Z,X,Y])
}

// Three separate processes. The inner edge of a lamp shares the
// straight rail by the number board. Only its outboard end is cut.
// The air slot is cut with a small end mill. The cast draw pocket
// steps in under its mounting ears. Its rim is open around the pin.
type Die='intake'|'pocket'|number
type Fold=[z:number,width:number,height:number,cut:number,finish:Coating]
function contour(x:number,y:number,die:Die,[z,w,h,d]:Fold):V[]{
  const a=w*.5,b=h*.5
  if(die==='pocket')return [
    [x+a,y+b,z],[x-a,y+b,z],[x-a,y-b+.082,z],[x-a+.056,y-b+.082,z],
    [x-a+.056,y-b,z],[x+a-.056,y-b,z],[x+a-.056,y-b+.082,z],[x+a,y-b+.082,z],
  ]
  const ring:V[]=[]
  if(die==='intake'){
    for(let k=0;k<4;k++){
      const u=x+(k===1||k===2?d-a:a-d),v=y+(k<2?b-d:d-b)
      for(let i=0;i<=3;i++){
        const angle=(3*k+i)*Math.PI/6
        ring.push([u+d*Math.cos(angle),v+d*Math.sin(angle),z])
      }
    }
    return ring
  }
  const u=x+a*die,v=x-a*die
  ring.push([u,y+b-d,z],[u-d*die,y+b,z],[v,y+b,z],
    [v,y-b,z],[u-d*die,y-b,z],[u,y-b+d,z])
  return die===1?ring:ring.reverse()
}

// The stations include the narrow horizontal lands. The final return
// finishes on a recessed insert, with no overlapping front cap.
export function reveal({t}:Pilot,x:number,y:number,die:Die,stations:Fold[]){
  let prior:V[]|undefined
  for(const row of stations){
    const ring=contour(x,y,die,row)
    if(prior)for(let j=0;j<ring.length;j++){
      const k=(j+1)%ring.length,l=prior[j],r=prior[k]
      t.face([l,r,ring[k],ring[j]],row[4],cross(sub(r,l),sub(ring[k],l)))
    }
    prior=ring
  }
}
