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
 * come from `globe_map ... find`, see docs/design/biomes.md, and are moved by some
 * kilometres so that the approach is free of hills and the clearing is open. */
const sites:Record<string,[number,number][]>={
 // Valleys and high ground between the ranges, from the tropics to the cold.
 alpine:[[51.5795,-132.3993],[2.3915,142.1745],[-53.2668,-160.8348],[-3.1556,-155.2526],[3.3462,147.2447],[-23.2404,-62.3013],[54.2280,176.6906],[51.0467,12.5198]],
 // Broadleaf, boreal, tropical and dry woods.
 forest:[[46.1522,86.0270],[51.9368,102.5454],[3.9233,111.8673],[38.9399,-101.1241],[-49.4029,68.8314],[10.8011,158.9641],[1.2189,119.9801],[-50.4757,-93.9230]],
 // Prairie, savanna and high grassland.
 meadow:[[38.0527,-1.3704],[45.5526,-15.4229],[-41.2649,71.2821],[-3.0597,144.5353],[47.3234,-131.5149],[35.1787,89.7970],[24.7611,11.1497],[-14.6995,71.8455]],
 // Wet coasts, bogs and swamp.
 marsh:[[47.6368,-34.0149],[53.7091,-175.4555],[7.7329,147.1595],[2.2828,137.1983],[-52.8841,54.3775],[48.5620,-29.2685]],
 // Sand seas, a clay pan and stony desert.
 dune:[[23.5386,-115.8810],[20.6018,-24.9247],[26.2270,73.1380],[-21.4608,52.1625],[34.6044,177.4409],[26.8863,90.5532],[21.9051,85.0367],[30.5230,141.6015]],
 // Red beds and a lava field.
 badlands:[[26.9726,130.3362],[18.7836,-79.4442],[-34.8734,-12.9474],[24.6590,128.3813],[-25.8714,43.9062],[27.3528,-139.8399],[-28.1799,9.1979],[24.1564,-85.9973]],
 // Glacier, snow, polar desert and tundra.
 ice:[[67.3176,21.7878],[62.0832,-36.8191],[60.5040,-106.6590],[-69.5954,154.9584],[57.9121,93.3238],[73.6318,-50.1027],[61.4619,22.2288],[-54.2800,4.4465]],
}
/** The spaceport that a flight goes to. */
export function portOf(mission:string){
 const a=Object.hasOwn(approaches,mission)?approaches[mission as keyof typeof approaches]:undefined
 return a?.port?ports.find(p=>p.layout===a.theme):undefined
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

/** How far a port shows, about 60 km in millionths of a degree. */
const sight=540000,sight_m=60000
const upAt=([lat,lon]:Place)=>{
 const [a,b]=[lat,lon].map(v=>v*1e-6*Math.PI/180)
 return [Math.cos(a)*Math.cos(b),Math.cos(a)*Math.sin(b),Math.sin(a)]
}
/** The spaceport of the globe that levels land around a station. */
function portNear(place:Place){
 const up=upAt(place)
 return ports.find(p=>Math.hypot(...upAt(p.place).map((v,i)=>v-up[i]))*planet.radius_m<sight_m)
}
/** The world of the port that shows from a station with `town`. */
export function portSeen(world:WorldKey):WorldKey|undefined{
 if(!world.town)return
 if(!world.globe)return {theme:world.theme,seed:world.seed,port:true}
 const port=portNear(world.place!)!
 return {theme:port.layout,seed:world.seed,port:true,place:port.place,globe:true}
}
type Site={mission:string,seed?:number,place?:Place,globe?:true,day?:number}
/** The engine takes no later start than this. */
export const mostDays=100_000
export function worldFor({mission,seed,place,globe,day}:Site):WorldKey|undefined{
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
 const known=Object.hasOwn(approaches,mission)
 // The old open sea stays a world of its own.
 if(globe!==undefined&&!(globe===true&&known&&hasGlobe(mission)))return false
 if(place!==undefined&&!(known&&Array.isArray(place)&&place.length===2&&
   place.every((v,i)=>Number.isInteger(v)&&Math.abs(v)<=[90e6,180e6][i])))return false
 if(day!==undefined&&!(globe&&Number.isInteger(day)&&day>=0&&day<=mostDays))return false
 return seed===undefined||known&&(seed>>>0)===seed
}
