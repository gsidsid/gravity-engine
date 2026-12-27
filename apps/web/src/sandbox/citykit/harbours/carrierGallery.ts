import { type Yard, sides, zinc, ink, rib } from '../../urban/admiralty/works'
import { slab, jamb, intake, rooms, safety, weld, lamp, cast, screw } from '../fabric/armour'
import { arcade } from '../fabric/transom'
import { range, amber, antique, fennel, placard } from './carrierStop'
import { cargoFloor } from './carrierFreight'

// The old 84 m pier pitch is repeated in these haunches. Each one carries
// a crane rail, fluid supply and power trough. The tall returns are held
// back behind the pillars so the existing illuminated seams show through.
function bearing(d:Yard,s:number,z:number,index:number) {
  const {t,box,mid,fine}=d
  const at=(a:number)=>range+a*s
  const x=at(229.418)
  slab(d,[x,234.6,21.959,201.2,[.947,.947,7.19,7.19]],
    z-8.727,z+8.449,cast,1.739,d.lip)
  slab(d,[at(223.366),330.285,26.726,20.991,3.297],z-13.891,z+14.228,d.spine,1.186,weld)
  t.beam(d.lip,[at(237.733),298.457,z],[at(212.87),323.32,z],10.604,19.713)
  box(ink,at(217.728),329.131,z+14.099,11.962,10.718,2.068)
  box(index===1||index===3?d.light:amber,at(217.728),328.784,z+15.322,2.917,6.385,.627)
  if(index>0){
    t.beam(fennel,[at(226.77),160.433,z],[at(200.93),186.273,z],9.856,14.124)
    slab(d,[at(213.473),186.243,41.168,12.373,3.452],z-9.65,z+9.717,rib,.847,weld)
  }
  for(const y of [226.67,286.73]){
    box(fennel,at(225.126),y,z,25.176,9.583,26.412)
    box(index%2?d.dim:lamp,at(212.431),y-.598,z,1.136,2.873,18.19)
  }
  if(!mid)return
  const b=at(217.963)
  box(weld,b,263.27,z,5.285,58.476,4.866)
  for(const e of sides){
    const a=z+e*10.222
    box(weld,at(225.91),312.064,a,5.927,6.093,1.884)
    t.pipe(ink,[at(223.43),312.064,a],[at(221.936),312.064,a],2.171,10)
    if(fine)t.pipe(zinc,[at(222.335),312.064,a],[at(221.057),312.064,a],1.653,10)
    if(index===0)continue
    box(weld,at(217.59),186.297,a,21.297,3.727,1.74)
    if(fine&&e>0)for(let j=-1;j<=1;j++)
      screw(d,at(218+j*7.842),186.297,a+.806,.684)
  }
}

function trunking(d:Yard,s:number) {
  const {box,t,mid,fine}=d
  const a=range+s*220.81
  // Bronze feeder on the freight side. The air change circuit in the
  // arrivals wing uses a single large return and a separate dry main.
  // Separate the outer diameters of all three double-collared unions
  // by at least half a metre, including their polished clamping rings.
  const pipes=s===1?[[267.749,8.841],[248.398,4.753]]:[[273.616,5.717],[259.821,5.173],[247.873,4.216]]
  for(const [i,[y,r]] of pipes.entries()){
    const skin=i===0?(s<0?antique:d.lip):i===1?d.spine:weld
    const n=fine?16:mid?12:8
    t.pipe(skin,[a,y,-1046.883],[a,y,-630.737],r,n)
    for(let k=0;k<5;k++){
      const z=-1009.463+84*k
      t.pipe(i===0?cast:fennel,[a,y,z-2.681],[a,y,z+2.674],r+.673,n)
      if(mid)t.pipe(zinc,[a,y,z-1.117],[a,y,z+.621],r+1.017,n)
    }
  }
  slab(d,[a+s*2.856,261.659,28.927,54.449,6.737],-652.642,-625.127,rib,1.874,d.lip)
  intake(d,a+s*2.856,266.863,-625.219,21.183,30.124,10,weld)
  box(amber,a+s*2.856,242.434,-625.001,16.722,2.163,.992)
  box(ink,a-4.246*s,234.818,-837.189,12.633,8.944,397.67)
  for(const e of sides){
    const y=234.663+e*2.816
    box(e===s?d.feature:antique,a-10.681*s,y,-836.21,2.147,2.183,396.47)
    if(!mid)continue
    for(let j=0;j<5;j++){
      const z=-978+j*81
      box(e===1?amber:d.dim,a-11.742*s,y,z,1.236,.938,30.292)
      if(fine)box(weld,a-9.727*s,y+.138,z-26.64,5.428,4.573,2.315)
    }
  }
}

// A removable intake in the end cabin. The vanes sit behind the two
// vertical lock bars. On the arrivals side there is room for twin cells.
function grille(d:Yard,x:number,y:number,z:number,s:number) {
  const {box,t,mid,fine}=d
  const n=s===1?2:1
  const w=n===2?21.661:28.327
  for(let j=0;j<n;j++) {
    const q=z+(j-(n-1)*.5)*(w+1.47)
    t.loft(rib,[[-.407,8.721,w*.5,2.471],[.407,8.721,w*.5,2.471]],[x,y,q])
    box(ink,x-.519*s,y,q,.433,13.862,w-2.783)
    if(!mid)continue
    for(let i=-2;i<=2;i++)
      box(i===-2?d.lip:weld,x-.788*s,y+i*2.494,q,.532,1.279,w-3.92)
    for(const e of sides) {
      const a=q+e*w*.329
      box(d.spine,x-.961*s,y,a,.857,14.118,1.359)
      if(fine)for(const k of sides)box(zinc,x-1.361*s,y+k*5.199,a,.347,1.538,.773)
    }
  }
}

