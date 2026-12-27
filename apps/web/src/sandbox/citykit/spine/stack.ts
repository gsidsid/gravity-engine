import { tile } from '../../port/kit'
import { type Bay, hatch, rib } from './bays'
import { up, down, ink, zinc } from '../../urban/admiralty/works'

// The clear distance is shared between the two inhabited wings. The
// middle bay carries fixed lifts, services and air distribution. All
// openings have a sill, head and returns. The window survey never gets
// a large sheet of glass hidden behind another layer of opaque skin.
export function occupiedBand(f:Bay,id:number,glass:number,a:number,b:number,
  floor:number,head:number,z:number) {
  const {d,at,n,key,use}=f
  const {ice,dry,mid,fine,spine,lip,hull,p,service,quad}=d
  const w=b-a,h=head-floor
  if(w<18 || h<5.6 || z<.42){
    f.sheet(id,glass,a,b,floor,head,z)
    return
  }
  const front=f.side===4
  const flank=f.side===2||f.side===6
  const central=Math.min(w*.28,use==='core'?ice?28:dry?32:24:39)
  const edge=Math.min(10,w*(flank?.098:dry?.047:.067))
  const c=(a+b)*.5
  const span=(w-central)*.5-edge
  const cut=span>36
  const jamb=cut?Math.min(5.32,.143*span):0
  const bays=cut?2:1
  const opening=(span-jamb)/bays
  const depth=Math.min(z*.43,w*.045,h*.081,ice?1.86:dry?2.53:1.94)
  const throat=z+depth
  const stride=ice?21:dry?17:19
  const runs=Math.max(1,Math.min(8,Math.round(h/stride)))
  const pitch=h/runs
  const belt=Math.min(.16*pitch,2.32)
  const one=ice?d.alum:use==='core'?hull:d.spine
  const panel=f.wall
  panel(one,a,a+edge,floor,head,z)
  panel(one,b-edge,b,floor,head,z)
  panel(use==='core'?p.frame:service,c-central*.5,c+central*.5,floor,head,z)
  if(mid){
    const breadth=Math.min(central*.18,2.67)
    const loom=flank||use==='shaft'
    const face=ice?d.alum:dry?service:spine
    for(const side of [-1,1]){
      const x=c+side*central*.349
      rib(f,[[x,floor+.121],[x,head-.118]],z,.595*depth,breadth,face)
      if(fine&&loom&&central>8) {
        const q=x-side*.091*breadth
        d.t.pipe(zinc,at(q,floor+.254,z-depth*.48),at(q,head-.251,z-depth*.48),Math.min(breadth*.19,depth*.197),8)
      }
    }
    // Folded covers on the lift chase lift out independently. A return
    // air grille is fastened to the centre of every second cover.
    if(central>5)for(let i=0;i<runs;i++){
      const y=floor+pitch*(i+.5)
      const width=central*.436
      const high=.87*pitch
      const reach=depth*.456
      const vent=(i+key)%3!==0
      hatch(f,c,y,width,high,z,reach,vent?spine:lip)
      if(!vent||!fine)continue
      const l=c-.39*width,r=c+.39*width
      const y0=y-.27*high,y1=y+.194*high
      const seat=z-reach
      f.sheet(tile.vent,dry?0x4a4240:ice?0x465565:0x334544,l,r,y0,y1,seat-.012)
      const bars=Math.max(2,Math.min(6,Math.round(high/2.8)))
      for(let step=0;step<bars;step++){
        const v=y0+(step+.5)*(y1-y0)/bars
        d.t.beam(lip,at(l-.042,v,seat),at(r+.042,v,seat),.123,.29)
      }
      if(front&&key%3===0){
        const x=c+.327*width
        d.t.beam(d.dim,at(x,y+.296*high,seat+.026),at(c-.088*width,y+.296*high,seat+.026),.092,.166)
      }
    }
  }
  for(const hand of [-1,1]){
    const l=hand===1?c+central*.5:a+edge
    if(cut)panel(f.coat,l+opening,l+opening+jamb,floor,head,z)
    for(let bay=0;bay<bays;bay++){
      const left=l+bay*(opening+jamb),right=left+opening
      // Full jambs run through the belt course and meet its end grain.
      const cheek=hand===-1?lip:spine
      for(let i=0;i<runs;i++){
        const v=floor+i*pitch
        const low=v+belt*.62,high=v+pitch-belt*.38
        const skin=i%3===1?spine:ice?service:lip
        panel(skin,left,right,v,low,z)
        panel(p.frame,left,right,high,v+pitch,z)
        quad(d.lip,at(left,low,z),at(right,low,z),at(right,low,throat),at(left,low,throat),up)
        quad(ink,at(left,high,z),at(right,high,z),at(right,high,throat),at(left,high,throat),down)
        for(const x of [left,right])quad(cheek,at(x,low,z),at(x,high,z),at(x,high,throat),at(x,low,throat),x===left?f.tangent:f.opposite)
        f.sheet(id,glass,left,right,low,high,throat)
        if(!mid)continue
        const count=Math.max(1,Math.round(opening/(fine?7.89:16.41)))
        for(let j=1;j<count;j++) {
          const x=left+opening*j/count
          quad(d.lip,at(x-.152,low,throat),at(x-.152,high,throat),at(x-.152,high,throat-depth*.71),at(x-.152,low,throat-depth*.71),f.opposite)
          quad(p.frame,at(x+.152,low,throat),at(x+.152,high,throat),at(x+.152,high,throat-depth*.71),at(x+.152,low,throat-depth*.71),f.tangent)
          panel(spine,x-.152,x+.152,low,high,throat-depth*.71)
        }
        if(fine && opening>12){
          const width=right-left-.43
          const mouth=z-depth*(dry?.371:.139)
          const height=Math.min(belt*.208,.251)
          const top=low-.086
          const x=left+.215
          // A thin projecting weather break. Its top is uniformly level.
          quad(lip,at(x,top,z),at(x+width,top,z),at(x+width,top,mouth),at(x,top,mouth),up)
          quad(p.dark,at(x,top-height,z),at(x+width,top-height,z),at(x+width,top-height,mouth),at(x,top-height,mouth),down)
          quad(skin,at(x,top,mouth),at(x+width,top,mouth),at(x+width,top-height,mouth),at(x,top-height,mouth),n)
          for(const r of [x,x+width])quad(spine,at(r,top,z),at(r,top,mouth),at(r,top-height,mouth),at(r,top-height,z),r===x?f.opposite:f.tangent)
        }
      }
    }
  }
}
