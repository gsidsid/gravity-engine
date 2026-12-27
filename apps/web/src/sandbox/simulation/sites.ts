import {validGate} from '../urban/admiralty/survey.ts'
import { section } from '../urban/galleries/section.ts'
import {address,capitalBoxes,hallBoxes,dimensions,fitsFrontage,validBasin,type Capital,type Hall,type Range,type Ward} from '../urban/chart.ts'
import {isCable} from '../urban/viaducts/cableway.ts'
import stands from '../headhouses/urban/survey.json' with { type: 'json' }
import stock from '../urban/stock.json' with { type: 'json' }
import type { Theme } from './worlds.ts'
import { indexPerimeter, verge, type Perimeter } from './perimeter.ts'

// Tangent chart in metres. The fifth value is clearance above the shared
// slab. Stored building heights never include the district's MSL datum.
export type Envelope = [east: number, south: number, halfX: number, halfZ: number, roof: number]
export type District = {
  x: number
  z: number
  halfX: number
  halfZ: number
  base: number
  kind: 'cargo' | 'habitat' | 'plant' | 'array' | 'power' | 'yards'
  seed: number
  /** Isolated field installations receive cargo by air. */
  outpost?: true
  /** A group of joined halls follows a surveyed court. Envelopes for
   * the upper passages are separate because they don't take a building. */
  openGround?: true
  hub?: [east: number, south: number]
  /** Clear radius and off-pad delivery stop at a local air taxi stand. */
  pad?: number
  stop?: [number, number]
  core?: number
  uses?: District['kind'][]
  bridge?: [from: number, to: number, roof: number, halfWidth: number][]
  spans?: Envelope[]
  blocks: Envelope[]
}
export type Terrace = [
  east: number,
  south: number,
  halfX: number,
  halfZ: number,
  bevel: number,
  rise: number,
  radius: number,
]
type Equipment = [
  east: number,
  south: number,
  u: number,
  v: number,
  deck: number,
  height: number,
  cos: number,
  sin: number,
]
/** Local +X points along [cos,-sin] in the horizontal chart. Heights of
 * the following town records use ASL metres, independent of the port slab. */
export type StationBox = [
  east: number,
  south: number,
  halfX: number,
  halfZ: number,
  base: number,
  rise: number,
  cos: number,
  sin: number,
]
export type UrbanLot = [
  ...StationBox,
  family: number,
  variant: number,
  embed: number,
  setback: number,
  street: number,
  grade: number,
]
export type UrbanCourt = [
  east: number,
  south: number,
  cos: number,
  sin: number,
  level: number,
  embed: number,
  grade: number,
]
export type UrbanLanding = [
  east: number,
  south: number,
  deck: number,
  cos: number,
  sin: number,
  street: number,
]
export type UrbanOverlook = [
  east: number,
  south: number,
  deck: number,
  cos: number,
  sin: number,
  embed: number,
  street: number,
  grade:number,
]
/** A straight piece of road that leads to the port. `offset` is 0 at the end of
 * the whole road, `deck` the height of the road at `a` and `b`. */
