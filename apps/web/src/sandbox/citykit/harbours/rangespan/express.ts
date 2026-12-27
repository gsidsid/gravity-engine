import { type Yard, ink, rib, sides } from '../../../urban/admiralty/works'
import { beacon, cast, intake, lamp, legend, pad, slab, weld } from '../../fabric/armour'
import { brass, fir, gallery, ochre, porcelain, sight, strip } from '../lofts/fabric'
import { inland, returnWall } from '../reveal'
import { paint } from '../sill'
import { bays, ice, lights, line, roof, schist, seams, soot, strake, wash } from './joinery'
import { turnouts } from './layout'

// Two broad walks lead from the bridge lifts to the end casing. The
// centre is open to the sky between the three transverse galleries.
function promenades(d:Yard) {
  for(const s of sides){
    const z=-1551+s*62
    paint(d,soot,1980,320.061,z,2386,46)
    paint(d,ice,1980,320.154,z,2380,38)
    paint(d,strake,1980,320.222,z+s*13,2377,5.6)
    paint(d,ochre,1980,320.231,z-s*16,2378,2.72)
    if(d.mid)for(let k=0;k<72;k++){
      const x=811+k*33
      paint(d,rib,x,320.29,z,.36,38)
      if(k%5===1)paint(d,line,x+12,320.31,z+s*13,19,1.77)
    }
  }
  for(let i=0;i<5;i++){
    const x=3490+i*126
    paint(d,soot,x,320.14,-1403,115,368)
    paint(d,i===3?strake:wash,x,320.21,-1403,109,356)
    for(const s of sides)paint(d,line,x+s*43,320.29,-1403,3.3,324)
    if(d.mid)for(let j=-3;j<=3;j++)paint(d,schist,x,320.38,-1403+j*41,77,37)
  }
}

export function railway(d:Yard) {
  const {box,mid}=d
  pad(d,2040,-1565,2274,721,20,145,111,schist,3.37)
  pad(d,2025,-1553,2720,949,143,233,96,d.spine,3.64)
  pad(d,2025,-1553,2683,913,229,266,92,ink,2)
  pad(d,2025,-1553,2744,973,263,292,89,d.alum,2.73)
  pad(d,2025,-1553,2732,964,289,320,85,d.hull,2.27)
  // The outermost 750 m has no independent foundation. A deeper keel
  // takes the free end back to the shear wall of the high concourse.
  pad(d,3620,-1390,713,428,151,209,42,soot,2)
  pad(d,3769,-1370,763,557,192,260,59,d.hull,2.4)
  pad(d,3769,-1370,742,538,257,286,47,ink)
  pad(d,3769,-1370,764,560,283,320.06,48,strake,1.32)
  bays(d,2025,190,-1078.5,2460,65,15,8)
  seams(d,2040,85,-1204.5,1977,91,12)
  bays(inland(d,2025,-2027.5),0,190,0,2454,63,14,3)
  seams(returnWall(d,665,-1553,-1),0,193,0,693,58,6)
  bays(d,3769,227,-1091.5,608,44,5,7)
  const end=returnWall(d,4150.5,-1370)
  bays(end,0,225,0,397,45,3,7)
  seams(inland(d,3769,-1648.5),0,227,0,551,43,6)
  for(const x of [1177,2019,2861]){
    slab(d,[x,278,294,23,5],-1069,-1061,soot,1)
    strip(d,x,277,-1060.81,211,sight)
    if(mid)for(const s of sides)box(brass,x+s*126,278,-1060,9,16,2.9)
  }
  promenades(d)
}

function hallLift(d:Yard,x:number) {
  const {box,mid,fine}=d
  pad(d,x,-1293,216,244,320,355,34,wash,2.2)
  pad(d,x,-1293,174,208,353,496,20,d.spine,2.09)
  pad(d,x,-1293,214,243,487,519,28,ice,2.63)
  const centre=x===2350
  slab(d,[x,423,97,121,[8,8,21,21]],-1191,-1184,soot,2)
  for(const s of sides){
    const u=x+s*59
    box(centre?strake:d.alum,u,425,-1183,23,134,17)
    box(ink,u,425,-1174.42,9,107,3.14)
    box(sight,u,425,-1172.78,3.89,94,1.47)
    if(mid)for(let i=0;i<6;i++){
      const y=368+i*22
      box(rib,u,y,-1173.2,21.33,3.4,4.88)
      if(fine)box(weld,u,y,-1170.6,17,1.26,1.01)
    }
  }
  lights(d,x,426,-1183.8,77,81)
  for(const y of [393,413,433,453])box(fir,x,y,-1181,92,4.71,11)
  const face=returnWall(d,x+87,-1293)
  bays(face,0,419,0,138,64,2,7)
  if(!centre)return
  slab(d,[x,338,126,21,5],-1172,-1167,ink)
  legend(d,'METRO',x,338,-1166.976,98,13,sight)
}

