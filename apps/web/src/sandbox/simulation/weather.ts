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
/** What the simulation and the land say of a place, where no theme has to. */
export type Local={dust_kg_m3:number,
  /** Share of the ground under snow that stays. */
  lying:number}

/** Extent of the rain-bearing volume, in metres above the reference sphere.
 * The high ice veil and detached middle bank do not supply surface rain. */
export const cloudDepth = (base: number, top: number) => Math.min(8000, Math.max(300, top - base))

/** A chase camera may have cleared the crest while the hull is still wet.
 * Only fade the last few metres here. The atmosphere models the actual
 * precipitation profile. Surface grains settle much closer to the bed. */
export function falloutAt(altitude: number, clearance: number, base = 1200, top = base + 1800) {
  const crest = Math.min(top, base + cloudDepth(base, top))
  const falling = ease(0, 85, crest - altitude)
  // Measured airborne dust includes suspended fines. They rise well
  // above the saltating sand and windblown surface snow.
  return { falling, blown: falling * (1 - ease(18, 95, clearance)), suspended: falling * (1 - ease(120, 480, clearance)) }
}

/** Rain, snow and what the wind lifts, 0 to 1 each. The older worlds have no
 * `local` and go by their theme. */
export function hydrometeors(theme:Theme,temperatureK:number,precipitation:number,wind:readonly number[],local?:Local){
  const speed=Math.hypot(wind[0],wind[2])
  const freezing=Math.min(1,Math.max(0,(275.15-temperatureK)*.25))
  const sand=local?.56*(1-Math.exp(-Math.max(0,local.dust_kg_m3-1.5e-7)/2.5e-6)):
    theme==='badlands'||theme==='dune'?Math.min(.56,Math.max(0,(speed-6)/20)):0
  const drift=sand*(1-precipitation)
  // Snow drifts where it lies, as long as it is dry.
  const lying=local?local.lying*freezing:theme==='ice'?1:0
  const spindrift=lying*Math.min(.19,Math.max(0,(speed-5)*.018))
  const snow=Math.min(1,precipitation*freezing+spindrift)
  const rain=precipitation*(1-freezing)
  return {rain,snow,drift}
}

const ease=(a:number,b:number,x:number)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
const mix=(a:Triple,b:Triple,k:number):Triple=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k]
/** Colours of the air, for display, from what is in it: cold air is clear and
 * blue, wet air is grey, and dust has the colour of the soil. `tone` is that
 * colour, linear. */
export function airColours({temperature_k,humidity=.5,dust_kg_m3=0,fog=0}:{temperature_k:number,humidity?:number,dust_kg_m3?:number,fog?:number},tone:readonly [number,number,number]){
  const cold=ease(281,259,temperature_k),wet=ease(.45,.95,humidity),dusty=1-Math.exp(-dust_kg_m3*6e5/.3)
  const of=(i:0|1|2)=>Math.min(.9,1.5*tone[i]**.625)
  const clean=mix(mix([.655,.712,.735],[.73,.814,.865],cold),[.63,.69,.67],.55*wet*(1-cold))
  // Haze is as brown as the share of it that is dust. Clean air has 0.053 per km.
  const thick=dust_kg_m3*6e5,brown=thick/(thick+.053)
  const mist=mix(clean,[of(0),of(1),of(2)],brown)
  return {
    mist,
    sun:mix(mix([1,.87,.7],[1,.965,.912],cold),[1,.759,.481],.9*dusty),
    /** Height of the air that hangs in valleys, how dense it is, and its tint.
     * Rain, fog and dust have their own veils, so these are only the wisps in them. */
    valley:[90+90*Math.max(cold,dusty),.08+.42*wet*wet+.25*dusty+.4*fog,
      Math.min(1,1.17*mist[0]),Math.min(1,1.17*mist[1]),Math.min(1,1.17*mist[2])] as [number,number,number,number,number],
  }
}