export type Road = {
  a: [number, number]
  b: [number, number]
  half: number
  endHalf: number
  offset: number
  deck: [number, number]
}
export type SitePlan = {
  version: 2
  theme?: Theme
  halls?: Hall[]
  capital?: Capital
  urban?: UrbanLot[]
  stationLots?: UrbanLot[]
  stationBoxes?: StationBox[]
  /** [rear parcel, street-facing parent] indices into urban, never stationLots. */
  terraces_out?: [number, number][]
  courts?: UrbanCourt[]
  landings?: UrbanLanding[]
  overlooks?: UrbanOverlook[]
  base: number
  central: Envelope[]
  districts: District[]
  roads: Road[]
  services?: Equipment[]
  terraces?: Terrace[]
  pads?: [number, number, number][]
}
function records(rows: number[][] | undefined, width: number, limit: number, rotation?: number) {
  if (rows === undefined) return true
  if (!Array.isArray(rows) || rows.length > limit) return false
  for (const row of rows) {
    if (!Array.isArray(row) || row.length !== width) return false
    for(let i=0;i<width;i++)if(!Number.isFinite(row[i]))return false
    if (
      rotation !== undefined &&
      (Math.abs(row[0]) > 1e6 ||
        Math.abs(row[1]) > 1e6 ||
        Math.abs(row[rotation] ** 2 + row[rotation + 1] ** 2 - 1) > 1e-5)
    )
      return false
  }
  return true
}
function validBox(row: StationBox | UrbanLot) {
  return row[2] > 0 && row[3] > 0 && row[5] > 0 && row[2] <= 256 && row[3] <= 256
}
function validLot(row: UrbanLot) {
  return (
    validBox(row) &&
    Number.isInteger(row[8]) &&
    Number.isInteger(row[9]) &&
    stock[row[8]]?.heights[row[9]] !== undefined &&
    row[10] >= 0 &&
    row[11] >= 0 &&
    row[11] <= 128
  )
}
function validCapital(q:Capital){
  if(!q || !Array.isArray(q.basins)||!records(q.basins,10,12,4)||!q.basins.every(validBasin)||!Array.isArray(q.wards)||!Array.isArray(q.houses)||!Array.isArray(q.walks)||!Array.isArray(q.quays)||
   !records(q.wards,12,75000,6)||!records(q.houses,8,250000)||!records(q.walks,8,150000)||!records(q.quays,9,100,4))return false
  if(!records(q.bearings,3,48000)||!records(q.vaults,4,48000)||!records(q.plinths,4,48000))return false
  if(q.gate!==undefined&&!validGate(q.gate))return false
  if(q.motorways!==undefined){
    if(!Array.isArray(q.motorways)||q.motorways.length>2048)return false
    let total=0
    for(const line of q.motorways){
      if(!line||!records(line,5,1024)||line.length<2||(total+=line.length)>65536)return false
      for(let i=0;i<line.length;i++){
        const [x,y,z,owner,role]=line[i]
        if(!Number.isInteger(role)||role<0||role>3||!Number.isInteger(owner)||owner<0||
          owner>q.wards.length||(!owner&&(role||!i))||Math.max(Math.abs(x),Math.abs(z))>1e6)return false
        if(i&&(Math.hypot(line[i-1][0]-x,line[i-1][2]-z)<.001||y!==line[0][1]))return false
      }
    }
  }
  if(!records(q.galleries,2,131072))return false
  for(const [i,j] of q.galleries??[]){
    const a=q.wards[i],b=q.wards[j]
    if(!a||!b||!Number.isInteger(i)||!Number.isInteger(j)||a[10]<4||b[10]<4||
       (a[11]&1)||(b[11]&1)||!section(a,b))return false
  }
  const occupied=new Map<number,number>()
  for(const row of q.vaults??[]){
    const [bearing,n,style,turn]=row
    const pier=q.bearings?.[bearing]
    if(!pier||occupied.has(bearing)||!row.every(Number.isInteger)||n<1||n>4||style<0||style>3||turn<0||turn>3)return false
    const [owner,x,z]=pier,w=q.wards[owner]
    if(!w||Math.abs(x)+(turn%2?29:42)>w[2]||Math.abs(z)+(turn%2?42:29)>w[3]||n*64+36.55>w[5])return false
    occupied.set(bearing,turn)
  }
  const feet=new Set<number>()
  for(const row of q.plinths??[]){
    const [bearing,style,turn,length]=row
    const pier=q.bearings?.[bearing]
    if(!pier||feet.has(bearing)||!row.every(Number.isInteger)||style<0||style>2||turn<0||turn>3||length<5500||length>91200)return false
    const [owner,x,z]=pier,w=q.wards[owner]
    if(!w||Math.abs(x)+(turn%2?23:31)>w[2]||Math.abs(z)+(turn%2?31:23)>w[3]||(occupied.get(bearing)??turn)!==turn)return false
    feet.add(bearing)
  }
  for(const [owner,x,z] of q.bearings??[]){
    const site=q.wards[owner]
    if(!site||site[10]<4||site[11]%2!==1||Math.abs(x)+16>site[2]||Math.abs(z)+16>site[3])return false
  }
  if(q.frontage!==undefined&&(!Array.isArray(q.frontage)||q.frontage.length>1_600_000))return false
  const total=q.houses.length+(q.frontage?.length??0)
  let next=0
  for(const [,,u,v,,d,,,first,count,use] of q.wards){
    if(first!==next||!Number.isInteger(count)||count<0||count>160||first+count>total||
       !Number.isInteger(use)||use<0||(use>7&&use!==12)||d<=(use>=4?32:12)||u<=0||v<=0||u>334||v>178)return false
    next+=count
    const end=Math.min(q.houses.length,next)
    for(let i=first;i<end;i++){
      const [x,z,w,l,h,family,variant,turn]=q.houses[i]
      const size=dimensions(family,variant)
      if(!size||size[0]!==w||size[1]!==l||size[2]!==h||!Number.isInteger(turn)||turn<0||turn>3||
         Math.abs(x)+(turn%2?l:w)>u||Math.abs(z)+(turn%2?w:l)>v)return false
    }
    for(let i=Math.max(first,end);i<next;i++)
      if(!fitsFrontage(q.frontage![i-q.houses.length],u,v))return false
  }
  return next===total &&
    q.walks.every(([x,y,z,bx,by,bz,w,mode])=>{
      const length=Math.hypot(x-bx,z-bz)
      if(mode===4)return isCable(length,Math.abs(y-by),w)
      if(mode===3){
        const rise=Math.abs(y-by)
        return w===4.55&&length>=10&&rise>=8&&(rise>280
          ?length<=52&&rise<=480
          :length<=148&&Math.hypot(length,rise)<=320.001)
      }
      return w>0&&w<=20&&[0,1,2].includes(mode)&&length>=4
    })&&
    q.quays.every(q=>q[3]>0&&[0,1,2].includes(q[6]))
}
export function decodeSite(data: string): SitePlan {
  const plan: SitePlan = JSON.parse(data)
  // Existing recordings predate the cross-street grade of lookout aprons.
  if(Array.isArray(plan?.overlooks))for(const row of plan.overlooks)
    if (Array.isArray(row)&&(row as number[]).length===7)row.push(0)
  if (
    !plan ||
    plan.version !== 2 ||
    (plan.capital!==undefined&&!validCapital(plan.capital))||
    !records(plan.halls,11,2048,4)||
    plan.halls?.some((row,i,all)=>{
      const [x,z,,,c,s,k,,,curb,j]=row
      if(!Number.isInteger(k)||k<0||k>3||curb<38||!Number.isInteger(j)||j< -1||j===i||j>=all.length)return true
      if(j===-1)return false
      const other=all[j]
      return Math.hypot(other[0]-52*other[4]-x-52*c,other[1]+52*other[5]-z+52*s)<10
    })||
    !records(plan.urban, 14, 16384, 6) ||
    !records(plan.stationLots, 14, 4096, 6) ||
    !records(plan.stationBoxes, 8, 16384, 6) ||
    !records(plan.courts, 7, 4096, 2) ||
    !records(plan.landings, 6, 1024, 3) ||
    !records(plan.overlooks, 8, 1024, 3) ||
    !records(plan.terraces_out, 2, 16384) ||
    plan.urban?.some((row) => !validLot(row)) ||
    plan.stationLots?.some((row) => !validLot(row)) ||
    plan.stationBoxes?.some((row) => !validBox(row)) ||
    plan.terraces_out?.some(
      ([child, parent]) =>
        !Number.isInteger(child) ||
        !Number.isInteger(parent) ||
        child < 0 ||
        child >= (plan.urban?.length ?? 0) ||
        parent < 0 ||
        parent >= child,
    ) ||
    !Number.isFinite(plan.base) ||
    !Array.isArray(plan.central) ||
    !records(plan.services, 8, 4096) ||
    !Array.isArray(plan.districts) ||
    plan.districts.length > 128 ||
    !Array.isArray(plan.roads)
  )
    throw Error('Unsupported settlement chart')
  return plan
}

