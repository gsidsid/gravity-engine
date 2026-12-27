import type { Capital, Range, Ward } from '../../urban/chart'
import type { StationBox } from '../../simulation/sites'
import type { Road } from '../../urban/motorways/section'
import { alignmentSteps, between, exchange, type Junction, type Loop, type Mark } from './alignment.ts'
import { districtSteps, type District } from './land.ts'
import { crossings, eccentricity, intermediateSteps, stemAxes } from './seats.ts'

export type Lamp = {x:number,z:number,y:number,dx:number,dz:number}
export { eccentricity }
export type Support = Lamp & {level:number, station:number, hand:number, ward?:Ward, aligned?:boolean, turn?:boolean, web?:boolean}
export type Span = { a:Mark,b:Mark,web?:{start:boolean,end:boolean} }
export type Orbit = Loop & { posts:Support[], spans:Span[], lamps:Lamp[] }
export type Plan = { loops:Orbit[], joins:Map<Road,Map<number,Junction>> }
const cache=new WeakMap<Capital['wards'],Plan>()
const empty:Plan={loops:[],joins:new Map()}

function* structure(path:Loop,land:District) {
  const posts:Support[]=[],spans:Span[]=[],lamps:Lamp[]=[]
  let last=-186,lit=-47
  const points=path.marks
  for(const [i,a] of points.entries()){
    if((i&127)===127)yield
    const b=points[(i+1)%points.length]
    spans.push({a,b})
    if(!a.opening){
      const n=Math.max(1,Math.round(a.length/84))
      for(let j=0;j<n;j++){
        const f=(j+.5)/n,at=a.station+f*a.length
        if(at<lit+66||at>path.length-42)continue
        lit=at
        const p=between(a,b,f)
        lamps.push({x:p.x-a.dz*6.483,z:p.z+a.dx*6.483,y:a.y+f*(b.y-a.y),dx:a.dx,dz:a.dz})
      }
    }
    if(a.opening||a.station+a.length<last+298)continue
    const n=Math.ceil(a.length/7.5)
    for(let j=0;j<n;j++){
      const f=j/n,station=a.station+a.length*f
      if(station<last+298||station>path.length-156)continue
      const p=between(a,b,f),y=a.y+(b.y-a.y)*f
      // Seek an adjacent seat only on a long span. A cranked head
      // stays within the swept corridor, with a plumb column below.
      let hand=0,x=p.x,z=p.z,seat=land.footing(x,z)
      if(!seat&&station-last>=380)for(const side of [-1,1]){
        x=p.x-side*a.dz*eccentricity
        z=p.z+side*a.dx*eccentricity
        seat=land.footing(x,z)
        if(seat){hand=side;break}
      }
      if(!seat||y-seat.level<34)continue
      last=station
      posts.push({x,z,y,...seat,station,hand,dx:a.dx,dz:a.dz})
      break
    }
  }
  yield* intermediateSteps(path,land,posts)
  crossings(path.length,posts,spans)
  return {...path,posts,spans,lamps}
}

/** The two belts use opposite hands of the existing arterial roads.
 * A fresh capital has a different terrain profile, street grid, set of
 * supports and lane openings. No road indices survive a new drawing. */
export function* orbitSteps(city:Capital): Generator<void,Plan> {
  if(!city.motorways?.length||!city.houses?.length)return empty
  const known=cache.get(city.wards)
  if(known)return known
  const land=yield* districtSteps(city)
  const result:Plan={loops:[],joins:new Map()}
  for(const outer of [false,true]){
    const course=yield* alignmentSteps(city,land,outer)
    if(!course)continue
    yield
    const loop=yield* structure(course,land)
    yield
    result.loops.push(loop)
    for(const p of loop.joints){
      const line=city.motorways[p.road]
      let cuts=result.joins.get(line)
      if(!cuts)result.joins.set(line,cuts=new Map())
      cuts.set(p.station,p)
    }
    // Reserve the first belt before selecting the second alignment.
    if(!outer)for(const {a,b} of loop.spans){
      land.crossing(a,b,Math.max(a.y,b.y))
      // Protect the host motorway's median and the far-side launch
      // lane against a second exchange at the same road station.
      if(a.opening){
        const off={x:a.x+34*a.dz,z:a.z-34*a.dx}
        land.crossing(a,off,a.y)
      }
    }
  }
  // A synchronous collision query may have finished while the renderer
  // yielded. Keep one shared, complete plan in that case.
  const finished=cache.get(city.wards)
  if(finished)return finished
  cache.set(city.wards,result)
  return result
}

export function orbits(city:Capital): Plan {
  const known=cache.get(city.wards)
  if(known)return known
  const work=orbitSteps(city)
  let piece=work.next()
  while(!piece.done)piece=work.next()
  return piece.value
}

export function* orbitBoxes(city:Capital,range?:Range):Generator<{box:StationBox}> {
  for(const loop of orbits(city).loops){
    for(const {a,b} of loop.spans){
      const midX=(a.x+b.x)*.5,midZ=(a.z+b.z)*.5
      if(range&&Math.max(Math.abs(range.x-midX),Math.abs(range.z-midZ))>range.radius+a.length*.5+11)continue
      const n=Math.max(1,Math.ceil(Math.abs(b.y-a.y)/3.6))
      for(let j=0;j<n;j++){
        const t=(j+.5)/n,{x,z}=between(a,b,t)
        const y=a.y+(b.y-a.y)*t,h=Math.abs(b.y-a.y)/n
        const u=a.length/(2*n)+.63,base=y-h*.5
        yield {box:[x,z,u,6.49,base-9.62,h+9.62,a.dx,-a.dz]}
        for(const side of [-1,1]){
          if(side<0&&a.opening)continue
          const v=side*6.16
          // Stop at the transverse joint, not the bounding rectangle
          // of the splayed chord. Otherwise a phantom shoulder projects
          // into the last 40 cm of open pavement.
          const head=side<0&&j===0&&a.t===exchange*.5?.199:.63
          const tail=side<0&&j===n-1&&b.t===-exchange*.5?.199:.63
          const move=(tail-head)*.5
          yield {box:[x-v*a.dz+a.dx*move,z+v*a.dx+a.dz*move,
            a.length/(2*n)+(head+tail)*.5,.381,base,h+1.31,a.dx,-a.dz]}
        }
      }
    }
    for(const post of loop.posts){
      const {x,y,z,level,dx,dz,hand}=post
      if(range&&Math.max(Math.abs(range.x-x),Math.abs(range.z-z))>range.radius+13)continue
      const {c,s}=stemAxes(post),tall=Math.abs(hand)===1
      yield {box:[x,z,3.12,3.44,level,y-level-(tall?15.69:12),c,s]}
      const u=hand*dz*eccentricity,v=-hand*dx*eccentricity
      yield {box:[x+u,z+v,3.59,6.32,y-14.52,6.41,dx,-dz]}
      if(tall)yield {box:[x+.5*u,z+.5*v,3.32,3.65,y-18.12,6.87,dx,-dz]}
    }
    for(const {x,y,z,dx,dz} of loop.lamps){
      if(range&&Math.max(Math.abs(range.x-x),Math.abs(range.z-z))>range.radius+7)continue
      yield {box:[x,z,.52,.47,y-1.16,13.71,dx,-dz]}
      yield {box:[x+1.74*dz,z-1.74*dx,2.34,1.51,y+11.21,1.54,dx,-dz]}
    }
  }
}
