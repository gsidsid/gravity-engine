import type { Yard } from '../../urban/admiralty/works'
import { type Coating, type V, Y } from '../../vessel/geometry'
import { surface } from '../../urban/terminal/profiles'
import { hands, ash, ochre, steel, tar, rubber } from '../interline/section'
import { type Arm, shoulder } from './interlock.ts'
import { type Course, coursePoint, courses, seamCuts, toe } from './interlockDeck.ts'

const under:V=[0,-1,0]

// Split the actual wearing course into asphalt, contact strips and paint.
// A stop bar is part of the graded pavement rather than a flat hovering
// rectangle. Local -s lanes receive cars from the lift and +s return them.
function cuts(a:Arm,d:Yard) {
  const half=[0,.079,.246,7.116,7.284,toe,12.54,12.74,shoulder]
  if(d.mid)for(const lane of [4.5,9.9])for(const s of hands){
    const x=lane+.867*s
    half.push(x-.237,x+.237)
  }
  const full=half.flatMap(p=>[-p,p]).concat(seamCuts(a)).sort((l,r)=>l-r)
  return full.filter((x,i)=>!i||x-full[i-1]>1e-6)
}

function coat(d:Yard,a:Arm,q:number,i:number) {
  const z=Math.abs(q)
  if(i===6&&q*a.s<0&&z>.246&&z<toe)return ash
  if(i>3&&z>.079&&z<.246)return ochre
  if(i>2&&z>12.54&&z<12.74)return ash
  if(i>2&&z>7.116&&z<7.284&&i%2)return ash
  if(d.mid&&[4.5,9.9].some(p=>Math.abs(Math.abs(p-z)-.867)<.237))return rubber
  return tar
}

function edge(d:Yard,a:Arm,rows:Course[],s:number){
  // Both triangular returns share the ring's exact 1.276 m corner.
  const profile:[number,number,Coating][]=[
    [0,0,d.lip],[.069,.276,d.spine],[.31,1.146,d.hull],[.44,1.276,steel],
    [1.655,1.276,d.service],[1.856,1.075,d.spine],[1.856,-.823,d.lip],
    [.939,-1.74,steel],[0,-1.74,d.spine]
  ]
  const at=(i:number,k:number)=>{
    const [off,h]=profile[k]
    return coursePoint(a,rows[i],s*shoulder,h,off)
  }
  for(let i=1;i<rows.length;i++)for(let j=1;j<profile.length;j++){
    const [u,v]=profile[j-1],[x,y,m]=profile[j]
    surface(d.g,m,at(i-1,j-1),at(i,j-1),at(i,j),at(i-1,j),[0,x-u,s*(v-y)])
  }
  for(const i of [0,rows.length-1]){
    const end=profile.map((_,k)=>at(i,k))
    d.t.face(end,d.lip,[i?a.s:-a.s,0,0])
  }
}

export function paving(d:Yard,arm:Arm){
  const rows=courses(arm),widths=cuts(arm,d)
  d.g.heatedFloor(()=>{
    for(let j=1;j<widths.length;j++){
      const l=widths[j-1],r=widths[j]
      for(let i=1;i<rows.length;i++){
        const a=rows[i-1],b=rows[i]
        surface(d.g,coat(d,arm,(l+r)*.5,i),coursePoint(arm,a,l),coursePoint(arm,b,l),
          coursePoint(arm,b,r),coursePoint(arm,a,r),Y)
      }
    }
  })
  // The lower return is closed right up to the existing exposed flank.
  // Follow its 640 mm skirt, retaining the original Warren frame beneath.
  const breaks=[-shoulder,-toe,0,toe,shoulder,...seamCuts(arm)].sort((a,b)=>a-b)
  for(let j=1;j<breaks.length;j++){
    const l=breaks[j-1],r=breaks[j]
    if(r-l<1e-6)continue
    for(let i=1;i<rows.length;i++){
      const p=rows[i-1],q=rows[i]
      surface(d.g,d.spine,coursePoint(arm,p,l,-1.74),coursePoint(arm,q,l,-1.74),
        coursePoint(arm,q,r,-1.74),coursePoint(arm,p,r,-1.74),under)
    }
    for(const i of [0,rows.length-1]){
      const q=rows[i],top=i===0?-.64:0
      surface(d.g,d.lip,coursePoint(arm,q,l,top),coursePoint(arm,q,r,top),
        coursePoint(arm,q,r,-1.74),coursePoint(arm,q,l,-1.74),[i?arm.s:-arm.s,0,0])
    }
  }
  for(const s of hands)edge(d,arm,rows,s)
}
