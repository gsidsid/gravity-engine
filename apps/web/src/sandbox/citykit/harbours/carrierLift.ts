import { type Yard, sides, ink, zinc, rib } from '../../urban/admiralty/works'
import { cast, weld, lamp, safety, slab, screw } from '../fabric/armour'
import { amber, antique, fennel, range } from './carrierStop'

// The 22 m gaps between the existing light wells carry the bridge rails.
// The three hoist heads park at different stations along the bridges.
export const craneRows=[-954.5,-808.5,-662.5]
const stops=[119,-58,-147]

// A folded double lifting head. Both drums have integral brakes and
// separate warm work lights. The hook beam sits hard against its stops.
function head(d:Yard,x:number,z:number,key:number) {
  const {t,box,mid,fine}=d
  const skin=key===1?fennel:antique,n=fine?16:mid?12:8
  slab(d,[x,345.181,49.971,12.711,4.073],z-13.636,z+13.939,rib,mid?1.287:0,weld)
  box(ink,x,339.377,z,33.318,1.862,23.661)
  box(d.dim,x,338.527,z,21.714,.569,3.711)
  for(const e of sides){
    const a=x+e*18.29
    slab(d,[a,351.774,9.877,19.717,2.847],z-14.611,z+15.882,skin,mid?1.131:0,d.lip)
    box(ink,a,349.017,z+15.998,6.083,10.591,1.252)
    box(lamp,a,348.448,z+16.628,1.437,7.628,.683)
    const b=z+e*15.126
    t.pipe(weld,[x-14.763,351.15,b],[x+14.233,351.15,b],4.26,n)
    t.pipe(ink,[x-10.216,351.15,b],[x+10.117,351.15,b],4.764,n)
    for(const s of sides) {
      const p=x+11.58*s
      t.pipe(safety,[p-1.186,351.15,b],[p+1.286,351.15,b],5.539,n)
    }
    if(!mid)continue
    for(let i=-2;i<=2;i++) {
      const c=x+i*3.981
      t.pipe(i===0?zinc:d.lip,[c-.781,351.15,b],[c+1.052,351.15,b],4.997,n)
    }
    box(cast,a,343.11,z+15.72,5.392,1.199,.672)
    if(fine)for(const s of sides)screw(d,a+s*2.94,358.863,z+15.876,.562)
  }
}

function bridge(d:Yard,z:number,key:number) {
  const {t,box,mid,fine}=d
  const skin=key===1?d.service:antique
  const x=range
  box(cast,x,359.68,z,435.84,4.35,16.283)
  box(skin,x,344.515,z,432.52,4.388,17.986)
  // A dark second chord allows daylight through the diagonal front web.
  box(rib,x,351.55,z-6.97,432.721,12.969,2.741)
  for(let i=-7;i<=7;i++){
    const a=x+i*27.44,s=i%2?1:-1
    t.beam(i%4===1?d.lip:skin,[a-6.86*s,345.222,z+5.17],[a+6.86*s,358.942,z+5.17],3.666,5.211)
    if(i%3===0){
      box(weld,a,342.49,z+1.67,24.329,1.847,9.778)
      box(i===0?d.light:lamp,a,341.517,z+2.782,18.997,.994,3.531)
    }
    if(!mid)continue
    const b=a+12.981
    box(d.lip,b,351.991,z+4.63,2.472,14.228,7.301)
    box(ink,a,344.303,z+8.882,18.817,2.33,1.391)
    if(i%3===2)box(amber,a,344.386,z+9.66,10.714,.77,.414)
    if(fine)for(const e of sides) {
      box(weld,b+e*2.849,359.749,z+7.866,1.533,3.68,1.272)
      screw(d,b+e*2.849,359.731,z+8.466,.469)
    }
  }
  for(const s of sides){
    const a=range+213.188*s
    slab(d,[a,352.412,22.739,18.341,3.149],z-10.616,z+10.672,d.spine,mid?1.119:0,d.lip)
    box(safety,a,353.482,z+10.217,15.393,5.991,1.371)
    if(mid)for(const e of sides){
      const b=a-8.548*s,c=z+e*7.448
      t.pipe(ink,[b-2.125,355.21,c],[b+2.312,355.21,c],3.21,12)
      t.pipe(zinc,[b-2.518,355.21,c],[b+2.674,355.21,c],1.828,12)
    }
  }
  head(d,x+stops[key],z,key)
}

export function overhead(d:Yard) {
  const {t,box,mid,fine}=d
  for(const s of sides){
    const x=range+218.4*s
    box(cast,x,345.169,-831.717,20.187,12.42,414.189)
    box(weld,x-2.132*s,351.401,-830.684,23.485,3.713,413.72)
    t.pipe(antique,[x-10.887*s,345.596,-1038.39],[x-10.887*s,345.596,-625.416],3.687,mid?12:8)
    for(let i=0;i<6;i++){
      const a=-1025+i*73.4
      box(d.spine,x+4.277*s,356.018,a,17.89,21.297,14.313,mid?1.63:0)
      box(ink,x+1.661*s,343.89,a,25.231,6.723,11.881)
      box(amber,x-11.439*s,342.81,a,1.463,2.881,8.931)
      if(!mid)continue
      const p=x-10.887*s
      for(const e of sides){
        const q=a+e*10.956
        t.pipe(d.lip,[p,345.596,q-1.614],[p,345.596,q+1.229],4.113,12)
        if(fine)box(zinc,x-10.217*s,350.788,q,4.137,2.374,1.613)
      }
    }
  }
  for(const [i,z] of craneRows.entries())bridge(d,z,i)
}
