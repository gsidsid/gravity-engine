import type {Theme} from './worlds.ts'
import type {Triple} from './schema.ts'

// Visual advection speeds in chart coordinates for the cloud families.
// Use a mean current for long travel. Multiplying the last gust by the
// entire flight age would move the whole sky when a nearby gust changes.
const streams:Record<Theme|'globe',[number,number]>={
  alpine:[6,-3],ice:[-9,-4],marsh:[4,7],badlands:[-17,-8],
  dune:[14,4],meadow:[5,-2],ocean:[11,-5],
  // Weather crosses the whole globe with one current. Its surface winds differ.
  globe:[6,-2]
}
/** Unit vector, east and south, of the wind that shapes the snow and sand of a place. */
export function prevailing({theme,wind=streams[theme]}:{theme:Theme,wind?:[number,number]}):[number,number]{
  const [x,z]=wind,l=Math.hypot(x,z)||1
  return [x/l,z/l]
}
export function transport(theme:Theme|'globe',seconds:number,wind:readonly number[]):Triple{
  if(seconds===0)return [0,0,0]
  const [x,z]=streams[theme]
  const eddy=2.7*(1-Math.exp(-Math.max(0,seconds)/2.7))+.8*Math.sin(seconds*.63)
  return [x*seconds+eddy*(wind[0]-x),wind[1]*eddy,z*seconds+eddy*(wind[2]-z)]
}
/** `dust_kg_m3`: on the globe the dust in the air says how much sand moves. */
export function hydrometeors(theme:Theme,temperatureK:number,precipitation:number,wind:readonly number[],dust_kg_m3?:number){
  const speed=Math.hypot(wind[0],wind[2])
  const sand=theme==='badlands'||theme==='dune'
  const freezing=Math.min(1,Math.max(0,(275.15-temperatureK)*.25))
  const drift=dust_kg_m3!==undefined?.56*(1-Math.exp(-Math.max(0,dust_kg_m3-1.5e-7)/2.5e-6))*(1-precipitation):sand?Math.min(.56,Math.max(0,(speed-6)/20))*(1-precipitation):0
  const spindrift=theme==='ice'?Math.min(.19,Math.max(0,(speed-5)*.018)):0
  const snow=Math.min(1,precipitation*freezing+spindrift)
  const rain=precipitation*(1-freezing)
  return {rain,snow,drift}
}

