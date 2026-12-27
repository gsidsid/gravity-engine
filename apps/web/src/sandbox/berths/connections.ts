import type { LandData } from '../land/field.ts'
import { county, doors } from '../districts/guides.ts'
import { entrances } from '../districts/entrances.ts'
import { pierGates } from '../headhouses/access.ts'
import { field, portTheme, type PortTheme } from './reserve.ts'

export type Point = [x:number,z:number]
export type Lane = {path:Point[],half:number,entryHalf:number}
// A junction is a fixed point shared by two lines. A bend is a tangent
// intersection. Its optional setback is measured along each tangent.
type Corner = [x:number,z:number,setback?:number]
type Line = (first:Point,...rest:Corner[])=>void
type Connections = {
  way:Line
  gate:(id:number)=>Point
  hub:(id:number)=>Point
  terrace:(id:number)=>Point
  dock:(id:number,side:'N'|'E'|'S')=>Point
  launch:(...path:Corner[])=>void
}
const distance=([x,z]:Corner,[u,v]:Corner)=>Math.hypot(x-u,z-v)
const lerp=([x,z]:Corner,[u,v]:Corner,t:number):Point=>[x+t*(u-x),z+t*(v-z)]
function sweep(corners:Corner[]):Point[]{
  const path:Point[]=[[corners[0][0],corners[0][1]]]
  for(let i=1;i+1<corners.length;i++){
    const a=corners[i-1],b=corners[i],c=corners[i+1]
    const left=distance(a,b),right=distance(b,c)
    const bend=Math.min(b[2]??36,left*.45,right*.45)
    const cross=(b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0])
    if(!bend||Math.abs(cross)<.001){
      path.push([b[0],b[1]])
      continue
    }
    const p=lerp(b,a,bend/left),q=lerp(b,c,bend/right)
    path.push(p)
    const count=Math.ceil(Math.sqrt(bend/.94))
    for(let j=1;j<count;j++){
      const t=j/count
      path.push(lerp(lerp(p,b,t),lerp(b,q,t),t))
    }
    path.push(q)
  }
  const [x,z]=corners[corners.length-1]
  path.push([x,z])
  return path
}

// The flightline has three real receiving docks on its southern faces.
// Run the cross-dock down the slot between R2 and R3, clear of P5/6.
// The maintenance branches to the north and east meet the apron spurs
// tangentially, well outside the sheltered loading alleys.
function range({way,gate,hub,terrace}:Connections){
  way(gate(0),[-1448,-91],[-1368,-44],[-1368,67,0],[-1302,54],hub(2))
  way(terrace(0),[-1632,67,0],[-1368,67])
  way(gate(1),[-1368,-688],[-1368,-478,0],hub(1))
  way(gate(2),[-1551,-889],[-1438,-965],hub(0))

  way(gate(4),[-2277,-709],[-2277,-572,0],[-2149,-572,0],[-2098,-572,0],terrace(2))
  way(gate(5),[-2423,-207],[-2363,-263],[-2277,-263,0],[-2277,-572])
  way([-2277,-263],[-2193,-263],[-2149,-331],[-2149,-572])
  way(gate(3),[-1956,-92],[-1956,-140,0],terrace(1))
  way([-1956,-140],[-1773,-140,0],[-1773,67],[-1632,67])
  way([-2098,-572],[-1773,-572],[-1773,-140])
  way(gate(6),[-1367,748,0],[-1367,894,0],hub(4))
  way(gate(7),[-1516,902],[-1454,902,0],[-1367,894])
  way(gate(8),[-1454,902])
  way([-1367,748],[-1367,612,0],[-1302,601],hub(3))

  way(gate(9),[-695,1301,0],[-531,1301,0],hub(15))
  way(gate(10),[-695,1301])
  way(gate(11),[-534,1451],[-531,1301])
  way(gate(12),[374,1310],[374,1171],[773,1171,0],hub(16))
  way(gate(13),[1160,1226],[1334,1226,0],hub(17))
  way(gate(14),[1334,1265,0],[1334,1226])
  way(gate(15),[1861,423,0],[1861,329],hub(8))
  way(gate(16),[1754,213],[1754,61],hub(7))
  way(gate(17),[2152,423],[1861,423])
  way(gate(18),[1744,-629,0],[1744,-702,0],hub(5))
  way([1744,-629],[1744,-417],hub(6))
  way(gate(19),[2029,-967,0],[2029,-769],[1744,-769],[1744,-702])
  way(gate(20),[2029,-1115],[2029,-967])
  way(gate(21),[1237,-1290,0],[1237,-1206,0],hub(13))
  way(gate(22),[957,-1206],[1237,-1206])
  way(gate(23),[735,-1206],[518,-1206],hub(12))
  way(gate(24),[-640,-1192,0],[-457,-1192],hub(11))
  way([-640,-1192],[-821,-1192,0],hub(10))
  way(gate(25),[-980,-1301,0],[-821,-1301],[-821,-1192])
  way(gate(26),[-1209,-1301],[-980,-1301])
}

