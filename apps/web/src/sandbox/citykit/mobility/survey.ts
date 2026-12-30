import type { StationBox } from '../../simulation/sites'
import type { Capital, Range, Ward } from '../../urban/chart'
import { lines, localPoint, pointOn, type Route } from './lines.ts'
import { regionalLampBoxes } from '../roadlights/regionalSurvey.ts'
import { regionalBay, tunnel } from './r2Survey.ts'
import { isArrival, levelEnd, cutStart, cutEnd } from '../garages/portPlan.ts'

type Grant = { x:number, z:number, u:number, v:number, walk?:{u:number,v:number} }
const works = new WeakMap<Capital['wards'],Map<Ward,Grant[]>>()
const pierHalfLength=12
const halfWidth=(mode:number)=>mode===3?8.25:16

export function reserves(city:Capital,w:Ward) {
  let all=works.get(city.wards)
  if(!all){
    all=new Map()
    for(const [a,b,mode,,survey] of city.trunks??[]){
      const [x,z]=localPoint(city.wards[a],59,-58)
      const [u,v]=localPoint(city.wards[b],59,-58)
      const length=Math.hypot(u-x,v-z)
      for(const k of [a,b]){
        all.set(city.wards[k],[{x:-59,z:-54.5,u:43,v:38.5},{x:59,z:-58,u:41,v:41}])
      }
      for(const [k,[,,seat]] of survey.entries()){
        if(seat<2)continue
        const t=k/(survey.length-1),block=city.wards[seat-1]
        const dx=x+(u-x)*t-block[0],dz=z+(v-z)*t-block[1]
        const c=block[6],s=block[7]
        const r=mode===3?15:21
        let piers=all.get(block)
        if(!piers)all.set(block,piers=[])
        // Retain the entire working square for furniture. A flush public
        // footpath can use the space outside the plumb viaductBoxes
        // envelope, with an extra 16 cm of clearance on every side.
        const along=Math.abs((u-x)*c-(v-z)*s)/length
        const cross=Math.abs((u-x)*s+(v-z)*c)/length
        const walk={
          u:pierHalfLength*along+halfWidth(mode)*cross+.16,
          v:pierHalfLength*cross+halfWidth(mode)*along+.16,
        }
        piers.push({x:dx*c-dz*s,z:dx*s+dz*c,u:r,v:r,walk})
      }
    }
    works.set(city.wards,all)
  }
  return all.get(w)
}

export type Section = {x:number, y:number, z:number, length:number, rise:number}
/** Keep plumb end cuts at every grade break. The lift apron owns the
 * first and last 21 m. A shaft may not end on a sloping surface. */
export function sections(line:Route,trim=21) {
  const {x,z,dx,dz,profile,length}=line
  const step=length/(profile.length-1)
  const pieces:Section[]=[]
  let first=0
  for(let j=1;j<profile.length;j++){
    const end=j+1===profile.length
    if(!end&&Math.abs(2*profile[j]-profile[j-1]-profile[j+1])<1e-6)continue
    const start=first*step+(first?0:trim)
    const stop=j*step-(end?trim:0)
    const n=Math.max(1,Math.round((stop-start)/64))
    const width=(stop-start)/n,grade=(profile[j]-profile[first])/((j-first)*step)
    for(let k=0;k<n;k++){
      const d=start+(k+.5)*width
      pieces.push({x:x+dx*d,z:z+dz*d,y:profile[first]+(d-first*step)*grade,length:width,rise:width*grade})
    }
    first=j
  }
  return pieces
}

type Row={box:StationBox}
const volumes=new WeakMap<Route,Row[]>()
export function viaductBoxes(line:Route) {
  const boxes:Row[]=[]
  const {dx,dz,length,mode,profile}=line
  const depth=mode===3?6:8
  const half=halfWidth(mode)
  for(const q of sections(line)){
    if(mode===2){
      tunnel(boxes,line,q)
      continue
    }
    const hy=Math.abs(q.rise)*.5
    if(isArrival(line)&&hy<1e-7){
      const d=(q.x-line.x)*dx+(q.z-line.z)*dz
      const a=d-q.length*.5,b=d+q.length*.5
      if(a<levelEnd){
        // On the arrival slab the floor, median and edge rails have
        // different crowns. Keep the open lane on the exact tyre plane.
        const seat=(l:number,r:number,k:number,h:number,lo:number,hi:number)=>{
          if(r-l<1e-7)return
          const x=(l+r)*.5,z=(k+h)*.5
          boxes.push({box:[line.x+dx*x-dz*z,line.z+dz*x+dx*z,(r-l)*.5,(h-k)*.5,
            q.y+lo,hi-lo,dx,-dz]})
        }
        seat(a,b,-15.636,15.636,-depth,0)
        seat(a,b,-1.24,1.24,0,1.213)
        seat(a,b,14.2,16,0,2.4)
        seat(a,Math.min(b,cutStart),-16,-14.2,0,2.4)
        seat(Math.max(a,cutEnd),b,-16,-14.2,0,2.4)
        continue
      }
    }
    boxes.push({box:[q.x,q.z,q.length*.5,half,q.y-hy-depth,depth+2.4+2*hy,dx,-dz]})
  }
  for(const [i,y] of line.feet){
    const [x,head,z]=pointOn(line,length*i/(profile.length-1))
    const bearing=mode===2?head-17.773:head
    boxes.push({box:[x,z,pierHalfLength,half,y,bearing-y,dx,-dz]})
  }
  return boxes
}
function routeBoxes(city:Capital,line:Route){
  const boxes=viaductBoxes(line)
  for(const seat of regionalLampBoxes(line))boxes.push(seat)
  const {dx,dz,length,mode}=line
  const half=halfWidth(mode)
  for(const k of [0,1]){
    const w=city.wards[k?line.to:line.from]
    const [hx,hz]=localPoint(w,-59,-40)
    const [x,y,z]=pointOn(line,k?length:0),d=k?-1:1
    boxes.push({box:[hx,hz,42,23,w[4],42,w[6],w[7]]})
    const [cx,cz]=localPoint(w,-59,-77.5)
    boxes.push({box:[cx,cz,41,14.5,w[4],7,w[6],w[7]]})
    if(mode===2)regionalBay(boxes,line,k)
    else boxes.push({box:[x,z,21,mode===3?13:23,w[4],y-w[4]+(mode===3?11:16),d*dx,-d*dz]})
    boxes.push({box:[x-d*dx*27.5,z-d*dz*27.5,6.5,half,w[4],7,d*dx,-d*dz]})
  }
  return boxes
}

export function* regionalBoxes(city:Capital,range?:Range):Generator<Row>{
  for(const line of lines(city)){
    if(range){
      const a=(range.x-line.x),b=(range.z-line.z)
      if(Math.abs(b*line.dx-a*line.dz)>range.radius*1.415+160||
        Math.abs(a*line.dx+b*line.dz-line.length*.5)>line.length*.5+range.radius*1.415+160)continue
    }
    let boxes=volumes.get(line)
    if(!boxes){boxes=routeBoxes(city,line);volumes.set(line,boxes)}
    for(const entry of boxes){
      const [x,z,u,v]=entry.box
      if(!range||Math.max(Math.abs(x-range.x),Math.abs(z-range.z))<=range.radius+u+v)yield entry
    }
  }
}
