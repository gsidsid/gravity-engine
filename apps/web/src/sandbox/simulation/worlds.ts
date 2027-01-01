import {globe as planet} from './body.ts'
import {homeSeed,ports} from './home.ts'

// Serialization boundary shared by the physics, map and visual workers.
// The demo's flight scenarios select content. The Rust recipe owns all
// elevations, biome weights, weather, obstruction heights and wave phases.
const seeds={alpine:7,dune:77,ice:50,meadow:26,marsh:38,badlands:39,ocean:18}
export type Theme=keyof typeof seeds
/** Latitude and longitude of a landing site in millionths of a degree. */
export type Place=[number,number]
/** `town` is wild land from which a port can be seen: the ground there is levelled
 * for it, but its buildings are solid only on its own chart. */
export type WorldKey={theme:Theme,seed:number,port:boolean,town?:true,place?:Place,
 /** One planet with every climate. The theme is only a look there. */
 globe?:true
 /** Turns of the globe from midsummer in the north to the start of the flight. */
 day?:number}
/** Where wild flights land on that globe, latitude and longitude in degrees. The
 * first is the usual one, the others are for whoever asks for a new place. They
 * come from the example `globe_sites`, see docs/design/biomes.md. */
const sites:Record<string,[number,number][]>={
 // Valleys and high ground between the ranges, from the tropics to the cold.
 alpine:[[-56.5725,107.9589],[-48.1663,66.2896],[-47.3706,-74.1452],[-46.1164,150.1561],[-48.0804,-38.7570],[-56.6419,-62.0100],[-48.7277,29.0924]],
 // Broadleaf, boreal, tropical and dry woods.
 forest:[[49.0764,-13.6179],[55.7154,3.0901],[46.0889,-159.4797],[-7.5804,-24.7743],[-52.4589,-68.9821],[51.7284,127.5079],[-10.3552,-160.0461],[-47.9234,-111.3424]],
 // Prairie, savanna and high grassland.
 meadow:[[-10.5883,-99.8597],[31.9210,-65.5510],[6.5123,-116.2030],[-32.9165,1.8951],[30.8138,-132.2824],[-2.4693,123.5874],[6.9162,-131.5291],[-33.9118,85.0706]],
 // Wet coasts, bogs and swamp.
 marsh:[[52.0689,-17.6629],[-51.2835,-79.5722],[1.3609,62.9740],[-50.5263,-114.9604],[42.7200,-67.5231],[-47.5684,50.9635],[-49.5451,169.5272],[48.6843,99.0917]],
 // Sand seas, a clay pan and stony desert.
 dune:[[17.1525,-102.1581],[-25.8330,91.8795],[21.7310,24.3326],[-22.8560,-80.3255],[22.6386,163.6493],[20.9928,-155.1084],[-20.5842,130.4587],[-25.7906,-98.1515]],
 // Red beds and a lava field.
 badlands:[[-29.7302,52.1823],[-26.0560,99.5426],[30.1711,-76.8321],[21.9574,-120.8382],[-1.2272,-112.4219],[-26.7918,-132.4217],[-21.2589,-154.0289],[-14.7193,-31.5833]],
 // Glacier, snow, polar desert and tundra.
 ice:[[69.8150,-157.1428],[75.4472,121.4907],[66.0288,171.5140],[76.3083,-23.6801],[-70.1779,-139.5954],[-81.5262,137.6562],[67.0605,18.6802],[73.8253,-170.6599]],
}
/** The spaceport that a flight goes to. */
export function portOf(mission:string){
 const a=Object.hasOwn(approaches,mission)?approaches[mission as keyof typeof approaches]:undefined
 return a?.port?ports.find(p=>p.layout===a.theme):undefined
}
/** Number of distinct lots available through siteFor, before the index wraps. */
export function siteCount(mission:string){
 return portOf(mission)?1:Object.hasOwn(sites,mission)?sites[mission].length:0
}
/** A landing on the globe for a wild flight: the usual one, or one by lot. */
export function siteFor(mission:string,lot=0):{seed:number,place:Place,globe:true}|undefined{
 const port=portOf(mission)
 if(port)return {seed:homeSeed,place:[...port.place],globe:true}
 const list=Object.hasOwn(sites,mission)?sites[mission]:undefined
 if(!list)return
 const [lat,lon]=list[lot%list.length]
 return {seed:homeSeed,place:[Math.round(lat*1e6),Math.round(lon*1e6)],globe:true}
}
export type Environment={
  offset_m:[number,number],water:boolean,obstruction:boolean,wave_speed_m_s:number,
  /** Depth of still inland water. ground_m is its free surface. Absent at sea and on land. */
  pool_m?:number,
  structure_ceiling_m?:number,
  speed_m_s:number,relative_air_m_s:[number,number,number],wind_m_s:[number,number,number],steady_m_s:[number,number,number],
  /** Without gusts, ten metres above the ground, east and south. */
  ground_wind_m_s?:[number,number],
  cloud:number,precipitation:number,visibility_m:number,temperature_k:number,humidity:number,
  rain_mm_h:number,snow_mm_h:number,dust_kg_m3:number,water_kg_m3:number,snow_kg_m3:number,
  turbulence_m_s:number,severity:number,inclemency:'calm'|'light'|'moderate'|'severe'|'extreme',
  storm:Storm|null,cloud_kind:'clear'|'cumulus'|'stratus'|'storm',cloud_base_m:number,cloud_top_m:number,
  /** From the climate of the place. Worlds without a climate map leave them out. */
  cloud_kg_m3?:number,cloud_cell_m?:number,convection?:number,cloud_shear_m_s?:[number,number],cirrus?:number,
  rolls?:number,anvil?:number,veil?:number,wave?:number,
  middle?:{cover:number,base_m:number,top_m:number,cell_m:number,convection:number},
  fog:number,fog_top_m:number,
  transport_m:[number,number,number]
}
/** Name of a row in the engine's table of storms, such as `rain`. */
export type Storm=string
const flight=(title:string,theme:Theme,port=false,vertical=false)=>({
 title,theme,port,pod:'survey',alt:3200,e:0,rate:1,aim:vertical||theme==='ocean'?'radial-out':'prograde'
} as const)
export const approaches={
  spaceport:flight('Range 04','alpine',true),
  snowport:flight('Frost terminal','ice',true),
  dustport:flight('Copper terminal','badlands',true,true),
  alpine:flight('Alpine descent','alpine'),
  forest:flight('Forest clearing','alpine',false,true),
  meadow:flight('High meadow','meadow'),
  marsh:flight('Estuary','marsh'),
  dune:flight('Dune sea','dune'),
  badlands:flight('Badlands','badlands'),
  ice:flight('Ice field','ice'),
  ocean:flight('Water landing','ocean'),
} as const
/** Direction of the sun over each landing site of the older worlds, in east, up
 * and south. Ask `sunOver` in sun.ts, which knows the globe too. */
