import { showroom } from '../citykit/showrooms'
import { garage } from '../citykit/garages'
import { salesGarage } from '../citykit/garages/salesGarage'
import { salesFloor } from '../citykit/garages/salesPlan'
import { isBranch } from '../citykit/branches/survey'
import { isGarage } from '../citykit/garages/plan'
import { hallFor } from '../citykit/showrooms/survey'
import { construction } from '../citykit/buildsites/index'
import { isConstruction } from '../citykit/buildsites/survey'
import { cityRelay } from '../citykit/stackskin/relay'
import { buildingWorks } from '../citykit/fabric/surfaces'
import { tenants, fitOut } from '../citykit/tenants/leases'
import { headquarters } from '../citykit/tenants'
import {estateIndex, firstAddition} from './estates/ledger'
import {precinct} from './precincts'
import {furnace} from './furnaces'
import type { PortTheme } from '../berths/reserve'
import type { Works } from '../port/kit'
import { citadel } from './citadels'
import { valley } from './valley'
import { front } from './fronts'
import { commons } from './commons'
import { stratum } from './strata'
import { stack } from './stacks'
import { estate } from './estates'
import { habitat } from './habitats'
import { tower } from './towers'
import { transfer } from './plaza'
import { skyline } from './silhouettes'
import { outline } from './roofline/outlines'
import { highrise } from './skylines'
import stock from './stock.json' with {type:'json'}
import commissions from './commissions.json' with {type:'json'}

/** One asset per signed plan. A neighbourhood can order another identical
 * house. It cannot make a new one by stretching glass, stairs or a door. */
export function addressModel(works:Works,theme:PortTheme,f:number,k:number,lod:number,alternate=false){
  const g=buildingWorks(works,theme)
  if(salesFloor(f,k))return salesGarage(g,theme,f,lod,k)
  if(isGarage(f,k))return garage(g,theme,f,lod)
  const hall=hallFor(f,k)
  if(hall&&f!==14)return showroom(g,theme,hall,lod)
  if(isConstruction(f,k))return construction(g,theme,f,lod)
  const lease=tenants[f]
  if (!lease) {
    issue(g,theme,f,k,lod,alternate)
    if (f === 5 || f === 6 || (f >= 9 && f <= 13) || f === 15 || (f >= 52 && f <= 75))
      cityRelay(g,theme,f,k,lod)
    return
  }
  // Complete the original room, roof and door survey before adding
  // articulated frontages. Changes of detail retain the same tenant.
  issue(fitOut(g,lease),theme,f,k,lod)
  headquarters(g,theme,lease,lod)
}

function issue(g:Works,theme:PortTheme,f:number,k:number,lod:number,alternate=false){
  if(f>=firstAddition)return estate(g,theme,estateIndex(f),lod)
  if(f>=114)return furnace(g,theme,f-114,lod)
  if(f>=102)return precinct(g,theme,f-102,lod)
  if(f>=90)return front(g,theme,f-90,lod)
  if(f>=82)return commons(g,theme,f-82,lod,k)
  if(f>=76)return valley(g,theme,f-76,lod)
  if(f>=68)return stratum(g,theme,f-68,lod)
  if(f>=52)return stack(g,theme,f-52,lod)
  if(f>=46)return citadel(g,theme,f-46,lod)
  if(f>=16)return estate(g,theme,f-16,lod,isBranch(f,k)?f:undefined)
  if(f>=9){
    const [u,v,h]=commissions[f-9]
    transfer(g,theme,u,v,lod)
    const build=(detail:boolean)=>f===15?tower(g,5,0,u,v,h,theme,detail,lod):highrise(g,theme,f-9,u,v,h,detail,lod)
    build(false)
    if(lod===2)build(true)
    return
  }
  const {half:[u,v],heights}=stock[f]
  const h=heights[k]
  if(!lod){
    // The nine legacy aerial outlines are drawn on 60 x 50 m drafting
    // paper. Convert the drawing to the model's fixed dimensions once.
    const first=g.g.pos.length,wall=g.faces.length
    if(f<3&&alternate)outline(g,theme,f,k,true)
    else skyline(g,f,k,theme)
    const sx=u/30,sy=h/(f===5||f===6?142:32),sz=v/25
    const pos=g.g.pos,normal=g.g.norm
    for(let i=first;i<pos.length;i+=3){
      pos[i]*=sx;pos[i+1]*=sy;pos[i+2]*=sz
      const x=normal[i]/sx,y=normal[i+1]/sy,z=normal[i+2]/sz
      const l=Math.hypot(x,y,z)||1
      normal[i]=x/l;normal[i+1]=y/l;normal[i+2]=z/l
    }
    // Keep the cadastral opening survey in metres too. Earlier pieces
    // appended to the same Works retain their original coordinate system.
    for(let i=wall;i<g.faces.length;i++){
      const face=g.faces[i]
      face.p=face.p.map(([x,y,z])=>[x*sx,y*sy,z*sz])
      const [a,b,c]=face.normal,x=a/sx,y=b/sy,z=c/sz
      const len=Math.hypot(x,y,z)||1
      face.normal=[x/len,y/len,z/len]
    }
    return
  }
  if(f<5){
    habitat(g,f,k,u,v,h,theme,false,f<3&&alternate)
    if(lod===2)habitat(g,f,k,u,v,h,theme,true,f<3&&alternate)
  }else{
    tower(g,f,k,u,v,h,theme,false)
    if(lod===2)tower(g,f,k,u,v,h,theme,true)
  }
}
