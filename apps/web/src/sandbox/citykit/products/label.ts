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
  const normal:V=[lot[7],0,lot[6]]
  const origin=station(lot,center,lot[5]+3.81,z)
  const points=new Map<string,number>()
  function index([x,y]:[number,number],rgb:number){
    const key=rgb+' '+x+' '+y
    const previous=points.get(key)
    if(previous!==undefined)return previous
    const i=batch.p.length/3
    const point=station(lot,center+x*pitch,lot[5]+3.81+y*pitch,z+scale*3.5)
    batch.p.push(...point)
    batch.axis.push(...origin)
    batch.uv.push(...normal)
    batch.spec.push(1.67,0,rgb,-1)
    points.set(key,i)
    return i
  }
  signature(row%3,(a,b,c,rgb)=>{
    const det=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
    if(Math.abs(det)<1e-8)return
    const i=index(a,rgb),j=index(b,rgb),k=index(c,rgb)
    if(det>0)batch.index.push(i,k,j)
    else batch.index.push(i,j,k)
  })
}