// Frost's express loop occupies the apron boundary. Stay on its outside,
// with shallow orthogonal links to the station exits. The west liquid
// plant has a paired haul road and a separate northern return.
function frost({way,gate,hub,dock,launch}:Connections){
  way(gate(0),[-2291,-755,0],[-2167,-755,0],[-2167,-996,0],hub(0))
  way(gate(1),[-2213,-1326],[-2167,-1212],[-2167,-996])
  way(gate(2),[-2385,67],[-2190,67],[-2190,-119,0],hub(1))
  way(gate(3),[-2514,-884],[-2514,-755,0],[-2291,-755])
  way(gate(4),[-3035,-755],[-2514,-755])
  way(gate(5),[-2692,-91],[-2604,-182],[-2190,-182,0],[-2190,-119])
  launch([-2190,-465,0],[-2190,-182])
  way([-2190,-465],[-2167,-671],[-2167,-755])
  way(gate(6),[-2279,508],[-2156,508],[-2156,608],hub(2))
  way(gate(7),[-2283,1003],[-2283,1141,0],hub(3))
  way(gate(8),[-2283,1297],[-2283,1141])

  way(gate(9),[-1227,1842,0],[-1241,1817],hub(12))
  way(gate(10),[-939,1842,0],[-1227,1842])
  way(gate(11),[-806,1842],[-939,1842])
  way(gate(12),[824,2012,0],[773,2012],[773,1834],[1156,1834,0],hub(14))
  way(gate(13),[1256,1834],[1156,1834])
  way(gate(14),[829,2321],[829,2152,0],[824,2012])
  way(dock(2,'E'),[829,2152])

  way(gate(15),[2346,1430],[2163,1430],[2163,1157],hub(11))
  way(gate(16),[2378,712,0],[2185,712],[2161,764],hub(10))
  way(gate(17),[2708,560],[2577,560],[2517,712],[2378,712])
  way(gate(18),[2350,-297],[2195,-297],[2165,-367],hub(9))
  way(gate(19),[2311,-774],[2311,-951,0],hub(8))
  way(gate(20),[2311,-951])

  way(gate(21),[1121,-1802,0],[417,-1802,0],hub(6))
  way(gate(22),[1758,-1818],[1537,-1818,0],hub(7))
  way(gate(23),[1624,-2295],[1624,-2004],[1537,-1921],[1537,-1818])
  way(dock(0,'S'),[815.43,-1911,0],[417,-1911],[417,-1802])
  way(dock(1,'E'),[1334,-2321],[1334,-2148],[997,-2101],[970,-1911],[815.43,-1911])
  way(gate(24),[-563,-1848],[-890,-1848,0],[-1173,-1848,0],hub(4))
  way(gate(25),[-890,-1848])
  way(gate(26),[-1150,-2133],[-1173,-2040],[-1173,-1848])
}

