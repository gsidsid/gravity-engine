import type { Air } from '../citykit/effluent/ports'
import type {Vector3} from '@babylonjs/core/Maths/math.vector'
import { raise } from '../port/raise'
import {webOf} from '../light/web'
import { alongside } from '../view/alongside'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import type { PortTheme } from '../berths/reserve'
import { overlook } from './overlook'
import { chart, skybridge, skyport } from '../headhouses/urban'
import {metropolis} from './capital'
import {primePaths} from './paths'
import {arcades} from './arcades'
import { arcadeRoads } from './arcades/survey'
import {quays} from './quays'
import type { Eye, Facilities } from '../metropolis/intercity'
import { Yard } from '../port/fabrication'
import { signals } from '../port/optics'
import { Works } from '../port/kit'
import type { SitePlan,UrbanLot } from '../simulation/sites'
import { turnaround } from './court'
import { habitat } from './habitats'
import { tower } from './towers'
import { approaches } from './promenade'
import stock from './stock.json' with {type:'json'}

export const heading=(c:number,s:number)=>Math.atan2(s,c)*2/Math.PI

function premises(yard:Yard, lot:UrbanLot, theme:PortTheme){
  const [x,z,u,v,y,h,c,s,family,variant]=lot
  // A parcel promoted into the city centre retains the dimensions of its
  // actual foundations. A 30 m tower needs its own bays and stair returns.
  const name='Street • '+stock[family].name+' '+variant+' '+u+'×'+v+'×'+h
  const make=family<5?habitat:tower
  const shell=(g:Works)=>make(g,family,variant,u,v,h,theme,false)
  yard.order(name,shell,[x,y,z,heading(c,s)])
  yard.skyline.add(name)
  yard.detail(name,g=>{
    shell(g)
    make(g,family,variant,u,v,h,theme,true)
  },Math.max(108,h+36))
}

/** One survey for buildings, planted courtyards, rail transfers, public
 * decks and satellite stands. All coordinates are metres above sea level. */
export function* neighbourhoods(scene:Scene,parent:TransformNode,site:SitePlan,theme:PortTheme,hardware:Facilities,port?:TransformNode,entry?:{share:number}){
  const root=new TransformNode('City streets',scene)
  root.parent=parent
  webOf(scene)?.aboveSeaLevel(root,site.base)
  const works=new Works()
  const paths=primePaths(parent,site,theme)
  const yard=new Yard(works,paths?.take)
  const lots=site.urban??[]
  const addresses=[...lots,...(site.stationLots??[])]
  for(let i=0;i<addresses.length;i++){
    premises(yard,addresses[i],theme)
    if((i&127)===127)yield
  }
  yield* approaches(yard,addresses,site.terraces_out??[],theme,lots.length)
  const stands=site.landings??[]
  for(const [i,[x,z,y,c,s,road]] of stands.entries()){
    const turn=heading(c,s)
    const stand=skyport(yard,x,y,z,turn,theme,true,i+1)
    const start=stand.point(0,0,chart[theme].deck[4][1])
    skybridge(yard,start,stand.point(0,road-y,105),theme,true)
    yield
  }
  for(const [i,row] of (site.courts??[]).entries()){
    const [x,z,c,s]=row
    const station=stands.some(([a,b])=>Math.hypot(a-x+125*s,b-z+125*c)<.05)
    turnaround(yard,row,theme,station,i)
  }
  for(const [x,z,y,c,s,depth,road,grade] of site.overlooks??[])
    overlook(yard,x,y,z,heading(c,s),theme,depth,road,grade,site.roads)
  const halls=site.halls??[]
  arcades(yard,halls,theme,paths?.roads??arcadeRoads(halls,site.roads))
  if(site.capital)quays(yard,site.capital.quays,theme,root)
  const dock=port&&site.districts.some(d=>d.openGround)?port:undefined
  const buildings=raise(yard,root,hardware)
  const [city,standing]=site.capital?
    yield* alongside(metropolis(root,site.capital,theme,hardware,site.roads,dock,entry),buildings,value=>value.dispose()):
    [undefined,yield* buildings]
  paths?.close()
  const lights=signals(scene,root,works)
  return {
    update(time:number,eye:Eye,sun:Vector3,wind:readonly number[],air?:Air){
      city?.update(time,eye,sun,wind,air)
      standing.update(time,true)
      lights.update(time)
    },
    dispose(){
      city?.dispose()
      lights.dispose()
      root.dispose(false,false)
    }
  }
}
