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
 globe?:true}
/** The seed of the globe that new flights land on. */
export const globeSeed=2026
export type Environment={
  offset_m:[number,number],water:boolean,obstruction:boolean,wave_speed_m_s:number,
  speed_m_s:number,relative_air_m_s:[number,number,number],wind_m_s:[number,number,number],steady_m_s:[number,number,number],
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
/** Direction of the sun over each landing site, in east, up and south. The view
 * draws this light and it dries wet surfaces. */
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
const sight=540000
type Site={mission:string,seed?:number,place?:Place,globe?:true}
export function worldFor({mission,seed,place,globe}:Site):WorldKey|undefined{
  if(!Object.hasOwn(approaches,mission))return
  const {theme,port}=approaches[mission as keyof typeof approaches]
  if(globe)return {theme,seed:seed??globeSeed,port:false,...place?{place}:{},globe}
  // A spaceport stands at one site. Anywhere else the land is wild.
  const town=port&&place&&Math.hypot(...place)<sight
  return {theme,seed:seed??seeds[theme],port:port&&!place,...town?{town}:{},...place?{place}:{}}
}
const hasGlobe=(mission:string)=>{
 const {theme,port}=approaches[mission as keyof typeof approaches]
 return !port&&theme!=='ocean'
}
export function validWorld({mission,seed,place,globe}:Site){
 const known=Object.hasOwn(approaches,mission)
 // The globe has no ports yet, and the old open sea stays a world of its own.
 if(globe!==undefined&&!(globe===true&&known&&hasGlobe(mission)))return false
 if(place!==undefined&&!(known&&Array.isArray(place)&&place.length===2&&
   place.every((v,i)=>Number.isInteger(v)&&Math.abs(v)<=[90e6,180e6][i])))return false
 return seed===undefined||known&&(seed>>>0)===seed
}
