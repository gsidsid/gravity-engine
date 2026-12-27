// A wound insulated line with a continuous helical centreline. The last
// turn determines the lead-out point, including on a horizontal drum.
import { type Coating,type Axes,type V,add,cross,mul,unit,tau } from '../../vessel/geometry'
import { type Yard,pair } from './coachwork.ts'
import { at,cast,clock,gun,nickel,rivet,screw,shade,steel } from './machining.ts'
import { ash } from './fleet.ts'

export function coil(a:Yard,p:V,b:Axes,R:number,r:number,turns:number,
  from:number,to:number,stock:Coating,angle=0) {
  const {g,fine}=a
  const n=Math.ceil((fine?22:9)*turns),sides=fine?7:5
  const slope=(to-from)/(turns*tau)
  const end=at(p,clock(b,angle+turns*tau),R,0,to)
  if(!fine) {
    g.band(stock,p,Math.min(from,to)-r,Math.max(from,to)+r,R+r,R-r,r*.36,12,b)
    return end
  }
  const ends:V[][]=[]
  for(let i=0;i<=n;i++){
    const t=i/n,q=clock(b,angle+t*turns*tau)
    const c=at(p,q,R,0,from+(to-from)*t)
    const tangent=unit(add(mul(q[2],R),mul(q[0],slope)))
    const across=cross(tangent,q[1])
    const start=g.pos.length/3
    const cap:V[]=[]
    for(let j=0;j<sides;j++){
      const v=tau*j/sides
      const normal=add(mul(q[1],Math.cos(v)),mul(across,Math.sin(v)))
      const u=add(c,mul(normal,r))
      g.vertex(u,normal,stock)
      if(i) {
        const v=start+j,k=start+(j+1)%sides
        g.idx.push(v-sides,v,k,k,k-sides,v-sides)
      }
      if(i===0||i===n)cap.push(u)
    }
    if(cap.length)ends.push([mul(tangent,i?1:-1),...cap])
  }
  for(const [normal,...cap] of ends)g.face(cap,stock,normal)
  return end
}

/** Open spoke flanges, a removable drive coupling and a small side brake.
 * R is the cheek radius, h half the space between the flanges. */
export function spool(a:Yard,p:V,b:Axes,R:number,h:number,r:number,cord:Coating,cheek:Coating,angle=1.571) {
  const {g,fine}=a,n=fine?32:10
  const turns=Math.max(2,Math.floor(h/r)-1)
  const barrel=R*.676
  g.band(gun,p,-h-.022,h+.022,barrel,R*.306,.009,n,b)
  const exit=coil(a,p,b,barrel+r*.74,r,turns,-h+.85*r,h-.85*r,cord,angle)
  for(const s of pair){
    const d=s*h
    const plane:Axes=[mul(b[0],s),mul(b[1],s),b[2]]
    const base=at(p,b,0,0,d)
    g.band(cheek,base,-.011,.037,R,.79*R,.006,n,plane)
    g.band(steel,base,.023,.046,R*.913,R*.845,.003,n,plane)
    g.band(cast,base,-.023,.053,R*.349,0,.007,fine?18:7,plane)
    for(let i=0;i<(fine?8:4);i++) {
      const q=clock(plane,tau*i/(fine?8:4))
      const o=at(base,q,R*.863,0,.004)
      g.beam(i===1?ash:cheek,at(base,q,R*.203,0,.024),o,R*.167,.038,fine?.006:0)
      if(fine) {
        rivet(a,at(base,q,R*.875,0,.046),plane,R*.032)
        screw(a,at(base,q,R*.251,0,.053),plane,R*.087)
      }
    }
    if(!fine)continue
    g.band(shade,base,.048,.065,.213*R,0,.002,14,plane)
    g.band(nickel,base,.061,.069,.172*R,0,.003,8,plane)
  }
  return exit
}
