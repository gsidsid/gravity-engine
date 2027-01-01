import {anchors} from './body.ts'
import {RADIUS,type Felled,type Quat,type State,type Triple} from './schema.ts'
import {add,cross,dot,scale,spin,unit} from './frames.ts'
import {homeSeed,ports} from './home.ts'
import {approaches,orbitsGlobe,portOf,worldFor,type Place} from './worlds.ts'

// Ground is known on square charts, each around a station. The stations lie on
// a fixed grid over the whole planet, about 10 km apart, and a chart reaches
// 20.5 km, so a ship is always well inside of one. A flight begins on a chart of
// its own and changes to the grid when it leaves that.

/** Rows of stations between the equator and a pole, 10 km apart. */
const rowsOn=()=>Math.round(RADIUS*Math.PI/2/10007.5)
/** Metres from a station at which a ship looks for a closer one. The furthest
 * place from every station is 7.1 km away. A port keeps its own for longer. */
const reach=8000
// All approaches and their surveyed terraces share a 131 km chart. Return
// before the first outer wards even on a reciprocal, near-ground flight.
const harbour=126000
export const returning=117000
// Keep the previous support under a very low approach in the overlap.
// Even a skimming ship must acquire the solid chart before the first
// 112 km outer lots (including their aprons and transport approaches).
const outerApproach=114000
/** A chart ends 20.5 km from its station. */
const edge=19000
/** Height at which a flight from orbit gets its first chart, a little above the air. */
export const arrival=130000
/** Above this height the ground is only read from afar. */
export const lofty=40000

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

const countOf=(row:number,rows=rowsOn())=>Math.max(1,Math.round(4*rows*Math.cos(row*Math.PI/2/rows)))
/** The station of a row that is some part of a turn around the planet. */
function stationAt(row:number,turn:number):Place{
 if(turn<=-.5)turn+=1
 if(turn>.5)turn-=1
 return [Math.round(row*90e6/rowsOn())||0,Math.round(turn*360e6)||0]
}
/** Row and column of the closest station, and how many stand in that row. */
function cellOf(direction:Triple){
 const [x,y,z]=unit(direction),rows=rowsOn()
 const row=Math.round(Math.asin(Math.max(-1,Math.min(1,z)))*2*rows/Math.PI),count=countOf(row)
 return {row,column:Math.round(Math.atan2(y,x)*count/(2*Math.PI)),count}
}
/** The closest station of the grid. */
export function nearestStation(direction:Triple):Place{
 const {row,column,count}=cellOf(direction)
 return stationAt(row,column/count)
}

/** Exact surface coordinates below the ship, independent of survey grid snapping. */
export function shipLocation({position_m,time_s}:Pick<State,'position_m'|'time_s'>):Place{
 const [x,y,z]=turned(position_m,-spin*time_s)
 return [Math.round(Math.atan2(z,Math.hypot(x,y))*180e6/Math.PI)||0,
   Math.round(Math.atan2(y,x)*180e6/Math.PI)||0]
}
const below=(state:State)=>nearestStation(turned(state.position_m,-spin*state.time_s))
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
type Seated={mission:string,seed?:number,place?:Place,globe?:true,stand?:string,startPlace?:Place}
/** The same flight on the chart that fits where the ship is now. The triangles
 * of two charts differ by a metre or so, so a ship close to the ground keeps
 * the ones that it stands on or is about to touch. */
