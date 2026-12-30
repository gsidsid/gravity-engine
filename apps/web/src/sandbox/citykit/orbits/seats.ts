import { between, type Loop } from './alignment.ts'
import type { District } from './land'
import type { Span, Support } from './survey'

export const eccentricity=4.185
const pitch=312
const limit=464
const setback=141
const order=[0,-.5,.5,-1,1]

export function stemAxes(p:Support){
  const w=p.ward
  if(!p.aligned||!w)return {c:p.dx,s:-p.dz}
  return p.turn?{c:w[7],s:-w[6]}:{c:w[6],s:w[7]}
}

/** Recover the masonry returns that the regional footing grid skips.
 * The 9 m blind strip of a ward only gives a sub-metre interval once
 * construction clearances are deducted. Search just the long gaps,
 * preferring an ordinary axial load and a uniform span schedule. */
export function* intermediateSteps(path:Loop,land:District,posts:Support[]){
  const {marks,length}=path
  const found:Support[]=[]
  const sample=(at:number,rescue:boolean):Support|undefined=>{
    const station=at>=length?at-length:at
    let i=0,j=marks.length
    while(i+1<j){
      const k=(i+j)>>>1
      if(station<marks[k].station)j=k
      else i=k
    }
    const a=marks[i],b=marks[j%marks.length]
    if(a.opening)return
    const f=(station-a.station)/a.length
    const p=between(a,b,f),y=a.y+f*(b.y-a.y)
    for(const hand of order){
      const x=p.x-hand*a.dz*eccentricity,z=p.z+hand*a.dx*eccentricity
      const seat=land.returnSeat(x,z)
      if(seat&&y-seat.level>=34)
        return {x,y,z,station,hand,...seat,dx:a.dx,dz:a.dz,aligned:true}
      // A narrow, unbuilt cutting can sit entirely between samples of
      // the ordinary 7.5 m pile grid. Use the same full-width clearance
      // as an ordinary buried pile, including the heel of a shifted shoe.
      if(rescue){
        const pile=land.footing(x,z)
        if(pile&&!pile.ward&&y-pile.level>=34)
          return {x,y,z,station,hand,...pile,dx:a.dx,dz:a.dz}
      }
    }
  }
  let tested=0
  for(let i=0;i<posts.length;i++){
    let start=posts[i].station
    const end=posts[i+1]?.station??posts[0].station+length
    while(end-start>limit){
      const bays=Math.max(2,Math.round((end-start)/pitch))
      const target=start+(end-start)/bays
      const low=start+setback,high=end-setback
      const rescue=end-start>900
      let support:Support|undefined
      for(let step=0;target+step<high||target-step>low;step+=.475){
        if((++tested & 255)===0)yield
        if(target+step<high)support=sample(target+step,rescue)
        if(!support&&step&&target-step>low)support=sample(target-step,rescue)
        if(support)break
      }
      if(!support)break
      found.push(support)
      start=support.station+(support.station<start?length:0)
    }
  }
  posts.push(...found)
  posts.sort((p,q)=>p.station-q.station)
}

export function intermediate(path:Loop,land:District,posts:Support[]){
  const work=intermediateSteps(path,land,posts)
  while(!work.next().done){ /* synchronous placement survey */ }
}

/** A crossing longer than nearly two normal bays gets twin full-depth
 * webs, starting and ending at a real bearing. Carry each end through
 * its transverse cut to form a short backspan, including over lap zero. */
export function crossings(length:number,posts:Support[],spans:Span[]){
  if(!posts.length)return
  const n=posts.length
  const long=posts.map((p,i)=>{
    const next=posts[(i+1)%n]
    if(next.station-p.station+(i+1===n?length:0)<=565)return false
    p.web=next.web=true
    return true
  })
  let i=0
  for(const span of spans){
    const {a}=span
    while(i<n&&posts[i].station<=a.station)i++
    if(long[(i+n-1)%n]||(i<n&&posts[i].station<a.station+a.length&&long[i]))
      span.web={start:false,end:false}
  }
  for(const [k,p] of spans.entries())if(p.web){
    p.web.start=!spans[(k+spans.length-1)%spans.length].web
    p.web.end=!spans[(k+1)%spans.length].web
  }
}
