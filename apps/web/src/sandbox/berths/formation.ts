import { circuits } from '../copper/plan.ts'
import { entrances } from '../districts/entrances.ts'
import { pockets } from '../port/arcticLinks.ts'
import type { PortTheme } from './reserve.ts'

export type Point = [east: number, south: number]
export type Course = {
  boundary: Point[]
  core: Point[]
  width: number
  /** Accumulated mineral on the interior. Zero for a swept lane. */
  residue: number
  /** Only the three pieces of the polar runway use individual UV charts. */
  chart: number
}

// All plans in the same east/south survey frame as the road and flight
// systems. Cut the render surface only. The geology already carries the
// entire facility at the physical contact datum.
function inset(p: Point[], meters: number): Point[] {
  const edges = p.map(([x, z], i):Point => {
    const [u,v] = p[(i+1)%p.length]
    const d = Math.hypot(u-x,v-z)
    return [(z-v)/d,(u-x)/d]
  })
  return p.map(([x,z],i) => {
    const [a,b]=edges[(i+p.length-1)%p.length], [c,d]=edges[i]
    const k=meters/(1+a*c+b*d)
    return [x+(a+c)*k,z+(b+d)*k]
  })
}

function quad(w:number,n:number,e:number,s:number):Point[]{
  return [[w,n],[e,n],[e,s],[w,s]]
}

function works(){
  const plans:Course[]=[]
  // A straight, hard quay uses the same line on both draws. For open
  // shoulders interpolate from saturation at the outside edge to clean
  // wearing course at the inside. Keep the blade clear of the inset.
  function bed(p:Point[],width:number,residue:number,chart=0){
    plans.push({boundary:p,core:width?inset(p,width):p,width,residue,chart})
  }
  return {plans,bed}
}

