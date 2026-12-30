import type { Capital, Ward } from '../../urban/chart'
import { address } from '../../urban/chart.ts'
import { frontage, receiving } from '../../urban/promenade/access.ts'
import { reservePiers } from '../../urban/motorways/section.ts'
import { setback, type Footprint } from '../../urban/pavement/survey.ts'
import { connections } from '../connectors/survey.ts'
import { localPoint } from './lines.ts'
import { footway } from './passage.ts'
import { reserves } from './survey.ts'

export type Position=[x:number,y:number,z:number]
export type Entrance={ward:number,x:number,z:number,turn:number,hall:boolean,at:Position}
export type Link={to:number,walk:number,metres:number,time:number}
export type Network={
  links:Link[][], region:Uint16Array, entrances:Map<Ward,Entrance>,
  nearest:Int32Array, distance:Float64Array, toward:Int32Array
}
export type Label=[cost:number,id:number]
/** Binary queue shared by the catchment flood and point-to-point queries. */
export class Queue {
  list:Label[]=[]
  add(cost:number,id:number){
    const heap=this.list
    let i=heap.length
    while(i){
      const p=(i-1)>>1
      if(heap[p][0]<=cost)break
      heap[i]=heap[p]
      i=p
    }
    heap[i]=[cost,id]
  }
  pop(){
    const h=this.list,root=h[0],last=h.pop()!
    if(h.length){
      let i=0
      while(i*2+1<h.length){
        let k=i*2+1
        if(k+1<h.length&&h[k+1][0]<h[k][0])k++
        if(last[0]<=h[k][0])break
        h[i]=h[k]
        i=k
      }
      h[i]=last
    }
    return root
  }
}

const cache=new WeakMap<Capital['wards'],Network>()
const climates=['alpine','badlands','ice'] as const
const key=(x:number,z:number)=>Math.round(x*20)+','+Math.round(z*20)
export function location(w:Ward,x:number,z:number):Position{
  const [a,b]=localPoint(w,x,z)
  return [a,w[4],b]
}

function doorway(city:Capital,i:number):Entrance|undefined {
  const w=city.wards[i],[,,u,v,,,,,start,n,use,roll]=w
  if(!n||use<4)return
  const lots:Footprint[]=[],held:Footprint[]=[]
  const theme=climates[city.gate?.[6]??0]
  reservePiers(city,w,held)
  for(let k=start;k<start+n;k++){
    const house=address(city,k)
    frontage(lots,held,house)
    receiving(held,house,theme)
  }
  held.push(...lots,...(reserves(city,w)??[]))
  // A single civic or corporate complex may fill both street axes.
  // Its front opens onto a perimeter promenade, not a road through
  // the building. Put a public exit alongside that door, facing it.
  if(use===12&&lots.length===1){
    const home=lots[0]
    for(const across of [false,true])for(const hand of [1,-1]){
      const setback=(across?home.u:home.v)+5.85
      for(let j=11;j<(across?v:u)-6;j+=4)for(const side of [1,-1]){
        const x=home.x+(across?hand*setback:side*j)
        const z=home.z+(across?side*j:hand*setback)
        const turn=across?(hand>0?3:1):(hand>0?2:0)
        const a=x-(across?hand*.71:0),b=z-(across?0:hand*.71)
        const l=across?2.54:5.25,d=across?5.25:2.54
        if(Math.abs(a)+l>u-2.1||Math.abs(b)+d>v-2.1)continue
        if(held.some(q=>Math.abs(q.x-a)<q.u+l+.03&&Math.abs(q.z-b)<q.v+d+.03))continue
        return {ward:i,x,z,turn,hall:false,at:location(w,x-(across?2.45*hand:0),z-(across?0:2.45*hand))}
      }
    }
  }
  const {street,cross}=setback(lots)
  function lane(across:boolean){
    const along=across?v:u
    // On a narrow side street the lift backs onto a blind return.
    // The two-metre public aisle passes in front of the doors. Wider
    // corner streets retain a second, independent rear promenade.
    const half=across?(cross<12.285?8.87:8.625):9.475
    const side=(roll&8)?-1:1
    for(let j=0;j<along-50;j+=3){
      const distance=19.5+j
      for(const hand of [side,-side])for(const dir of [hand,-hand]){
        const x=across?hand*half:dir*distance,z=across?dir*distance:hand*half
        const turn=across?(hand>0?3:1):(hand>0?2:0)
        // 1.6 m clear in front, 180 mm behind and 750 mm either end.
        // The front is the face towards the road, on either bank.
        const a=x-(across ? .71*hand : 0),b=z-(across?0:.71*hand)
        const l=across?2.54:5.25,d=across?5.25:2.54
        if(Math.abs(a)+l>u-2.1||Math.abs(b)+d>v-2.1)continue
        if(held.some(q=>Math.abs(q.x-a)<q.u+l+.03&&Math.abs(q.z-b)<q.v+d+.03))continue
        return {ward:i,x,z,turn,hall:false,at:location(w,x-(across?2.45*hand:0),z-(across?0:2.45*hand))}
      }
    }
  }
  return (street>=12.93?lane(false):undefined)??(cross>=10.75?lane(true):undefined)
}