export const morning:Record<Theme,[number,number,number]>={
 alpine:[-.29,.34,-.91],meadow:[.56,.51,.665],badlands:[-.72,.225,-.63],
 ice:[.31,.27,-.89],dune:[.68,.26,.63],marsh:[.905,.24,-.34],ocean:[.307,.247,-.91],
}
export const SUNLIGHT=900
// Initial position on the site chart and ground-relative velocity, both
// in east/up/south order. Height is measured above the local support.
export function approachFor(mission:string,height?:number){
 // Straight down onto the site, as slow as a hover once it is close.
 if(height!==undefined)return {east:0,south:0,height,velocity:[0,-Math.min(9,height*.1),0]} as const
 switch(mission){
   case 'ocean':return {east:0,south:0,height:135,velocity:[0,-10,0]} as const
   case 'forest':return {east:-640,south:-2440,height:19,velocity:[3,-.6,0]} as const
   case 'marsh':return {east:916,south:1477,height:89.5,velocity:[56,-3.5,-4]} as const
   case 'dustport':return {east:0,south:0,height:105,velocity:[0,-9,0]} as const
   case 'snowport':return {east:-2800,south:-2750,height:1150,velocity:[105,-10,103]} as const
   default:return {east:-1800,south:160,height:mission==='spaceport'?595:450,velocity:[94,-6,-8]} as const
 }
}

/** A 112 km province and the overlap with a neighbouring terrain chart.
 * Legacy station coordinates are millionths of a degree on the larger planet. */
