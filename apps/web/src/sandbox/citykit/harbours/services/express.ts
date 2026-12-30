import type { PortTheme } from '../../../berths/reserve'
import { type Yard, ink, rib, sides, zinc } from '../../../urban/admiralty/works'
import { legend, pad, slab, weld } from '../../fabric/armour'
import { arrow, cityCode, district, lineOne } from '../../transfers/approachMarks'
import { metro } from '../rangespan/layout'
import { frostMetro } from '../iceward/metro'
import { railLevel, stationX, stationZ } from '../dryward/map'
import { type Book, interval } from '../plan'
import { returnWall } from '../reveal'
import { amber, basalt, nickel, oxide, porcelain, quartz, shade, trace } from './plant'
import { platforms } from './platform'

// Rail-head level, side platform datum and the position of the first
// unobstructed walking surface. The datum is measured from running head.
export const stops = {
  alpine: { x:metro.end, y:metro.bed, z:metro.centre, seat:0, edge:22, base:-.81 },
  badlands: { x:stationX, y:railLevel, z:stationZ, seat:.63, edge:31, base:-1.38 },
  ice: { x:frostMetro.x, y:frostMetro.y, z:frostMetro.z, seat:-.11, edge:51, base:-.739 },
}
export type Stop = typeof stops[PortTheme]

export function expressStop(book: Book, theme: PortTheme) {
  const p=stops[theme]
  const {x,z}=p
  const frost=theme==='ice', range=theme==='alpine'
  const head=range ? interval(x-56,x-2,z-74,z+74,-364,-309)
    : frost ? interval(x-9,x,z-88,z+88,-512,-494)
    : interval(x-69,x-10,z-80,z+80,-452,-382)
  book('P1 express portal',[head],d=>{
    const wall=returnWall(d,x,z)
    if(range) gantry(wall)
    else if(frost) transom(wall)
    else filters(wall)
  })
  platforms(book,p)
}

// Range. A two-legged truss rises from broad shoes on the canopy.
// Through-open bracing and a drip sill keep the rail portal recognisable
// from the unbuilt bank above, as well as along the incoming alignment.
function gantry(d:Yard) {
  const {box,t,mid,fine}=d
  for(const s of sides) {
    const x=51.74*s
    pad(d,x,-33,27.412,40.11,-362.17,-354.48,4.41,basalt,.743)
    box(d.service,x,-334.167,-22.513,8.73,45.809,10.623,1.487)
    t.beam(weld,[x,-356.04,-48.438],[x,-330.364,-22.762],5.784,7.168,.733)
    if(!mid)continue
    box(rib,x,-352.63,-29,12.68,5.047,21.26,.982)
    for(const q of sides) {
      box(nickel,x+3.684*q,-333.244,-26.566,1.463,39.364,2.486)
      if(fine)for(const v of [-45,-38])
        t.pipe(zinc,[x+q*8,-355.88,v],[x+q*8,-353.62,v],.942,6)
    }
  }
  for(const k of sides)
    box(weld,0,-331.54+k*12.719,-19.152,138.79,3.314,7.617,.716)
  if(mid)for(let j=-2;j<=2;j++) {
    const x=25.552*j
    t.beam(rib,[x-12.776,-344.316,-20.794],[x+12.776,-318.764,-20.794],2.213,3.67)
  }
  slab(d,[0,-331.41,137.328,28.443,[3.46,7.11,3.164,2.829]],-17.441,-9.771,shade,1.661,d.lip)
  slab(d,[-51.8,-331.41,25.61,24.191,3.3],-10.91,-8.44,d.service,.534)
  lineOne(d,-51.8,-331.41,-8.44,16.193,quartz)
  legend({...d,mid:true},'PORT EXPRESS',3.24,-329.22,-9.75,74.816,8.345,porcelain)
  legend(d,cityCode(d),-23.622,-337.38,-9.75,19.037,5.011,quartz)
  arrow(d,51.19,-331.02,-9.771,14.918,0,quartz)
  box(d.feature,14.283,-337.746,-9.586,54.136,1.669,.793)
  for(const s of sides) {
    const x=57.74*s
    box(ink,x,-315.13,-18.161,15.486,6.429,7.127,.782)
    box(quartz,x,-314.862,-14.52,10.171,1.539,1.203)
    d.g.lamp([x,-314.862,-13.846],quartz[0],4.37)
    if(fine)for(const k of sides)
      box(weld,x+2.844*k,-314.85,-14.059,.387,3.262,1.338)
  }
}