// The public side is a two-storey glazed arrivals lounge. Its waiting
// floor and projecting inspection cabin face the approach. Actual room
// sheets remain plumb and in the same place in the three detail modes.
function lounge(d:Yard) {
  const {box,t,mid,fine}=d
  const x=range+210.84
  box(d.service,x,201.497,-837.571,38.277,30.591,299.319)
  box(cast,x-.641,186.337,-834.117,46.137,7.772,314.681)
  box(d.alum,x+.123,217.411,-836.428,49.114,6.753,308.868)
  box(ink,x-22.891,186.831,-832.012,3.527,4.688,287.642)
  for(let i=0;i<3;i++){
    const z=-937.615+92.818*i
    const a=x-21.173,l=z-44.08,r=z+44.08,b=189.938,h=214.758
    arcade(d,[a,b,l],[a,b,r],[a,h,r],[a,h,l],[-1,0,0],i+7,'public')
    box(lamp,a-2.849,186.659,z,1.473,1.351,76.481)
    box(weld,a-2.887,214.884,z,3.217,1.711,84.383)
    box(ink,a-4.166,214.033,z,.89,1.376,79.452)
    if(mid)for(let j=-1;j<=1;j++){
      const q=z+j*27.915
      box(fennel,a-1.613,182.645,q,3.728,2.134,19.447)
      box(amber,a-1.876,181.542,q,2.613,.833,13.418)
      if(fine)for(const e of sides)
        t.pipe(zinc,[a-1.372,187.471,q+e*10.466],[a+3.576,185.851,q+e*10.466],.373,8)
    }
  }
  const u=x-.79
  slab(d,[u,201.893,48.849,42.725,[9.12,4.781,4.781,11.276]],
    -718.481,-643.67,d.service,2.141,d.lip)
  jamb(d,[u,203.482,42.17,22.182,4.991],-644.337,6.893,2.653,d.alum)
  rooms(d,u,203.429,-641.824,37.701,17.872,16,false)
  slab(d,[u,189.222,34.428,7.181,1.587],-644.182,-638.592,rib,.427,cast)
  placard(d,'CUSTOMS',u,189.162,-638.592,30.766,4.847)
  grille(d,u-24.4245,202.723,-674.915,1)
  box(lamp,u,215.501,-643.343,25.227,1.348,1.117)
  d.g.lamp([u,215.502,-642.569],lamp[0],3.11)
}

// At the opposite end of the hall the crane stools are open, with
// separate wire guides, underslung fixtures and a small enclosed cab.
function loadingBeam(d:Yard) {
  const {box,t,mid,fine}=d
  const x=range-201.344,z=-836.421
  box(rib,x,190.715,z,25.717,6.581,312.376)
  box(antique,x,211.893,z,28.019,5.376,315.225)
  box(weld,x-7.159,199.391,z,5.236,21.635,306.922)
  box(ink,x+8.338,208.793,z,7.847,3.874,311.715)
  for(let i=0;i<7;i++) {
    const q=-971+i*43.153
    const a=x+8.935
    for(const e of sides){
      t.beam(i%3===1?fennel:d.lip,[a,193.351,q+16.889*e],[a,210.24,q],4.826,e===1?4.265:4.748)
      if(mid)box(cast,a,190.874,q+e*12.447,8.659,3.384,7.862)
    }
    if(i%2===1){
      box(antique,x,187.263,q,17.984,4.626,22.86,1.164)
      box(lamp,x,185.046,q,12.371,1.417,17.246)
    }
    if(fine)t.pipe(zinc,[x+11.121,209.047,q],[x+14.279,209.047,q],1.751,8)
  }
  const c=x-4.84
  slab(d,[c,202.335,39.774,35.635,[4.776,9.191,4.386,4.386]],
    -709.381,-663.283,antique,1.88,d.lip)
  const f=-657.244
  jamb(d,[c,207.1,33.823,15.781,3.711],-663.681,6.417,2.287,rib)
  rooms(d,c,207.178,f-4.037,29.879,11.657,7)
  slab(d,[c,194.219,28.435,7.877,1.473],-663.771,f,fennel,.661,cast)
  placard(d,'LIFT',c,194.113,f,21.446,5.972)
  grille(d,c+19.887,203.273,-685.139,-1)
  box(amber,c,216.779,-663.13,24.821,1.639,1.31)
  d.g.lamp([c,216.781,-661.91],amber[0],3.21)
  if(mid)for(const e of sides)
    box(safety,c+e*15.736,196.118,-662.983,2.343,6.288,.886)
}

export function warehouse(d:Yard,s:number) {
  for(let i=0;i<5;i++)bearing(d,s,-1025+i*84,i)
  trunking(d,s)
  if(s===1)lounge(d)
  else loadingBeam(d)
  cargoFloor(d,s)
}
