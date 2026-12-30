import type { PortTheme } from '../../berths/reserve'
import type { V } from '../../vessel/geometry'
import { undercity, transferBounds } from '../../urban/admiralty/undercity'
import foundations from '../../urban/admiralty/foundations.json' with { type: 'json' }

// A pocket lies wholly above the existing bottom plane. u crosses a
// beam, v follows its run. The wing beams span from the centre to a tip.
export type Pocket = {u:number, v:number, a:number, b:number, lane:number}
export type End = {u:number, v:number, side:number}
export const insetHeight = 8.4
export function soffitPlan(theme: PortTheme, base: V[]) {
  const y = base[0][1], wing = y < -140
  const across = wing?2:0, along = wing?0:2
  const lat = base.map(p=>p[across]), run = base.map(p=>p[along])
  const u0 = Math.min(...lat), u1 = Math.max(...lat)
  const v0 = Math.min(...run), v1 = Math.max(...run)
  const inner = v0+13, outer = v1-13
  const keep: number[][] = []
  function reserve(x:number,z:number,a:number,b:number) {
    const u=wing?z:x, v=wing?x:z
    const du=(wing?b:a)+5, dv=(wing?a:b)+5
    keep.push([u-du,u+du,v-dv,v+dv])
  }
  // Include even exposed piers with no occupied bank above them. Adjacent
  // mechanical galleries carry their own surveyed lights and headrooms.
  for(const [x,z,r] of foundations[theme].feet) reserve(x,z,r,r)
  for(const member of undercity(theme)) {
    for(const [x,z,a,b,low,high] of transferBounds(member)){
      if(high>=y-4 && low<=y+insetHeight+4)reserve(x,z,a,b)
    }
  }
  keep.sort((a,b)=>a[2]-b[2])
  const bays:Pocket[]=[], ends:End[]=[]
  const centre=(u0+u1)/2, radius=(u1-u0)/2
  const lanes=wing?[-.46,.46]:[-.59,-.19,.19,.59]
  lanes.forEach((fraction,lane)=>{
    const u=centre+radius*fraction
    const a=radius*(wing ? .225 : Math.abs(fraction)>.3 ? .136 : .122)
    const occupied=keep.filter(([start,end])=>end>u-a && start<u+a)
    function span(l:number,h:number){
      if(h-l<64)return
      // Leave full-depth ties in long clear spans. No run has its own
      // arbitrary slant or offset relative to the supporting deck.
      const n=Math.ceil((h-l)/228), length=(h-l-14*(n-1))/n
      for(let j=0;j<n;j++)bays.push({u,v:l+length/2+j*(length+14),a,b:length/2,lane})
      if(l===inner && !occupied.some(r=>r[3]>v0-12&&r[2]<inner))ends.push({u,v:v0,side:-1})
      if(h===outer && !occupied.some(r=>r[3]>outer&&r[2]<v1+12))ends.push({u,v:v1,side:1})
    }
    let cursor=inner
    for(const [,,low,high] of occupied){
      if(low>=outer)break
      if(high<=cursor)continue
      span(cursor,low)
      cursor=high
    }
    span(cursor,outer)
  })
  return {y,wing,bays,ends}
}
