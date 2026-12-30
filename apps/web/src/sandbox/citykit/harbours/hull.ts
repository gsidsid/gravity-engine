import { interval, type Contract, type Volume } from './plan'
import { axis, flank } from './hullStock'
import { stations, frames } from './hullFrames'
import { deck } from './hullDeck'
import { gallery } from './hullGallery'
import { drive } from './hullDrive'
import { shoes, slip } from './hullSlip'

// Assembly under repair on the western cradle. Survey each bearing and
// the open transverse frames separately. No box closes the central bore,
// the hoist clearance above the jig or the long eastern vehicle lane.
export function hull():Contract {
  const solid:Volume[]=[]
  const mark=(l:number,r:number,z0:number,z1:number,y0:number,y1:number)=>{
    solid.push(interval(axis+l,axis+r,z0,z1,y0,y1))
  }
  mark(-42,42,-414,113,-314,-291)
  mark(-116,116,-413,-157,-299,-253)
  mark(-74,74,-183,-171,-273,-177)
  for(const z of stations)mark(-110,110,z-8,z+8,-202,-151)
  mark(-119,119,-173,108,-305,-141)
  mark(-72,72,-156,120,-171,-116)
  for(const s of flank){
    const side=(i:number,j:number,z0:number,z1:number,y0:number,y1:number)=>{
      mark(s<0?-j:i,s<0?-i:j,z0,z1,y0,y1)
    }
    side(68,116,-413,-158,-280,-149)
    side(110,159,-143,116,-256,-184)
    side(5,131,90,240,-288,-162)
    side(12,124,239,327,-281,-169)
    side(119,171,68,228,-257,-193)
  }
  for(const z of shoes){
    mark(-128,128,z-12.3,z+12.3,-336,-307)
    for(const s of flank){
      // The two outboard anchor nuts stand proud of each shoe at y=-331.4.
      mark(s*85-24,s*85+24,z-17,z+17,-342,-331.3)
      const x=s*(z>100?70:95)
      mark(x-22,x+22,z-12.3,z+12.3,-318,-272)
    }
  }
  for(const z of [-336,-204]){
    mark(-183,-133,z-18,z+18,-342,-334)
    mark(-182,-120,z-11,z+11,-336,-133)
  }
  mark(-179,-137,-350,-190,-139,-117)
  for(const y of [-280,-218,-156])mark(-176,-140,-332,-208,y-5,y)
  mark(-183,-30,-283,-249,-159,-113)
  mark(-182,-134,214,256,-342,-317)
  mark(-180,-134,220,250,-319,-173)
  mark(-168,-65,222,248,-189,-136)

  return {name:'hull section',solid,draw(d){
    slip(d)
    frames(d)
    deck(d)
    gallery(d)
    for(const s of flank)drive(d,s)
  }}
}
