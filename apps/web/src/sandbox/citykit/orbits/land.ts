import { address, type Capital, type Ward } from '../../urban/chart.ts'
import { section } from '../../urban/galleries/section.ts'
import { footing as displacement } from '../../urban/motorways/section.ts'
import { plazaPlan } from '../projectors/survey.ts'

/** The flight chart and drawing are built independently. Resolve both
 * from the same street leases, including compact frontage addresses. */
export type Point = { x: number, z: number }
type Obstacle = Point & {
  u: number, v: number, c: number, s: number, top: number,
  ward?: Ward, homes?: Obstacle[], road?: number, station?: number, lower?: Ward, upper?: Ward
}
type Tile = { roofs: Obstacle[], height: number }
const pitch = 365
const key = (i:number,j:number) => 8192*i+j
const cell = (x:number) => Math.floor(x/pitch)
const frame = (x:number,z:number,u:number,v:number,c:number,s:number,top:number):Obstacle =>
  ({x,z,u,v,c,s,top})
const within = (x:number,z:number,r:number) =>
  x*x+z*z < (24400+r)**2 && (r>4800||x*x+z*z > (4800-r)**2)

export function* districtSteps(city:Capital) {
  const bins = new Map<number, Tile>()
  const contours=city.contours?.length===83*83 ? city.contours : undefined
  const relief=city.gate?.[6]===0?23:57
  function tile(i:number,j:number) {
    const index=key(i,j)
    let bin=bins.get(index)
    if (!bin) bins.set(index,bin={roofs:[],height:0})
    return bin
  }
  function store(p:Obstacle) {
    const {x,z,u,v,c,s}=p
    const hx=Math.abs(u*c)+Math.abs(v*s)+9
    const hz=Math.abs(v*c)+Math.abs(u*s)+9
    for(let i=cell(x-hx);i<=cell(x+hx);i++)
      for(let j=cell(z-hz);j<=cell(z+hz);j++) tile(i,j).roofs.push(p)
  }
  // The ground is lower than the surveyed street plateau. Extend that
  // conservative datum over adjacent narrow alleys and retaining cuts.
  let count=0
  for(const ward of city.wards) {
    if((++count&511)===0)yield
    const [x,z,u,v,y,,c,s]=ward
    if(!within(x,z,u+v))continue
    const p=frame(x,z,u,v,c,s,y+37)
    p.ward=ward
    store(p)
    for(let i=cell(x-u-v-175);i<=cell(x+u+v+175);i++)
      for(let j=cell(z-u-v-175);j<=cell(z+u+v+175);j++){
        const q=tile(i,j)
        const gap=Math.max(0,Math.abs((i+.5)*pitch-x)-u-v,Math.abs((j+.5)*pitch-z)-u-v)
        // Valley approaches have higher adjoining terraces. The solid
        // plateau itself always receives its full structural clearance.
        q.height=Math.max(q.height,y+relief-gap*.42)
      }
  }
  for(const [x,z,y,,c,s,,a,b] of city.basins??[])store(frame(x,z,a+71,b+71,c,s,y+164))
  for(const [x,z,y,,c,s] of city.quays??[])store(frame(x+102*s,z+102*c,258,221,c,s,y+367))
  for(const [i,j] of city.galleries??[]){
    if((++count&1023)===0)yield
    const a=city.wards[i]
    if(!within(a[0],a[1],850))continue
    const b=city.wards[j],g=section(a,b)
    if(g){
      const p=frame(g.x,g.z,g.u,g.v+7,g.c,g.s,b[4]+27)
      p.lower=a
      p.upper=b
      store(p)
    }
  }
  for(const p of plazaPlan(city).sites)
    store(frame(p.x,p.z,p.width*.5+9,p.width*.5+9,p.c,p.s,p.y+p.height))
  for(const [x,y,z,a,b,k,w,kind] of city.walks) {
    if((++count&1023)===0)yield
    if(!within(x,z,2000))continue
    const dx=a-x,dz=k-z,l=Math.hypot(dx,dz)
    if(l>0)store(frame((x+a)*.5,(z+k)*.5,l*.5+w+3,w+5,dx/l,-dz/l,
      Math.max(y,b)+(kind===4?83+l*.12:28)))
  }
  for (const [id,path] of (city.motorways??[]).entries()) {
    const w=city.wards[path[0][3]-1]
    for (const [i,[x,y,z,owner,role]] of path.entries()) {
      // Protect the transverse pylon, lateral foot shift and actual
      // length of the roll-on terminal. An axis-aligned square here
      // both hid viable openings and missed offset lower bearings.
      if(role&&w){
        const c=w[6],s=w[7]
        const foot=role===3?Math.abs(displacement(city.wards[owner-1],x,z)):0
        store(frame(x,z,4.86,Math.max(23.21,foot+9.68),c,s,y+19))
        if(role===2){
          const h=i?-18:18
          store(frame(x+h*c,z-h*s,19.32,14.49,c,s,y+18))
        }
      }
      if(!i)continue
      const [a,,b]=path[i-1],l=Math.hypot(x-a,z-b)
      if(!l)continue
      const p=frame((x+a)*.5,(z+b)*.5,l*.5+5,13.66,(x-a)/l,(b-z)/l,y+19)
      p.road=id
      p.station=i
      store(p)
    }
  }
  function homes(p:Obstacle) {
    if(p.homes)return p.homes
    const w=p.ward!,list:Obstacle[]=[]
    for(let k=w[8];k<w[8]+w[9];k++) {
      const [a,b,u,v,h,f,,t]=address(city,k)
      list.push(frame(p.x+p.c*a+p.s*b,p.z-p.s*a+p.c*b,t%2?v:u,t%2?u:v,p.c,p.s,
        w[4]+h+(f>=9&&f<16?22:0)+9))
    }
    return p.homes=list
  }
  // A missing lease can mean a ridge, a fault or an inlet. Take the
  // high corner of the worker's survey cell, with additional allowance
  // for local relief and the finer land mesh. At a cut filling the
  // entire carriageway the actual paved bench replaces that old ground.
  function ground(x:number,z:number,high:number){
    if(!contours)return high
    const i=Math.max(0,Math.min(81,Math.floor(x/512)+41))
    const j=Math.max(0,Math.min(81,Math.floor(z/512)+41))
    const k=j*83+i
    const a=contours[k],b=contours[k+1],c=contours[k+83],d=contours[k+84]
    const summit=Math.max(a,b,c,d),range=summit-Math.min(a,b,c,d)
    const ridge=summit+38+Math.min(150,range*.26)
    if(ridge<=high)return high
    const q=bins.get(key(cell(x),cell(z)))
    if(q)for(const p of q.roofs){
      if(!p.lower&&(!p.ward||p.ward[8]<city.houses.length))continue
      const dx=x-p.x,dz=z-p.z
      if(Math.abs(dx*p.c-dz*p.s)<p.u-12&&Math.abs(dx*p.s+dz*p.c)<p.v-(p.lower?19:12))return high
    }
    return ridge
  }
  // Exact separating axes of a complete straight chord against every
  // potentially intersected lot. A midpoint-only sample misses corners.
  function height(a:Point,b:Point,opening?:{road:number,station:number}) {
    const x=(a.x+b.x)*.5,z=(a.z+b.z)*.5
    const dx=(b.x-a.x)*.5,dz=(b.z-a.z)*.5,r=Math.hypot(dx,dz)
    const u=dx/r,v=dz/r,width=9.8
    const hits=(p:Obstacle)=>{
      const f=x-p.x,g=z-p.z
      const c=Math.abs(p.c*u-p.s*v),s=Math.abs(p.s*u+p.c*v)
      return Math.abs(f*p.c-g*p.s)<=p.u+c*r+s*width &&
        Math.abs(f*p.s+g*p.c)<=p.v+s*r+c*width &&
        Math.abs(f*u+g*v)<=r+p.u*c+p.v*s &&
        Math.abs(g*u-f*v)<=width+p.u*s+p.v*c
    }
    let high=0
    for(let i=cell(x-Math.abs(dx)-11);i<=cell(x+Math.abs(dx)+11);i++)
    for(let j=cell(z-Math.abs(dz)-11);j<=cell(z+Math.abs(dz)+11);j++){
      const q=bins.get(key(i,j))
      if(!q)continue
      high=Math.max(high,q.height)
      for(const p of q.roofs) {
        // The continuation of a merging road can itself be a flyover.
        // Exempt only the straight interval sharing this threshold.
        if(opening&&p.road===opening.road&&p.station===opening.station)continue
        if(!hits(p))continue
        high=Math.max(high,p.top)
        if(p.ward)for(const home of homes(p))if(home.top>high&&hits(home))high=home.top
      }
    }
    if(contours){
      const n=Math.max(1,Math.ceil(r/21))
      for(let i=0;i<=n;i++){
        const u=i/n
        high=ground(a.x+(b.x-a.x)*u,a.z+(b.z-a.z)*u,high)
      }
    }
    return high
  }
  function footing(x:number,z:number) {
    const bin=bins.get(key(cell(x),cell(z)))
    // A core outside a developed ward is a buried caisson. Inside a
    // block it lands on the retained plate, clear of both street axes.
    let ward:Ward|undefined
    const near=(p:Obstacle,pad:number)=>Math.abs((x-p.x)*p.c-(z-p.z)*p.s)<p.u+pad &&
      Math.abs((x-p.x)*p.s+(z-p.z)*p.c)<p.v+pad
    if(bin)for(const p of bin.roofs){
      if(!near(p,6.64))continue
      if(!p.ward||!near(p,-10.9))return
      const a=Math.abs((x-p.x)*p.c-(z-p.z)*p.s),b=Math.abs((x-p.x)*p.s+(z-p.z)*p.c)
      if(a<18||b<19||homes(p).some(h=>near(h,6.64)))return
      ward=p.ward
    }
    return {level:ward?ward[4]-.38:-86,ward}
  }
  /** An upright can follow the cadastral axes even under a skew
   * viaduct. Use the actual 3.12 by 3.44 half-section and the blind
   * masonry return of the retained street. This socket is never used
   * in a void, beyond an edge or over a frontage door. */
  function returnSeat(x:number,z:number) {
    const bin=bins.get(key(cell(x),cell(z)))
    if(!bin)return
    const near=(p:Obstacle,u:number,v=u)=>Math.abs((x-p.x)*p.c-(z-p.z)*p.s)<=p.u+u &&
      Math.abs((x-p.x)*p.s+(z-p.z)*p.c)<=p.v+v
    let site:Obstacle|undefined,turn=false
    for(const p of bin.roofs)if(p.ward&&near(p,-4.25)){
      const a=Math.abs((x-p.x)*p.c-(z-p.z)*p.s),b=Math.abs((x-p.x)*p.s+(z-p.z)*p.c)
      if(a<18||b<19)return
      if(!near(p,-4.25,-4.57)||homes(p).some(h=>near(h,4.12,4.44))){
        if(!near(p,-4.57,-4.25)||homes(p).some(h=>near(h,4.44,4.12)))return
        turn=true
      }
      site=p
      break
    }
    if(!site)return
    const ward=site.ward!
    // The unbuilt strip may be the only way out of an occupied court.
    // Reserve the centre of its front reveal plus a 3.2 m turning area
    // beyond the 5 m service radius around the post. The search can move
    // a bearing down the same span in 475 mm steps before fixing a truss.
    const east=(x-site.x)*site.c-(z-site.z)*site.s
    const south=(x-site.x)*site.s+(z-site.z)*site.c
    for(let j=ward[8];j<ward[8]+ward[9];j++){
      const [a,b,,v,h,,,turn]=address(city,j)
      if(h<=0)continue
      const transverse=turn%2?south-b:east-a
      if(Math.abs(transverse)>=6.69)continue
      const front=(turn%2?east-a:south-b)*(turn>=2?-1:1)-v
      if(front>0&&front<8.2)return
    }
    for(const p of bin.roofs) {
      // The foundation gallery terminates at the edge of the host
      // block, 18 m below its lower street. Its lift sill and all upper
      // boarding ties sit on the centre axes protected above.
      if(p===site||p.upper===ward||p.lower===ward)continue
      if(near(p,5.72))return
    }
    return {ward,level:ward[4]-.38,turn}
  }
  function crossing(a:Point,b:Point,high:number) {
    const dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz)
    store(frame(.5*(a.x+b.x),.5*(a.z+b.z),length*.5+1,8,dx/length,-dz/length,high+20))
  }
  return {height,footing,returnSeat,crossing}
}
export function district(city:Capital){
  const work=districtSteps(city)
  let piece=work.next()
  while(!piece.done)piece=work.next()
  return piece.value
}
export type District=ReturnType<typeof district>
