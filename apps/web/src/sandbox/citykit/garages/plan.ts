import { address, type Capital, type Ward } from '../../urban/chart.ts'
import { reservePiers } from '../../urban/motorways/section.ts'
import { reserves } from '../mobility/survey.ts'
import { plazaPlan } from '../projectors/survey.ts'
import { salesSites } from './salesPlan.ts'
import type { V } from '../../vessel/geometry'
import sizes from '../../urban/fronts/sizes.json' with { type: 'json' }

/** A flush crossing in metres along the road. X is signed in ward axes.
 * side is the sign of Z, edge the distance from road centre to threshold.
 * The taper belongs outside the clear half-width on each side. */
export type Driveway={x:number,side:-1|1,edge:number,half:number}
export type GaragePlot=Driveway&{i:number,family:number,variant:number,ev:ReturnType<typeof garageEV>}
export const garageAxis=-12.8
export const rampX=-14.26
export const rampHalf=3.59
export const bayFloor=.038
export const step=(inset:number)=>Math.min(1,Math.max(0,inset/1.24))*bayFloor
export const isGarage=(family:number,variant:number)=>family>=99&&family<=101&&(variant===1||variant===2||variant===3)

/** Sockets use building coordinates. Approach runs from the road edge to
 * the midpoint of the indexing table, nose facing -Z. TurnIn and TurnOut
 * include the road-lane arc. Leave facing +Z after a half turn on the
 * table, then turn toward the same -X lane without reversing into traffic. */
export function garageEV(family:number,edge=13){
  const v=sizes[family-90][1],gap=edge-6.07
  const bay:V=[-7.17,bayFloor,v-7.66]
  const charger:V=[-4.535,bayFloor,v-3.69]
  const connector:V=[-4.791,1.189,v-3.222]
  const interaction:V=[-4.47,bayFloor,v-2.121]
  const approach:V[]=[]
  // Tangent to the westbound 2.35 m lane, then a six metre entering
  // radius. Begin the small offset to the table after the turn straightens.
  const radius=6.1,lead=-8.79,join=gap+3.72-radius
  // The six metre road turn is the tightest steering input even on
  // an 11 m setback. At greater setbacks the straight run stays longer.
  const merge=Math.max(4.48,7.79-join)
  const arc=(q:number):V=>[lead+radius*(1-Math.sin(q)),0,v+join+radius*Math.cos(q)]
  const crossing=Math.acos((gap-join)/radius)
  const turnIn:V[]=[]
  for(let i=0;i<16;i++)turnIn.push(arc(crossing*i/16))
  for(let i=0;i<8;i++)approach.push(arc(crossing+(Math.PI*.5-crossing)*i/8))
  const sample=(t:number)=>{
    const q=Math.min(1,Math.max(0,(t+join)/(join+merge)))
    const x=lead+(bay[0]-lead)*q*q*(3-2*q)
    approach.push([x,step(t),v-t])
  }
  for(let i=0;i<8;i++)sample(-join*(1-i/8))
  for(let i=0;i<8;i++)sample(1.24*i/8)
  for(let i=0;i<12;i++)sample(1.24+(merge-1.24)*i/12)
  sample(merge)
  sample(5.96)
  approach.push(bay)
  turnIn.push(...approach)
  const turnOut:V[]=[]
  for(let i=turnIn.length-1;i>=0;i--){
    const [x,y,z]=turnIn[i]
    turnOut.push(i<24?[2*lead-x,y,z]:turnIn[i])
  }
  return {bay,charger,connector,interaction,approach,turnIn,turnOut,
    edgeIndex:16,exitIndex:approach.length-1,turnRadius:2.91}
}

const drawings=new WeakMap<Ward,GaragePlot|null>()
// Preserve the public walk down the middle of the property. Only the
// former kiln, filter house and maintenance plots can take an automobile
// workshop. No residential, public, plaza or perpendicular promenade lots.
function commission(city:Capital,w:Ward):GaragePlot|undefined{
  const [X,Z,u,,,,,,start,count,use,packed]=w
  if(use<4||use>7||!count)return
  for(let i=start;i<start+count;i++){
    const family=i<city.houses.length?city.houses[i][5]:city.frontage![i-city.houses.length]>>>21
    if(family<99||family>101)continue
    const [a,b,,d,,,k,turn]=address(city,i)
    if((turn&1)||k!==0)continue
    const side=turn===0?-1:1
    const x=a-side*garageAxis,edge=b*side-d,half=6.85
    if(edge<11||edge>16||Math.abs(x)<37||Math.abs(x)>u-47)continue
    // The opposite bank of each trunk can carry a scheduled shelter.
    if((packed&2)&&side*x<0)continue
    let seed=packed^Math.imul(i+71,0x1a96af7d)^Math.imul(Math.round(X-Z),0x5bd1e995)
    seed=Math.imul(seed^(seed>>>15),0x85ebca6b)
    if(((seed^(seed>>>13))>>>0)%100>=19)continue
    if(plazaPlan(city).at.has(w))return
    const room:{x:number,z:number,u:number,v:number}[]=[]
    reservePiers(city,w,room)
    const rail=reserves(city,w)
    if(rail)room.push(...rail)
    const blocked=(a:number,b:number,p:number,q:number)=>
      Math.abs(a-x)<p+half+1.34&&Math.abs(b-side*(edge+6.07)*.5)<q+(edge-6.07)*.5+.03
    if(room.some(o=>blocked(o.x,o.z,o.u,o.v)))continue
    let occupied=false
    for(let j=start;j<start+count;j++)if(i!==j){
      const [c,z,p,q,,,,t]=address(city,j)
      if(blocked(c,z,t%2?q:p,t%2?p:q)){occupied=true;break}
    }
    if(!occupied)return {i,family,variant:1,x,side,edge,half,ev:garageEV(family,edge)}
  }
}

/** The pavement, traffic and construction workers can run in any order.
 * A plaza's street copy retains the same Ward and address sequence. */
function workshop(city:Capital,w:Ward):GaragePlot|undefined{
  let saved=drawings.get(w)
  if(saved===undefined){
    saved=commission(city,w)??null
    drawings.set(w,saved)
  }
  return saved??undefined
}

export function salesPlan(city:Capital){
  return salesSites(city,workshop)
}

export function garagePlot(city:Capital,w:Ward):GaragePlot|undefined{
  const site=workshop(city,w)
  return site && (salesPlan(city).get(site.i)??site)
}