function copper(){
  const {plans,bed}=works()
  // 17/35, the two inner circuits and four hardstand turnouts. The
  // central strip extends past the last turn of both tug lanes.
  bed([[-98,-1356],[-65,-1435],[-35,-1465],[34,-1465],[66,-1434],[94,-1350],
    [94,1360],[56,1445],[34,1464],[-43,1464],[-98,1353]],12,0)
  // Copper's perimeter loop is a two-way haul road on an embankment of
  // its own. The solar arrays between it and the plant stand on native
  // gravel. At the outer apex there are only six metres to the survey.
  const [{width,depth,radius}]=circuits[2]
  const x=width-radius,z=depth-radius
  for(const s of [-1,1]){
    const a=s*width,b=s*depth
    bed(quad(a-7,-z,a+7,z),1.36,0)
    bed(quad(-x,b-6,x,b+6),.83,0)
    for(const k of [-1,1]){
      const point=(i:number,r:number):Point=>[
        x*s+r*Math.cos(i*Math.PI/20)*s,z*k+r*Math.sin(i*Math.PI/20)*k,
      ]
      for(let i=0;i<10;i++){
        const face=[point(i,radius-6),point(i,radius+6),point(i+1,radius+6),point(i+1,radius-6)]
        bed(s*k>0?face:face.reverse(),0,0)
      }
    }
  }
  // Each regional access connects to the perimeter road. The four
  // heliostat exchanges are drive-through, with a cargo sorter set back
  // behind the herringbone lane. The remaining gates have flared stops.
  for(const [i,[east,south,u,v]] of entrances('badlands').entries()){
    const drive=i===7||i===8||i===11||i===13
    const stop=(u?1655:1555)-Math.abs(east*u+south*v)
    const reach=drive?98:32,w=drive?79:39
    const forecourt:Point[]=[[-w+16,-reach],[w-16,-reach],[w,-reach+16],[w,12],
      [20,stop-4],[-20,stop-4],[-w,12],[-w,-reach+16]]
    bed(forecourt.map(([t,h])=>[east+v*t+u*h,south-u*t+v*h]),5.5,.09)
    const line:Point[]=[[-14,0],[14,0],[14,stop],[-14,stop]]
    bed(line.map(([t,h])=>[east+v*t+u*h,south-u*t+v*h]),2,0)
  }

  // Dispatch spine and turning lanes east of the clear strip. The long
  // cuts follow shifts in the cranes' reach rather than the grading box.
  bed([[-316,-767],[-239,-851],[-112,-859],[-66,-787],[-66,495],[-248,495],[-309,236]],16,.13)
  bed([[56,-741],[346,-741],[528,-570],[553,139],[465,337],[56,337]],18,.1)
  bed([[548,-251],[604,-345],[1156,-345],[1207,-296],[1207,309],[1141,366],[565,362]],15,.07)
  bed([[389,-197],[790,-197],[792,85],[451,172]],23,.21)
  bed([[-575,-1229],[-92,-1229],[-57,-1134],[-76,-739],[-233,-761],[-627,-1040]],19,.24)
  bed([[-993,-1034],[-806,-1174],[-603,-1108],[-526,-888],[-787,-661],[-975,-726]],33,.41)
  bed([[65,-1376],[159,-1434],[550,-1434],[651,-1319],[631,-1190],[471,-1066],[67,-1066]],25,.22)

  // Ore breaking and the slag galleries on the west. The yard floor is
  // wide at the furnaces, tight at the mouth of each reclamation court.
  bed([[-1392,-426],[-1267,-550],[-425,-550],[-263,-442],[-272,375],[-362,531],[-1211,531],[-1392,444]],32,.28)
  bed([[-1610,-970],[-1512,-1097],[-1093,-1097],[-944,-980],[-969,-676],[-1142,-510],[-1606,-550]],21,.39)
  bed([[-1607,-403],[-1537,-500],[-1454,-500],[-1325,-328],[-1293,391],[-1422,557],[-1604,406]],18,.35)
  bed([[-1561,558],[-965,484],[-548,526],[-581,681],[-734,729],[-1430,729],[-1561,697]],16,.34)
  bed([[-1521,1027],[-1263,709],[-672,715],[-628,799],[-681,1230],[-868,1325],[-1449,1325],[-1521,1233]],26,.43)
  bed([[-652,736],[-394,489],[-124,481],[-54,544],[-75,934],[-351,1132],[-617,1034]],29,.22)

  // Hot casting, distillation and the two eastern lift cradles. The
  // utilities along the return are gravel-set except at the kiln mouth.
  bed([[475,-1054],[624,-1150],[1398,-1150],[1533,-1043],[1533,-563],[1413,-352],[625,-352],[475,-458]],32,.31)
  bed([[1220,-457],[1452,-457],[1549,-343],[1538,139],[1446,262],[1220,216]],18,.26)
  bed([[87,240],[395,240],[839,520],[783,771],[123,771],[68,672]],20,.19)
  bed([[761,396],[1021,308],[1474,260],[1595,367],[1595,628],[1476,765],[958,765],[761,628]],27,.32)
  bed([[103,657],[342,620],[552,832],[536,1124],[421,1265],[158,1265],[66,1123]],24,.18)
  bed([[850,650],[1262,650],[1428,756],[1405,844],[1013,844],[866,769]],12,.34)
  return plans
}

