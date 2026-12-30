import { tile } from '../../port/kit'
import { Z } from '../../vessel/geometry'
import { back, both, left, type Site } from './frame'
import { lock, lettering, riser, stage } from './rigging'
import { intake } from './inlets'
import { wall, core, aluminium, basalt, graphite, packing } from './coldFrame'
import { condenser } from './coldPlant'
import { horizonStore } from '../../citykit/fitout/horizonStore'

// Sealed stores on either side of the return channel. The pressure
// chamber on the east rises above its cooling plant. The low range to
// the west has its own screened truck dock below the tempering room.
function highStore(b: Site) {
  const { t, p, mid, fine } = b
  core(b, b.retaining, -76.51,-31.32,-38,16,0,67.18,2.583)
  core(b, p.frame, -33.47,33.52,-47.577,16.07,0,35.412,1.344,true)
  wall(b,0,-47.577,left).gallery(-29.13,29.13,4.117,32.427,4,true)
  for (const x of [-30.68,30.68]) core(b,basalt,x-1.34,x+1.34,-49,-46.06,0,33.54,0.44)
  core(b, p.rib, 31.47,76.56,-35.94,16,0,81.346,2.69)

  wall(b,-76.51,0,Z).gallery(-34,12,4.47,63.79,4,true)
  wall(b,76.56,0,back).gallery(-12,32,3.37,75.13,5)
  wall(b,0,-38,left).gallery(34.84,72.81,7.32,64.218,4)
  wall(b,0,-35.94,left).gallery(-72.88,-34.782,8.19,76.49,3,true)
  wall(b,0,16).gallery(35.49,73.04,59.134,71.276,3,true)
  for (const side of both) {
    const right = side > 0
    const x = right ? 54.015 : -53.915
    const top = right ? 81.346 : 67.18
    const z = right ? -11.22 : -12.83
    const plant = b.ice ? p.shell : b.dry ? b.retaining : p.flank
    // A continuous coping meets the roof. The two extractors on the
    // east are independent so one line can be shut down during transfer.
    core(b,graphite,right ? 30.253 : -78,right ? 78 : -30.143,
      right ? -36.958 : -39.34,17.24,top-1.963,top+0.262,3.326)
    if (right) {
      for(const q of both) {
        const a=x+q*9.747
        core(b, plant,a-8.634,a+8.634,z-19.186,z+19.186,top+0.136,88,1.144,true)
        wall(b,0,z+19.186).pane(tile.vent,a-6.788,a+6.788,82.68,86.341,0.124)
        if (!mid) continue
        t.box(p.frame,[a,86.741,z+19.453],[14.172,0.499,0.989])
        t.box(b.signal,[a+q*4.753,86.752,z+19.937],[1.371,0.251,0.128])
      }
    } else {
      core(b,plant,x-16.262,x+16.262,z-17.66,z+17.66,top+0.116,72,1.23,true)
      wall(b,0,z+17.66).gallery(x-13.78,x+13.78,68.62,71.493,2)
    }
    // A band of fitted shutters is level with the lower collector on
    // each side. There are no amber walls above the snow line.
    const y=right ? 74 : 56.6
    const u=right ? 56 : -56.5
    if (mid) {
      const width=right ? 10.5 : 13
      intake(b,u,y,16,width,right ? 5.37 : 7.6)
      if (b.ice) t.box(p.frame,[u,y+0.511,16.963],[width-1.01,0.121,0.159])
    }
    else wall(b,0,16).pane(tile.vent,u-5.36,u+5.36,y,y+(right ? 5.26 : 7.21),0.163)
    if (!mid) continue
    for(const q of both) {
      const a = x+q*15.31
      t.box(graphite,[a, (y+top)/2-2.634,16.651],[2.439,top-y+2.68,1.756],0.208)
      t.box(b.zinc,[a, (y+top)/2-2.447,17.523],[1.333,top-y+1.56,0.226])
      if (fine) t.box(b.lamp,[a,top-3.66,17.646],[0.932,0.21,0.115])
    }
  }
  if (!mid) return
  // The riser returns into the recessed central wall above the dispatch
  // desk. Leave an unobstructed lift-out between the middle pair.
  for (const x of [-19,-6,7,20]) riser(b,x,16.07,25.17,x>11 ? 32 : 30,1.23,6.37)
}

