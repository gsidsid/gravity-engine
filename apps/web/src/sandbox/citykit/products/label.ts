import type { V } from '../../vessel/geometry'
import type { Batch } from '../../urban/media/optics'
import { signature } from '../companies/campaign'
import { house } from '../companies/houses'
import { type Commission, station } from './survey'

const brands=[house(0).display,house(1).display,house(2).display]
export const destination={
  alpine:['RANGE',...brands],
  ice:['FROST',...brands],
  badlands:['COPPER',...brands],
}

// A condensed illuminated name and crest share the corporate type masters
// of the full-height commissions. Their width is set by the surveyed sweep.
// Reserve negative phase for these static, outward-facing triangles.
export function nameplate(site:Commission, batch:Batch){
  const {scale,lot,aperture:[left,right,z],row}=site
  const center=(left+right)*.5
  const pitch=.061*scale
  signature(row%3,(a,b,c,rgb)=>{
    const det=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
    if(Math.abs(det)<1e-8)return
    for(const k of [-1,1]){
      const normal:V=[lot[7]*k,0,lot[6]*k]
      const i=batch.p.length/3
      for(const [x,y] of [a,b,c]){
        const point=station(lot,center+k*x*pitch,lot[5]+3.81+y*pitch,z+k*scale*3.5)
        batch.p.push(...point)
        batch.axis.push(...normal)
        batch.uv.push(...normal)
        batch.spec.push(1.67,0,rgb,-1)
      }
      if(det>0)batch.index.push(i,i+2,i+1)
      else batch.index.push(i,i+1,i+2)
    }
  })
}
