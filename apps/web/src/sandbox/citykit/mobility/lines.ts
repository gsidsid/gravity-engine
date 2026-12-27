import type { Capital, Ward } from '../../urban/chart'

/** Route coordinates use +X along the alignment. Its positive Z points
 * to (-dz, dx). The first and last 21 metres belong to the two lifts. */
export type Route = {
  from: number, to: number, purpose: number, mode: number
  x: number, z: number, dx: number, dz: number, length: number
  profile: number[], level: [number, number]
  feet: [index:number,level:number][]
}
export function localPoint([x,z,,,,,c,s]:Ward,u:number,v:number):[number,number] {
  return [x+u*c+v*s,z-u*s+v*c]
}
export function atBay(w:Ward) { return localPoint(w,59,-58) }
const cache = new WeakMap<Capital['wards'],Route[]>()

export function lines(city:Capital):Route[] {
  const previous=cache.get(city.wards)
  if(previous)return previous
  const network:Route[]=[]
  for(const [from,to,mode,purpose,survey] of city.trunks??[]){
    const a=city.wards[from],b=city.wards[to]
    const [x,z]=atBay(a),[e,r]=atBay(b)
    const length=Math.hypot(e-x,r-z)
    // Bearings need a flat seat. Sample each 100–110 m chord in eighths
    // so the car suspension and viaduct use the same short level crowns.
    const profile:number[]=[]
    for(let k=0;k+1<survey.length;k++){
      const [y,,foot]=survey[k], [e,,next]=survey[k+1]
      const i=foot&&k>0?1:0, j=next&&k+2<survey.length?7:8
      for(let n=0;n<8;n++){
        const t=Math.max(0,Math.min(1,(n-i)/(j-i)))
        // Ease a grade into each bearing. A tandem axle would otherwise
        // pass a sharp vertical kink at a change from climb to descent.
        const blend=t*(1-t)*(2*t-1)
        profile.push(y+(e-y)*(t+((foot||next)?.34:0)*blend))
      }
    }
    profile.push(survey[survey.length-1][0])
    const feet:Route['feet']=[]
    for(let i=1;i+1<survey.length;i++){
      const seat=survey[i][2]
      if(seat)feet.push([i*8,seat>1?city.wards[seat-1][4]:survey[i][1]])
    }
    network.push({from,to,purpose,mode,x,z,dx:(e-x)/length,dz:(r-z)/length,
      length,profile,level:[a[4],b[4]],feet})
  }
  cache.set(city.wards,network)
  return network
}

export function pointOn(line:Route,distance:number,offset=0):[number,number,number] {
  const {x,z,dx,dz,profile,length}=line
  const f=Math.max(0,Math.min(length,distance))/length*(profile.length-1)
  const i=Math.min(profile.length-2,Math.floor(f)),t=f-i
  return [x+dx*distance-dz*offset,profile[i]+t*(profile[i+1]-profile[i]),z+dz*distance+dx*offset]
}