function tender(d: District): Envelope | undefined {
  if (!d.hub || !d.pad || !d.stop || !d.openGround) return
  const [a, b] = d.hub,
    [x, z] = d.stop
  const r = d.pad,
    s = (x - a) / (r + 20),
    c = (z - b) / (r + 20)
  const across = Math.abs(s) > 0.5
  return [
    a + c * 5.71 + s * (r + 1.648),
    b - s * 5.71 + c * (r + 1.648),
    across ? 0.98 : 1.98,
    across ? 1.98 : 0.98,
    1.772,
  ]
}

function* districts(plan: SitePlan) {
  for (const block of plan.central) yield { base: plan.base, block }
  for (const d of plan.districts) {
    const cart = tender(d)
    if (cart) yield { base: d.base - 3, block: cart }
    const foundation: Envelope = [d.x, d.z, d.halfX, d.halfZ, 1]
    if (!d.openGround) yield { base: d.base, block: foundation }
    for (const block of d.spans ?? []) yield { base: d.base, block }
    for (const block of d.blocks) yield { base: d.base, block }
  }
}

// The worker publishes the small set of surveyed positions for each roadside
// installation. Expand repeated hardware from the same plan as boroughs.rs.
type Obstruction = { box: StationBox | UrbanLot; polygon?: number[][]; ward?:Ward }
export function* urbanStructures(plan: SitePlan, perimeter=false,range?:Range,grouped=false): Generator<Obstruction> {
  if(plan.halls) yield* hallBoxes(plan.halls)
  if(plan.capital) yield* capitalBoxes(plan.capital,perimeter,range,grouped)
  for (const box of plan.urban ?? []) yield { box }
  for (const box of plan.stationLots ?? []) yield { box }
  for (const box of plan.stationBoxes ?? []) yield { box }
  for (const [x, z, c, s, y, embed] of plan.courts ?? []) {
    yield { box: [x, z, 23, 20, y - embed, embed + 0.22, c, s] }
    for (const side of [-1,1]) {
      const dx = 18.5 * side
      yield {box:[x+dx*c-5*s,z-dx*s-5*c,4.5,7,y,side>0?4.1:2.22,c,s]}
    }
  }
  for (const [x, z, y, c, s, embed] of plan.overlooks ?? []) {
    yield { box: [x, z, 16, 22, y - embed, embed + 1.32, c, s] }
    yield { box: [x + 9 * s, z + 9 * c, 9, 4, y, 5.5, c, s] }
  }
  const model = stands[plan.theme === 'ice' || plan.theme === 'badlands' ? plan.theme : 'alpine']
  for (const [x, z, y, c, s, street] of plan.landings ?? []) {
    // A deck projects to an octagon. Its clipped corners remain flyable.
    yield { box: [x, z, 63, 63, y + stands.base, -stands.base, c, s], polygon: model.deck }
    for (const [a, b, u, v, floor, roof] of [
      model.hall,
      model.tower,
      model.stairs,
      model.service,
      model.crew,
    ]) {
      yield { box: [x + a * c + b * s, z - a * s + b * c, u, v, y + floor, roof - floor, c, s] }
    }
    const start = model.deck[4][1],
      end = 125 - 20,
      mid = (start + end) / 2,
      base = Math.min(y, street)
    yield {
      box: [
        x + mid * s,
        z + mid * c,
        5,
        (end - start) / 2,
        base,
        Math.max(y, street) + 11 - base,
        c,
        s,
      ],
    }
  }
}

