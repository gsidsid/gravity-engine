import { type District } from '../../urban/citadels/shop'
import { iron, charcoal, copper, steel, zinc, folded, sides } from '../crown/shop'
import { hatch } from '../crown/service'
import { type Yard, bench, seat, slot, guard, lock, traverse } from './bench'
import { cap } from './cap'
import { headworks, returns, lightwell } from './headworks'
import { endhouses } from './endhouse'

// Range draws from the hill reservoirs. Long-radius bends take the two
// parallel penstocks from their plugs in the headwall down into the
// bearing deck. The operator's tall booth faces the flow gauges.
function pressure(a: Yard) {
  const { block, site:b, lod, near, g } = a
  seat(a,iron,145,195,-38.61,87.871,67.941,4.118)
  seat(a,b.frame,145.29,199.118,-58,81.721,22.682,36.461)
  block(b.rib,145.751,234.443,-58.19,82.536,5.341,25.481)
  // Butt the booth to the front of the plug wall, leaving the whole
  // valve deck supported without doubling either part of the sole.
  const back=-58+22.682*.5,front=-15.724
  seat(a,b.line,174.217,199.118,(back+front)*.5,20.821,front-back,46.787)
  block(b.frame,174.217,244.923,-34.082,23.272,4.472,39.661)
  lightwell(a,174.217,236.964,-15.724,15.862,7.277,4.061)
  slot(a,174.217,219.497,-15.717,13.595,18.858)
  for (const [x,mat] of [[120.31,b.flank],[146.719,copper]] as const) {
    seat(a,charcoal,x,199.118,-21.81,22.281,23.871,5.331)
    if(lod){
      a.tube(mat,[[x,224.032,-49],[x,224.032,-21.81],[x,203.654,-21.81]],7.696,10.418,near?28:14)
      g.pipe(steel,[x,224.032,-46.899],[x,224.032,-43.338],9.783,near?32:16)
      g.pipe(iron,[x,204.177,-21.81],[x,206.987,-21.81],9.457,near?32:16)
      if(near) {
        for(const z of [-41.311,-34.312])g.pipe(zinc,[x,224.032,z-.573],[x,224.032,z+.573],8.331,24)
        g.pipe(copper,[x,209.681,-21.81],[x,210.784,-21.81],8.197,24)
      }
    } else {
      // Keep the complete elbows from the air without the close bands.
      g.pipe(mat,[x,224.032,-48.771],[x,224.032,-21.81],7.696,9)
      g.pipe(mat,[x,203.846,-21.81],[x,224.032,-21.81],7.696,9)
    }
  }
  if(!lod)return
  guard(a,135.418,237.1135,-68.91,54.88)
  block(b.line,133.711,238.162,-55.971,48.02,2.694,15.261)
  for(const x of [120.31,146.719])hatch(a,x,-56,239.509,9.131,8.147,b.rib,.641)
  lock(a,174.217,199.118,-15.671)
}

// Paired jacking shoes line up with the six exposed gate leaves below.
// Their bolsters have different spans where the sill bends at the apex.
function jacks(a: Yard) {
  const { site:b, block, lod, near } = a
  for(const [x,r,h] of [[-112,28,12], [0,28,16], [112,28,12]]) {
    for(const s of sides) {
      const u=x+r*s
      seat(a,b.frame,u,195,22,9.614,19.612,h)
      block(b.rib,u,195+h*.46,30.904,7.932,h*.711,4.199)
      if(lod) {
        block(b.line,u,195+h*.463,33.091,4.272,h*.629,1.491)
        block(zinc,u,195+h*.472,33.77,1.369,h*.591,.773)
        if(near)for(const k of sides)
          block(steel,u+k*3.751,195+h*.461,31.593,.571,h*.798,3.719)
      }
    }
    block(b.line,x,196.458+h,22,r*2+12.732,3.926,13.389)
    if(!lod)continue
    block(b.frame,x,198.61+h,22,r*2+9.064,1.139,9.571)
    block(iron,x,196.546+h,28.674,r*2-6.231,2.49,.818)
    block(b.trim,x,196.449+h,29.161,r*2-8.052,.981,.351)
    if(near)for(let j=-2;j<=2;j++)block(zinc,x+j*9.129,199.317+h,22,.749,.47,9.927)
  }
}

