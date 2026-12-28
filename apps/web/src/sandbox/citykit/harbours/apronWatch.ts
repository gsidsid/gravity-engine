import { type Yard, ink, rib, sides, zinc } from '../../urban/admiralty/works'
import type { Coating } from '../../vessel/geometry'
import { web } from '../summits/section'
import { pilaster } from './tracery'
import { metal } from '../../port/metalwork'
import { flightLabel as inscription } from '../letterpress/cast'
import { cast, weld, recess, lamp, rooms, intake, screw, slab, jamb, pad } from '../fabric/armour'

const storm = metal.grit(0x707b79)
const porcelain = metal.ceramic(0xb7b8ab)
const heat = metal.turned(0x937953)
const gasket = metal.elastic(0x181f21)

// Carry the watch room on two independent rainscreen piers. A pilaster's
// open centre is also the downpipe chase. Its head lands on the outer
// step of the roof, clear of the shoulder of the radar room above.
function piers(d:Yard) {
  const {box,lip,mid,fine,t}=d
  for(const s of sides) {
    const x=s*80.13
    // The rear seat continues into the stepped mass, even above Y203
    // where the upper wall retreats to Z71.5.
    pad(d,x,82.12,19.27,27,55.78,212.24,3.84,storm,1.04)
    pad(d,x,92.61,25.66,19.42,55.91,81.17,5.11,d.spine,1.34)
    pilaster(d,x,95.53,98.1,211.78,16.25,7.16,d.hull)
    slab(d,[x,88.4,20.96,18.71,[2.61,2.61,5.3,5.3]],84.1,102.9,cast,1.16,lip)
    slab(d,[x,98,18.38,4.85,.73],93.77,101.47,weld,.54)
    // Independent sliding bearing under each return of the lintel.
    box(ink,x,213.0,89.13,15.41,2.19,22.84)
    box(lip,x,213.92,89.51,17.27,1.18,24.71)
    if(!mid)continue
    const q=x+s*11.79
    // A narrow leader under the metal catch head with inspection bands.
    slab(d,[q,207.04,7.81,11.64,[2.91,2.91,.41,.41]],76.13,91.78,cast,.32,lip)
    box(d.spine,q,148.95,79.639,3.31,113.54,7.51)
    t.pipe(heat,[q,96.28,85.3],[q,202.06,85.3],1.247,fine?20:12)
    slab(d,[q,98.09,6.81,8.23,[.71,.71,2.43,2.43]],81.661,88.13,d.service,.64)
    for(const k of [117.18,145.44,180.53,198.38]){
      t.pipe(weld,[q,k-1.46,85.3],[q,k+1.46,85.3],1.62,fine?20:12)
      box(d.lip,q,k,83.18,4.83,1.41,3.81)
      if(!fine)continue
      box(cast,q,k,86.38,2.11,1.23,1.61)
      screw(d,q,k,87.18,.27)
    }
  }
}

// The roof is one heavy folded coping hand-set on two dark bearings.
// The 1:1 shoulders reach the existing Y253.5 survey crown. A narrow
// light slot and black shadow under the drip make its depth legible.
function lintel(d:Yard) {
  const {box,mid,fine}=d
  const cap=(mat:Coating,k:number,lo:number,z:number,h:number)=>{
    const a=88.5-k,b=58.5-k,t=253.5-k
    web(d,mat,[[-a,lo],[a,lo],[a,t-30],[b,t],[-b,t],[-a,t-30]],z,h)
  }
  cap(storm,0,214.24,69.684,94.73)
  cap(d.spine,.53,215.06,94.43,99.34)
  cap(d.hull,0,218.74,99.16,102.9)
  // Twin exhaust baskets discharge above the rain hood. Leave a pier
  // for the common downpipe on the centreline.
  slab(d,[0,233.16,118.8,11.82,[1.93,1.93,4.45,4.45]],102.62,103.53,cast,.526)
  for(const s of sides){
    const x=s*28.77
    intake(d,x,233.33,103.458,53.42,9.47,7)
    box(ink,x,218.32,99.69,53.188,1.39,1.76)
    box(d.light,x,218.08,100.541,49.42,.409,.301)
    if(!mid)continue
    for(const k of [0,1,2]){
      const u=s*(7.78+k*18.24)
      box(weld,u,243.1,102.87,11.55,1.17,.76)
      if(fine)for(const j of sides)screw(d,u+j*4.19,243.12,103.26,.243)
    }
  }
}

