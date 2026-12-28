import sizes from '../../urban/commons.json' with { type: 'json' }
import { drawing } from '../../urban/commons/commission.ts'

export type CourtEntry = {
  x:number; z:number; c:number; s:number; half:number; kind:'walk'|'door'|'drive'
}
export type Parked = {x:number; y:number; z:number; c:number; s:number; id:number}

// These short drives have direct access to the street. No wheels or
// bumpers on the public way, no motor traffic through the garden gates.
// A negative cell is empty. The same register supplies the kerb cut,
// wheel seats and drawing, with each entry referring to a built facade.
type Drive = [centre:number, length:number, pitch:number, cars:number[], reverse?:number]
const drives:Partial<Record<number,Drive>> = {
  // Pantry and bakery deliveries have a single narrow delivery apron.
  821: [10.9,10.5,3.54,[0]],
  822: [-9.6,11,3.66,[6],1],
  830: [-7.48,13.5,3.42,[4,-1],1],
  832: [11,20,3.76,[5]],
  840: [16.82,12.2,3.68,[6]],
  841: [16.5,14,3.6,[9,4],2],
  842: [-16,11.5,3.55,[7]],
  850: [-5.28,18.2,3.49,[-1,6]],
  852: [14.23,21.8,3.66,[9,2],2],
  860: [-13.34,12.7,3.34,[0,-1],1],
  862: [-21,23.4,3.66,[9]],
  // The school coach waits under the transfer bridge by the evening hall.
  870: [9.14,20.6,3.7,[8,-1,4],4],
  871: [10.91,13,3.43,[4]],
  872: [6.64,11.83,3.58,[6],1],
  880: [-10.81,17.6,3.52,[7,-1,6],4],
  882: [26.16,25.2,3.63,[-1,2],2],
  883: [-11.72,13.9,3.55,[0,-1],1],
  892: [30.47,24.2,3.82,[9,7]],
}
export const driveTop = .044
export const runoff = 1.716

export function courtDrive(family:number,edition:number) {
  const slot=drives[family*10+edition]
  if(!slot)return
  const [x,length,pitch,cars,reverse=0]=slot
  const half=pitch*cars.length*.5+.413
  const end=sizes[family-82][1], rear=end-length
  return {x,half,pitch,cars,reverse,rear,end}
}

export function courtParking(family:number,edition:number):readonly Parked[] {
  const d=courtDrive(family,edition)
  const spaces:Parked[]=[]
  if(!d)return spaces
  const {x,pitch,cars,reverse,rear}=d
  for(const [i,id] of cars.entries()) {
    if(id<0)continue
    const u=x+pitch*(i-(cars.length-1)*.5)
    const f=id===2||id===5||id===7
    spaces.push({x:u,y:driveTop,z:rear+(f?4.475:4.152),c:(reverse>>i)&1?-1:1,s:0,id})
  }
  return spaces
}

export function courtEntries(family:number,edition:number):readonly CourtEntry[] {
  const role=family-82
  if(role<0||role>7||edition<0||edition>3)return []
  const {entry:[garden,,face],courts,houses}=drawing(role,edition)
  const [x,z]=courts[garden],[u,v]=sizes[role]
  const entries:CourtEntry[]=[face===3?{x:-u,z,c:0,s:-1,half:2.853,kind:'walk'}:
    {x,z:v,c:1,s:0,half:2.853,kind:'walk'}]
  const drive=courtDrive(family,edition)
  if(drive)entries.push({x:drive.x,z:v,c:1,s:0,half:drive.half,kind:'drive'})
  for(const [,lo,,points,front=0,name] of houses) {
    if(lo||!name)continue
    const [a,b]=points[front], [l,r]=points[(front+1)%points.length]
    const c=Math.sign(l-a),s=Math.sign(b-r)
    if(c&&s)continue
    const run=c?v-b*c:u-a*s
    if(run>11.01)continue
    const q:CourtEntry={x:c?(a+l)*.5:s*u,z:c?c*v:(b+r)*.5,c,s,half:1.94,kind:'door'}
    // A shop on the opposite side of a long hall gets its own direct
    // walk instead of a return via the main gate. Do not cut through
    // an adjacent tenant, garden aisle, drive or an existing threshold.
    if(entries.some(e=>c===e.c&&s===e.s&&
      Math.abs((q.x-e.x)*c-(q.z-e.z)*s)<q.half+e.half+.51))continue
    if(run>0){
      const m=q.x-run*s*.5,n=q.z-run*c*.5
      const hx=c?q.half:run*.5,hz=c?run*.5:q.half
      if(houses.some(([,base,,outline])=>{
        if(base||outline===points)return false
        const xs=outline.map(v=>v[0]),zs=outline.map(v=>v[1])
        return m+hx>Math.min(...xs)&&m-hx<Math.max(...xs)&&
          n+hz>Math.min(...zs)&&n-hz<Math.max(...zs)
      }))continue
      if(courts.some(([x,z,r])=>Math.abs(m-x)<hx+r*.862&&Math.abs(n-z)<hz+r*.825))continue
    }
    entries.push(q)
  }
  return entries
}
