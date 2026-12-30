import type { PortTheme } from '../../berths/reserve'
import type { Eye } from '../../metropolis/intercity'
import type { Streets } from '../../urban/batches'
import { control } from '../interline/customs'
import { approachPlan } from './approach'
import { atrium } from '../interline/atrium'
import { bay } from '../interline/bay'
import { landing } from '../interline/landing'
import { motorpost } from '../interline/motorpost'
import { stay } from '../interline/stay'
import { apron } from './interlockArt'
import { roadside, towers, type Expressway } from './arterial'
import type { Stock, supplies } from './regional'
import { portEV } from '../garages/portPlan'
import { portStation } from '../garages/portStation'

type Site={
  x:number, y:number, z:number, dx:number, dz:number, at:number,
  bottom:number, top:number, radius:number, part:Stock, lamp?:boolean
}

/** Every installation remains in the metre frame of its own socket.
 * Keep the very tall lifts separate from the street-level power courts
 * so the rooftop need not pull in ground-detail models. */
export function junctions(path:Expressway,theme:PortTheme,streets:Streets,stock:ReturnType<typeof supplies>) {
  const sites:Site[]=[]
  for(const [i,gate] of path.gates.entries()){
    const {x,y,z,dx,dz}=gate
    const part=stock('A1 turn '+i,(g,l)=>apron(g,theme,l,gate))
    sites.push({x,y,z,dx,dz,at:0,bottom:-18,top:20,radius:106,part})
  }
  for(const [i,line] of path.roads.entries()){
    const ev=portEV(line)
    if(ev){
      const {x,y,z,dx,dz}=ev
      const part=stock('A1 port charging',(g,l)=>portStation(g,theme,l))
      sites.push({x,y,z,dx,dz,at:0,bottom:-14,top:16,radius:40,part})
    }
    for(const {x,y,z,control:kind} of approachPlan(line).checks){
      const part=stock('A1 '+kind,(g,l)=>control(g,theme,l,kind))
      sites.push({x,y,z,dx:line.dx,dz:line.dz,at:0,bottom:-10,top:25,radius:33,part})
    }
    for(const {x,y,z,route,approach,opening} of roadside(line)){
      const name=opening?'approach/gate':approach?'approach':route?'route':'mast'
      const part=stock('A1 street lantern '+name,(g,l)=>motorpost(g,theme,l,route,approach,opening))
      sites.push({x,y,z,dx:line.dx,dz:line.dz,at:0,bottom:1,top:approach?4:22,radius:17,part,lamp:true})
    }
    for(const [j,tower] of towers(line).entries()){
      const {x,y,z,dx,dz,depth,station,span,rise}=tower
      if(station){
        const part=stock('A1 arrivals',(g,l)=>atrium(g,theme,l,depth))
        sites.push({x,y,z,dx,dz,at:0,bottom:-depth,top:42,radius:80,part})
        const low=stock('P1 interchange',(g,l)=>landing(g,theme,l,path.depth))
        sites.push({x,y:y-depth-74,z,dx,dz,at:0,bottom:-path.depth,top:84,radius:88,part:low})
      }else{
        const part=stock('A1 lifts '+i+'/'+j,(g,l)=>bay(g,theme,l,1,depth,true))
        sites.push({x,y,z,dx,dz,at:-6,bottom:-depth,top:29,radius:39,part})
        if(!span)continue
        const stays=stock('A1 stays '+i+'/'+j,(g,l)=>stay(g,theme,l,span,rise,depth))
        const at=(span+Math.min(span*.46,150)-29)*.5
        sites.push({x,y,z,dx,dz,at,bottom:-depth-8,top:rise+Math.max(43,.306*span+19)+3,radius:at+46,part:stays})
      }
    }
  }
  return (eye:Eye)=>{
    for(const {x,y,z,dx,dz,at,bottom,top,radius,part,lamp} of sites){
      const a=x+at*dx,b=z+at*dz
      // An off-screen head can still light pavement inside the frustum.
      const nearest=Math.max(0,Math.hypot(a-eye.x,b-eye.z)-radius)
      const distance=Math.hypot(nearest,Math.max(0,y+bottom-eye.y,eye.y-y-top))
      if((!lamp||distance>454)&&!streets.visible(a,y+(bottom+top)*.5,b,Math.hypot(radius,(top-bottom)*.5)))continue
      streets.stand(part(distance),x,y,z,dx,-dz)
    }
  }
}