// The cross passage is shared by the two pressure doors. Access comes
// from the west. The other end is occupied by a rail-drive and collector.
function serviceWalk(d:Yard) {
  const {box,service,mid,fine,lip}=d
  slab(d,[0,120.45,141.82,53.33,[6.1,6.1,2.22,2.22]],83.36,93.31,cast,1.24)
  rooms(d,0,112.68,95.631,136.03,19.02,71)
  for(const s of sides){
    slab(d,[s*67.3,112.412,6.848,21.21,1.47],92.263,99.87,d.spine,.719,lip)
    slab(d,[s*59.24,133.49,9.91,16.272,[.413,.413,2.31,2.31]],92.73,96.283,service,.61)
    box(ink,s*59.24,132.08,96.173,6.11,11.87,.918)
    box(d.light,s*59.24,137.61,96.659,5.27,.39,.314)
  }
  // The sill is an accessible deck. With the large lower outline gone
  // the bearing piers at its ends continue down to the podium in view.
  slab(d,[0,100.95,145.1,5.88,1.78],85.73,99.43,storm,.845,lip)
  slab(d,[0,123.75,145.23,5.337,[2.37,2.37,.44,.44]],92.31,102.77,d.spine,.71)
  slab(d,[0,145.32,146.63,5.54,[1.142,1.142,1.83,1.83]],91.58,102.261,storm,.79,lip)
  slab(d,[-22.14,134.28,59.51,12.736,[1.126,2.571,1.132,.823]],92.84,95.43,service,.47)
  // Keep the station code at pedestrian scale relative to the wall.
  if(mid)inscription(d.g,'CONTROL',[-22.74,134.11,95.435],50.81,8.45,porcelain,true,true,.884)
  intake(d,31.118,134.231,93.28,37.36,9.57,6)
  if(!mid)return
  box(ink,0,142.658,98.74,127.82,1.052,2.09)
  for(const k of [-2,-1,0,1,2]){
    const x=k*26.06
    box(weld,x,142.124,98.892,19.51,.31,1.586)
    box(k===-1?d.light:lamp,x,141.92,99.184,16.51,.218,.853)
    box(lip,x,111.55,96.387,1.21,19.577,2.39)
  }
  for(const s of sides){
    box(lip,s*35.836,127.926,101.536,71.61,.172,.189)
    for(let i=0;i<16;i++){
      const u=s*(2.31+4.464*i)
      box(i%4===0?zinc:lip,u,127.095,101.536,.171,1.713,.149)
    }
    if(fine)box(d.lip,s*35.739,127.192,101.535,71.413,.094,.135)
  }
  if(!fine)return
  // Rail motor and two cheeks. The rack ends inside the right pier.
  box(weld,48.41,126.896,99.574,13.742,1.175,2.218)
  box(storm,50.67,128.15,99.53,5.49,1.604,1.731,.21)
  for(const s of sides){
    const x=44.36+s*1.18
    box(heat,x,127.726,99.37,.487,1.181,2.18)
    screw(d,x,127.877,100.483,.183)
  }
}