// Copper. The exhaust returns contain the bearing frames. The suspended
// transit plate sits in the opening, on the city side of the dust pipes.
function filters(d:Yard) {
  const {box,mid,fine,t}=d
  pad(d,0,-43,149.39,43.665,-451.37,-439.62,5.134,basalt,1.302)
  for(const s of sides) {
    const x=56.114*s
    pad(d,x,-41.944,37.58,46.391,-444.223,-394.534,5.166,d.service,1.018)
    pad(d,x,-42.172,40.739,47.443,-396.392,-389.41,5.467,oxide,1.241)
    slab(d,[x,-418.625,28.799,34.548,3.712],-20.422,-16.669,ink,.632)
    if(mid)for(let j=-3;j<=3;j++){
      const y=-418.432+j*4.486
      box(j===-3?oxide:d.lip,x,y,-16.411,22.475,2.437,2.751,.292)
      if(fine)box(nickel,x,y-.988,-15.267,21.99,.357,1.153)
    }
    for(const u of sides) {
      const q=x+u*9.364
      t.pipe(weld,[q,-391.527,-42.252],[q,-383.47,-42.252],7.331,mid?18:9)
      t.pipe(ink,[q,-384.476,-42.252],[q,-382.911,-42.252],5.792,mid?18:9)
    }
  }
  box(d.spine,0,-415.881,-33.117,86.54,31.581,12.584,3.042)
  slab(d,[0,-416.112,83.534,32.813,[4.867,4.867,1.578,1.578]],-28.316,-18.661,shade,1.364,oxide)
  slab(d,[-24.793,-415.721,25.282,26.673,3.463],-19.79,-17.039,oxide,.314)
  lineOne(d,-24.793,-415.721,-17.039,19.243,porcelain)
  legend({...d,mid:true},'EXPRESS',13.299,-418.416,-18.64,42.663,8.121,porcelain)
  legend(d,cityCode(d),6.443,-409.522,-18.64,21.122,5.187,d.light)
  arrow(d,26.462,-409.773,-18.661,5.893,0,d.light)
  for (const s of sides){
    box(rib,10.881+s*13.004,-426.589,-18.31,23.919,2.646,2.165)
    box(d.light,10.841+s*13.071,-426.605,-17.218,18.511,.713,.685)
  }
}

// Frost. The existing high legend and wind braces leave a deep reveal
// above the opening, with room for a heated, sheltered strip sign.
function transom(d:Yard) {
  const {box,mid,fine}=d
  slab(d,[0,-503,172,15.79,2.418],-8.148,-2.469,shade,.614,nickel)
  slab(d,[-72.108,-503,18.847,14.663,2.411],-3.132,-1.868,trace,.313)
  lineOne(d,-72.108,-503,-1.868,11.246,quartz)
  district(d,0,-50.947,-503,-2.469,10.267,quartz)
  legend({...d,mid:true},'PORT EXPRESS',-2.833,-503,-2.448,74.362,8.776,porcelain)
  legend(d,cityCode(d),51.933,-503,-2.448,27.862,8.227,quartz)
  arrow(d,73.74,-503,-2.469,9.319,0,quartz)
  if(!mid)return
  for(const s of sides) {
    box(weld,7.139,-503+s*6.531,-2.642,132.342,.801,1.417)
    box(s>0?quartz:amber,7.082,-503+s*6.521,-1.894,126.493,.44,.36)
    if(fine)for(let j=-6;j<=6;j++){
      const x=j*10.353+7.187
      box(rib,x,-503+s*6.514,-1.861,1.215,1.473,1.017,.147)
      box(zinc,x,-503+s*6.51,-1.352,.614,.556,.321,.064)
    }
  }
}
