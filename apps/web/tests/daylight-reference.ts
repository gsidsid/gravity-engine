// Original scan conversion, for comparison with the production GPU field.
import { survey, width, type Field, type Profile } from '../src/sandbox/urban/daylight/plan.ts'
import type { Capital } from '../src/sandbox/urban/chart.ts'

const height=(v:number)=>Math.max(1,Math.min(65535,Math.round((v+512)*10)))

/** Scan conversion in the two local axes, with no temporary geometry.
 * Each clipped scanline is tested against both pairs of parallel sides. */
export function draw(page:Uint8Array,field:Field,x:number,z:number,u:number,v:number,c:number,s:number,low:number,high:number){
  const step=field.unit, cx=(x-field.x)/step+(width-1)*.5, cz=(z-field.z)/step+(width-1)*.5
  const dx=u/step,dz=v/step,reach=Math.abs(s)*dx+Math.abs(c)*dz
  const i0=Math.max(0,Math.ceil(cz-reach)),i1=Math.min(width-1,Math.floor(cz+reach))
  const base=height(low),roof=height(high)
  if(i1<i0||roof<base)return
  const slopeX=Math.abs(c)>1e-7, slopeZ=Math.abs(s)>1e-7
  const reciprocalX=slopeX?1/c:0, reciprocalZ=slopeZ?1/s:0
  const a=Math.abs(dx*reciprocalX), b=Math.abs(dz*reciprocalZ)
  for(let i=i0;i<=i1;i++){
    const row=i-cz
    let left=0,right=width-1
    if(slopeX){
      const mid=cx+row*s*reciprocalX
      left=Math.max(left,mid-a)
      right=Math.min(right,mid+a)
    }else if(Math.abs(row*s)>dx)continue
    if(slopeZ){
      const mid=cx-row*c*reciprocalZ
      left=Math.max(left,mid-b)
      right=Math.min(right,mid+b)
    }else if(Math.abs(row*c)>dz)continue
    const end=4*(i*width+Math.floor(right))
    for(let k=4*(i*width+Math.ceil(left));k<=end;k+=4){
      const old=page[k]*256+page[k+1]
      if(roof>old){
        page[k]=roof>>>8;page[k+1]=roof
        page[k+2]=base>>>8;page[k+3]=base
      }
    }
  }
}

export function* paint(city: Capital, profiles: readonly Profile[], page: Uint8Array, field: Field, templates?: Uint16Array) {
  page.fill(0)
  yield* survey(city, profiles, field, (x, z, u, v, c, s, low, high) =>
    draw(page, field, x, z, u, v, c, s, low, high), templates)
}