// At Range, apron control has an unobstructed sight line to the paired
// stands. The radar lintel above it overlooks the whole basin. Both are
// plumb. A 6 m visor and vertical end cheeks shade this lower gallery.
export function apronWatch(d:Yard) {
  const {box,mid,fine,lip,service}=d
  piers(d)
  lintel(d)
  slab(d,[0,177.44,145.84,76.93,6.73],69.48,92,cast,1.27,lip)
  serviceWalk(d)
  // The back is part of the 92 m plane of the tower. The window sheet
  // has real clear space behind the reveal, even at the last detail step.
  slab(d,[0,177.09,125.7,67.16,[8,8,5,5]],91.42,93.15,recess)
  rooms(d,0,184.42,95.17,110.41,23.94,149)
  // Equipment deck on the bearing of the flight room. The lowest line
  // of windows sits behind the covered service way. Concrete cuts at
  // the two ends pick up a matching cut on the main weather hood.
  slab(d,[0,159.72,116.46,21.52,[7.3,7.3,1.3,1.3]],92.73,95.12,service,.71,lip)
  slab(d,[0,172.614,123.17,6.258,[2.18,2.18,.57,.57]],91.74,101.28,storm,.68,porcelain)
  slab(d,[0,199.536,121.86,10.69,[1.07,1.07,4.68,4.68]],91.82,102.545,storm,.77,lip)
  box(cast,0,195.183,100.838,109.838,1.291,3.823)
  box(lip,0,195.01,102.657,106.826,.382,.642)
  // Recessed datum under the lip has separate warm lights for each
  // instrument bay. No floodlights in front of the glazing.
  for(let j=-2;j<=2;j++){
    const x=j*18.402
    box(ink,x,194.516,100.396,17.172,.284,1.731)
    box(j===0?d.light:lamp,x,194.397,100.633,13.414,.197,.492)
    if(!mid)continue
    box(lip,x,174.081,101.148,18.166,.533,.626)
    box(rib,x,171.73,101.239,17.351,1.937,.535)
    box(j===0?d.light:d.dim,x,172.266,101.513,11.27,.296,.185)
  }

  for(const s of sides){
    const x=s*62.23
    // Ribbed cheek anchored into the original wall. The window cleaning
    // rail sits between the cheeks and terminates in a cast shoe.
    slab(d,[x,180.252,14.62,66.871,[6.3,6.3,3.89,3.89]],91.39,100.284,storm,1.017,porcelain)
    slab(d,[x,183.27,8.837,49.67,[3.53,3.53,.96,.96]],100.032,101.391,service,.247,lip)
    box(gasket,x,182.339,101.42,4.173,38.97,.294)
    box(porcelain,x,182.57,101.968,1.773,36.419,.967)
    box(d.light,x,183.19,102.417,.618,24.985,.246)
    for(const k of sides){
      const a=s*(k<0?13.232:39.19)
      slab(d,[a,159.432,24.13,13.565,1.086],94.79,96.774,d.spine,.426,lip)
      jamb(d,[a,159.186,21.52,11.55,.83],96.561,1.17,.967,service)
      if(k>0)intake(d,a,159.652,96.724,17.359,7.27,8)
      else {
        // The lower equipment room has an independent pressure seal.
        // Anchor the frame on both ends of the shallow recess.
        for(const edge of sides)box(cast,a+edge*8.6,159.37,97.714,1.192,9.872,2.112)
        rooms(d,a,159.311,98.73,18.214,9.521,27+s)
      }
    }
    if(!mid)continue
    box(cast,s*53.262,174.897,98.341,3.224,2.651,5.821)
    box(weld,s*53.28,176.08,98.319,2.73,1.427,5.136)
    for(const j of [-1,0,1]){
      const h=183.022+13.374*j
      box(zinc,x+s*2.677,h,101.652,.877,7.513,.595)
      if(fine)for(const k of sides)screw(d,x+2.67*s,h+3.16*k,101.951,.182)
    }
  }
  if(!mid)return
  box(cast,0,175.893,99.08,104.289,.554,1.02)
  box(heat,0,176.136,99.264,103.512,.247,.778)
  for(let j=-2;j<=2;j++) {
    const x=j*110.41/6
    // End of a mullion projects past the upper rail under the roof.
    box(cast,x,185.334,96.749,1.72,20.783,3.82)
    box(lip,x,184.776,98.752,.724,18.61,.411)
    if(fine)for(const s of sides)box(zinc,x+s*.675,184.304,98.68,.23,12.27,.293)
  }
  // Sectional removable guard rail. A parked stage with two winches
  // breaks the rhythm on the west end without interrupting a sight line.
  const z=100.269
  box(rib,0,177.173,z,102.604,.143,.142)
  for(let j=-15;j<=15;j++)box(j%5?lip:zinc,j*3.405,176.371,z,.141,1.764,.135)
  if(!fine)return
  box(lip,0,176.714,z,102.359,.091,.104)
  box(service,-38.57,176.754,98.429,15.067,1.39,2.185,.21)
  box(storm,-38.57,177.31,99.388,14.814,.439,.557)
  for(const s of sides){
    const x=-38.57+s*6.37
    box(gasket,x,177.721,98.392,1.391,1.383,1.552)
    d.t.pipe(heat,[x,177.932,97.466],[x,177.932,99.357],.571,14)
    d.t.pipe(weld,[x,177.946,98.424],[x,194.588,98.424],.073,8)
    box(lip,x,194.533,98.716,.664,1.41,1.291)
  }
}
