import {clamp} from '../simulation/frames.ts'

/** Height and distance in metres between which the drawn ground gives way to the
 * planet, or the other way round, and where the ground ends in any case. */
const low=4500,high=9500,close=8000,far=13000,ceiling=16000,gone=25000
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
  if(height>ceiling||range>gone||!standing)share=1
  else if(wanted>share){if(mapped)share=Math.min(wanted,share+pace*seconds)}
  else share=Math.max(wanted,share-pace*seconds)
  return {ground:height<ceiling&&range<gone&&Math.min(wanted,share)<1,share}
 }
}

/** Kilometres from the lens at which the planet starts to show and where it is all
 * there is. The drawn ground ends at 52 km. */
export function reachOf(share:number):[number,number]{
 const all=48*(3.6/48)**share
 return [.45*all,all]
}