function dispatch(b: Site) {
  const { t, p, mid, fine } = b
  core(b,basalt,-74.181,-32.64,11.264,43.62,0,7.711,1.119)
  core(b,p.frame,-72.38,-34.218,12.632,40.39,7.57,49.231,1.51)
  core(b,b.ice ? p.rib : b.retaining,-73.561,-33.216,12.74,41.72,47.588,52,1.817,true)
  // The dock is independent of the pressure locks in the centre. The
  // base of its canopy lands on the two uprights and reaches z=49.
  t.box(graphite,[-53.197,11.31,46.051],[40.17,2.262,5.898],mid ? 0.316 : 0)
  t.box(p.rib,[-53.137,10.419,41.89],[39.92,2.624,7.127],mid ? 0.248 : 0)
  for (const x of [-71.553,-34.86]) {
    core(b,b.retaining,x-1.304,x+1.304,42.902,48.483,0,10.366,0.446)
    if(mid)t.box(p.trim,[x,5.798,48.433],[1.117,6.168,0.597],0.139)
  }
  const front=wall(b,0,40.39)
  front.gallery(-69.73,-36.871,13.862,46.781,3,true)
  wall(b,-72.38,0,Z).gallery(18.61,38.38,14.27,43.87,2)
  wall(b,-34.218,0,back).gallery(-38.12,-19,23.45,44.681,2,true)
  for(const x of [-61.33,-45.04]) {
    const lane=wall(b,0,43.62)
    lane.pane(tile.shutter,x-6.541,x+6.541,0.17,7.48,0.092)
    if (!mid) continue
    t.box(b.lamp,[x,10.219,48.481],[7.278,0.243,0.237])
    lane.plate(p.dark,x,7.217,0.395,13.78,0.862,1.229,0.199)
    for(const s of both) {
      const a=x+s*6.81
      lane.plate(p.rib,a,3.599,0.194,0.647,7.081,0.814,0.2)
      if(fine) {
        lane.plate(packing,a,0.862,0.628,0.593,1.534,0.469,0.107)
        lane.plate(b.lamp,a,5.667,0.568,0.257,0.519,0.163)
      }
    }
  }
  if(fine)stage(b,-69.18,-37.327,39.213,40.39)
}

function receiver(b: Site) {
  const { p, mid, fine } = b
  const h=wall(b,0,39.91)
  // Air return at the roof, perforated screen in the middle and a
  // pressure inspection walk between. The wing on the right anchors
  // the external pipe crossovers back to the main plant.
  h.gallery(46.021,70.634,30.244,55.181,3,true)
  if(mid) {
    h.seat(b.zinc,46.142,69.715,9.89,27.614,0.628,1.742)
    h.pane(tile.vent,46.874,68.983,10.644,26.838,0.185,0x98a7a9)
    for (let j=0; j<5; j++) {
      const x=47.837+5.064*j
      h.plate(j%2 ? p.rib : p.frame,x,18.845,1.284,0.856,16.915,2.39,0.21)
      if(fine)for(let k=0;k<5;k++)h.plate(b.rail,x,12.512+3.11*k,2.493,0.69,0.32,0.216)
    }
    h.plate(b.signal,57.129,27.241,1.746,4.882,0.124,0.138)
  } else h.pane(tile.vent,46.924,68.913,10.184,27.113,0.164)
  wall(b,72.27,0,back).gallery(-37.17,-18.18,7.272,54.318,2)
  stage(b,45.38,70.927,28.624,39.91)
}

export function cold(b: Site) {
  const { p, t, mid, fine }=b
  highStore(b)
  dispatch(b)
  condenser(b)
  receiver(b)
  if (mid) horizonStore(b)
  core(b,b.retaining,-33.93,34.212,12.437,34,0,24,1.721)
  const face=wall(b,0,34)
  // A dark, sheltered operations room looks over the central air lock.
  face.plate(graphite,-4.17,15.698,0.512,51.71,6.366,1.635,0.33)
  for (let i=0;i<5;i++) {
    const x = -24.44 + i*10.148
    face.pane(tile.offices,x-4.692,x+4.692,13.194,18.145,1.414,0xd2dfde)
    if(fine)face.plate(aluminium,x,15.89,1.499,0.157,4.969,0.296)
  }
  face.plate(p.frame,-5.943,21.119,0.264,40.323,4.633,0.896,0.48)
  if (!mid) {
    face.pane(tile.shutter,-6.487,12.46,0.094,8.523,0.111)
    face.plate(p.frame,3,9.238,2.186,21.351,1.829,5.614)
    return
  }
  lock(b,3,34,19,8.56,5.83)
  for (const x of [-21.234,-11.932,20.836,28.512]) {
    face.plate(graphite,x,5.173,0.546,2.539,10.272,1.391,0.343)
    face.plate(b.zinc,x,6.453,1.266,1.741,6.631,0.248)
    if (fine)face.plate(p.trim,x,8.744,1.412,0.752,1.68,0.163)
  }
  face.pane(tile.door,-18.93,-15.49,0.132,5.07,0.092)
  face.pane(tile.equipment,14.911,18.939,1.16,6.319,0.153)
  if (!fine) return
  lettering(b,'NORTHERN AIR',-6,21.073,34.691,38,4.17)
  stage(b,-27,18,12.48,34)
  for (let i=0;i<5;i++) {
    const x = -24+i*10
    t.pipe(p.dark,[x,19.33,33.7],[x,19.33,42.13],0.36,10)
    t.pipe(p.trim,[x,19.33,41],[x,19.33,42.55],0.47,10)
    t.beam(b.rail,[x,19.33,42.12],[x,23,33],0.138,0.138)
  }
}
