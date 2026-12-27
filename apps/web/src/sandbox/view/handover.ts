import {clamp} from '../simulation/frames.ts'

/** Height and distance in metres between which the drawn ground gives way to the
 * planet, or the other way round, and where a late fade must finish. */
// Leave over three seconds even at 4 times the Kestrel air-control limit.
// Finish before the distant dolly starts scaling the ship at 14.5 km.
const low=4500,high=11900,close=7400,far=13000,ceiling=16500,gone=14500
/** Share per second. */
const pace=.35

export type Handover={ground:boolean,share:number}

/** Who draws the land. Far land is the planet's first, and the higher the lens
 * the closer that comes, until at a share of 1 it has all of it. The ground stays
 * until the planet has its maps, and leaves only as much as it can fill. */
export function createHandover(){
 let share=1,previous=0
 return ({height,range,standing,mapped,seconds,preparing=false}:{height:number,range:number,standing:boolean,mapped:boolean,seconds:number,preparing?:boolean}):Handover=>{
  const wanted=clamp(Math.max((height-low)/(high-low),(range-close)/(far-close)))
  // On a fast climb the maps can arrive near the top of the overlap.
  // Spread the remaining change over the remaining metres. Never let a
  // late map or a single missed frame retire still-visible ground at once.
  const climb=Math.max(0,height-previous)
  const catchup=(1-share)*climb/Math.max(1,ceiling-previous)
  const step=Math.min(.045,Math.max(0,pace*seconds,catchup))
  previous=height
  if(range>=gone||!standing)share=1
  // During the single opaque launch, nothing has been shown yet.
  // Start on the local survey directly. A slow first draw must not
  // expose a remnant of a planet that has no maps below the clouds.
  else if(preparing)share=mapped||wanted===1?wanted:0
  else if(wanted>share){if(mapped||height>=ceiling)share=Math.min(wanted,share+step)}
  else share=Math.max(wanted,share-step)
  return {ground:range<gone&&Math.min(wanted,share)<1,share}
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