export function reseat<S extends Seated>(setup:S,state:State,altitude_m:number,clearance_m=Infinity):S{
 // A spaceport owns one solid chart. Every pilot approaching it uses the
 // same deck and collision plan, even after a flight from another port.
 if(setup.globe&&(setup.seed===undefined||setup.seed===homeSeed)){
   if(altitude_m>arrival)return setup
   const here=setup.place
   const delta=here?Math.hypot(...offsetOn(here,state)):Infinity
   const own=here&&ports.find(p=>sameChart(here,p.place))
   if(own&&delta<harbour)return setup
   // No need to measure every port on every substep far from a city.
   // A town chart extends 145 km, comfortably beyond the entry threshold.
   const local=worldFor(setup)
   const next=here&&delta<reach?here:below(state)
   const candidate=next===here?local:worldFor({...setup,place:next})
   if(candidate?.town||candidate?.port){
     const near=ports.find(p=>Math.hypot(...offsetOn(p.place,state))<returning)
     if(near){
       if(delta<edge&&clearance_m<6&&Math.hypot(...offsetOn(near.place,state))>outerApproach)return setup
       const result={...setup,place:near.place}
       if(result.stand&&portOf(setup.mission)?.id!==near.id)delete result.stand
       delete result.startPlace
       return result
     }
   }
   if(here&&(delta<(altitude_m>lofty?300000:reach)||clearance_m<40&&delta<edge))return setup
   if(sameChart(here,next))return setup
   const {startPlace:_,...rest}=setup
   // A visiting pilot can request a bay at a different port. Once clear
   // it cannot be looked up by flight name (or reassigned to a namesake).
   // An original home assignment still survives a trip out and back.
   if(own&&rest.stand&&portOf(setup.mission)?.id!==own.id)delete rest.stand
   return {...rest,place:next} as S
 }
 if(setup.globe&&!setup.place&&orbitsGlobe(setup.mission))return altitude_m>arrival?setup:{...setup,place:below(state)}
 if(!worldFor(setup))return setup
 const away=(place?:Place)=>Math.hypot(...offsetOn(place,state))
 const port=!orbitsGlobe(setup.mission)&&approaches[setup.mission as keyof typeof approaches].port
 const home=port?harbour:reach
 // A port only stands on the chart that every flight to it begins on.
 const base=setup.globe?portOf(setup.mission)?.place:undefined
 const based=!setup.globe||base?sameChart(setup.place,base):false
 const near=away(setup.place)<(altitude_m>lofty?300000:based?home:reach)
 const back=!based&&(!setup.globe||!!base)&&away(base)<(port?returning:home*.8)
 // Its buildings are solid on that chart only, so a ship that comes in low
 // changes too, unless it is about to touch the ground.
 if(clearance_m<(port&&back?6:40)&&away(setup.place)<(port&&based?130000:edge)&&
    !(port&&back&&away(base)<=outerApproach))return setup
 if(near&&!(port&&back))return setup
 const {place:_,...rest}=setup
 if(back)return {...rest,...base?{place:base}:{}} as S
 const place=below(state)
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
/** Around a port, its own chart owns the land. */
const homestead=9000
/** Metres from a direction to the axis through a station. */
function beside([x,y,z]:Triple,[a,b,c]:Triple){
 return x*a+y*b+z*c>0?RADIUS*Math.hypot(y*c-z*b,z*a-x*c,x*b-y*a):Infinity
}
let estates:{of:typeof anchors,seats:Seat[]}|undefined
/** The charts of the ports on this planet. */
function ported(){
 if(estates?.of!==anchors)estates={of:anchors,seats:anchors.map(place=>({place,...seatOf(place)}))}
 return estates!.seats
}
const estateOf=(direction:Triple)=>ported().find(s=>beside(direction,s.up)<homestead)
const ownsEstate=(place?:Place)=>anchors.some(a=>sameChart(a,place))
const ownerOf=(direction:Triple):Place|undefined=>{
 const estate=estateOf(direction)
 return estate?estate.place:nearestStation(direction)
}
/** Metres on one chart to those on another. Both are flat pictures of one sphere
 * seen from its centre, so nine numbers join them. */
export function between(a:Place|undefined,b:Place|undefined){
 const from=seatOf(a),to=seatOf(b)
 const row=(v:Triple)=>[dot(v,from.up)*RADIUS,dot(v,from.east),-dot(v,from.north)] as const
 const [u0,u1,u2]=row(to.up),[e0,e1,e2]=row(to.east),[s0,s1,s2]=row(scale(to.north,-1))
 return (east:number,south:number):[number,number]=>{
  const height=u0+u1*east+u2*south
  return height>0
   ?[(e0+e1*east+e2*south)*RADIUS/height,(s0+s1*east+s2*south)*RADIUS/height]:[Infinity,Infinity]
 }
}
/** Whether a place in the metres of a station is closest to that station. Its
 * land ends at two parallels and two meridians, which needs no angles. */
function holds(owner:Place|undefined){
 const {up,east,north}=seatOf(owner)
 const near2=(homestead/RADIUS)**2,rows=rowsOn(),estate=ownsEstate(owner)
 const close=ported().filter(s=>beside(up,s.up)<60000).map(s=>s.up)
 const {row,column,count}=cellOf(up)
 const sine=(r:number)=>r>=rows?2:r<=-rows?-2:Math.sin(r*Math.PI/2/rows)
 const low=sine(row-.5),high=sine(row+.5)
 const side=(k:number)=>{const a=k*2*Math.PI/count;return [Math.cos(a),Math.sin(a)] as const}
 const [wx,wy]=side(column-.5),[ex,ey]=side(column+.5)
 return (e:number,s:number)=>{
  const x=up[0]*RADIUS+east[0]*e-north[0]*s,y=up[1]*RADIUS+east[1]*e-north[1]*s,z=up[2]*RADIUS+east[2]*e-north[2]*s
  const flat=x*x+y*y,all=flat+z*z
  let home=false
  for(const [a,b,c] of close)home||=x*a+y*b+z*c>0&&(y*c-z*b)**2+(z*a-x*c)**2+(x*b-y*a)**2<near2*all
  if(estate||home)return estate&&home
  const sin=z/Math.sqrt(all)
  // A pole has one station for the whole turn.
  return sin>=low&&sin<high&&(count===1||wx*y-wy*x>=0&&ex*y-ey*x<0)
 }
}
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
  const owns=holds(owner)
  if(name===String(place))return {owns:owners.size===1?()=>true:owns,to:(e:number,s:number)=>[e,s] as const,from:(e:number,s:number)=>[e,s] as const}
  return {owns,to:between(owner,place),from:between(place,owner)}
 })
}
/** A number for the patterns that a shader lays out from the middle of a chart.
 * Without one all charts would show the same ground. */