function* oriented(plan: SitePlan,range?:Range,grouped=false): Generator<Obstruction> {
  for (const [x, z, u, v, y, h, c, s] of plan.services ?? []) {
    yield { box: [x, z, u, v, plan.base + y, h, c, s] }
  }
  yield* urbanStructures(plan,false,range,grouped)
}

// Holograms and the once-per-site flight survey consume conservative
// envelopes. Point queries below test the actual orientation instead.
export function* structures(plan: SitePlan,range?:Range) {
  yield* districts(plan)
  for (const {
    box: [x, z, u, v, base, h, c, s],
  } of oriented(plan,range)) {
    const block: Envelope = [
      x,
      z,
      Math.abs(c) * u + Math.abs(s) * v,
      Math.abs(s) * u + Math.abs(c) * v,
      h,
    ]
    yield { base, block }
  }
}

type Shape = {
  x: number
  z: number
  u: number
  v: number
  c: number
  s: number
  top: number
  cut?: number
  ward?: Ward
  polygon?: number[][]
}
type Cells = Map<number, Shape[]>
const bin = (x: number) => Math.floor(x / 128)
const key = (i: number, j: number) => i + 65536 * j
function insert(cells: Cells, q: Shape, margin = 0, index = bin) {
  const u = Math.abs(q.c) * q.u + Math.abs(q.s) * q.v + margin
  const v = Math.abs(q.s) * q.u + Math.abs(q.c) * q.v + margin
  const left = index(q.x - u),
    right = index(q.x + u),
    start = index(q.z - v),
    end = index(q.z + v)
  // Covers the whole regional chart and bounds malformed legacy inputs.
  if (
    !Number.isFinite(left + right + start + end) ||
    right - left > 256 ||
    end - start > 256 ||
    Math.abs(left) > 32767 ||
    Math.abs(start) > 32767
  )
    return
  for (let j = start; j <= end; j++)
    for (let i = left; i <= right; i++) {
      const k = key(i, j)
      const row = cells.get(k)
      if (row) row.push(q)
      else cells.set(k, [q])
    }
}

