import {RADIUS,type Felled,type Quat,type State,type Triple} from './schema.ts'
import {add,cross,dot,scale,spin,unit} from './frames.ts'
import {approaches,worldFor,type Place} from './worlds.ts'

// Ground is known on square charts, each around a station. The stations lie on
// a fixed grid over the whole planet, about 10 km apart, and a chart reaches
// 20.5 km, so a ship is always well inside of one. A flight begins on a chart of
// its own and changes to the grid when it leaves that.

/** Rows of stations between the equator and a pole, 10 km apart. */
const rows=1000
/** Metres from a station at which a ship looks for a closer one. The furthest
 * place from every station is 7.1 km away. A port keeps its own for longer. */
const reach=8000,harbour=18000
/** A chart ends 20.5 km from its station. */
const edge=19000
/** Above this height the ground is only read from afar. */
const lofty=40000

/** Up, east and north at a station, on a planet that has not turned yet. */
export function seatOf(place?:Place){
 const [lat,lon]=(place??[0,0]).map(v=>v*1e-6*Math.PI/180)
 const [s,c,z,r]=[Math.sin(lon),Math.cos(lon),Math.sin(lat),Math.cos(lat)]
 return {up:unit([r*c,r*s,z]),east:[-s,c,0] as Triple,north:unit([-z*c,-z*s,r])}
}
const turned=([x,y,z]:Triple,angle:number):Triple=>{
 const c=Math.cos(angle),s=Math.sin(angle)
 return [c*x-s*y,s*x+c*y,z]
}
/** Where a ship is on the chart of a station, in metres east and south. */
export function offsetOn(place:Place|undefined,{position_m,time_s}:Pick<State,'position_m'|'time_s'>):[number,number]{
 const {up,east,north}=seatOf(place),r=turned(position_m,-spin*time_s)
 const height=dot(r,up)
 return height>0?[dot(r,east)*RADIUS/height,-dot(r,north)*RADIUS/height]:[Infinity,Infinity]
}
/** Direction from the centre of the planet to a place on a chart, at time 0. */
export function directionOn(place:Place|undefined,east:number,south:number):Triple{
 const seat=seatOf(place)
 return unit(add(scale(seat.up,RADIUS),add(scale(seat.east,east),scale(seat.north,-south))))
}
/** A vector in axes east, up and south of a station. */
export function vectorOn(place:Place|undefined,[east,up,south]:Triple):Triple{
 const seat=seatOf(place)
 return add(scale(seat.up,up),add(scale(seat.east,east),scale(seat.north,-south)))
}
/** Turns an attitude at the first station into the same one at another. */
export function attitudeOn(place:Place|undefined,[x,y,z,w]:Quat):Quat{
 if(!place)return [x,y,z,w]
 const [lat,lon]=place.map(v=>v*1e-6*Math.PI/360)
 // Down in latitude about y, then around in longitude about z.
 const a:Quat=[0,-Math.sin(lat),0,Math.cos(lat)],b:Quat=[0,0,Math.sin(lon),Math.cos(lon)]
 const times=(p:Quat,q:Quat):Quat=>{
  const u:Triple=[p[0],p[1],p[2]],v:Triple=[q[0],q[1],q[2]]
  return [...add(add(scale(v,p[3]),scale(u,q[3])),cross(u,v)),p[3]*q[3]-dot(u,v)] as Quat
 }
 return times(times(b,a),[x,y,z,w])
}

const countOf=(row:number)=>Math.max(1,Math.round(4*rows*Math.cos(row*Math.PI/2/rows)))
/** The station of a row that is some part of a turn around the planet. */
function stationAt(row:number,turn:number):Place{
 if(turn<=-.5)turn+=1
 if(turn>.5)turn-=1
 return [Math.round(row*90e6/rows)||0,Math.round(turn*360e6)||0]
}
/** The closest station of the grid. */
export function nearestStation(direction:Triple):Place{
 const [x,y,z]=unit(direction)
 const row=Math.round(Math.asin(Math.max(-1,Math.min(1,z)))*2*rows/Math.PI),count=countOf(row)
 return stationAt(row,Math.round(Math.atan2(y,x)*count/(2*Math.PI))/count)
}

/** Whether two flights, or a flight and its ground, use the same chart. */
export const sameChart=(a?:Place,b?:Place)=>a===b||!!a&&!!b&&a[0]===b[0]&&a[1]===b[1]
/** Broken trees of one chart on another. Those beyond its horizon are left out. */
export function felledOn(from:Place|undefined,to:Place|undefined,list:readonly Felled[]):Felled[]{
 const across=(east:number,south:number)=>offsetOn(to,{position_m:directionOn(from,east,south),time_s:0})
 return list.map((f):Felled=>{
  const [x,z]=across(...f.at),[u,v]=across(f.at[0]+100*f.way[0],f.at[1]+100*f.way[1]),long=Math.hypot(u-x,v-z)
  return {...f,at:[x,z],way:[(u-x)/long,(v-z)/long]}
 }).filter(f=>f.way.every(Number.isFinite))
}
type Seated={mission:string,seed?:number,place?:Place}
/** The same flight on the chart that fits where the ship is now. The triangles
 * of two charts differ by a metre or so, so a ship close to the ground keeps
 * the ones that it stands on or is about to touch. */
