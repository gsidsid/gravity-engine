import { mapRoofs, roofStudy } from './daylight/relief'
import { mapElevations } from './daylight/elevations'
import type { Study } from './daylight/roofs'
import {hallFor,showroomPlan} from '../citykit/showrooms/survey'
import {airColumn} from '../citykit/glazing/air'
import {constructionPlan,constructionProfile,isConstruction} from '../citykit/buildsites/survey'
import {commissionsForStreet} from './commons/commission'
import {command} from './admiralty/mount'
import {motorways} from './motorways'
import {deliveries} from './galleries/traffic'
import {exchangers} from './exchangers'
import type {Vector3} from '@babylonjs/core/Maths/math.vector'
import {galleries} from './galleries'
import {surveyConnections,openSills} from '../citykit/connectors/survey'
import {connectorDraw} from '../citykit/connectors/install'
import {plazaPlan} from '../citykit/projectors/survey'
import {retired,streetPlan} from '../citykit/projectors/plan'
import {projectorDraw} from '../citykit/projectors/install'
import {daylight} from './daylight'
import type {Profile} from './daylight/plan'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { PortTheme } from '../berths/reserve'
import type { Eye, Facilities } from '../metropolis/intercity'
import type { Road, UrbanLot } from '../simulation/sites'
import { address, building,type Capital } from './chart'
import { Streets,type Prototype,place } from './batches'
import { addressModel } from './models'
import { docks } from './docks'
import { farPodium,farFoundation,podium,foundation } from './podium'
import {crossings} from './viaducts/spans'
import {cableways} from './viaducts/cable'
import {levels,sills} from './terraces'
import {districts,horizonBench,silhouette} from './horizon'
import {carriageways} from './carriageways'
import {furnishings} from './fittings'
import {cityMedia} from './media'
import {beacons} from './beacons'

/** The upper streets have one shared survey for all levels of detail.
 * Contract a district into its silhouette at distance. Only addresses
 * within walking range request the full ground-floor shop and trim. */