// On a scattered workbus route the terminal may serve a single compact
// village or a strung-out chain of settlements. Choose only doorways
// admitted by the existing pavement survey. A bridge, rack or lift counts
// at its walking time, so nearby but disconnected streets never share a stop.
export function* ruralBoarding(city:Capital, links:Link[][], distance:Float64Array, reach=1460) {
  const {wards}=city
  const extra:Entrance[]=[]
  for(const [,first,count,,,mode] of city.districts??[]){
    if(mode!==3)continue
    const end=first+count
    const needed=new Set<number>()
    for(let j=first;j<end;j++)if(wards[j][9]&&distance[j]>reach)needed.add(j)
    if(!needed.size)continue
    type Candidate={site:Entrance,serves:number[],gain:number[]}
    const available:Candidate[]=[]
    const cost=new Float64Array(count),degree=new Int32Array(count)
    for(let i=first;i<end;i++){
      if((i-first)%36===35)yield
      if(!wards[i][9]||distance[i]<reach*.51)continue
      const site=doorway(city,i)
      if(!site)continue
      const heap=new Queue(),serves:number[]=[],gain:number[]=[]
      cost.fill(Infinity)
      cost[i-first]=Math.hypot(site.x,site.z)
      heap.add(cost[i-first],i)
      while(heap.list.length){
        const [m,j]=heap.pop()
        if(m!==cost[j-first])continue
        if(needed.has(j)){
          serves.push(j)
          degree[j-first]++
          // Prefer an existing junction with short walks to the busiest
          // frontages over a remote leaf covering just its own door.
          gain.push((6+wards[j][9])*(1-.34*m/reach))
        }
        for(const {to,metres} of links[j]){
          const d=m+metres
          if(to<first||to>=end||d>reach||d>=cost[to-first])continue
          cost[to-first]=d
          heap.add(d,to)
        }
      }
      if(serves.length)available.push({site,serves,gain})
    }
    const chosen:Candidate[]=[]
    const served=new Int32Array(count)
    while(needed.size){
      let best=0,place:Candidate|undefined
      for(const q of available){
        let score=0
        for(let k=0;k<q.serves.length;k++){
          const j=q.serves[k]
          if(needed.has(j))score+=q.gain[k]*(1+2/degree[j-first])
        }
        if(score>best){place=q;best=score}
      }
      if(!place)break
      chosen.push(place)
      for(const j of place.serves){
        needed.delete(j)
        served[j-first]++
      }
    }
    // Reclaim redundant entrances on overlapping branches. Retain every
    // original terminal and the last feasible boarding option for each ward.
    for(let i=chosen.length-1;i>=0;i--){
      const {site,serves}=chosen[i]
      if(serves.every(j=>served[j-first]>1)){
        for(const j of serves)served[j-first]--
      }else extra.push(site)
    }
    yield
  }
  return extra
}

/** Survey real street mouths, including return galleries and vertical
 * connections. Two streets close in plan have no implicit connection. */