export const numberOf=(place:Place|undefined)=>place?(Math.imul(place[0],0x27d4eb2d)^Math.imul(place[1],0x165667b1))&0x7fffff:0
/** The stations around a place of a chart: metres east and south of the chart,
 * cosine and sine of the turn between both, and a number of its own. Always in the same order, for
 * patterns that a shader lays out in the metres of the closest one. */
export function homes(place:Place|undefined,[x,z]:readonly [number,number],most=8):[number,number,number,number,number][]{
 const found=new Map<string,Place|undefined>(anchors.map(a=>[a?String(a):'',a]))
 for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++){
  const near=nearestStation(directionOn(place,x+4000*i,z+4000*j))
  found.set(String(near),near)
 }
 return [...found].map(([name,owner])=>{
  const to=between(owner,place),[a,b]=to(0,0),[c,d]=to(1000,0),long=Math.hypot(c-a,d-b)
  return {name,away:Math.hypot(a-x,b-z),seat:[a,b,(c-a)/long,(d-b)/long,numberOf(owner)] as [number,number,number,number,number]}
 }).filter(({away})=>away<20000).sort((a,b)=>a.away-b.away).slice(0,most)
  .sort((a,b)=>a.name<b.name?-1:1).map(({seat})=>seat)
}
/** Metres over which a slow pattern of one owner turns into the next one's. */
const seam=1200
type Seat=ReturnType<typeof seatOf>&{place?:Place}
/** The stations that can be close to a place whose neighbours to the west and
 * south these are. Asked for every plant, so numbers name them. */
const around=new Map<number,Seat[]>()
/** Rows on the planet that these are on. */
let laidOut=0
function neighbours(middle:number,turn:number):Seat[]{
 const {floor}=Math,rows=rowsOn()
 if(rows!==laidOut){around.clear();laidOut=rows}
 const below=Math.max(-rows,middle-1),above=Math.min(rows,middle+1)
 const a=countOf(below),b=countOf(middle),c=countOf(above)
 const [i,j,k]=[floor(turn*a),floor(turn*b),floor(turn*c)]
 // Columns of rows next to each other hardly differ, by how much tells them apart.
 const name=((middle+rows)*8192+j+4096)*4096*4096+(i-j+2048)*4096+(k-j+2048)
 let list=around.get(name)
 if(!list){
  if(around.size>512)around.clear()
  list=[]
  for(let row=below;row<=above;row++){
   const count=countOf(row),first=floor(turn*count)
   for(const column of count===1?[first]:[first,first+1]){
    const place=stationAt(row,column/count)
    list.push({place,...seatOf(place)})
   }
  }
  around.set(name,list)
 }
 return list
}
let ground:Seat|undefined
/** The chart in use hardly ever changes. */
const seatAt=(place?:Place)=>ground&&sameChart(ground.place,place)?ground:ground={place,...seatOf(place)}
const ease=(t:number)=>{const v=Math.max(0,Math.min(1,t));return v*v*(3-2*v)}
/** The stations whose metres count at a place of a chart, with weights that add
 * up to one and change slowly. For patterns that run on over a border, where
 * `plots` would cut them off. */
export function shares(place:Place|undefined,x:number,z:number):[weight:number,east:number,south:number][]{
 if(Math.hypot(x,z)<homestead-1000&&ownsEstate(place))return [[1,x,z]]
 const {up,east,north}=seatAt(place),long=Math.sqrt(RADIUS*RADIUS+x*x+z*z)
 const px=(up[0]*RADIUS+east[0]*x-north[0]*z)/long,py=(up[1]*RADIUS+east[1]*x-north[1]*z)/long,pz=(up[2]*RADIUS+east[2]*x-north[2]*z)/long
 const list:[number,number,number][]=[]
 const add=(weight:number,seat:Seat)=>{
  if(sameChart(seat.place,place)){list.push([weight,x,z]);return}
  const {up:u,east:e,north:n}=seat,height=px*u[0]+py*u[1]+pz*u[2]
  list.push([weight,(px*e[0]+py*e[1]+pz*e[2])*RADIUS/height,-(px*n[0]+py*n[1]+pz*n[2])*RADIUS/height])
 }
 const estate=estateOf([px,py,pz]),own=estate?ease((homestead-beside([px,py,pz],estate.up))/1000):0
 if(estate)add(own,estate)
 if(own<1){
  const near=neighbours(Math.round(Math.asin(Math.max(-1,Math.min(1,pz)))*2*rowsOn()/Math.PI),Math.atan2(py,px)/(2*Math.PI))
  const away=near.map(({up:u})=>RADIUS*Math.sqrt((px-u[0])**2+(py-u[1])**2+(pz-u[2])**2))
  const least=Math.min(...away)
  const weights=away.map(d=>ease(1-(d-least)/seam)),sum=weights.reduce((a,b)=>a+b)
  near.forEach((seat,i)=>{if(weights[i]>0)add((1-own)*weights[i]/sum,seat)})
 }
 return list
}