export function reseat<S extends Seated>(setup:S,state:State,altitude_m:number,clearance_m=Infinity):S{
 if(!worldFor(setup))return setup
 const away=(place?:Place)=>Math.hypot(...offsetOn(place,state))
 const port=approaches[setup.mission as keyof typeof approaches].port
 const home=port?harbour:reach
 const near=away(setup.place)<(altitude_m>lofty?300000:setup.place?reach:home)
 // A port only stands on the chart that every flight to it begins on.
 const back=!!setup.place&&away()<home*.8
 // Its buildings are solid on that chart only, so a ship that comes in low
 // changes too, unless it is about to touch the ground.
 if(clearance_m<(port&&back?6:40)&&away(setup.place)<edge)return setup
 if(near&&!(port&&back))return setup
 const {place:_,...rest}=setup
 if(back)return rest as S
 const place=nearestStation(turned(state.position_m,-spin*state.time_s))
 return setup.place&&place.every((v,i)=>v===setup.place![i])?setup:{...setup,place}
}

/** Land whose plants and stones are counted in the metres of one station. */
export type Plot={
 /** From the metres of that station to those of the chart in use. */
 to:(east:number,south:number)=>readonly [number,number]
 from:(east:number,south:number)=>readonly [number,number]
 /** Whether it owns a place, given in its own metres. */
 owns:(east:number,south:number)=>boolean
}
/** Around the first site, the chart that a flight begins on owns the land. */
const homestead=9000
const ownerOf=(direction:Triple):Place|undefined=>
 direction[0]>0&&RADIUS*Math.hypot(direction[1],direction[2])<homestead?undefined:nearestStation(direction)
/** Every place belongs to one station, whichever chart shows it. What is sown
 * by lot is sown in the metres of the owner, so a flight that changes its chart
 * finds every tree where it stood. Lists the owners of a square around `at`. */
export function plots(place:Place|undefined,[x,z]:readonly [number,number],reach:number):Plot[]{
 const owners=new Map<string,Place|undefined>(),n=Math.max(1,Math.ceil(reach/500))
 for(let j=-n;j<=n;j++)for(let i=-n;i<=n;i++){
  const owner=ownerOf(directionOn(place,x+i*reach/n,z+j*reach/n))
  owners.set(String(owner),owner)
 }
 return [...owners.values()].map(owner=>{
  const name=String(owner)
  const owns=(east:number,south:number)=>String(ownerOf(directionOn(owner,east,south)))===name
  if(name===String(place))return {owns:owners.size===1?()=>true:owns,to:(e:number,s:number)=>[e,s] as const,from:(e:number,s:number)=>[e,s] as const}
  const across=(a?:Place,b?:Place)=>(east:number,south:number)=>offsetOn(b,{position_m:directionOn(a,east,south),time_s:0})
  return {owns,to:across(owner,place),from:across(place,owner)}
 })
}
/** Metres over which a slow pattern of one owner turns into the next one's. */
const seam=1200
// Neighbouring samples ask for the same six stations. Keep their positions
// and axes together. There are at most 4*rows columns, counted half a turn
// either side of zero, plus one neighbour across the date line.
type Station={at:Place,seat:ReturnType<typeof seatOf>}
const origin=seatOf()
let chart:Station|undefined
function seatAt(place?:Place){
 if(!place)return origin
 if(!chart||!sameChart(place,chart.at))chart={at:[place[0],place[1]],seat:seatOf(place)}
 return chart.seat
}
const seats=new Map<number,Station>()
function neighbour(row:number,k:number,count:number){
 const key=row*(8*rows)+k
 let station=seats.get(key)
 if(!station){
  if(seats.size>256)seats.clear()
  const at=stationAt(row,k/count)
  seats.set(key,station={at,seat:seatOf(at)})
 }
 return station
}
/** The stations whose metres count at a place of a chart, with weights that add
 * up to one and change slowly. For patterns that run on over a border, where
 * `plots` would cut them off. */
export function shares(place:Place|undefined,x:number,z:number):[weight:number,east:number,south:number][]{
 const ease=(t:number)=>{const v=Math.max(0,Math.min(1,t));return v*v*(3-2*v)}
 if(!place&&Math.hypot(x,z)<homestead-1000)return [[1,x,z]]
 const seat=seatAt(place),p=unit(add(scale(seat.up,RADIUS),add(scale(seat.east,x),scale(seat.north,-z))))
 const near:[number,number,number][]=[]
 const include=(owner:Station|undefined,weight:number)=>{
  if(sameChart(owner?.at,place)){near.push([weight,x,z]);return}
  const {up,east,north}=owner?.seat??origin,height=dot(p,up)
  near.push([weight,dot(p,east)*RADIUS/height,-dot(p,north)*RADIUS/height])
 }
 const home=p[0]>0?ease((homestead-RADIUS*Math.hypot(p[1],p[2]))/1000):0
 if(home>0)include(undefined,home)
 if(home<1){
  const middle=Math.round(Math.asin(Math.max(-1,Math.min(1,p[2])))*2*rows/Math.PI)
  const turn=Math.atan2(p[1],p[0])/(2*Math.PI)
  const found:Station[]=[],weights:number[]=[]
  let least=Infinity
  for(let row=Math.max(-rows,middle-1);row<=Math.min(rows,middle+1);row++){
   const count=countOf(row),first=Math.floor(turn*count)
   for(let k=first;k<=first+1;k++){
    const station=neighbour(row,k,count),{up}=station.seat
    const d=RADIUS*Math.hypot(p[0]-up[0],p[1]-up[1],p[2]-up[2])
    found.push(station)
    weights.push(d)
    least=Math.min(least,d)
    if(count===1)break
   }
  }
  // Turn the distances into weights in the same order they were sampled.
  let sum=0
  for(let i=0;i<weights.length;i++){
   weights[i]=ease(1-(weights[i]-least)/seam)
   sum+=weights[i]
  }
  for(let i=0;i<found.length;i++)if(weights[i]>0)include(found[i],(1-home)*weights[i]/sum)
 }
 return near
}
