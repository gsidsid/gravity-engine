import { type Yard, ink, rib, zinc, sides } from '../../urban/admiralty/works'
import { metal } from '../../port/metalwork'
import { beacon, cast, jamb, pad, intake, rooms, slab, weld } from '../fabric/armour'
import { type Book, interval } from './plan'
import { inland, returnWall } from './reveal'

const frame=metal.grit(0x697573)
const shield=metal.ceramic(0xadada3)
const dark=metal.carbon(0x343e43)
const magnesium=metal.satin(0x92978d)
const green=metal.enamel(0x2a4d43)
const ochre=metal.enamel(0x875635)
const work=metal.optic(0xffbb7a)

export function skyline(book:Book){
  // Three roof assemblies on the 363 m upper chord. The middle panels
  // remain glazed, providing continuous daylight on the transfer rails.
  book('approach array',[
    interval(1256,1392,-844,-539,363,395),
    interval(1268,1379,-782,-627,393,419),
    interval(1277,1363,-769,-648.8,417,478),
    interval(1292,1347,-765,-722,469,542)
  ],array)
  book('brake cooling',[
    interval(1573,1701,-842,-537,363,409),
    interval(1633,1687,-832,-781,396,441)
  ],rejection)
  book('storm gallery',[
    interval(1884,2029,-851,-530,363,389),
    interval(1904,2012,-822,-562,385,412),
    interval(1914,1975,-659,-572,407,449)
  ],watch)
}

// A fixed tracking array on a windowless concrete pedestal. The aperture
// faces along the eastern approach, protected behind two sheared flanges.
// The paired receiving masts have different heights and span no windows.
function array(d:Yard){
  const {box,mid,fine,t}=d
  pad(d,1324,-691,132,303,363,373.67,19,d.spine,1.45)
  pad(d,1325,-693,125,283,373.26,393.92,20,frame,1.48)
  for(const z of [-795,-592]) {
    for(let i=-3;i<=3;i++){
      box(i===3?green:ink,1325+i*13.76,393.94,z,9.83,2,53.31)
      if(fine)for(let j=-2;j<=2;j++)
        box(weld,1325+i*13.76,394.52,z+j*9.91,11.48,.86,3.71)
    }
  }
  pad(d,1324,-704,104,151,393.51,418.54,14,d.service,1.87)
  intake(d,1324,405.23,-628.61,72,16,9)
  pad(d,1320,-709,82,117,417.27,476,14,d.spine,1.82)
  const face=returnWall(d,1360.58,-703)
  slab(face,[0,447,83,43,9],-.65,.95,rib,.37)
  for(let i=-2;i<=2;i++){
    face.box(i===-2?d.lip:shield,i*15.33,447,1.09,13.78,37.4,1.47,.42)
    if(mid)for(let j=-3;j<=3;j++)
      face.box(i===0&&j===0?work:cast,i*15.33,447+j*4.75,1.76,11.03,1.43,.54)
  }
  for(const s of sides){
    const x=1318+s*19,h=s===1?492.76:528.14
    box(dark,x,473,-745,14,8.58,33,1.61)
    box(magnesium,x,(h+475)*.5,-745,7,h-475,9.42,1.25)
    t.pipe(cast,[x,h-1,-745],[x,h+8.6,-745],1.48,mid?12:7)
    beacon(d,x,h+8.47,-745,1.09,1.27)
    if(mid)for(const y of [479,h-3])box(ochre,x,y,-745,8.51,1.54,10.63)
  }
  for(const s of sides){
    const x=1320+s*21
    box(green,x,442,-650.43,16,46,2.33)
    box(d.light,x,453,-649.43,2.4,15,.86)
  }
}

// A row of heat exchangers draws air through the long rear skids. Pipe
// offsets use real lengths so flanges and the heat shield meet at scale.
function rejection(d:Yard) {
  const {t,mid,box,fine}=d
  pad(d,1637,-689,126,301,363,370.3,12,d.hull,1.52)
  pad(d,1639,-689,114,291,369,378,11,dark,.71)
  for(let i=0;i<3;i++){
    const z=-744+i*75
    pad(d,1651,z,78,65,377.27,405.71,8,d.spine,1.04)
    pad(d,1651,z,66,58,404.47,407.18,6,ink)
    for(let k=-3;k<=3;k++)box(k%3?d.lip:rib,1651+k*8.41,407.32,z,4.62,1.47,49.83)
    if(mid){
      const wall=returnWall(d,1689.79,z)
      intake(wall,0,392,0,41,16.43,7)
    }
    if(fine)for(let j=-2;j<=2;j++)box(zinc,1651,407.99,z+j*9.13,63,.91,.82)
  }
  pad(d,1658,-806,52,48,377,398,6,frame,1.13)
  pad(d,1659,-806,44,41,397.5,434,5,magnesium,.78)
  pad(d,1659,-806,47,44,432.81,437.1,5,cast,.86)
  for(let j=-1;j<=1;j++)box(weld,1659+j*12.3,437.29,-806,9.72,4.19,36)
  for(const s of sides){
    const x=1597+s*5
    t.pipe(s<0?green:ochre,[x,382,-807],[x,382,-574],4.19,mid?12:8)
    for(let i=0;i<6;i++){
      const z=-797+i*43.22
      box(weld,x,380.23,z,9.21,11.68,4.77)
      if(mid)box(cast,x,385.42,z,9.93,2.57,5.53)
    }
    t.pipe(weld,[x,382,-805+s*6],[1644,382,-805+s*6],3.76,mid?12:8)
  }
}

// The last roof well contains the coast weather desk, an open service
// trench, and a blast baffle. Deep side glass catches light from the valley.
function watch(d:Yard){
  const {mid,box}=d
  pad(d,1957,-690,141,317,363,376.3,24,frame,1.75)
  pad(d,1959,-691,122,283,375.43,388.46,19,d.spine,1.26)
  pad(d,1957,-692,91,251,387.82,410.36,14,green,1.84)
  for(const s of [1,-1] as const){
    const wall=returnWall(d,1957+s*45.25,-692,s)
    slab(wall,[0,399.05,215,15.21,3],-.49,1.18,ink)
    rooms(wall,0,399.68,1.54,193,8.34,91+s)
    wall.box(magnesium,0,394.31,1.79,214,1.52,4.3)
    wall.box(d.light,s*72,404.46,1.78,32.45,.79,1.9)
    if(mid)for(let j=-4;j<=4;j++)wall.box(rib,j*22,399.61,1.73,1.44,13,3.76)
    beacon(d,1959+s*41,376.29,-545,.98,1.61)
  }
  for(let i=0;i<3;i++){
    const z=-783+i*40.62
    box(ink,1956,410.83,z,73.33,1.64,36.51,.43)
    if(mid)for(let j=-3;j<=3;j++)box(j%2?weld:cast,1956+j*9.31,411.63,z,5.22,.61,28.81)
  }
  pad(d,1944,-618,57,78,409.91,442.72,11,dark,1.1)
  slab(d,[1944,427.31,35,22,4],-579.31,-576.77,ink)
  rooms(d,1944,427.81,-576.33,28,13,43)
  jamb(d,[1944,427.31,34,21,4],-577.13,3.28,2.24,shield)
  box(magnesium,1944,444.25,-618,48.92,4.18,68.52,1.61)
  const rear=inland(d,1944,-657)
  intake(rear,0,426,.11,32,19,7)
}