export function concourse(d:Yard) {
  const {box,mid}=d
  for(const x of turnouts)hallLift(d,x)
  // A covered footbridge lands directly in the existing east city
  // concourse. Its soffit remains high above the original baggage roof.
  pad(d,858,-1040,204,400,569,582,17,wash,1.13)
  pad(d,858,-1040,171,398,581,618,14,soot,1)
  pad(d,858,-1040,198,400,617,629,16,ice,1.2)
  for(const s of [-1,1] as const)bays(returnWall(d,858+s*85.5,-1005,s),0,599,0,248,24,3,16)
  pad(d,2125,-1294,2559,253,515,543,47,soot,2.32)
  pad(d,2125,-1294,2514,222,541,607,44,strake,2.26)
  pad(d,2125,-1294,2572,250,604,631,61,ice,1.72)
  // A central name panel and two offset departures galleries. The
  // daylight gaps below them are never bridged by an invisible box.
  for(const [x,w,n] of [[1454,1036,7],[2850,864,6]])bays(d,x,573,-1183,w,45,n,4)
  slab(d,[2197,573,410,51,9],-1186,-1173,ink,2.33)
  legend(d,'CITY EXPRESS',2197,573,-1172.974,353,26,sight)
  bays(inland(d,2125,-1405),0,573,0,2350,44,13,6)
  for(const s of [-1,1] as const)seams(returnWall(d,2125+1257*s,-1294,s),0,573,0,127,39,3)
  for(let i=0;i<10;i++){
    const p=1020+i*244
    box(rib,p,617,-1168,222,13.5,3.74)
    box(i%3?sight:lamp,p,617,-1166.19,177,4.23,1.17)
    d.g.lamp([p,617,-1165.53],i%3?sight[0]:lamp[0],6.4,3+i/30)
  }
  pad(d,1142,-1295,419,191,630,674,27,d.spine,1.67)
  roof(d,1142,674,-1295,342,146,6,true)
  gallery(d,1143,653,-1197.66,315,26,27,true)
  pad(d,2355,-1295,251,175,630,698,25,d.hull,1.46)
  seams(d,2355,663,-1207.5,184,41,3)
  pad(d,2370,-1295,153,110,697,746,17,fir,1.83)
  bays(d,2370,725,-1240,107,28,2,1)
  for(const s of sides)beacon(d,2370+s*47,745.93,-1295,4.9,1.15)
  if(mid)intake(inland(d,2370,-1350),0,725,0,88,24,11)
}

// The intake hall faces the wind. Three isolated transfer bridges link
// the two halves. The gaps on either side are full-depth daylight wells.
export function vanes(d:Yard) {
  pad(d,1970,-1800,2182,177,320,366,32,schist,2.61)
  pad(d,1970,-1800,2140,154,364,532,34,d.spine,1.71)
  seams(inland(d,1970,-1877),0,438,0,2050,107,16)
  bays(d,1970,446,-1723,2049,109,16,9)
  pad(d,1961,-1815,2378,289,528,558,51,soot,2.2)
  pad(d,1961,-1815,2314,250,555,587,42,d.hull,2.13)
  pad(d,1961,-1815,2356,274,584,608,55,strake,2.31)
  bays(inland(d,1961,-1940),0,571,0,2128,26,12,2)
  for(const x of [1020,2350,2950]){
    pad(d,x,-1555,162,288,532,544.37,14,schist,1)
    pad(d,x,-1555,142,282,541,584,11,rib,1)
    pad(d,x,-1555,162,288,581,599,11,porcelain,1.73)
    for(const s of [-1,1] as const)bays(returnWall(d,x+71*s,-1555,s),0,562,0,232,26,3,5)
  }
  for(const [x,w,y] of [[1495,956,633],[2780,421,649]]){
    pad(d,x,-1820,w,204,607,y,22,cast,2.21)
    roof(d,x,y,-1820,w-49,169,Math.ceil(w/66))
    seams(d,x,(608+y)*.5,-1718,w-66,y-613,Math.ceil(w/71))
  }
}
