import { metal } from '../../port/metalwork'
import type { Station } from '../fitout/ballastKit'
import { type Yard, iron, nickel, sides, steel } from './yard'

const zinc=metal.satin(0x84939c),foil=metal.satin(0x966d47)
const shadow=metal.carbon(0x343f4a),trace=metal.optic(0xf6d29d)
const plate=metal.ceramic(0xb4c1c9),pipe=metal.enamel(0x7a929d)

// Recuperator at the foot of the warm storage mass. The tall separator
// collects snow, the lighter right collar returns dry air to the deck.
// External elbows and inspection plates stay outside the heated space.
export function heatRecovery(b:Yard,{block,point,fold,nut,t}:Station){
  const {mid,fine,family}=b
  const x=family===99?-8.059:family===100?-9.527:-10.441
  const left=x-2.827
  block(b.frame,-6.618,20.157,9.379,11.324,-4.111,-1.629)
  block(b.skin,x,5.274,9.393,14.761,-3.588,-.74)
  block(b.frame,x+.109,4.777,12.027,14.196,-1.142,-.407)
  block(b.skin,-.31,8.383,8.958,11.76,-2.038,-.321)
  block(b.frame,-2.461,1.143,5.331,9.138,-1.012,-.455)
  block(plate,-.128,6.261,5.215,6.035,-1.09,-.373)
  block(shadow,(left-16.793)*.5,left+16.793,9.561,11.158,-1.829,-.542)
  if(!mid)return
  // Size the inlets to meet the outer tower cladding even where the
  // west flues sit closest to this housing. There is no gap behind it.
  const x0=left-.222,x1=-16.733,w=x0-x1
  const count=fine?7:4
  for(let j=0;j<count;j++){
    const a=x1+(j+.5)*w/count
    block(plate,a,.144,9.738,11.143,-.646,-.193)
    if(fine)block(zinc,a-.044,.142,9.793,11.01,-.228,-.152)
  }
  block(b.skin,(left+x1)*.5,w+.201,11.069,11.571,-2.253,-.119)
  block(zinc,x+.063,5.51,14.614,14.949,-3.916,-.263)
  block(iron,x-.041,5.122,11.891,12.228,-1.077,-.213)
  for(let j=0;j<(fine?5:3);j++){
    const y=12.418+j*(fine?.39:.78)
    fold(plate,x+.089,4.609,[[y-.086,-.567],[y-.086,-.231],[y-.033,-.178],[y+.101,-.178],[y+.101,-.567]],true)
  }
  block(zinc,x+.023,4.74,14.173,14.258,-.742,-.185)
  block(iron,x-1.363,1.482,9.921,11.789,-1.077,-.511)
  block(b.frame,x-1.369,1.294,10.087,11.612,-.628,-.352)
  block(b.paint,x-1.598,.582,10.37,10.552,-.398,-.283)
  for(const s of sides){
    const k=x+1.091+s*.528
    t.pipe(pipe,point(k,8.751,-.735),point(k,12.117,-.735),.398,fine?16:8)
    block(b.frame,k,.983,8.454,9.234,-1.069,-.208)
    if(!fine)continue
    for(const h of [9.514,11.617]){
      t.pipe(zinc,point(k,h-.114,-.735),point(k,h+.114,-.735),.437,16)
      t.pipe(foil,point(k,h-.036,-.735),point(k,h+.036,-.735),.451,16)
    }
  }

  // A removable insulating blanket fits the suction manifold. The
  // heater is recessed below the upper pocket to thaw the cold face.
  block(b.frame,-.335,7.673,9.702,11.079,-.683,-.217)
  for(let j=0;j<3;j++){
    const a=-2.793+2.451*j
    fold(plate,a,2.423,[[9.899,-.373],[9.899,-.224],[10.057,-.066],[10.772,-.066],[10.923,-.217],[10.923,-.373]],true)
    if(fine)for(const u of sides){
      block(shadow,a+u*1.041,.144,10.148,10.579,-.193,-.054)
      nut(nickel,a+u*1.041,10.267,-.054,.042,.023)
    }
  }
  block(b.frame,.501,5.785,8.489,9.407,-.679,-.195)
  block(iron,.523,5.334,8.719,9.226,-.361,-.134)
  for(const s of sides)block(trace,.522+s*1.266,1.988,9.149,9.187,-.181,-.119)
  block(zinc,.489,5.53,9.172,9.291,-.266,-.088)
  block(iron,-2.396,.872,6.344,7.548,-.516,-.311)
  for(const u of [-2.67,-2.172]){
    block(zinc,u,.119,6.434,7.463,-.378,-.226)
    if(fine)nut(steel,u,7.277,-.226,.048)
  }
  block(b.skin,-2.427,1.192,7.595,8.073,-.697,-.214)
  fold(b.skin,-.107,6.236,[[5.597,-.436],[5.597,-.214],[5.755,-.056],[5.948,-.056],[6.141,-.249],[6.141,-.436]],true)
  block(shadow,-.017,5.862,5.762,5.878,-.083,-.038)
  block(foil,-.019,5.261,5.832,5.859,-.052,-.026)
  if(!fine)return
  for(const s of sides){
    const a=.744+s*1.197
    block(shadow,a,.117,8.021,8.178,-1.911,-1.385)
    block(b.skin,a,.079,8.006,8.121,-1.871,-1.301)
  }
}
