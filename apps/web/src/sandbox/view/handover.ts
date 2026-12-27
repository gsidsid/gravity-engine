import {clamp} from '../simulation/frames.ts'

/** Height and distance in metres between which the drawn ground gives way to the
 * planet, or the other way round, and where the ground ends in any case. */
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
 let share=1
 return ({height,range,standing,mapped,seconds}:{height:number,range:number,standing:boolean,mapped:boolean,seconds:number}):Handover=>{
  const wanted=clamp(Math.max((height-low)/(high-low),(range-close)/(far-close)))
  const step=Math.min(.045,Math.max(0,pace*seconds))
  if(height>=ceiling||range>=gone||!standing)share=1
  else if(wanted>share){if(mapped)share=Math.min(wanted,share+step)}
  else share=Math.max(wanted,share-step)
  return {ground:height<ceiling&&range<gone&&Math.min(wanted,share)<1,share}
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
  return clearance + Math.min(0, Math.max(-2600, climb)) * 12 < ceiling + 1500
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
