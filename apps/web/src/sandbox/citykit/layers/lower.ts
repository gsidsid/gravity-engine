import type { PortTheme } from '../../berths/reserve'
import type { Eye } from '../../metropolis/intercity'
import type { Streets, Prototype } from '../../urban/batches'
import type { Line } from '../../urban/galleries/program'
import { cityKit } from '../index.ts'
import { mix } from './roofs'

type Trade = Line['trade']
const assets=new Map(cityKit.map(a=>[a.id,a]))

// Clear sections of the negative-Z walks, measured between the drain
// line and the inside face of the guard. Do not scale the equipment
// with the gallery: test its actual service envelope in the stretched bay.
const lanes={
  garden: {x:[4,-4,8],back:-7.5,edge:-5.08,room:2.7,stock:[
    'garden-seed-exchange','garden-feed-manifold','street-furniture-letters-box',
    'street-furniture-umbrella-dryer','daily-life-laundry-sling','daily-life-boot-scraper',
  ]},
  exchange: {x:[3.4,-7.12,3.4],back:-7.14,edge:-5.25,room:2.43,stock:[
    'street-furniture-boot-scraper','street-furniture-umbrella-dryer',
    'daily-life-laundry-sling','daily-life-boot-scraper',
  ]},
  conduit: {x:[-4,12,4],back:-7.66,edge:-3.67,room:2.3,stock:[
    'street-furniture-boot-scraper','daily-life-boot-scraper','street-furniture-umbrella-dryer',
  ]},
}

export function lowerSeat(
  trade:Trade, role:number, seed:number, k:number, sx:number, sz:number, theme:PortTheme,
) {
  if(trade==='cargo' || (k^seed)&1) return
  const lane=lanes[trade],n=lane.stock.length
  const draw=mix(seed^Math.imul(k+1,25792543)^(theme==='alpine'?756:theme==='ice'?1811:877))
  // Prefer a tool for this weather, then try another compatible item.
  const first=trade==='garden' && (draw&3)===0?
    (theme==='ice'?4:theme==='alpine'?0:1):draw%n
  for(let i=0;i<n;i++){
    const a=assets.get(lane.stock[(i+first)%n])
    if(!a||!a.themes.includes(theme)||a.placement.mount!=='floor')continue
    const [side,back,front,above]=a.placement.clearance
    if(a.width*.5+side>1.84*sx||a.height+above>lane.room)continue
    const z=lane.back*sz+back+a.depth*.5
    if(z+a.depth*.5+Math.max(front,1.6)>lane.edge*sz)continue
    return {asset:a,x:lane.x[role]*sx,z,y:-4.8}
  }
}

export function lowerServices(streets:Streets,theme:PortTheme){
  const bodies=new Map<string,Prototype>()
  return (
    trade:Trade,role:number,seed:number,k:number,wx:number,level:number,wz:number,
    c:number,s:number,sx:number,sz:number,eye:Eye,
  )=>{
    const q=lowerSeat(trade,role,seed,k,sx,sz,theme)
    if(!q)return
    const {asset:a}=q
    const x=wx+c*q.x+s*q.z,y=level+q.y,z=wz-s*q.x+c*q.z
    const d=Math.hypot(x-eye.x,y+a.height*.5-eye.y,z-eye.z)
    if(d>58 || !streets.visible(x,y+a.height*.5,z,2))return
    let model=bodies.get(a.id)
    if(!model){
      // Reuse the exact same prototype as street level. The shared
      // request budget can defer this prop while the gallery arrives.
      model=streets.part('fixture '+a.id,g=>a.draw(g,theme,false),true)
      bodies.set(a.id,model)
    }
    if(streets.request(model,d+8))streets.stand(model,x,y,z,c,s)
  }
}