function frost(){
  const {plans,bed}=works()
  // Individual, high-density atlas charts stay exactly on their grade.
  bed(quad(-162,-162,162,162),0,0,1)
  bed(quad(-162,-1550,162,-162),0,0,2)
  bed(quad(-162,162,162,1550),0,0,3)
  bed([[-213,-1420],[-136,-1618],[103,-1618],[213,-1446],[213,1413],[116,1614],[-145,1614],[-213,1455]],19,.18)

  // Seven cross-axis service fronts. The warm line to each lock remains
  // continuous through the intervening fingers of glacier.
  for(let row=-3;row<=3;row++){
    const z=row*414
    const west=[-516,-495,-561,-590,-492,-516,-498][row+3]
    const east=[589,502,539,621,553,525,508][row+3]
    bed([[west,z-79],[west+88,z-148],[east-105,z-148],[east,z-92],
      [east,z+81],[east-64,z+153],[west+97,z+153],[west,z+75]],23,.12)
  }
  // A diagonal insertion way cuts west across the garnet shelf. These
  // stations are in the surveyed frame of the launch bed.
  const main:Point[]=[[-207,-1303],[-113,-1468],[113,-1468],[219,-1312],[482,-672],
    [481,-177],[349,822],[189,1352],[98,1392],[-125,1392],[-238,1194],[-473,-194],[-469,-605]]
  bed(main.map(([x,z])=>[-1150+.924528*x+.381112*z,-145-.381112*x+.924528*z]),46,.31)
  // Independent snow sheds. Leave the intervening saddles open, even
  // where ducts and pedestrian tubes span them above the wind.
  bed([[-1919,124],[-1778,-23],[-1544,29],[-1284,745],[-1318,989],[-1547,1144],[-1876,998],[-1951,488]],38,.51)
  bed([[-1809,1150],[-1455,1046],[-708,1208],[-642,1401],[-851,1516],[-1661,1471],[-1889,1344]],34,.56)
  bed([[-1267,-1493],[-856,-1536],[-727,-1390],[-523,-956],[-535,-739],[-800,-732],[-1222,-1147]],32,.45)
  // The public gallery has a continuous sheltered arc and cross links
  // only at its four lobbies. The centre of the arc remains snowfield.
  const at=(r:number,a:number):Point=>[455+r*Math.cos(a),30+r*Math.sin(a)]
  for(let i=0;i<7;i++){
    // Overlap past the core to keep the sheltered concourse clear of
    // transverse snow banks at the changes of bearing.
    const a=-1.36+2.72*i/7-(i? .032:0)
    const b=-1.36+2.72*(i+1)/7+(i<6? .032:0)
    bed([at(818,a),at(1368,a),at(1368,b),at(818,b)],23,.33)
  }
  bed([[445,-325],[660,-494],[1003,-461],[1325,-209],[1284,367],[775,642],[545,475]],42,.37)
  bed([[436,-1297],[812,-1548],[1587,-1513],[1827,-1322],[1782,-882],[1399,-794],[540,-1189]],42,.54)
  bed([[731,1111],[1312,852],[1741,881],[1888,1168],[1808,1454],[1139,1548],[812,1422]],37,.51)
  // Inbound cargo disappears through the outer shutters, continuing
  // by elevated rail. Pave only their transfer pockets, not a closed
  // ring of roadway on the snow below the viaduct.
  for(const [i,[x,z,u,v]] of entrances('ice').entries()){
    const station=pockets[i]
    const span=station ? station[5]*.41 : 38
    const depth=station ? station[4]+21 : 39
    const tip=station ? 18 : 30
    const court:Point[]=[[-span+14,-depth],[span-14,-depth],[span,-depth+16],
      [span,-13],[19,tip],[-19,tip],[-span,-13],[-span,-depth+16]]
    bed(court.map(([t,h])=>[x+v*t+u*h,z-u*t+v*h]),7,.14)
  }
  return plans
}

const cached=new Map<PortTheme,Course[]>()
export function formation(theme:PortTheme){
  let plans=cached.get(theme)
  if(!plans){
    plans=theme==='badlands'?copper():theme==='ice'?frost():[]
    cached.set(theme,plans)
  }
  return plans
}

// A narrow lap gives both geological levels a guaranteed backing under
// the ragged final metre of the pavement. On a narrow service lane leave
// more of the wearing course exposed above the native surface.
export function backing({boundary,width}:Course) {
  return inset(boundary,width>7 ? 2.7 : width>2 ? 1.23 : .46)
}