export function* interchangeSteps(city:Capital):Generator<void,Network> {
  const {wards,walks}=city
  const saved=cache.get(wards)
  if(saved)return saved
  const n=wards.length,region=new Uint16Array(n),distance=new Float64Array(n).fill(Infinity)
  const nearest=new Int32Array(n).fill(-1),toward=new Int32Array(n).fill(-1)
  const links:Link[][]=wards.map(()=>[])
  const entrances=new Map<Ward,Entrance>()
  const ends=new Map<string,number>()
  for(const [area,first,count] of city.districts??[])region.fill(area,first,first+count)
  for(let i=0;i<n;i++){
    const [x,z,u,v,,,c,s]=wards[i]
    for(const k of [-1,1]){
      ends.set(key(x+k*u*c,z-k*u*s),i)
      ends.set(key(x+k*v*s,z+k*v*c),i)
    }
    if((i&511)===511)yield
  }
  for(let k=0;k<walks.length;k++){
    const [x,y,z,a,h,b,width,mode]=walks[k]
    // Only road bridges with a protected pavement have a pedestrian edge.
    if(mode===0&&!footway(mode,width))continue
    const i=ends.get(key(x,z)),j=ends.get(key(a,b))
    if(i===undefined||j===undefined||i===j||region[i]!==region[j])continue
    const from=wards[i],to=wards[j]
    const walk=Math.hypot(x-from[0],z-from[1])+Math.hypot(a-to[0],b-to[1])
    const horizontal=Math.hypot(x-a,z-b),rise=Math.abs(h-y)
    const run=Math.hypot(horizontal,rise)
    const time=mode===4?26+run/9:mode===2?18+horizontal/1.4+rise/3.2:
      mode===3?16+horizontal/1.4+rise/2.35:run/1.4
    const metres=walk+time*1.4
    links[i].push({to:j,walk:k,metres,time:walk/1.4+time})
    links[j].push({to:i,walk:k,metres,time:walk/1.4+time})
    if((k&511)===511)yield
  }
  // A surveyed transfer core has two actual open sills. A decorative
  // undercroft with no installed connector does not count as a route.
  for(const [k,connection] of connections(city)){
    const {lower:i,upper:j,run,rise}=connection
    if(region[i]!==region[j])continue
    const time=18+rise/3.2+(run+wards[i][3]+wards[j][3])/1.4
    const metres=time*1.4
    links[i].push({to:j,walk:-k-1,metres,time})
    links[j].push({to:i,walk:-k-1,metres,time})
  }
  const heap=new Queue()
  function open(site:Entrance) {
    const k=site.ward
    entrances.set(wards[k],site)
    distance[k]=Math.hypot(site.x,site.z)
    nearest[k]=k
    toward[k]=-1
    heap.add(distance[k],k)
  }
  // Revisit only the vertices improved by a new candidate entrance.
  function* improve(){
    let q=0
    while(heap.list.length){
      const [cost,i]=heap.pop()
      if(cost!==distance[i])continue
      for(const link of links[i]){
        const j=link.to,d=cost+link.metres
        if(d>=distance[j])continue
        distance[j]=d
        nearest[j]=nearest[i]
        toward[j]=i
        heap.add(d,j)
      }
      if(++q%256===0)yield
    }
  }
  for(const [a,b] of city.trunks??[])for(const i of [a,b]){
    open({ward:i,x:-59,z:-40,turn:0,hall:true,at:location(wards[i],-59,-15)})
  }
  yield* improve()
  const rank=(i:number)=>4*links[i].length+wards[i][9]+(wards[i][11]&2)*4
  const order=Array.from(wards.keys()).sort((a,b)=>rank(b)-rank(a)||a-b)
  const rural=new Set(city.districts?.filter(d=>d[5]===3).map(d=>d[0]))
  let count=0
  for(const i of order){
    const limit=rural.has(region[i])?Infinity:region[i]?1120:860
    if(!wards[i][9]||distance[i]<=limit)continue
    const site=doorway(city,i)
    if(!site)continue
    open(site)
    yield* improve()
    if(++count%20===0)yield
  }
  // Preserve the ordering and catchments of the capital and its towns.
  // The additional street lifts reach the same local branch reservation
  // as ordinary secondary stops and never cross a green belt directly.
  const extra=yield* ruralBoarding(city,links,distance)
  for(const stop of extra)open(stop)
  if(extra.length)yield* improve()
  const plan={links,region,entrances,distance,nearest,toward}
  cache.set(wards,plan)
  return plan
}

/** The drawing pass calls interchangeSteps first. A standalone planning
 * query can also use the survey without creating a scene or a renderer. */
export function interchanges(city:Capital):Network{
  const saved=cache.get(city.wards)
  if(saved)return saved
  const survey=interchangeSteps(city)
  for(;;){const result=survey.next();if(result.done)return result.value}
}
export function streetEntrance(w:Ward,city:Capital) {
  return cache.get(city.wards)?.entrances.get(w)
}
