import { type District } from '../../urban/citadels/shop'
import { iron, charcoal, zinc, copper, folded } from '../crown/shop'
import { hatch } from '../crown/service'
import { type Yard, bench, seat, slot, lock, guard, traverse } from './bench'
import { cap } from './cap'

// Copper's A2. Gate repair is a dry operation here. The reserve drum
// sits across two brake housings and a sealed service pit. Lifting eyes
// clear the drum flanges at their maximum diameter.
function winch(a:Yard){
  const {block,site:b,lod,near,g}=a
  const y=198.731,z=-38.17,axis=y+25.563,n=near?36:lod?20:12
  seat(a,iron,146.11,195,-36,84.314,68.518,3.731)
  for(const x of [116.81,175.41]){
    seat(a,b.frame,x,y,z,19.197,46.719,33.141)
    block(b.shell,x,y+32.41,z,20.32,11.93,47.721)
    block(b.trim,x,y+38.623,z,20.961,2.718,48.13)
    slot(a,x,y+14.636,z+23.3595,14.493,18.263)
    for(const u of [-1,1]){
      block(b.rib,x+u*7.493,y+40.941,z,3.281,3.098,34.764)
      if(near)block(zinc,x+u*7.493,y+42.462,z,1.684,.676,33.798)
    }
  }
  g.pipe(b.line,[124.77,axis,z],[167.36,axis,z],10.17,n)
  for(const x of [129.653,162.681]){
    g.pipe(b.flank,[x-.835,axis,z],[x+.835,axis,z],11.997,n)
    seat(a,b.frame,x,y,z,3.492,21.473,14.422)
  }
  // The bridge can lift the removable drum straight out of the bearings.
  block(b.rib,146.11,y+44.114,z,74.556,4.658,11.516)
  block(iron,146.11,y+46.775,z,67.424,1.764,8.633)
  block(b.trim,141.414,y+49.315,z,22.511,4.824,15.793)
  for(const x of [135.877,147.51]){
    if(lod)g.pipe(charcoal,[x,axis+9.44,z],[x,y+43.169,z],.273,8)
    else block(iron,x,y+38.331,z,.696,7.784,.647)
    if(near)block(zinc,x,axis+11.433,z,2.197,2.86,1.773)
  }
  if(!lod)return
  for(let j=0;j<8;j++){
    const x=133.075+j*3.716
    g.pipe(j%3?iron:copper,[x-.312,axis,z],[x+.312,axis,z],10.566,near?32:16)
  }
  hatch(a,143.335,z,y+51.674,8.441,6.324,b.frame,.546)
  guard(a,146.11,y,-4.937,73.47)
  for(const x of [116.81,175.41]){
    a.tube(copper,[[x,y+7.18,-17],[x,y+7.18,-9],[x,y-.47,-9]],1.394,3.211)
  }
}

export function dryCrest(b:District){
  const a=bench(b),{block,lod,near}=a
  cap(a,-55,-42,97.29,31.29,6.71,78)
  winch(a)
  seat(a,b.rib,-178,195,-22.1,22.6,34.147,17.98)
  block(b.frame,-178,212.29,-22.1,24.61,4.417,36.714)
  lock(a,-178,195,-5.0265)
  traverse(a,0,195,4.18,374.87,5.273)
  // Sand separators share the crest lane. Their mouths face the dry
  // side and their cleanout flanges remain accessible from the walk.
  for(const [x,l] of [[-126,65],[-32,97],[68,72]]){
    folded(a,x-l*.5,x+l*.5,[
      [12,194.871,b.frame],[12,201.33,b.rib],[15.96,205.29,b.shell],
      [25.707,205.29,b.line],[25.707,194.871,b.frame],
    ],iron)
    slot(a,x,200.457,25.707,l-6,6.41)
    if(lod){
      const n=Math.ceil(l/9.81)
      for(let i=0;i<n;i++){
        const u=x+(l-1.016)*((i+.5)/n-.5)
        block(b.flank,u,205.467,20.876,(l-1.016)/n-.62,.876,8.665)
        if(near)block(zinc,u,205.843,20.667,1.381,.541,8.418)
      }
    }
  }
  if(lod)guard(a,-26.5,195,31,298.1)
}