// Copper ties the southern assembly works to the western hoist road.
// The narrow relief between the observation bunker and the climbing
// conveyor is kept clear. Tankers enter the western fork of the stand.
function copper({way,gate,hub,dock,launch}:Connections){
  way(gate(0),[-1668,-1137],[-1668,-956,0],[-1668,-805,0],hub(0))
  way(gate(1),[-2126,-956],[-1668,-956])
  way(gate(2),[-1740,-813],[-1668,-805])
  way(gate(3),[-1670,-176,0],[-1670,-232],hub(1))
  way(gate(4),[-2268,51])
  way(gate(5),[-2268,51,0],[-2166,51],[-2072,-45],[-1670,-45],[-1670,-176])
  way(gate(6),[-1686,955,0],[-1686,1165,0],hub(3))
  way(gate(7),[-2191,710],[-1686,710],[-1686,955])
  way(gate(8),[-1748,1225],[-1686,1165])

  way(gate(9),[-1520,1587,0],[-1294,1587,0],[-1197,1587,0],hub(12))
  way(gate(10),[-1841,1689],[-1662,1587],[-1520,1587])
  way(gate(11),[-932,1587,0],[-1136,1587,0],[-1197,1587])
  way([-932,1587],[-736,1587,0],[-380,1587],hub(13))
  way(dock(0,'N'),[-736,1587])
  way(dock(1,'N'),[-1136,1587])
  way(dock(2,'N'),[-1548,1929],[-1294,1867],[-1294,1587])
  way(gate(12),[454,1596,0],[384,1596],hub(14))
  way(gate(13),[753,1596,0],[454,1596])
  way(gate(14),[1076,1634],[1052,1596,0],hub(15))
  way([753,1596],[1052,1596])
  way(gate(15),[1309,1856,0],[1309,1694],[1151,1596],[1052,1596])
  way(gate(16),[1531,1856],[1309,1856])

  way(gate(17),[1708,1162],[1669,1124],hub(7))
  way(gate(18),[1698,185],[1698,504],hub(6))
  way(gate(19),[1812,-108],[1812,-295,0],hub(5))
  way(gate(20),[1682,-879],[1682,-965,0],hub(4))
  way(gate(21),[1682,-1074],[1682,-965])
  launch([1812,-604],[1812,-295])
  way(gate(22),[2492,-924],[2492,-265])
  way(gate(23),[2607,-265,0],[2492,-265,0],[2181,-265],[2128,-295],[1812,-295])

  way(gate(24),[-744,-1601,0],[-951,-1601,0],hub(8))
  way(gate(25),[-452,-1601,0],[-744,-1601])
  way([-452,-1601],[-296,-1601],hub(9))
  way(gate(26),[732,-1606,0],[362,-1606],hub(10))
  way(gate(27),[951,-1606,0],[732,-1606])
  way([951,-1606],[1034,-1606],hub(11))
}

export function pavement(data:Pick<LandData,'theme'>){
  const theme:PortTheme=portTheme(data.theme)
  const gates=pierGates(theme), county=entrances(theme)
  const {terraces,bays,carrier}=field(theme)
  const lanes:Lane[]=[]
  const way:Line=(first,...rest)=>lanes.push({path:sweep([first,...rest]),half:5.8,entryHalf:5.8})
  const build=theme==='alpine'?range:theme==='ice'?frost:copper
  build({
    way,
    gate:i=>[gates[i].x,gates[i].z],
    hub:i=>[county[i][0],county[i][1]],
    terrace:i=>[terraces[i][0],terraces[i][1]+terraces[i][3]],
    dock(i,side){
      const [x,z]=bays[i]
      return side==='N'?[x,z-103]:side==='E'?[x+108,z]:[x-22.57,z+103]
    },
    launch(...path){
      if(!carrier)return
      const [x,z,r]=carrier
      lanes.push({path:sweep([[x+(theme==='ice'?r:-r),z],...path]),half:8.1,entryHalf:15.87})
    },
  })
  return {lanes,theme,gates}
}

// Render and scatter use the same surveyed formation as the regional
// roads. Keep this local network out of the through-traffic dispatcher.
export function serviceLanes(data:LandData){
  if(!data.port||!data.districts?.some(d=>d.openGround))return []
  const {lanes,gates,theme}=pavement(data)
  const piers=new Set(gates.map(({x,z})=>[x,z].join()))
  const landings=new Set(field(theme).terraces.map(([x,z,,d])=>[x,z+d].join()))
  const degree=new Map<string,number>()
  for(const {path} of lanes)for(let i=1;i<path.length;i++){
    for(const p of [path[i-1],path[i]])degree.set(p.join(),(degree.get(p.join())??0)+1)
  }
  const fork=(p:Point)=>Number(degree.get(p.join())!>2)
  return lanes.flatMap(({path,half,entryHalf})=>{
    let offset=0
    return path.slice(1).map((b,i)=>{
      const a=path[i],length=distance(a,b)
      const width=(at:number)=>half+(entryHalf-half)*Math.max(0,1-at/96)
      // The final texture channel distinguishes a local lane and flags
      // the ends where yield lines interrupt the continuous edge paint.
      // The two low bits identify intersections. Higher bits distinguish
      // a pierced headhouse kerb from a landing dock or a carrier throat.
      // The county end gets its own flag, even on a single-span lane.
      const threshold=i===0&&degree.get(a.join())===1 ? (piers.has(a.join())?doors.gate:entryHalf>half?doors.carrier:doors.dock) : 0
      const depot=i===path.length-2&&degree.get(b.join())===1?(landings.has(b.join())?32:county):0
      const service=1+fork(a)+2*fork(b)+threshold+depot
      const road={a,b,half:width(offset),endHalf:width(offset+length),offset,service,deck:[180,180] as [number,number]}
      offset+=length
      return road
    })
  })
}
