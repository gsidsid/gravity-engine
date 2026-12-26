import { serviceLanes } from '../../berths/connections'
import { aprons, field } from '../../berths/reserve'
import { routes } from '../../districts/routes'
import { portSite, triangle, type LandData } from '../../land/field'
import { planAirTraffic } from '../../simulation/aviation'
import { elevation } from '../../simulation/relief'
import { structures, type SitePlan } from '../../simulation/sites'
import type { Available, Ground } from './survey'

type Road = {a: readonly number[]; b:readonly number[]; half:number; endHalf:number}
type Terrain = LandData & {seat?:{step:number; heights:Float32Array}}
type Site = SitePlan & {roads?:readonly Road[]; urban?:readonly (readonly number[])[]}

// Prefer the same dense square used for grade contact when present.
// Older surface recordings only carry the nonuniform survey.
function surface({axis, vertices, seat}:Terrain):Ground {
  const rows={east:axis,south:axis,vertices}
  const n=seat?Math.round(Math.sqrt(seat.heights.length)):0
  return (x,z)=>{
    if(seat){
      const a=x/seat.step+(n-1)*.5,b=z/seat.step+(n-1)*.5
      if(a>=0&&b>=0&&a<n-1&&b<n-1){
        const i=Math.floor(a),j=Math.floor(b)
        return triangle(seat.heights,n,j*n+i,a-i,b-j,0,1)
      }
    }
    return elevation(rows,x,z)
  }
}

type Obstacle = {x:number;z:number;u:number;v:number;half:number;scale:number}

// Use a broad phase across all structures, pavement and reserved air
// lanes. The city road shader's short-range lookup cannot see a road
// under an overhang 100 m away from the station centre.
function exclusion(){
  const cells=new Map<number,Obstacle[]>()
  const bin=(n:number)=>Math.floor(n/256)
  function add(shape:Obstacle,x:number,z:number,u:number,v:number){
    for(let i=bin(x-u);i<=bin(x+u);i++)
      for(let j=bin(z-v);j<=bin(z+v);j++){
        const key=i+65536*j
        let bucket=cells.get(key)
        if(!bucket)cells.set(key,bucket=[])
        bucket.push(shape)
      }
  }
  function block(x:number,z:number,u:number,v:number){
    add({x,z,u,v,half:0,scale:0},x,z,u,v)
  }
  function strip(x:number,z:number,u:number,v:number,half:number){
    // Capsules include both ends, even on a short dead-end siding.
    if(!(u*u+v*v>1e-6))return block(x,z,half,half)
    add({x,z,u,v,half,scale:1/(u*u+v*v)},x+u/2,z+v/2,Math.abs(u)/2+half,Math.abs(v)/2+half)
  }
  const open:Available=(x,z,r)=>{
    for(let i=bin(x-r);i<=bin(x+r);i++)
      for(let j=bin(z-r);j<=bin(z+r);j++){
        const cell=cells.get(i+65536*j)
        if(!cell) continue
        for(const b of cell){
          const u=x-b.x,v=z-b.z
          if(!b.scale){
            if(Math.abs(u)<=b.u+r&&Math.abs(v)<=b.v+r)return false
          } else {
            const t=Math.max(0,Math.min(1,(u*b.u+v*b.v)*b.scale))
            const du=u-t*b.u,dv=v-t*b.v,h=b.half+r
            if(du*du+dv*dv<=h*h)return false
          }
        }
      }
    return true
  }
  return {block,strip,open}
}

export function reserves(data:LandData,site:Site,avoid?:Available){
  const ground=surface(data)
  const {axis,vertices,theme}=data
  const port=portSite(theme),air=field(theme)
  const {block,strip,open}=exclusion()
  const roadways=exclusion()
  // Never cross a runway axis, including distant final approach. Reserve
  // uncluttered apertures and launch space around the outlying stands.
  block(0,0,245,Math.max(Math.abs(axis[0]),axis[axis.length-1]))
  block(port.center[0],port.center[1],port.half[0]+50,port.half[1]+50)
  for(const [x,z,u,v] of air.areas)block(x,z,u+46,v+46)
  for(const [x,z,u,v] of air.piers)block(x,z,u+30,v+30)
  for(const [x,z] of air.bays)block(x,z,242,242)
  for(const [x,z] of air.pads)block(x,z,166,166)
  for(const [x,z,r] of site.pads??[])block(x,z,r+122,r+122)
  for(const [x,z,u,v] of site.terraces??[])block(x,z,u+140,v+140)
  if(air.capital){
    const {x,z,wing,end}=air.capital
    block(x,z,wing+194,end+194)
  }
  if(air.carrier){
    const [x,z,r]=air.carrier
    block(x,z,r+244,r+244)
  }
  for(const {x,z} of aprons(theme,site.districts))block(x,z,60,60)
  for(const d of site.districts){
    block(d.x,d.z,d.halfX+26,d.halfZ+26)
    if(d.hub&&d.pad)block(d.hub[0],d.hub[1],d.pad+96,d.pad+96)
  }
  for(const {block:[x,z,u,v]} of structures(site))block(x,z,u+14,v+14)
  for(const [x,z,u,v,,,c,s] of site.urban??[]){
    // Reserve even the far corner of an obliquely surveyed tower.
    block(x,z,Math.abs(c)*u+Math.abs(s)*v+6,Math.abs(s)*u+Math.abs(c)*v+6)
  }
  const network=routes(data,port)
  function road({a,b,half,endHalf}:Road){
    roadways.strip(a[0],a[1],b[0]-a[0],b[1]-a[1],Math.max(half,endHalf)+7)
  }
  for(const piece of site.roads??network.sections) road(piece)
  for(const piece of serviceLanes(data)) road(piece)
  for(const piece of network.courts)road(piece)
  const flights=planAirTraffic(site,{east:axis,south:axis,vertices},data.seed)
  for(const {east,south,dx,dz,bend} of flights)strip(east,south,dx,dz,Math.abs(bend)+52)
  const landside:Available=(x,z,r)=>Math.min(x,z)-r>axis[0]&&Math.max(x,z)+r<axis[axis.length-1]&&open(x,z,r)&&!avoid?.(x,z,r)
  const clear:Available=(x,z,r)=>landside(x,z,r)&&roadways.open(x,z,r)
  return {ground,clear,landside,offRoad:roadways.open}
}