const surveyed = new WeakMap<SitePlan, Cells>()
function obstacles(plan: SitePlan) {
  const cached = surveyed.get(plan)
  if (cached) return cached
  const cells: Cells = new Map()
  for (const {
    base,
    block: [x, z, u, v, h],
  } of districts(plan))
    insert(cells, { x, z, u, v, c: 1, s: 0, top: base + h })
  for (const [x, z, u, v, cut, h] of plan.terraces ?? [])
    insert(cells, { x, z, u, v, c: 1, s: 0, cut, top: plan.base + h })
  for (const {
    box: [x, z, u, v, y, h, c, s],
    polygon, ward,
  } of oriented(plan,undefined,true))
    insert(cells, { x, z, u, v, c, s, top: y + h, polygon, ward })
  surveyed.set(plan, cells)
  return cells
}

function contains(polygon: number[][], x: number, z: number) {
  let prev = polygon[polygon.length - 1]
  for (let i = 0; i < polygon.length; i++) {
    const p = polygon[i]
    if ((p[0] - prev[0]) * (z - prev[1]) - (p[1] - prev[1]) * (x - prev[0]) < -1e-8) return false
    prev = p
  }
  return true
}

export function obstacleAt(plan: SitePlan | undefined, east: number, south: number) {
  let top = -Infinity
  const near = plan && obstacles(plan).get(key(bin(east), bin(south)))
  if (!near) return top
  for (let i = 0; i < near.length; i++) {
    const p = near[i]
    if (!p.ward && p.top <= top) continue
    const dx = east - p.x,
      dz = south - p.z
    const u = dx * p.c - dz * p.s,
      v = dx * p.s + dz * p.c
    if (Math.abs(u) > p.u || Math.abs(v) > p.v) continue
    if (p.cut && Math.abs(u) + Math.abs(v) > p.u + p.v - p.cut) continue
    if (p.polygon && !contains(p.polygon, u, v)) continue
    top = Math.max(top,p.top)
    // A street and all its addresses share a transform. Only the street
    // containing this point needs its compact addresses expanded. Match
    // the signed deck level, including the civic buildings on raised stilts.
    if(p.ward&&plan?.capital){
      const [,,,,level,,,,first,count]=p.ward
      for(let j=first;j<first+count;j++){
        const [a,b,w,l,h,family,,turn]=address(plan.capital,j)
        if(Math.abs(u-a)>(turn%2?l:w)||Math.abs(v-b)>(turn%2?w:l))continue
        top=Math.max(top,level+h+(family>=9&&family<16?22:0))
      }
    }
  }
  return top
}

// Reuse one sampler per road network. Trees feather over at most 189 m,
// and the 17 m crown setback also clears stairs, verges and side alleys.
const margins=new WeakMap<SitePlan,(x:number,z:number)=>number>()
const perimeters=new WeakMap<SitePlan,Perimeter>()
export function supplyPerimeter(plan: SitePlan, data: Perimeter) {
  perimeters.set(plan,data)
}
export function urbanClearance(plan?: SitePlan) {
  if (!plan) return
  const known=margins.get(plan)
  if(known)return known
  const packed=perimeters.get(plan)
  if(packed) {
    const sample=indexPerimeter(packed)
    margins.set(plan,sample)
    return sample
  }
  const cells: Cells = new Map()
  for (const { box } of urbanStructures(plan,true)) {
    const [x, z, u, v, , , c, s] = box
    const half = box.length === 14 ? box[11] / 2 : 0
    // Positive local Z faces the road. Protect the entrance promenade too.
    insert(cells, { x: x + half * s, z: z + half * c, u, v: v + half, c, s, top: 0 }, 206, verge)
  }
  if (!cells.size) return
  const sample=(x: number, z: number) => {
    const near = cells.get(key(verge(x), verge(z)))
    if (!near) return Infinity
    let best = Infinity
    for (let i = 0; i < near.length; i++) {
      const q = near[i],
        dx = x - q.x,
        dz = z - q.z
      const u = Math.max(0, Math.abs(dx * q.c - dz * q.s) - q.u)
      const v = Math.max(0, Math.abs(dx * q.s + dz * q.c) - q.v)
      best = Math.min(best, u * u + v * v)
      if (!best) break
    }
    return Math.sqrt(best) - 17
  }
  margins.set(plan,sample)
  return sample
}
