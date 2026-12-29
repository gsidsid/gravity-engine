import { address, building, type Capital, type Ward } from '../../urban/chart'
import type { ReturnLight } from './returnsPlan'

type Seat={panel:ReturnLight,x:number,y:number,z:number,c:number,s:number}
type Lot=ReturnType<typeof building>
type Wall={u:number,d:number,width:number,base:number,rise:number,sin:number,cos:number,inward:boolean}

// A planar proxy of the building across the street. Resolve one elevation
// per stop rather than marching screen depth on every transparent fragment.
// Distances are relative to the sill's ground, including elevated streets.
const reach=124, pitch=128
const tile=(x:number,z:number)=>x*65536+z
const cell=(x:number)=>Math.floor(x/pitch)
const {abs,max,min}=Math

export function streetOutlook(city:Capital,stakes?:Float32Array|((i:number)=>boolean)){
  const grid=new Map<number,Ward[]>()
  const buckets=new Map<number,Lot[]>()
  const cache=new WeakMap<Seat,Wall>()
  // Index wards only. Do not expand the packed address book at startup.
  for(const w of city.wards){
    if(!w[9])continue
    const c=abs(w[6]),s=abs(w[7])
    const a=reach+w[2]*c+w[3]*s,b=reach+w[2]*s+w[3]*c
    const right=cell(w[0]+a),far=cell(w[1]+b)
    for(let i=cell(w[0]-a);i<=right;i++)for(let j=cell(w[1]-b);j<=far;j++){
      const key=tile(i,j),q=grid.get(key)
      if(q)q.push(w)
      else grid.set(key,[w])
    }
  }
  function plots(key:number){
    const ready=buckets.get(key)
    if(ready)return ready
    const list:Lot[]=[]
    for(const w of grid.get(key)??[])for(let i=w[8];i<w[8]+w[9];i++){
      if(stakes&&!(typeof stakes==='function'?stakes(i):stakes[16*i+15]))continue // retired for the plaza
      const row=address(city,i)
      if(row[4]>0)list.push(building(w,row))
    }
    if(buckets.size>=18)buckets.delete(buckets.keys().next().value!)
    buckets.set(key,list)
    return list
  }
  function sheet(seat:Seat){
    const known=cache.get(seat)
    if(known)return known
    const {x,y,z,c,s,panel}=seat
    const nx=-s,nz=-c
    const sx=x+panel.glass*s,sz=z+panel.glass*c
    const m:Wall={u:0,d:0,width:0,base:0,rise:0,sin:0,cos:1,inward:false}
    // The second skin in an automotive hall faces its own back wall.
    // Do not reflect a second copy of the outdoors into the showroom.
    const hall=panel.name==='ROTHE'||panel.name==='SEN'||panel.name==='HARROW'
    let best=reach
    for(const lot of plots(tile(cell(sx),cell(sz)))){
      const floor=lot[4]-y,rise=floor+lot[5]
      if(rise<.16||floor>37)continue
      const dx=lot[0]-sx,dz=lot[1]-sz,u=lot[2],v=lot[3],a=lot[6],b=lot[7]
      if(abs(dx)>reach+u+v||abs(dz)>reach+u+v)continue
      const dotX=nx*a-nz*b,dotZ=nx*b+nz*a
      if(hall&&dotZ<-.92&&abs(dx*a-dz*b)<u&&abs(dx*b+dz*a+v)<.89&&abs(floor)<.3){
        m.inward=true
        break
      }
      const side=abs(dotX)>abs(dotZ),sign=(side?dotX:dotZ)<0?-1:1
      const ax=(side?a:b)*sign,az=(side?-b:a)*sign
      const depth=dx*ax+dz*az-(side?u:v)
      if(depth<1.87||depth>best)continue
      const offset=-dx*az+dz*ax,half=side?v:u
      const sin=nz*ax-nx*az,cos=nx*ax+nz*az
      // Prefer a normal hit over a closer alley wall at a glancing angle.
      const miss=max(0,abs(offset-depth*sin/cos)-half)
      if(miss>min(31,depth*.78+4.8))continue
      const score=depth/cos+miss*2.21+.227*abs(floor)
      if(score>=best)continue
      best=score
      m.u=offset;m.d=depth;m.width=half;m.base=floor;m.rise=rise;m.sin=sin;m.cos=cos
    }
    if(m.inward){m.d=0;m.width=0;m.rise=0;m.sin=0;m.cos=1;m.base=0;m.u=0}
    cache.set(seat,m)
    return m
  }
  // Expose the same non-retired parcels to mirrors on the moving fleet.
  return Object.assign(sheet, {nearby:(x:number,z:number)=>plots(tile(cell(x),cell(z)))})
}

export type StreetOutlook=ReturnType<typeof streetOutlook>
