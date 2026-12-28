import { address as house, building, capitalBoxes, dimensions, type Capital } from '../../urban/chart.ts'
import { validGate, type Gate } from '../../urban/admiralty/survey.ts'
import airfields from '../../berths/airfields.json' with {type:'json'}
import aprons from '../../port/layout.json' with {type:'json'}
import { plazaPlan } from '../projectors/survey.ts'
import { retired } from '../projectors/plan.ts'
import { localPads } from '../harbours/localair/locations.ts'
import { executiveDeck, executivePad } from '../transfers/executiveSurvey.ts'
import type { Position } from './interchanges'

/** One outbound charter, from the office deck to local arrivals.
 * Positions are ground contacts [east, metres ASL, south]. Headings
 * are radians from chart +Z toward +X. Times are cumulative seconds.
 * Repeated points mean a hover and yaw, never an instantaneous bank.
 * This is a static survey, not traffic separation or landing authority. */
export type RoofTaxi = {
  address:number, ward:number, family:number, tower:string, pad:string
  from:Position, to:Position, heading:number, arrivalHeading:number
  path:Position[], times:number[], seconds:number, metres:number, cruise:number
}

type Spot={at:Position, heading:number, closed:boolean}
type Roof=Spot & {ward:number, family:number, tower:string, origin:Position}
type Stop=Spot & {id:string}
type Point=[x:number,z:number]
type Fence=[west:number,east:number,north:number,south:number]
type Survey={roofs:Map<number,Roof>, pads:Stop[], fences:Fence[], high:Float64Array}
const themes=['alpine','badlands','ice'] as const
const cache=new WeakMap<Capital,Survey>()

// Four cells per 512 m terrain square. Cover the continuous swept strip
// by expanding hazards, then walking every cell a flight chord touches.
// There is no clamping of an out-of-survey origin to the last contour.
const size=164, pitch=256, edge=size*pitch/2
const cell=(x:number)=>Math.floor((x+edge)/pitch)
const envelope=16 // turning circle for a 22.6 m tender with 16.25 m span
const covered=(x:number,z:number)=>Math.max(Math.abs(x),Math.abs(z))+envelope<edge
const bearing=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
const local=(g:Gate,u:number,y:number,v:number):Position=>
  [g[0]+g[4]*u+g[5]*v,g[2]+y,g[1]-g[5]*u+g[4]*v]

// Exclude the full-height ascent corridors, regardless of the static
// mast's height. Allow another 520 m beyond the surveyed launch works.
// The second reservation at Copper and Frost is the forward hardstand.
function exclusion(g:Gate){
  const fences:Fence[]=[[-410,410,-1820,1820]]
  const keep=(x:number,z:number,u:number,v:number)=>fences.push([x-u,x+u,z-v,z+v])
  const carrier=airfields[themes[g[6]]].carrier
  if(carrier){
    const [x,z,r]=carrier
    keep(x,z,r+520,r+520)
    const [a,,b]=g[6]===1?local(g,544,0,-300):local(g,309,0,-115.5)
    keep(a,b,700,g[6]===1?700:916)
  } else {
    // These are the same two heavy stacks as districts.launch.
    for(const [x,z,u,v] of aprons.slice(62,64))keep(x,z,u+520,v+520)
  }
  // Keep the U1/U2 approaches and command island out of the corridor.
  keep(g[0],g[1],760,654)
  return fences
}