const sight=1_306_000,sight_m=145_000
const upAt=([lat,lon]:Place)=>{
 const [a,b]=[lat,lon].map(v=>v*1e-6*Math.PI/180)
 return [Math.cos(a)*Math.cos(b),Math.cos(a)*Math.sin(b),Math.sin(a)]
}
/** The spaceport of the globe that levels land around a station. */
function portNear(place:Place){
 const up=upAt(place)
 return ports.find(p=>Math.hypot(...upAt(p.place).map((v,i)=>v-up[i]))*planet.radius_m<sight_m)
}
// A home chart has one appearance regardless of which flight brought the
// ship here. These tags only select local art (mist, ground palette, water).
// The actual height, biomes and weather are sampled by the globe generator.
// Keep a surveyed site's art on adjacent grid seats inside its 20.5 km chart.
const charts=Object.entries(sites).flatMap(([id,places])=>places.map(([lat,lon])=>({
 up:upAt([lat*1e6,lon*1e6]),theme:approaches[id as keyof typeof approaches].theme,
})))
const artCache=new WeakMap<Place,{lat:number,lon:number,theme:Theme}>()
function landArt(place:Place):Theme{
 const cached=artCache.get(place)
 if(cached&&place[0]===cached.lat&&place[1]===cached.lon)return cached.theme
 const [x,y,z]=upAt(place)
 let best=1-.5*(20500/planet.radius_m)**2,theme:Theme='meadow'
 for(const chart of charts){
   const score=x*chart.up[0]+y*chart.up[1]+z*chart.up[2]
   if(score>best){best=score;theme=chart.theme}
 }
 artCache.set(place,{lat:place[0],lon:place[1],theme})
 return theme
}
/** The world of the port that shows from a station with `town`. */
export function portSeen(world:WorldKey):WorldKey|undefined{
 if(!world.town)return
 if(!world.globe)return {theme:world.theme,seed:world.seed,port:true}
 const port=portNear(world.place!)!
 return {theme:port.layout,seed:world.seed,port:true,place:port.place,globe:true,...world.day?{day:world.day}:{}}
}
type Site={mission:string,seed?:number,place?:Place,globe?:true,day?:number}
/** The engine takes no later start than this. */
export const mostDays=100_000
/** Flights that begin in orbit around the globe. They get a chart, and with it land
 * and weather, when they come down to the air. See `reseat`. */
const orbits=['station','entry','raise','rescue','escape']
export const orbitsGlobe=(mission:string)=>orbits.includes(mission)
export function worldFor({mission,seed,place,globe,day}:Site):WorldKey|undefined{
  if(globe&&place&&(seed===undefined||seed===homeSeed)&&(orbitsGlobe(mission)||Object.hasOwn(approaches,mission))){
   const nearby=portNear(place)
   const own=!!nearby&&nearby.place[0]===place[0]&&nearby.place[1]===place[1]
   return {theme:own?nearby!.layout:landArt(place),seed:homeSeed,port:own,...nearby&&!own?{town:true}:{},place,globe,...day?{day}:{}}
  }
  if(!Object.hasOwn(approaches,mission))return
  const {theme,port}=approaches[mission as keyof typeof approaches]
  if(globe){
   const own=!!place&&String(portOf(mission)?.place)===String(place)
   const town=!own&&!!place&&!!portNear(place)
   return {theme,seed:seed??homeSeed,port:own,...town?{town}:{},...place?{place}:{},globe,...day?{day}:{}}
  }
  // A spaceport stands at one site. Anywhere else the land is wild.
  const town=port&&place&&Math.hypot(...place)<sight
  return {theme,seed:seed??seeds[theme],port:port&&!place,...town?{town}:{},...place?{place}:{}}
}
const hasGlobe=(mission:string)=>{
 const {theme}=approaches[mission as keyof typeof approaches]
 return theme!=='ocean'
}
export function validWorld({mission,seed,place,globe,day}:Site){
 if(orbitsGlobe(mission)&&(seed!==undefined||day!==undefined||place&&!globe))return false
 const orbit=orbitsGlobe(mission),known=orbit||Object.hasOwn(approaches,mission)
 // The old open sea stays a world of its own.
 if(globe!==undefined&&!(globe===true&&known&&(orbit||hasGlobe(mission))))return false
 if(place!==undefined&&!(known&&Array.isArray(place)&&place.length===2&&
   place.every((v,i)=>Number.isInteger(v)&&Math.abs(v)<=[90e6,180e6][i])))return false
 if(day!==undefined&&!(globe&&Number.isInteger(day)&&day>=0&&day<=mostDays))return false
 return seed===undefined||known&&(seed>>>0)===seed
}