export function* metropolis(root:TransformNode,city:Capital,theme:PortTheme,hardware:Facilities,roadsBelow:readonly Road[]=[]){
  const profiles:Profile[]=[]
  const templates=new Uint16Array(city.houses.length+(city.frontage?.length??0))
  const select=commissionsForStreet()
  const sky=daylight(root,city,profiles,templates)
  const column=airColumn(root,city.gate?city.gate[2]-city.gate[3]:0,theme)
  const streets=new Streets(root,hardware,sky)
  const plazas=plazaPlan(city)
  const worksites=constructionPlan(city)
  const halls=showroomPlan(city)
  const project=projectorDraw(streets,theme,plazas.sites)
  const frontage=streetPlan(city)
  const {wards,houses,walks}=city
  const terminal=city.gate&&command(root,city.gate,theme,streets)
  const berths=docks(streets,city.basins,theme)
  const sectors=districts()
  const count=houses.length+(city.frontage?.length??0)
  const mass:Prototype[]=[]
  const horizon:Prototype[]=[]
  const ranges:number[]=[]
  const roofBook: (Study|undefined)[]=[]
  const asset=(f:number,k:number,lod:number)=>streets.part(
    lod?'street wall '+f+'/'+k+'/'+lod:'profile '+f+'/'+k,g=>{
      addressModel(g,theme,f,k,lod)
      const sheet=roofBook[f*4+k]
      if(sheet&&!lod&&(f<5||f===7||f===8))mapElevations(g,sheet)
      if(sheet)mapRoofs(g,sheet,lod)
    },
  )
  const stakes=new Float32Array(count*16)
  const horizonBase=streets.part('distant street',g=>horizonBench(g,theme))
  const datum=new Float32Array(wards.length*16)
  const tallest=new Float32Array(wards.length)
  const blocks=new Float32Array(wards.length*32)
  const skylineLots:UrbanLot[]=[]
  const podiums=[0,1,2,3].map(i=>streets.part('street '+i,g=>farPodium(g,i,theme)))
  const foundations=[0,1,2,3].map(i=>streets.part('footing '+i,g=>farFoundation(g,i,theme)))
  for(let j=0;j<wards.length;j++){
    const w=wards[j],[x,z,u,v,y,d,c,s,start,n]=w
    const plaza=plazas.at.get(w)
    if(plaza)tallest[j]=plaza.y-y
    place(blocks,j*32,x,y,z,c,s,u/168,1,v/102)
    const height=w[10]>=4?32:12
    place(blocks,j*32+16,x,y-height,z,c,s,u/168,(d-height)/100,v/102)
    place(datum,j*16,x,y,z,c,s,u/168,d/100,v/102)
    for(let i=start;i<start+n;i++){
      if(plaza&&retired(plaza,i))continue
      const a=address(city,i),lot=building(w,a),[,,width,depth,h,f]=a
      const k=halls.orders.get(i)??(worksites.has(i)?1:select(w,a))
      if(f===15)skylineLots.push([...lot.slice(0,8),5,0,...lot.slice(10)] as UrbanLot)
      else if(f>=46&&f<=67)skylineLots.push(lot)
      tallest[j]=Math.max(tallest[j],lot[4]+h-y)
      const type=f*4+k
      templates[i]=type
      if(!mass[type]){
        const construction=isConstruction(f,k)
        const landmark=f>=9&&f<=15||f>=46&&f<=51||construction||!!hallFor(f,k)
        if(construction)profiles[type]=constructionProfile(f)
        if(sky&&!landmark)roofBook[type]=roofStudy(f,k,width,depth,h)
        // A twenty metre house becomes a handful of pixels well
        // before a terminal or a tower on the same street does.
        ranges[type]=Math.min(7300,Math.max(2380,39*Math.max(h,width*2,depth*2)))
        mass[type]=asset(f,k,0)
        horizon[type]=landmark?mass[type]:
          streets.part('distant '+f+'/'+k,g=>silhouette(g,theme,f,k,width,depth,h,profiles[type]=[],sky?.paper))
      }
      place(stakes,i*16,lot[0],lot[4],lot[1],lot[6],lot[7])
    }
    sectors.at(x,y,z,d,tallest[j]).streets.push(j)
    if((j&255)===255)yield
  }
  const outward=new Float32Array(walks.length*4)
  const masks=sills(city,outward)
  const links=yield* surveyConnections(city)
  openSills(links,masks)
  const transfers=connectorDraw(streets,theme,links)
  const spans=crossings(streets,walks,theme)
  const bridges=spans.full
  for(let i=0;i<walks.length;i++){
    if(walks[i][7]===4)continue
    spans.plan(i,outward)
    const k=i*16
    const clearance=walks[i][7]===3&&Math.abs(walks[i][1]-walks[i][4])>280?256:164
    sectors.at(bridges[k+12],bridges[k+13],bridges[k+14],clearance,clearance).bridges.push(i)
    if((i&1023)===1023)yield
  }
  const freight=yield* deliveries(root,theme,hardware)
  const heat=exchangers(root,streets,theme)
  const lower=yield* galleries(streets,sectors,city,theme,freight,heat.offer)
  const aerial=yield* cableways(root,city,outward,theme,hardware,streets)
  const streetLife=furnishings(streets,frontage,theme)
  const upper=levels(streets,city,theme,blocks,masks,roadsBelow,streetLife.yards)
  // These are the occupied street elevations, used in hundreds of
  // different streets. Preload the shared middle distance drawing so
  // arrival never shows an unarticulated aerial plan next to the craft.
  for(let f=16;f<76;f++){
    if(f<46||f>=52)asset(f,0,1)
    if((f&7)===7)yield
  }
  const express=yield* motorways(root,city,theme,hardware,streets)
  yield* streets.prepare()
  sky?.publish()
  const arrivals=terminal?.lights()
  const traffic=yield* carriageways(root,city,theme,hardware,streets,masks)
  const signs=yield* beacons(root,streets,frontage,theme)
  const media=yield* cityMedia(root.getScene(),root,skylineLots,theme,city,hardware.material,halls.sites)
  const near=(i:number,h:number,f:number,distance:number,visible:boolean,projected:number)=>{
    const k=templates[i]&3
    const priority=visible ? projected : distance+197
    const close=visible?projected:distance
    const use=(level:number)=>{
      const mesh=asset(f,k,level)
      // A missed asset stays on its survey drawing. Queue the final
      // visible one before intermediate drawings on the far side.
      if(!streets.request(mesh,priority+(level===2?0:23)))return false
      streets.add(mesh,stakes,i*16)
      return true
    }
    const commission=f>=9&&f<=15&&!hallFor(f,k)
    return (close<(commission?260:Math.max(96,h*.47))&&use(2))||(!commission&&use(1))
  }
  function roads(eye:Eye,spansHere:readonly number[]){
    for(const i of spansHere){
      const j=i*16
      const x=bridges[j+12],y=bridges[j+13],z=bridges[j+14]
      const d2=(x-eye.x)**2+(z-eye.z)**2+(y-eye.y)**2
      const extent=walks[i][7]===3&&Math.abs(walks[i][1]-walks[i][4])>280?256:164
      if(d2>20000**2||d2>320**2&&!streets.visible(x,y,z,extent))continue
      spans.draw(i,d2,eye.y)
    }
  }
  function deck(i:number,use:number,distance:number,eye:Eye){
    if(use>=4)return upper(i,distance,eye)
    const near=distance<921,close=distance<167
    for (let t=0;t<2;t++){
      const offset=i*32+t*16
      if(near){
        const build=t?foundation:podium
        const version=(fine:boolean)=>{
          const model=streets.part('deck '+[t,use,+fine].join('/'),g=>{
            build(g,use,theme,false)
            if(fine)build(g,use,theme,true)
          })
          if(!streets.request(model,distance+47))return false
          streets.add(model,blocks,offset)
          return true
        }
        if((close&&version(true))||version(false))continue
      }
      streets.add((t?foundations:podiums)[use],blocks,offset)
    }
  }
  function populate(eye:Eye){
    freight.begin()
    streetLife.begin()
    signs.begin()
    const vicinity=sectors.visible(eye,streets)
    const zoom=streets.magnification
    const focus=Math.min(4850,1640*zoom)
    for(const sector of vicinity)for(const i of sector.streets){
      const [x,z,u,v,y,d,c,s,start,count,use]=wards[i]
      const r2=(x-eye.x)**2+(z-eye.z)**2
      const high=tallest[i]
      if(r2>440**2&&!streets.visible(x,y+(high-d)*.5,z,Math.sqrt(u*u+v*v+((high+d)*.5)**2)))continue
      const plaza=plazas.at.get(wards[i])
      if(plaza)project(plaza,Math.hypot(Math.max(0,Math.sqrt(r2)-58),Math.max(0,y-eye.y,eye.y-plaza.y)))
      const range2=r2+Math.max(0,eye.y-y-high,y-d-eye.y)**2
      if(range2>7300**2){
        streets.add(horizonBase,datum,i*16)
        for(let j=start;j<start+count;j++)if(!plaza||!retired(plaza,j))streets.add(horizon[templates[j]],stakes,j*16)
        continue
      }
      const a=eye.x-x,b=eye.z-z
      const distance=r2<2400**2?Math.hypot(Math.max(0,Math.abs(a*c-b*s)-u),Math.max(0,Math.abs(a*s+b*c)-v), Math.max(0,eye.y-y,y-d-eye.y)):Math.sqrt(r2)
      deck(i,use,distance,eye)
      if(use>=4&&distance<530&&eye.y>=y-48){
        streetLife.visit(i,eye)
        signs.visit(i,eye)
      }
      const projectedRange=Math.max(0,Math.sqrt(range2)-u-v)/zoom
      for(let j=start;j<start+count;j++){
        if(plaza&&retired(plaza,j))continue
        const type=templates[j]
        if(projectedRange>ranges[type]){
          streets.add(horizon[type],stakes,j*16)
          continue
        }
        if(r2<focus*focus){
          const p=j*16,[,,u,v,h,f]=address(city,j)
          const a=eye.x-stakes[p+12],b=eye.z-stakes[p+14],level=eye.y-stakes[p+13]
          const dx=Math.max(0,Math.abs(stakes[p]*a+stakes[p+2]*b)-u)
          const dz=Math.max(0,Math.abs(stakes[p+8]*a+stakes[p+10]*b)-v)
          const dist=Math.hypot(dx,dz,Math.max(0,level-h,-level))
          const visible=streets.inView(stakes[p+12],stakes[p+13],stakes[p+14],u,h,v,stakes[p],stakes[p+8],dist)
          // Nearby off-camera structures still cast onto the street and
          // contribute light in the windows and reflective metal.
          if(!visible&&dist>278)continue
          const apparent=visible?dist/zoom:dist
          if(apparent<Math.min(954,396+2.4*h)&&near(j,h,f,dist,visible,apparent))continue
        }
        streets.add(mass[type],stakes,j*16)
      }
    }
    streetLife.draw()
    signs.draw()
    for(const sector of vicinity){
      lower(sector.galleries,eye)
      transfers(sector.galleries,eye)
      roads(eye,sector.bridges)
    }
    express.draw(eye)
    aerial.draw(eye)
    terminal?.draw(eye)
    berths(eye)
  }
  return {
    update(time:number,eye:Eye,light:Vector3,wind:readonly number[]){
      const sun=light.y
      column.update(eye)
      sky?.update(eye)
      if(streets.begin(eye)){
        heat.begin(eye)
        populate(eye)
        heat.publish()
        streets.end()
      }
      heat.update(time,light,wind)
      streets.stream()
      streets.light(sun)
      arrivals?.update(time,eye,sun)
      freight.update(time,eye)
      traffic.update(time,eye,express.update(time,eye))
      aerial.update(time,eye)
      media.update(time,eye,sun)
      signs.update(time,eye,sun)
    },
    dispose(){
      arrivals?.dispose()
      column.dispose()
      sky?.dispose()
      express.dispose()
      heat.dispose()
      freight.dispose()
      traffic.dispose()
      aerial.dispose()
      media.dispose()
      signs.dispose()
    }
  }
}
