import {RADIUS,type Quat,type State,type Triple} from './schema.ts'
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
const reach=8000,harbour=14000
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

/** The closest station of the grid. */
export function nearestStation(direction:Triple):Place{
 const [x,y,z]=unit(direction)
 const row=Math.round(Math.asin(Math.max(-1,Math.min(1,z)))*2*rows/Math.PI),lat=row*90/rows
 const count=Math.max(1,Math.round(4*rows*Math.cos(lat*Math.PI/180)))
 let turn=Math.round(Math.atan2(y,x)*count/(2*Math.PI))/count
 if(turn<=-.5)turn+=1
 return [Math.round(lat*1e6)||0,Math.round(turn*360e6)||0]
}

type Seated={mission:string,seed?:number,place?:Place}
/** The same flight on the chart that fits where the ship is now. The triangles
 * of two charts differ by a metre or so, so a ship close to the ground keeps
 * the ones that it stands on or is about to touch. */
export function reseat<S extends Seated>(setup:S,state:State,altitude_m:number,clearance_m=Infinity):S{
 if(!worldFor(setup))return setup
 const away=(place?:Place)=>Math.hypot(...offsetOn(place,state))
 if(clearance_m<40&&away(setup.place)<edge)return setup
 const port=approaches[setup.mission as keyof typeof approaches].port
 const home=port?harbour:reach
 const near=away(setup.place)<(altitude_m>lofty?300000:setup.place?reach:home)
 // A port only stands on the chart that every flight to it begins on.
 const back=!!setup.place&&away()<home*.8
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
