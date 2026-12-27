import type { Capital } from '../../urban/chart'
import type { Road } from '../../urban/motorways/section'
import type { Junction, Mark } from './alignment'
import type { Orbit, Support } from './survey'
import type { Section } from './traffic'

const reach=24400
type Owner={posts:Set<Support>,mouths:Junction[]}

/** The road section owns both end bearings of every span that it
 * crosses. An opening also owns its host through-road while on screen.
 * Work out the relationships once, including across station zero. */
export function visibility(city:Capital,loops:Orbit[],chunks:Section[]){
  const index=new Map<Mark,Owner>()
  const groups=chunks.map(chunk=>{
    const group:Owner={posts:new Set(),mouths:[]}
    for(const {a} of chunk.spans){
      index.set(a,group)
      if(a.opening)group.mouths.push(a.opening)
    }
    return group
  })
  for(const {posts,spans} of loops){
    const n=posts.length
    if(!n)continue
    let j=0
    for(const {a} of spans){
      const group=index.get(a)!
      while(j<n&&posts[j].station<=a.station)j++
      group.posts.add(posts[(j+n-1)%n])
      // The last bearing can lie in the following batch. Keep it even
      // if its own position lies outside the nominal distance limit.
      while(j<n&&posts[j].station<a.station+a.length)group.posts.add(posts[j++])
      group.posts.add(posts[j%n])
    }
  }
  const posts=new Set<Support>(),hosts=new Set<Road>(),openings=new Set<Junction>()
  function begin(){
    posts.clear()
    hosts.clear()
    openings.clear()
  }
  function within(i:number,distance:number){
    if(distance>reach)return false
    // A low camera can see a shaft without seeing the deck overhead.
    // Keep the individual shaft frustum test independent of the deck.
    for(const p of groups[i].posts)posts.add(p)
    return true
  }
  function show(i:number){
    for(const q of groups[i].mouths){
      const road=city.motorways?.[q.road]
      if(!road)continue
      openings.add(q)
      hosts.add(road)
    }
  }
  return {begin,within,show,posts,hosts,openings}
}
