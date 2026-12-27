import { type Book, interval } from './plan'
import { type Lane, lanes, slab } from '../summits/glacierPlan'
import { landing, trackLevel } from './slipwayBed'
import { type Fitting, station, receiver, clearance } from './slipwayShop'

// Positions and spans are measured in the same coordinate frame as
// the supporting quarry shelf. A separate low survey for each track
// avoids raising the collision floor to the height of its machinery.
const lip=-832
type Service = [bay:number, fitting:Fitting]
const left:Service[][]=[
  [[0,'fire'],[1,'freight'],[3,'tug']],
  [[0,'fire'],[2,'press'],[4,'reel']],
  [[1,'tender'],[2,'fire']],
]
const right:Service[][]=[
  [[1,'cooler'],[2,'fire']],
  [[1,'reel'],[3,'fire'],[5,'press']],
  [[0,'fire'],[2,'cooler']],
]

function edge(book:Book,l:Lane,s:number) {
  const {x,id,stop,u}=l
  // Same pitch as glacierBents. The largest installation is shorter
  // than one reveal. Setbacks at either end keep the ribs accessible.
  const n=id===1?4:id===2?6:3
  const first=stop-1, pitch=(l.lip-86-first)/n
  const axis=x+s*(u-12.825)
  const plan=(s===-1?left:right)[id-1].map(([k,kind])=>{
    const [w,v,h]=clearance[kind]
    const z=first+(k+.5)*pitch+(kind==='fire'?(k===0?14.39:-17.88):s*4.46)
    return {kind,z,solid:interval(axis-w,axis+w,z-v,z+v,trackLevel,trackLevel+h)}
  })
  book('bay '+id+(s===1?' starboard':' port'),plan.map(p=>p.solid),d=>{
    d.g.heatedFloor(()=>{
      for(const p of plan)station(d,axis,trackLevel,p.z,s,p.kind)
    })
  })
}

export function slipways(book: Book) {
  for(const l of lanes){
    const {x,u,id,stop}=l
    book('receiving '+id,[interval(x-u,x+u,stop,lip,slab,slab+.58)],
      d=>d.g.heatedFloor(()=>landing(d,l,lip)))
    edge(book,l,-1)
    edge(book,l,1)
    // The existing pressure leaves have a pair of independent lifts
    // at ±.52(u−13.8). Keep the central stop clear of both lift noses.
    book('backstop '+id,[interval(x-28,x+28,stop+4,stop+31,trackLevel,trackLevel+17.5)],
      d=>d.g.heatedFloor(()=>receiver(d,x,trackLevel,stop+17,id)))
  }
}