function prepare(city:Capital,gate:Gate,contours:number[]):Survey {
  const fences=exclusion(gate),pads:Stop[]=[],roofs=new Map<number,Roof>()
  const columns=new Map<number,(Roof|Stop)[]>()
  const high=new Float64Array(size*size).fill(-Infinity)
  function reserve(spot:Roof|Stop){
    const [x,,z]=spot.at
    const k=cell(x)+size*cell(z)
    const others=columns.get(k)
    if(others)others.push(spot)
    else columns.set(k,[spot])
  }
  for(const pad of localPads(themes[gate[6]])){
    const at=local(gate,pad.x,pad.y,pad.z)
    if(pad.occupied||pad.radius<envelope){
      fences.push([at[0]-72,at[0]+72,at[2]-72,at[2]+72])
      continue
    }
    const p={id:pad.id,at,heading:bearing(Math.atan2(gate[5],gate[4])+pad.heading),closed:false}
    pads.push(p)
    reserve(p)
  }
  const plan=plazaPlan(city)
  for(const [ward,w] of city.wards.entries()){
    const plaza=plan.at.get(w)
    for(let j=w[8];j<w[8]+w[9];j++){
      const family=j<city.houses.length?city.houses[j][5]:city.frontage![j-city.houses.length]>>>21
      const deck=executivePad(family)
      if(!deck||retired(plaza,j))continue
      const row=house(city,j),signed=dimensions(family,0)
      if(!signed||row[6]!==0||signed.some((v,i)=>row[2+i]!==v))continue
      if(!Number.isInteger(row[7])||row[7]<0||row[7]>3)continue
      const [x,z,u,v,y,h,c,s]=building(w,row)
      const [left,right,back,front]=deck.footprint
      if(left< -u||right>u||back< -v||front>v||deck.roof+executiveDeck.headroom>h)continue
      const [a,b,t]=deck.centre
      const at:Position=[x+c*a+s*t,y+b,z-s*a+c*t]
      if(!at.every(Number.isFinite)||!covered(at[0],at[2]))continue
      // Executive inserts on the four signed crowns all face local +X.
      const q:Roof={at,origin:[x,y,z],ward,family,tower:deck.tower,heading:Math.atan2(c,-s),closed:false}
      reserve(q)
      roofs.set(j,q)
    }
  }

  // Store the maximum height only. Check the sparse takeoff/arrival
  // columns against the actual oriented boxes before discarding them.
  function cover(x:number,z:number,u:number,v:number,top:number,c=1,s=0,base?:number,family?:number){
    const a=Math.abs(c)*u+Math.abs(s)*v+envelope
    const b=Math.abs(s)*u+Math.abs(c)*v+envelope
    const west=Math.max(0,cell(x-a)),east=Math.min(size-1,cell(x+a))
    const north=Math.max(0,cell(z-b)),south=Math.min(size-1,cell(z+b))
    for(let j=north;j<=south;j++)for(let i=west;i<=east;i++){
      const k=i+size*j
      high[k]=Math.max(high[k],top)
      if(base===undefined)continue
      const list=columns.get(k)
      if(!list)continue
      for(const q of list){
        const dx=q.at[0]-x,dz=q.at[2]-z
        if(top<=q.at[1]+('id' in q?.161:executiveDeck.inlay+.001))continue
        if(Math.abs(dx*c-dz*s)>u+envelope||Math.abs(dx*s+dz*c)>v+envelope)continue
        // Only this exact tower is allowed in its own climb column.
        // The full insert, lamp and socket clearances are proofed on
        // the real crown at the fixed heading before any in-air yaw.
        if('origin' in q&&q.family===family&&q.origin[0]===x&&q.origin[1]===base&&q.origin[2]===z)continue
        q.closed=true
      }
    }
  }
  // Street cuts and the surveyed harbour seat supersede raw rock in
  // the vertical shafts. Elsewhere carry even the high corner of a
  // contour cell, with extra relief over steep slopes.
  for(let j=0;j<82;j++)for(let i=0;i<82;i++){
    const k=i+j*83,a=contours[k],b=contours[k+1],c=contours[k+83],d=contours[k+84]
    const top=Math.max(a,b,c,d)
    cover(i*512+256-edge,j*512+256-edge,256,256,top+38+Math.min(150,(top-Math.min(a,b,c,d))*.26))
  }
  for(const {box} of capitalBoxes(city)){
    const [x,z,u,v,y,h,c,s]=box
    cover(x,z,u,v,y+h,c,s,y,box[8])
  }
  // Projected imagery is not a solid in the collision chart. Keep the
  // entire illuminated volume clear just as for the actual lens.
  for(const p of plan.sites)cover(p.x,p.z,p.width/2,p.width/2,p.y+p.height,p.c,p.s,p.y)
  return {roofs,pads,fences,high}
}

/** Exact segment/closed rectangle test. A tangency is not a clearance. */
function cuts([x,z]:Point,[a,b]:Point,[l,r,n,s]:Fence){
  let low=0,high=1
  if(x===a){if(x<l||x>r)return false}
  else {
    low=Math.max(low,((x<a?l:r)-x)/(a-x))
    high=Math.min(high,((x<a?r:l)-x)/(a-x))
  }
  if(z===b){if(z<n||z>s)return false}
  else {
    low=Math.max(low,((z<b?n:s)-z)/(b-z))
    high=Math.min(high,((z<b?s:n)-z)/(b-z))
  }
  return low<=high
}

// Direct flight when possible. Otherwise find the shortest visible
// chain around the reserved zones with a small bias against extra stops.
function corridor(a:Point,b:Point,fences:Fence[]):Point[]|undefined {
  const clear=(u:Point,v:Point)=>!fences.some(f=>cuts(u,v,f))
  if(!clear(a,a)||!clear(b,b))return
  if(clear(a,b))return [a,b]
  const nodes:Point[]=[a,b]
  for(const [l,r,n,s] of fences)for(const x of [l-36,r+36])for(const z of [n-36,s+36]){
    if(clear([x,z],[x,z]))nodes.push([x,z])
  }
  const costs=nodes.map(()=>Infinity),prev=nodes.map(()=>-1),seen=nodes.map(()=>false)
  costs[0]=0
  for(;;){
    let at=-1
    for(let i=0;i<nodes.length;i++)if(!seen[i]&&costs[i]<(at<0?Infinity:costs[at]))at=i
    if(at<0)return
    if(at===1){
      const path:Point[]=[]
      for(let i=at;i>=0;i=prev[i])path.push(nodes[i])
      return path.reverse()
    }
    seen[at]=true
    const p=nodes[at]
    for(let i=1;i<nodes.length;i++){
      if(seen[i])continue
      const q=nodes[i]
      const d=costs[at]+Math.hypot(q[0]-p[0],q[1]-p[1])+180
      if(d<costs[i]&&clear(p,q)){costs[i]=d;prev[i]=at}
    }
  }
}

