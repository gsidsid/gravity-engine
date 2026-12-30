import {clamp} from '../simulation/frames.ts'
import {smooth} from './navigation.ts'

/** Below this altitude the local sky and terrain fill the whole view. */
export const atlasEdge=3800
/** A ray near the horizon sees the transition long before one through
 * the ship. Carry the local light across several kilometres of ascent. */
export const horizonWeight=(height:number)=>clamp((height-atlasEdge)/3000)
// Leave over three seconds even at 4 times the Kestrel air-control limit.
const low=4500,high=11900,ceiling=16500,gone=14500
const wide=5800,full=14100
/** Share per second. */
const pace=.35

/** How much the local daylight governs the picture. Finish the change in
 * exposure before either climbing or zooming can retire the last surface.
 * A late survey must not delay this until its meshes actually disappear. */
export function localDaylight(height:number,range:number){
 return (1-smooth(low,high,height))*(1-smooth(wide,full,range))
}

/** Above a low-flying ship the tracking camera can climb through an
 * entire cloud bank. Keep the approach legible. Only the height of the
 * eye relative to the ship counts here, never the ship's altitude. */
export function trackingClarity(lift:number,aboard:boolean){
 return aboard?0:smooth(180,1950,lift)
}

export type Handover={ground:boolean,share:number,reach?:[number,number]}

/** Who draws the land. Far land is the planet's first, and the higher the ship
 * the closer that comes, until at a share of 1 it has all of it. The ground stays
 * until the planet has its maps. Height follows the ship, range the lens. */
export function createHandover(){
 let share=1,previous=0
 return ({height,range,standing,mapped,seconds,preparing=false}:{height:number,range:number,standing:boolean,mapped:boolean,seconds:number,preparing?:boolean}):Handover=>{
  const wanted=clamp((height-low)/(high-low))
  // On a fast climb the maps can arrive near the top of the overlap.
  // Spread the remaining change over the remaining metres. Never let a
  // late map or a single missed frame retire still-visible ground at once.
  const climb=Math.max(0,height-previous)
  const catchup=(1-share)*climb/Math.max(1,ceiling-previous)
  const step=Math.min(.045,Math.max(0,pace*seconds,catchup))
  previous=height
  if(!standing)share=1
  // During the single opaque launch, nothing has been shown yet.
  // Start on the local survey directly. A slow first draw must not
  // expose a remnant of a planet that has no maps below the clouds.
  else if(preparing)share=mapped||wanted===1?wanted:0
  else if(wanted>share){if(mapped||height>=ceiling)share=Math.min(wanted,share+step)}
  else share=Math.max(wanted,share-step)
  // Flying moves the local frame, zooming only moves the lens. Keep
  // flight state alive behind the map, so reversing the wheel restores
  // the very same blend at the same range on the way back.
  const ground=range<gone&&Math.min(wanted,share)<1
  if(range<=wide)return {ground,share}
  const zoom=clamp(Math.log(range/wide)/Math.log(full/wide))
  if(zoom===1)return {ground:false,share:1}
  if(!mapped)return {ground,share}
  // Translate the depth window towards the eye, preserving its width.
  // A shrinking window crosses the centre of the view in a single draw.
  const [begin,end]=reachOf(share),slide=(end-.08)*zoom
  return {ground,share:share+(1-share)*zoom,reach:[begin-slide,end-slide]}
 }
}

/** Kilometres from the lens at which the planet starts to show and where it is all
 * there is. The drawn ground ends at 52 km. */
export function reachOf(share:number):[number,number]{
 const all=48*(3.6/48)**share
 return [.45*all,all]
}

/** Allow a cold survey to finish even during a powered re-entry. Look ahead
 * in the vertical direction independently of the current zoom level. */
export function needGround(clearance: number, climb: number) {
  // At 4× start near 48 km, leaving approximately 14 seconds before
  // the overlap even as the launch chart is being replaced.
  return clearance + Math.min(0, Math.max(-2600, climb)) * 14 < ceiling + 1500
}

/** Time since a worker completed is not time on screen. A stalled upload
 * or a paused simulation should never skip the intervening pictures. */
export function revealWeight(seconds: number) {
  let progress = 0
  return (dt: number, present: boolean) => {
    if (present) progress = Math.min(1, progress + Math.min(1 / 12, Math.max(0, dt) / seconds))
    return progress * progress * (3 - 2 * progress)
  }
}
