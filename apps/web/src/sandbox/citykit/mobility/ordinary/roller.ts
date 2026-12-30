import type { Works } from '../../../port/kit'
import type { Bend } from './curvature'

// A station is measured across the REAL six-lane section and sent
// with only the two pavement stocks. The longitudinal shear changes
// at a joint, so save the original cross-section on bending spans.
// Straight chords can use their final metric positions directly.
// Keep the existing x=-1 de-icing and all independent stock charts.
export function rollerChart(g:Works,start:number,bend?:Bend){
  const pos=g.g.pos,end=pos.length/3
  const offset=bend?new Float32Array(end-start):undefined
  if(offset)for(let i=start;i<end;i++)offset[i-start]=pos[i*3+2]
  const previous=g.chartStock
  g.chartStock=(points,faces)=>{
    previous?.(points,faces)
    for(let i=start;i<end;i++){
      const j=4*i
      if(faces[j]!==-1||faces[j+1]!==0||Math.abs(points[i*3+1])>.00001)continue
      if(faces[j+2]!==76&&faces[j+2]!==77)continue
      const z=Math.abs(offset?offset[i-start]:points[i*3+2])
      if(z>=.439&&z<=12.401)faces[j+1]=-224-z
    }
  }
}
