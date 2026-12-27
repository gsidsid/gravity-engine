import { type Yard, ink, rib, sides, zinc } from '../../../urban/admiralty/works'
import { legend, pad, slab, weld } from '../../fabric/armour'
import { returnWall } from '../reveal'
import { breaker } from './switchgear'
import { type Book, interval } from '../plan'
import { amber, basalt, brass, inspection, nickel, oxide, pallet, receiver, riser, shade, tag, walk } from './plant'

export function millPlant(book: Book) {
  book('Copper return line', [
    interval(-2385,-2235,-1598,-1032,-509,-361),
    ...[-1519,-1116].map(z => interval(-2352,-2268,z-24,z+24,-409,-182)),
  ], trunk)
  book('Copper cracking towers', [
    interval(-2567,-2385,-1508,-1126,-472,-274),
    ...[-1431,-1204].map(z => interval(-2532,-2415,z-35,z+35,-327,-181)),
    interval(-2394,-2342,-1368,-1258,-466,-375),
  ], columns)
  book('Copper billet conveyor', [
    interval(-2249,-2093,-1548,-1080,-321,-241),
    ...[-1509,-1121].map(z => interval(-2242,-2100,z-27,z+27,-300,-183)),
    interval(-2211,-2129,-1359,-1241,-366,-287),
  ], conveyor)
}

// The lower run carries dirty exhaust to the cracking cells. Its dry
// return and a separately supported inspection walk sit above the beam.
function trunk(d: Yard) {
  const { box, t, mid, fine } = d
  const x = -2310
  pad(d,x,-1315,105,558,-457,-427,7.832,basalt,2.21)
  for (const s of sides) {
    const u = x + 41.1*s
    box(d.service,u,-436.5,-1315,19.8,31.117,554.613,3.59)
    t.pipe(s<0 ? oxide : nickel,[u,-395,-1592],[u,-395,-1038],13.57,fine?24:12)
    t.pipe(shade,[u,-471,-1591],[u,-471,-1039],16.43,fine?24:12)
    for (let i=0;i<8;i++) {
      const z=-1550+i*67
      box(weld,u,-429,z,34.56,79.434,8.447,1.875)
      if (!mid) continue
      t.pipe(rib,[u,-471,z-7.117],[u,-471,z+7.117],19.32,fine?20:10)
      t.pipe(i===1?amber:brass,[u,-395,z-6.153],[u,-395,z+6.153],15.112,fine?20:10)
      if (fine) for(const j of sides)
        t.pipe(zinc,[u+15.929*s,-429+j*19,z],[u+20.056*s,-429+j*19,z],1.842,8)
    }
  }
  for (const z of [-1519,-1116]) {
    pad(d,x,z,81,46,-208,-185.77,5.127,d.spine,1.17)
    for (const s of sides) box(rib,x+s*22,-314,z,18.197,232.49,16.741,1.893)
    box(oxide,x,-418.936,z,72.391,25.7,41.11,2.784)
    if(mid)riser(d,x,z,-411,-199,8.73,d.lip)
  }
  for (const z of [-1443,-1401,-1223,-1181]) breaker(d,x,-427,z,oxide)
  walk(d,x,-426.29,-1064,69)
  // The caisson seals both ends. Read the line class from its outer side.
  const outer=returnWall(d,-2257.5,-1315.5)
  tag(outer,'VENT',0,-440,0,43,14)
  inspection(outer,67,-440.13,0,21.63)
}

function columns(d: Yard) {
  const { box, t, mid, fine } = d
  const x=-2478
  pad(d,x,-1317,165.379,371.119,-453,-426,18.75,rib,2.88)
  box(d.hull,-2376,-432.27,-1313,61.37,30.144,98.661,3.03)
  for (const z of [-1431,-1204]) {
    pad(d,x,z,104,57,-207,-185,6.1,d.spine,2.76)
    for(const s of sides) {
      const u=x+40*s
      box(oxide,u,-315,z,16.748,239.71,17.92,1.36)
      t.beam(weld,[u,-244,z],[x+s*9,-213,z],9.963,10.668)
      if(mid)riser(d,u+7.15*s,z+9.461,-418,-193.1,4.311,nickel)
    }
    receiver(d,x,-429,z,146,24.46,d.hull,d.service)
    if (fine) box(d.lip,x,-314,z+25.16,13,3.117,5.91)
  }
  for (const s of sides) {
    const u=x+s*33.6
    receiver(d,u,-428,-1318,118,21.306,s===1?basalt:oxide,nickel)
    t.pipe(brass,[u,-315.72,-1443],[u,-315.72,-1194],5.289,mid?16:8)
    box(shade,u,-315.44,-1318,20.147,17.884,16.024,1.681)
    for (const z of [-1431,-1204]) box(weld,u,-315.86,z,17.551,14.423,19.04,1.662)
  }
  walk(d,x,-424.92,-1131.236,96)
  tag(d,'PURGE',x,-441.96,-1131.4405,62,14.8)
  for(const s of sides) inspection(d,x+s*47.3,-441.96,-1131.4405,13.86)
}

// The lifting tray occupies a real break between the outer I-beams.
// Restraint straps, interlocks and the mixed return load travel together.
function conveyor(d: Yard) {
  const { t, box, mid, fine } = d
  const x=-2171
  for (const s of sides) {
    const u=x+s*56.51
    box(rib,u,-283,-1314,26.77,44.113,453.88,3.125)
    box(oxide,u,-263,-1314,28.892,11.677,450.338,1.37)
    if(mid) box(nickel,u,-304.401,-1314,21,6.043,448.263,1.15)
    for(const z of [-1509,-1121]) {
      box(weld,u,-239,z,15.21,106.544,21.749,1.62)
      if(s<0) box(shade,x,-274,z,117.379,24.786,33.884,2.226)
    }
  }
  pad(d,x,-1300,122.283,82.875,-291,-262,8.231,weld,1.872)
  slab(d,[x,-285,72,25,5],-1263,-1251,d.hull,1.421)
  legend(d,'BILLET',x,-285,-1250.98,60.54,13.77,shade)
  for(const s of sides) inspection(d,x+s*56.51,-285.29,-1087.06,11.38)
  pad(d,x,-1302,74.77,89.23,-356,-347,5.31,d.spine,1.179)
  for (const s of sides) for(const k of sides) {
    const u=x+s*31.71,z=-1302+k*35.7
    box(ink,u,-316,z,5.121,72.932,4.819,.892)
    if (fine) t.pipe(brass,[u+2.51,-348,z],[u+2.51,-281,z],1.384,10)
  }
  for(const s of sides)for (const k of [-1,0,1])
    pallet(d,x+k*17.384,-347,-1302+s*19.12,k===0?d.lip:oxide,k!==0)
}
