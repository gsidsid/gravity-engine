import type { Capital, Ward } from '../../urban/chart'
import type { Road } from '../../urban/motorways/section'

// The two loading slots occupy the outside lanes at each transfer hall.
// Use the same dimensions for the deck cuts, guides, clearance and cars.
export const reach = 12.8
export const stroke = 7.26
export const offset = 9.94
export const side = 1.609
export const pocket = 3.583
export const dock = .568
export const supply = 19.971
export const groundEnd = 25.739

type Landing = { y:number, rise:number, along:number, across:number, end:1|-1 }
export type Bank = [start:Landing, finish:Landing]
const known = new WeakMap<Capital,WeakMap<Road,Bank|null>>()

function landing(city:Capital,road:Road,end:1|-1):Landing|undefined {
  const [a,y,b,id,role]=road[end===1?0:road.length-1]
  const [A,Y,B]=road[end===1?1:road.length-2]
  const w:Ward|undefined=city.wards[id-1]
  if(role!==2||!w||y!==Y||y-w[4]<39)return
  const [x,z,u,,,,c,s]=w
  // A shaft cannot fit on a bend. Check the measured tangent and the
  // distance remaining to the next crosshead, including skewed sites.
  if(Math.abs((A-a)*s+(B-b)*c)>.002||((A-a)*c-(B-b)*s)*end<56)return
  const along=(a-x)*c-(b-z)*s, across=(a-x)*s+(b-z)*c
  if(Math.abs(across)>.01||Math.abs(along+end*(u-5))>.01||u<52)return
  return { y:w[4]+dock, rise:y-w[4]-dock, along, across, end }
}

// A surveyed through route either has working transfer machines at
// both ends or retains the original terminals. Never punch an orphan
// hole in a deck when a legacy road lacks the terminal metadata.
export function bank(city:Capital,road:Road) {
  let rows=known.get(city)
  if(!rows)known.set(city,rows=new WeakMap())
  let result=rows.get(road)
  if(result!==undefined)return result
  const first=road.length>=3&&landing(city,road,1)
  const last=first&&landing(city,road,-1)
  const end=road[road.length-1]
  if(first&&last&&Math.abs(road[0][1]-end[1])<.001){
    const a=city.wards[road[0][3]-1],b=city.wards[end[3]-1]
    // A vector along the road has to match both shafts, not only the
    // one owning the dispatch timetable.
    if(Math.hypot(a[6]-b[6],a[7]-b[7])<.00001)result=[first,last]
  }
  rows.set(road,result??null)
  return result??null
}