// Clip each chord to every crossed column. A chord along a grid line
// has already picked up hazards from both sides via the swept margin.
function summit(high:Float64Array,a:Point,b:Point) {
  if(a[0]>b[0])return summit(high,b,a)
  const dx=b[0]-a[0],dz=b[1]-a[1]
  let peak=-Infinity
  for(let i=cell(a[0]);i<=cell(b[0]);i++){
    const l=i*pitch-edge-a[0]
    const p=cell(a[1]+(dx?Math.max(0,l/dx)*dz:0))
    const q=cell(a[1]+(dx?Math.min(1,(l+pitch)/dx)*dz:dz))
    for(let j=Math.min(p,q);j<=Math.max(p,q);j++)peak=Math.max(peak,high[i+j*size])
  }
  return peak
}

// Rest to rest. Short sectors have a triangular speed profile. The
// tender brakes into a hover at each bearing change before slewing.
function travel(d:number,speed:number,acceleration:number) {
  const v=Math.min(speed,Math.sqrt(acceleration*d))
  return d>0?d/v+v/acceleration:0
}
function trip(index:number,start:Roof,end:Stop,survey:Survey):RoofTaxi|undefined {
  const from:Position=[...start.at],to:Position=[...end.at]
  const route=corridor([from[0],from[2]],[to[0],to[2]],survey.fences)
  if(!route)return
  let highest=Math.max(from[1],to[1])
  for(let i=1;i<route.length;i++)highest=Math.max(highest,summit(survey.high,route[i-1],route[i]))
  if(!Number.isFinite(highest))return
  const cruise=Math.ceil((highest+120)/30)*30
  const path:Position[]=[from],times=[0]
  let metres=0,seconds=0,heading=start.heading
  function go(p:Position,t:number){
    const q=path[path.length-1]
    metres+=Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2])
    seconds+=t
    times.push(seconds)
    path.push(p)
  }
  function turn(angle:number){
    const yaw=Math.abs(bearing(angle-heading))
    if(yaw>.001)go([...path[path.length-1]],1.7+yaw/.56)
    heading=angle
  }
  go([from[0],from[1]+18,from[2]],travel(18,4,1.6))
  go([from[0],cruise,from[2]],travel(cruise-from[1]-18,20,2.4))
  for(let i=1;i<route.length;i++){
    const [x,z]=route[i],dx=x-route[i-1][0],dz=z-route[i-1][1]
    if(!dx&&!dz)return
    turn(Math.atan2(dx,dz))
    go([x,cruise,z],travel(Math.hypot(dx,dz),86,3.5))
  }
  turn(end.heading)
  go([to[0],to[1]+18,to[2]],travel(cruise-to[1]-18,14,2))
  go(to,travel(18,2.8,1.4))
  return {address:index,ward:start.ward,family:start.family,tower:start.tower,pad:end.id,
    from,to,heading:start.heading,arrivalHeading:end.heading,path,times,seconds,metres,cruise}
}

/** Optional corporate transfer for an immutable Capital snapshot. The
 * first eligible enquiry indexes its obstruction survey once. No mesh
 * generation, scene state or player traffic is involved. Off-chart
 * addresses and old surveys without terrain have no flight offer. */
export function roofTaxi(city:Capital,address:number):RoofTaxi|undefined {
  if(!Number.isSafeInteger(address)||address<0||address>=city.houses.length+(city.frontage?.length??0))return
  const family=address<city.houses.length?city.houses[address][5]:city.frontage![address-city.houses.length]>>>21
  if(!executivePad(family))return
  let survey=cache.get(city)
  if(!survey){
    const {gate,contours}=city
    if(!gate||!validGate(gate)||contours?.length!==83*83||!contours.every(Number.isFinite))return
    survey=prepare(city,gate,contours)
    cache.set(city,survey)
  }
  const start=survey.roofs.get(address)
  if(!start||start.closed)return
  let best:RoofTaxi|undefined
  for(const end of survey.pads){
    if(end.closed)continue
    const opt=trip(address,start,end,survey)
    if(opt&&(!best||opt.seconds<best.seconds))best=opt
  }
  return best
}
