import { type Yard, mix } from '../../urban/admiralty/works'
import type { V } from '../../vessel/geometry'

export type Rise = [y: number, x: number, z: number, u: number, v: number]
export type Program = 'shaft'|'core'|'armour'|'duct'

/** The flight survey fixes the centre, datum and allowable half spans
 * at each station. Cut lengths below are in metres, so a long narrow
 * armour pier gets the same true 45° saw cuts as the command core.
 * Ring order starts at the back and faces the apron on edge four. */
export function plan(d: Yard,[y,x,z,u,v]: Rise,inset=0,upright=false): V[] {
  let l: number,r: number,b: number,f: number
  let lb: number,rb: number,rf: number,lf: number
  if (upright) {
    // All bays use the same grid. A small saw cut on each corner
    // leaves the long elevation straight, even across a plant floor.
    l=x-u; r=x+u; b=z-v; f=z+v
    lb=rb=rf=lf=Math.min(11.38,Math.min(u,v)*.166)
  } else if (d.dry) {
    // Wide bearing line to the furnace side, a heavy blast nose facing
    // the freight gantry, and a clipped shoulder for the outboard mains.
    l=x-.974*u; r=x+.976*u; b=z-.954*v; f=z+.96*v
    lb=Math.max(.193*u,.387*v)
    rb=Math.max(.553*u,.292*v)
    rf=Math.max(.494*u,.364*v)
    lf=Math.max(.442*u,.366*v)
  } else if (d.ice) {
    // The windward faces leave a sheltered upright run at the shoulder.
    // Narrow right-hand piers yield some apron projection for a wider
    // connection under the snow bridge.
    const wind=Math.max(0,.505*v-.722*u)
    l=x-.925*u; r=x+.908*u; b=z-.866*v; f=z+.876*v-wind
    lb=Math.max(.349*u,.246*v)
    rb=Math.max(.324*u,.333*v)
    rf=Math.max(.49*u,.548*v-wind)
    lf=Math.max(.394*u,.462*v-wind)
  } else {
    // A deep south return and two unequal cheeks house the two exposed
    // lifts along the valley edge. Their upper guide follows the lean.
    l=x-.962*u; r=x+.958*u; b=z-.962*v; f=z+.943*v
    lb=Math.max(.24*u,.183*v)
    rb=Math.max(.456*u,.338*v)
    rf=Math.max(.536*u,.296*v)
    lf=Math.max(.439*u,.336*v)
  }
  const rebate=(2-Math.SQRT2)*inset
  l+=inset; r-=inset; f-=inset; b+=inset
  lb-=rebate; rb-=rebate; rf-=rebate; lf-=rebate
  return [
    [l+lb,y,b],[r-rb,y,b],[r,y,b+rb],[r,y,f-rf],
    [r-rf,y,f],[l+lf,y,f],[l,y,f-lf],[l,y,b+lb],
  ]
}

function station(a: Rise,b: Rise,k: number): Rise {
  return [
    a[0]+(b[0]-a[0])*k,
    a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k,
    a[3]+(b[3]-a[3])*k,a[4]+(b[4]-a[4])*k,
  ]
}

/** Real structural transfers. A change in section or deck landing
 * always survives at arrival range. A long unbroken rise also needs
 * intermediate pick-up floors to restrain the external wall. */
export function courses(d: Yard,rows: Rise[],use: Program) {
  const out: Rise[]=[rows[0]]
  const pitch=use==='duct'?206:use==='armour'?151:d.dry?117:d.ice?143:129
  for(let i=1;i<rows.length;i++) {
    const a=rows[i-1],b=rows[i],h=b[0]-a[0]
    const count=Math.max(1,Math.round(h/pitch))
    for(let j=1;j<count;j++)out.push(station(a,b,j/count))
    out.push(b)
  }
  return out
}

/** Pocket the walls into the surveyed bearing. Both lips of a transfer
 * live inside its allowed outline. The upper shoulder rejoins the exact
 * survey station, even at a reversed taper. */
export function transfer(d: Yard,a: Rise,b: Rise,use: Program,k: number,upright=false) {
  const h=b[0]-a[0]
  const width=Math.min(a[3],a[4],b[3],b[4])
  const step=upright?Math.min(h*.037,width*.039,2.14):Math.min(h*.097,width*(use==='duct'?.084:d.dry?.096:.083),d.dry?7.2:5.63)
  const lower=upright?step:step*(k%3===0?.63:.837)
  const upper=upright?step:step*(k%3===1?.713:1)
  const slab=Math.min(step*(d.ice?.86:.67),h*.061)
  // Offset the two surveyed end plates first, then interpolate. This
  // keeps a continuous generator at a protected lift rail even where
  // the controlling cheek dimension changes between bearing stations.
  const ring=(ratio: number,z: number)=>{
    const end=plan(d,b,z,upright)
    return plan(d,a,z,upright).map((p,j)=>mix(p,end[j],ratio))
  }
  const sole=ring(lower/h,lower)
  const crown=ring(1-(upper+slab)/h,upper)
  const shoulder=ring(1-slab/h,0)
  return {sole,crown,shoulder}
}