// Snow is kept out of moving gear. One tall brine riser feeds a lower
// exchanger. The hot exhaust comes out at the back above the sight port.
function brine(a: Yard) {
  const { site:b, block, lod, near, g } = a
  seat(a,iron,145,195,-38,89.607,66.697,12.391)
  slot(a,123,201.239,-4.662,35.128,7.367)
  seat(a,b.shell,120.672,207.391,-51.947,32.573,34.489,43.198)
  block(b.frame,120.672,247.13,-51.947,33.931,13.077,36.741)
  slot(a,120.672,246.774,-33.537,28.423,9.727)
  seat(a,b.trim,120.672,253.6685,-52.477,29.18,33.993,1.417)
  seat(a,b.rib,166.812,207.391,-34.447,34.69,49.761,22.774)
  folded(a,147.759,185.865,[
    [-61.822,229.131,b.rib],[-61.822,235.647,b.shell],[-57.452,240.017,b.shell],
    [-12.181,240.017,b.frame],[-7.189,235.025,b.trim],[-7.189,229.131,b.rib],
  ],b.shell)
  lightwell(a,166.812,222.467,-9.5665,25.147,7.397,3.129)
  for(const z of [-41.471,-53.892]) {
    g.pipe(z===-41.471?b.flank:steel,[135.616,222.814,z],[152.291,222.814,z],3.713,lod?16:9)
    if(near)g.pipe(b.trim,[139.391,222.814,z],[145.313,222.814,z],4.129,18)
  }
  if(!lod)return
  lock(a,167.145,195,-4.661)
  for(const u of [112.934,127.893]) {
    seat(a,charcoal,u,255.0855,-52.193,11.441,26.387,2.287)
    if(near)for(let j=-3;j<=3;j++)block(steel,u,257.471,-52.116+3.251*j,10.719,.498,1.622)
    block(b.frame,u,225.163,-34.067,3.511,35.619,3.141)
    block(b.trim,u,227.582,-32.537,1.722,30.167,.843)
  }
  for(const x of [154.411,179.218])block(iron,x,239.916,-34.136,1.278,1.262,42.608)
  hatch(a,166.91,-26.92,240.017,8.309,13.351,b.rib,.781)
}

// The snow shields are single removable cassettes. Their shared dry
// maintenance gallery is on the protected side, clear of all end stops.
function snowshed(a: Yard) {
  const { site:b, block, lod, near } = a
  for(const [x,w,h] of [[-140,66,9.117],[-39,119,16.377],[82,102,11.361]]) {
    const cap=195+h
    folded(a,x-w*.5,x+w*.5,[
      [11.673,194.827,b.frame],[11.673,cap-3.75,b.rib],[15.423,cap,b.shell],
      [29.67,cap,b.trim],[31.182,cap-1.512,b.frame],[31.182,194.827,b.dark],
    ],b.rib)
    if(!lod)continue
    const n=Math.ceil(w/24)
    for(let j=0;j<n;j++) {
      const u=x+w*((j+.5)/n-.5)
      block(b.flank,u,195+h*.435,31.276,w/n-3.981,h*.797,.941)
      if(near)slot(a,u,195+h*.461,31.78,w/n-6.67,h*.471)
      block(steel,u,cap+.083,22.617,w/n-1.14,.638,12.163)
      if(near)block(iron,u,cap+.407,16.933,w/n-2.391,.194,.664)
    }
  }
}

export function regionalCrest(b: District) {
  const a=bench(b)
  headworks(a)
  returns(a)
  endhouses(a)
  cap(a,-55,-42,97.29,31.29,6.71,78)
  traverse(a,0,195,4.18,381.417,5.273)
  if(b.cold) { brine(a); snowshed(a) }
  else { pressure(a); jacks(a) }
  seat(a,b.frame,-177.29,195,-22.441,23.819,33.819,14.779)
  a.block(b.line,-177.29,210.183,-22.441,26.427,3.811,35.197)
  lock(a,-177.29,195,-5.5315)
  if(a.lod) {
    guard(a,-5.81,195,36.273,320.128)
    if (b.cold) guard(a,164.615,195,27.681,40.816)
  }
}
