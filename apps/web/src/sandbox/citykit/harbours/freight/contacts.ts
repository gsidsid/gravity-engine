import type { Envelope } from '../../../urban/admiralty/undercity'
import {
  type Cell, type Region, cart, decks, endWalls, exitLeft, exitRight, far, flight, flightRise, flights, head,
  land, levels, lower, mouths, near, openings, stair, step, steps, upper,
} from './plan.ts'

// Six disjoint remainders preserve the complete original wall, including
// the one-metre pier and two-metre gallery backing outside the openings.
function carve(a:Cell,q:Cell):Cell[] {
  const l=Math.max(a[0],q[0]),r=Math.min(a[1],q[1])
  const b=Math.max(a[2],q[2]),f=Math.min(a[3],q[3])
  const y=Math.max(a[4],q[4]),t=Math.min(a[5],q[5])
  if(l>=r||b>=f||y>=t)return [a]
  const parts:Cell[]=[]
  if(a[0]<l)parts.push([a[0],l,a[2],a[3],a[4],a[5]])
  if(r<a[1])parts.push([r,a[1],a[2],a[3],a[4],a[5]])
  if(a[2]<b)parts.push([l,r,a[2],b,a[4],a[5]])
  if(f<a[3])parts.push([l,r,f,a[3],a[4],a[5]])
  if(a[4]<y)parts.push([l,r,b,f,a[4],y])
  if(t<a[5])parts.push([l,r,b,f,t,a[5]])
  return parts
}

function stairs(cells:Cell[]){
  // Emit tread contacts once, even where a landing occupies all three
  // structural hosts. Both escape landings meet the .234 sill exactly.
  for(let k=0;k<=flights;k++){
    const y=lower+k*flightRise
    cells.push([...land(k),y-.291,y])
    if(k===flights)break
    for(let i=0;i<steps;i++)cells.push(step(k,i))
    const {x}=flight(k)
    for(const s of [-1,1]){
      const a=x+1.876*s
      cells.push([a-.065,a+.065,near,far,y-.31,y+flightRise+1.157])
    }
  }
  // The car is held at the lower stop. Survey its roof truss and the
  // closed barrier at the other stop, retaining the clear loading bay.
  cells.push(...endWalls,[-764.359,-763.641,near,far,lower,upper+head])
  cells.push([...cart,lower+12,lower+13.741],
    [cart[0],cart[1],-38.425,-37.75,upper,upper+12],
    [stair[0],stair[1],near,far,upper+2.81,upper+3.17])
}

const saved=new Map<Region,Envelope[]>()
export function freightBounds(region:Region,original:Envelope[]):Envelope[]{
  const known=saved.get(region)
  if(known)return known
  let cells=original.map(([x,z,u,v,y,t]):Cell=>[x-u,x+u,z-v,z+v,y,t])
  for(const gap of openings())cells=cells.flatMap(q=>carve(q,gap))
  if(region==='shaft')stairs(cells)
  for(const deck of decks){
    if((deck==='lower'?'shaft':'upper')!==region)continue
    const z=mouths[deck],y=levels[deck]
    cells.push([exitLeft,exitRight,z+.041,z+.211,y,y+1.212])
  }
  const result=cells.map(([l,r,b,f,y,t]):Envelope=>[(l+r)*.5,(b+f)*.5,(r-l)*.5,(f-b)*.5,y,t])
  saved.set(region,result)
  return result
}
