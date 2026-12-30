import type { Yard } from '../../urban/admiralty/works'
import { X, Y, Z } from '../../vessel/geometry'
import { basalt, coat, seal, seat, trench } from './section'
import { throat } from './duct'
import { alloy, bloom, brick, casting, fired, oil, slag } from './copperCast'

// The baffles turn the hot air down through a real 45 degree passage.
// Keep the depth and shadow of each bank at range. Close inspection
// reveals the folded wear lip and seam between the replaceable leaves.
function bank(d:Yard,x:number,low:number,high:number,back:number,upper:boolean){
  const span=upper?10.61:13.41
  const depth=upper?7.64:12.48,front=back+depth
  const h=high-low-depth-5
  const count=Math.max(3,Math.round(h/(upper?7.4:10.3)))
  const pitch=h/(count-1),gauge=upper?.912:1.319
  for(let i=0;i<count;i++){
    const y=low+2.5+i*pitch
    d.t.loft(i===0?bloom:d.service,[
      [back,gauge,span,0,depth],[front,gauge,span,0]
    ],[x,y,0],[Z,Y,X])
    if(d.mid)coat(d,i===0?alloy:d.lip,[
      x-span+.53,x+span-.53,y-.44*gauge,y+.32*gauge,front-.32,front+.54])
  }
  if(d.fine)coat(d,slag,[x-.41,x+.41,low-1.74,high+1.74,front-.64,front+.97])
}

// The sulphide furnace and launch-track coolers share the ore district
// palette, but the cold and hot mains occupy different sides of each
// opening. Working floors are defined by manifold positions.
export function coils(d:Yard,x:number,s:number,upper:boolean,z:number){
  const {t,mid,fine}=d
  const lo=upper?622.5:238.38,hi=upper?801.24:603.24
  const w=upper?33.04:40.76
  const face=upper?58.23:73.27
  const back=throat(d,x,(hi+lo)*.5,w,hi-lo,z-.48,face,7.12,
    upper?3.43:4.03,upper?oil:slag,seal)
  // The two lower pairs turn at different elevations. The plenum
  // between floors then steps inwards with the launch guide wall.
  const floors=upper?[636.35,s<0?694.87:721.21,785.16]:
    s<0?[251.07,341.68,483.29,590.16]:[251.07,383.71,518.45,590.16]
  const axis=upper?57.28:72.27
  const reach=upper?9.54:12.64
  const front=upper?61.16:77.45
  const n=fine?20:mid?16:12
  for(let j=1;j<floors.length;j++){
    bank(d,x,floors[j-1]+6.34,floors[j]-6.34,back-.28,upper)
  }
  for(const e of [-1,1]){
    const q=x+reach*e,hot=e===s
    const radius=upper?hot?2.97:2.38:hot?3.86:3.11
    const a=floors[0],b=floors.at(-1)!
    t.pipe(hot?bloom:alloy,[q,a-1.46,axis],[q,b+1.2,axis],radius,n)
    // A full-height pipe seats in the headers at both ends. Midspan
    // expansion joints sit on sliding shoes fixed to the rear wall.
    for(let i=1;i<floors.length;i++){
      const y=floors[i-1]+(floors[i]-floors[i-1])*(hot?.48:.55)
      coat(d,oil,[q-radius-1.21,q+radius+1.21,y-3.49,y+3.49,back-.37,axis-.82],1.43)
      t.pipe(hot?brick:slag,[q,y-4.61,axis],[q,y+4.61,axis],radius+.614,n)
      if(mid)for(const k of [-1,1]){
        const h=y+k*3.87
        t.pipe(d.lip,[q,h-.63,axis],[q,h+.63,axis],radius+.919,n)
      }
    }
  }
  for(const [i,y] of floors.entries()){
    const edge=!i||i===floors.length-1
    casting(d,edge?fired:brick,x,y-6.41,y+6.41,w-3.37,back-.35,front,3.14,.996)
    const cap=x+s*(upper?4.7:6.35)
    coat(d,oil,[cap-6.17,cap+6.17,y-3.18,y+3.18,front-.38,front+.43],1.66)
    if(mid)coat(d,edge?alloy:d.feature,[cap-4.61,cap+4.61,y-.85,y+.85,front+.27,front+.72],.61)
    if(fine)for(const k of [-1,1]){
      const q=x-s*reach
      coat(d,trench,[q-1.56,q+1.56,y+k*2.27-.67,y+k*2.27+.67,front-.19,front+.29],.48)
    }
  }
  if(upper)return
  // Bridge the equipment across the 6.35 m setback. No member of the
  // throat crosses the launch aperture or its inspection galleries.
  const joint=x-s*3.175
  seat(d,oil,[joint-12.46,joint+12.46,593.17,635.64,40.47,58.74],3.15)
  for(const e of [-1,1]){
    const q=joint+e*6.63
    coat(d,e===s?bloom:alloy,[q-3.21,q+3.21,597.61,630.67,58.31,63.25],1.36)
  }
  // The header drops into the service floor behind the 07 nameplate.
  // The west cheek is already supported by a taller lift casing.
  const base=s<0?234.82:207.18
  casting(d,basalt,x,base,249.62,31.73,z-.76,68.59,5.31,1.64)
  if(s>0){
    for(const k of [-1,1]){
      const q=x+k*7.86
      // The port-side connection returns above the warning lantern.
      coat(d,k===s?bloom:alloy,[q-4.15,q+4.15,k<0?218.17:208.68,245.28,68.03,74.16],2.14)
    }
  }
}
