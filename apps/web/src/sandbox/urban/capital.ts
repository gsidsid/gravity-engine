import type { Air } from '../citykit/effluent/ports'
import { plantGlass } from '../citykit/garages/plantGlass'
import { returnPanes } from '../citykit/tenants/returnsFilm'
import { roofStudy } from './daylight/relief'
import { elevations } from '../view/elevations'
import type { Study } from './daylight/roofs'
import {hallFor,showroomPlan} from '../citykit/showrooms/survey'
import {airColumn} from '../citykit/glazing/air'
import {constructionPlan,constructionProfile,isConstruction} from '../citykit/buildsites/survey'
import {commissionsForStreet} from './commons/commission'
import { branchPlan, isBranch } from '../citykit/branches/survey'
import { garagePlot, isGarage } from '../citykit/garages/plan'
import { forecourt } from '../citykit/garages/parking'
import { salesGlass } from '../citykit/garages/salesGlass'
import { clearShops } from '../citykit/merchants/trades/plan'
import { windowGlass } from '../citykit/fitout/windowPlan'
import { passageGlass } from '../citykit/glazing/passageCase'
import { diningGlass } from '../citykit/merchants/diningPlan'
import { salesFloor } from '../citykit/garages/salesPlan'
import { accessLots, driveReady } from '../citykit/access/routes'
import { setback } from './pavement/survey'
import { goodsDraw } from '../citykit/courtyards/goodsDraw'
import { mailDraw } from '../citykit/courtyards/postDraw'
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
import {promenade} from './promenade/walkers'
import {daylight} from './daylight'
import type {Profile} from './daylight/plan'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { PortTheme } from '../berths/reserve'
import type { Eye, Facilities } from '../metropolis/intercity'
import type { Road, UrbanLot } from '../simulation/sites'
import { address, building,type Address,type Capital,type Ward } from './chart'
import { addressBook,bases,stride } from './addressBook'
import { Streets,type Prototype,place } from './batches'
import { Placements, residency } from './placements'
import { facades } from './facades'
import { reach } from '../view/detail'
import { forms } from '../view/forms'
import { drawStreet, secondHouse } from '../view/streetModels'
import { bayCover } from '../view/citySight'
import { docks } from './docks'
import { farPodium,farFoundation,podium,foundation } from './podium'
import {crossings} from './viaducts/spans'
import {cableways} from './viaducts/cable'
import {levels,sillSteps} from './terraces'
import {railwaySteps} from '../citykit/mobility/metro'
import {interchangeSteps} from '../citykit/mobility/interchanges'
import {portRail} from '../citykit/mobility/portway'
import {regionalFleet} from './fleet/service'
import {airport} from '../citykit/mobility/arterial'
import {regionals} from '../citykit/mobility/regional'
import {lines} from '../citykit/mobility/lines'
import {orbitSteps} from '../citykit/orbits/survey'
import {districts,horizonBench,silhouette} from './horizon'
import {carriageways} from './carriageways'
import {furnishings} from './fittings'
import {cityMedia} from './media'
import {beacons} from './beacons'

/** The upper streets have one shared survey for all levels of detail.
 * Contract a district into its silhouette at distance. Only addresses
 * within walking range request the full ground-floor shop and trim. */
export function* metropolis(root:TransformNode,city:Capital,theme:PortTheme,hardware:Facilities,roadsBelow:readonly Road[]=[],dock?:TransformNode,entry?:{share:number}){
  const profiles:Profile[]=[]
  const banks=branchPlan(city)
  const templates=new Uint16Array(city.houses.length+(city.frontage?.length??0))
  const select=commissionsForStreet()
  const parking=forecourt(city)
  const archived=elevations(theme)
  const sky=daylight(root,city,profiles,templates,archived?.paper)
  const column=airColumn(root,city.gate?city.gate[2]-city.gate[3]:0,theme,city.wards,city)
  const streets=new Streets(root,hardware,sky,entry)
  const plazas=plazaPlan(city)
  yield
  const worksites=constructionPlan(city)
  yield
  const halls=showroomPlan(city)
  yield
  const project=projectorDraw(streets,theme,plazas.sites)
  const frontage=streetPlan(city)
  const {wards,houses,walks}=city
  // Each paving job already uses this survey. Cache just the inner sill
  // distance for local weather, only on occupied Frost terraces.
  const sills=theme==='ice'?new WeakMap<Ward,number>():undefined
  const terminal=city.gate&&command(root,city.gate,theme,streets)
  const berths=docks(streets,city.basins,theme,archived?.docks)
  const sectors=districts()
  const count=houses.length+(city.frontage?.length??0)
  const mass:Prototype[]=[]
  const paired:Prototype[]=[]
  const horizon:(Placements|undefined)[]=[]
  const sizes:number[]=[]
  const slots=new Uint32Array(count)
  const landmarks=new Uint8Array(wards.length)
  const {previous,seen,finish}=residency(wards.length)
  const roofBook: (Study|undefined)[]=[]
  // Only dynamic elevations are reacquired by key. The survey slices and
  // preloaded middle distance walls below must keep their shared handles.
  const asset=(f:number,k:number,lod:number,dynamic=false,alternate=false)=>{
    const key=(lod?'street wall '+f+'/'+k+'/'+lod:'profile '+f+'/'+k)+(alternate?' pair':'')
    const model=streets.part(key,g=>drawStreet(g,model.street!),dynamic)
    model.street??={theme,family:f,variant:k,level:lod,roof:roofBook[f*4+k],alternate}
    return model
  }
  const book=addressBook(count)
  const stakes=book.rows
  const shared=sky&&facades(root,hardware.material,templates,book.matrix,slots,horizon)
  const horizonBase=new Placements(streets.part('distant street',g=>horizonBench(g,theme)),bases(wards),new Uint32Array(wards.length))
  const tallest=new Float32Array(wards.length)
  const blocks=new Float32Array(wards.length*32)
  const skylineLots:UrbanLot[]=[]
  const frontageRow:Address=[0,0,0,0,0,0,0,0]
  const scratch:UrbanLot=[0,0,0,0,0,0,0,0,0,0,0,0,0,0]
  const podiums=[0,1,2,3].map(i=>streets.part('street '+i,g=>farPodium(g,i,theme)))
  const foundations=[0,1,2,3].map(i=>streets.part('footing '+i,g=>farFoundation(g,i,theme)))
  for(let j=0;j<wards.length;j++){
    const w=wards[j],[x,z,u,v,y,d,c,s,start,n]=w
    const plaza=plazas.at.get(w)
    const branch=banks.get(w)
    const garage=!plaza?garagePlot(city,w):undefined
    if(plaza)tallest[j]=plaza.y-y
    place(blocks,j*32,x,y,z,c,s,u/168,1,v/102)
    const height=w[10]>=4?32:12
    place(blocks,j*32+16,x,y-height,z,c,s,u/168,(d-height)/100,v/102)
    for(let i=start;i<start+n;i++){
      if(plaza&&retired(plaza,i))continue
      const a=address(city,i,frontageRow),lot=building(w,a,scratch),[,,width,depth,h,f]=a
      const k=branch?.i===i?1:garage?.i===i?garage.variant:halls.orders.get(i)??(worksites.has(i)?1:select(w,a))
      if(f===15)skylineLots.push([...lot.slice(0,8),5,0,...lot.slice(10)] as UrbanLot)
      else if(f>=46&&f<=67)skylineLots.push([...lot])
      tallest[j]=Math.max(tallest[j],lot[4]+h-y)
      const type=f*4+k
      templates[i]=type
      if(!mass[type]){
        const construction=isConstruction(f,k)
        const landmark=f>=9&&f<=15||f>=46&&f<=51||construction||!!hallFor(f,k)
        if(construction)profiles[type]=constructionProfile(f)
        // The kiln's baked walls share this family slot. Survey the
        // replacement garage roof separately without overwriting the atlas.
        const study=sky&&!isGarage(f,k)&&!isBranch(f,k)?sky:undefined
        if(study&&!landmark)roofBook[type]=roofStudy(f,k,width,depth,h)
        mass[type]=asset(f,k,0)
        if(f<3)paired[type]=asset(f,k,0,false,true)
        sizes[type]=Math.max(width*2,depth*2,h)
        if(!landmark){
          const model=streets.part('distant '+f+'/'+k,g=>silhouette(g,theme,f,k,width,depth,h,profiles[type]=[],study?.paper,
            study ? archived?.profiles[type] ?? undefined : undefined))
          horizon[type]=new Placements(model,book.matrix,slots)
          if(shared)model.combine=part=>shared.collect(model,type,part)
        }
      }
      if(!horizon[type])landmarks[j]=1
      book.record(i,lot)
    }
    const sector=sectors.at(x,y,z,d,tallest[j])
    sector.streets.push(j)
    if(plaza||landmarks[j])sector.special.push(j)
    if((j&255)===255)yield
  }
  const post=mailDraw(streets,city,theme,templates)
  const goods=goodsDraw(streets,theme,templates)
  const outward=new Float32Array(walks.length*4)
  const masks=yield* sillSteps(city,outward)
  // The connector survey needs both belt placements before it can
  // exclude occupied bays. Build them incrementally before that query.
  yield* orbitSteps(city)
  const links=yield* surveyConnections(city)
  openSills(links,masks)
  if(city.gate){
    yield* interchangeSteps(frontage)
    yield* railwaySteps(frontage)
  }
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
  const heat=exchangers(root,streets,theme,entry)
  const lower=yield* galleries(streets,sectors,city,theme,freight,heat.offer)
  const aerial=yield* cableways(root,city,outward,theme,hardware,streets)
  const glazing=returnPanes(root,theme,city,i=>!!(stakes[i*stride+3]||stakes[i*stride+4]))
  const booth=plantGlass(city,theme)
  const streetLife=furnishings(streets,frontage,theme,glazing)
  yield
  const upper=levels(streets,city,theme,blocks,masks,roadsBelow)
  // These are the occupied street elevations, used in hundreds of
  // different streets. Preload the shared middle distance drawing so
  // arrival never shows an unarticulated aerial plan next to the craft.
  for(let f=16;f<76;f++){
    if(f<46||f>=52)asset(f,0,1)
    if((f&7)===7)yield
  }
  const express=yield* motorways(root,city,theme,hardware,streets)
  const regional=regionals(city,theme,streets)
  const regionalTraffic=yield* regionalFleet(root,theme,hardware,streets,[...lines(city),...airport(city).roads],portRail(city))
  yield* streets.prepare()
  shared?.publish()
  const distantModels=new Set(horizon)
  sky?.publish()
  yield
  const arrivals=terminal?.lights()
  const traffic=yield* carriageways(root,city,theme,hardware,streets,masks)
  const walkers=yield* promenade(root,frontage,theme,hardware,streets)
  const signs=yield* beacons(root,streets,frontage,theme)
  const media=yield* cityMedia(root.getScene(),root,skylineLots,theme,city,hardware.material,halls.sites)
  // The survey keeps five floats per lot. Only materialise a full
  // placement for close fittings or a visible heat outlet. The scratch
  // matrix is consumed synchronously. Deferred draws keep the book key.
  const placed=new Float32Array(16)
  const stand=(model:Prototype,i:number)=>{
    const vents=streets.house(model,book.matrix,i)
    if(vents){
      book.matrix(placed,0,i)
      heat.roofs(vents,placed,0)
    }
  }
  const near=(i:number,distance:number,w:Ward)=>{
    const [,,,,h,f]=address(city,i,frontageRow),k=templates[i]&3
    const use=(level:number)=>{
      const mesh=asset(f,k,level,true,f<3&&secondHouse(w,i))
      if(!streets.request(mesh,distance+(level===2?3:0)))return false
      stand(mesh,i)
      if(f===86&&k===3)post(i,book.matrix,distance,level,glazing)
      if(distance<260){
        book.matrix(placed,0,i)
        if(distance<94){
          diningGlass(glazing,placed,0,theme,f,k)
          clearShops(glazing,placed,0,theme,f,k)
          windowGlass(glazing,placed,0,f,k)
          if(level===2&&f>=90&&f<102&&!salesFloor(f,k)&&!isGarage(f,k)&&!hallFor(f,k)&&!isConstruction(f,k))
            passageGlass(glazing,placed,f-90)
        }
        if(distance<132&&salesFloor(f,k))salesGlass(glazing,placed,0,f)
        const canPark=f<82||f>89||goods(i,placed,distance,level,driveReady(city,w,i),0)
        if(distance<203&&canPark)parking.offer(placed,i,f,k,0)
      }
      return true
    }
    const commission=f>=9&&f<=15&&!hallFor(f,k)
    return (distance<(commission?260:Math.max(96,h*.47))&&use(2))||(!commission&&use(1))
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
  function populate(eye:Eye,covered?:ReturnType<typeof bayCover>){
    if(streets.newView){
      previous.fill(0)
      horizonBase.clear()
      for(const model of distantModels)model?.clear()
      lower.clear()
    }
    column.canopy.begin(eye)
    freight.begin()
    streetLife.begin()
    parking.begin()
    walkers.begin()
    signs.begin()
    const vicinity=sectors.visible(eye,streets)
    // The survey origin is at the foot of each house. Include the building
    // itself in its reach so a tall facade does not simplify at its base.
    const wall=reach(1,forms.ward.forms[0].until)+1
    for(const sector of vicinity){
      // A wholly visible remote street only contributes its two persistent
      // placements. Preserve the order of plaza and landmark draws. From
      // inside a bay, each street still needs its own panel test.
      const remote=sector.whole&&sector.nearest>7300&&!covered
      if(remote)for(const i of sector.streets)seen[i]=2
      for(const i of remote?sector.special:sector.streets){
        const ward=wards[i],x=ward[0],z=ward[1],u=ward[2],v=ward[3],y=ward[4],d=ward[5]
        const r2=(x-eye.x)**2+(z-eye.z)**2
        const high=tallest[i]
        if(!sector.whole&&r2>440**2&&!streets.visible(x,y+(high-d)*.5,z,Math.sqrt(u*u+v*v+((high+d)*.5)**2)))continue
        const start=ward[8],count=ward[9],plaza=plazas.at.get(ward)
        if(plaza)project(plaza,Math.hypot(Math.max(0,Math.sqrt(r2)-58),Math.max(0,y-eye.y,eye.y-plaza.y)))
        if(covered?.(x-eye.x,z-eye.z,Math.sqrt(u*u+v*v),y-d,y+high))continue
        if(r2+Math.max(0,eye.y-y-high,y-d-eye.y)**2>7300**2){
          seen[i]=2
          if(landmarks[i])for(let j=start;j<start+count;j++){
            if(plaza&&retired(plaza,j))continue
            const type=templates[j]
            if(!horizon[type])streets.house(mass[type],book.matrix,j)
          }
          continue
        }
        seen[i]=1
        if(previous[i]===2)horizonBase.set(i,false)
        const a=eye.x-x,b=eye.z-z,c=ward[6],s=ward[7],use=ward[10]
        const distance=r2<2400**2?Math.hypot(Math.max(0,Math.abs(a*c-b*s)-u),Math.max(0,Math.abs(a*s+b*c)-v), Math.max(0,eye.y-y,y-d-eye.y)):Math.sqrt(r2)
        if (distance<132) {
          let street=0
          if(sills&&use>=4&&use<12&&distance<124&&eye.y>=y-4&&eye.y<=y+112){
            street=sills.get(ward)??0
            if(!street){
              street=setback(accessLots(city,ward)).street
              sills.set(ward,street)
            }
          }
          column.canopy.pavement(distance,x,y,z,c,s,u,v,street)
        }
        deck(i,use,distance,eye)
        if(use>=4&&distance<530&&eye.y>=y-48){
          const seats=streetLife.visit(i,eye)
          walkers.visit(i,eye,seats)
          signs.visit(i,eye)
        }
        for(let j=start;j<start+count;j++){
          if(plaza&&retired(plaza,j))continue
          const type=templates[j],far=horizon[type],p=j*stride
          if(far){
            // Keep every footprint, even below two pixels. A projected-size
            // transition replaces just the wall model with its surveyed roof.
            const range=Math.max(1640,sizes[type]*wall)
            const distant=(eye.x-stakes[p])**2+(eye.z-stakes[p+2])**2+(eye.y-stakes[p+1])**2>range*range
            far.set(j,distant)
            if(distant)continue
          }
          if(r2<1640**2){
            const [,,u,v,h]=address(city,j,frontageRow)
            const a=eye.x-stakes[p],b=eye.z-stakes[p+2],level=eye.y-stakes[p+1]
            const dx=Math.max(0,Math.abs(stakes[p+3]*a-stakes[p+4]*b)-u)
            const dz=Math.max(0,Math.abs(stakes[p+4]*a+stakes[p+3]*b)-v)
            const dist=Math.hypot(dx,dz,Math.max(0,level-h,-level))
            if(dist<110 && type>=90*4 && type<102*4)
              column.canopy.address(dist,type,stakes[p],stakes[p+1],stakes[p+2],stakes[p+3],stakes[p+4],u,v)
            if(dist<Math.min(954,396+2.4*h)&&near(j,dist,ward))continue
            // Even the resident shell contains the complete display stages.
            // Use their ordinary fleet while both new walls are in flight.
            // A successful near() above has already offered the lot once.
            if(dist<203&&salesFloor(type>>2,type&3)){
              book.matrix(placed,0,j)
              parking.offer(placed,j,type>>2,2,0)
              if(dist<132)salesGlass(glazing,placed,0,type>>2)
            }
          }
          stand(type<12&&secondHouse(ward,j)?paired[type]:mass[type],j)
        }
      }
    }
    // Retire exactly those wards that left the view or went behind a closed
    // bay. A stationary distant ward never revisits its individual addresses.
    finish((i,level)=>{
      if(level===2)horizonBase.set(i,false)
      const w=wards[i],end=w[8]+w[9]
      for(let j=w[8];j<end;j++)if(slots[j])horizon[templates[j]]!.set(j,false)
    },(i,level)=>{
      if(level!==2)return
      horizonBase.set(i,true)
      const w=wards[i],end=w[8]+w[9],plaza=plazas.at.get(w)
      for(let j=w[8];j<end;j++)if(!plaza||!retired(plaza,j))horizon[templates[j]]?.set(j,true)
    })
    streetLife.draw(eye)
    booth(glazing,eye)
    glazing.publish()
    signs.draw()
    for(const sector of vicinity){
      lower.draw(sector.galleries,eye,sector.whole)
      transfers(sector.galleries,eye)
      if(sector.nearest<=20000)roads(eye,sector.bridges)
    }
    lower.finish()
    express.draw(eye)
    regional(eye)
    aerial.draw(eye)
    terminal?.draw(eye)
    berths(eye)
  }
  return {
    update(time:number,eye:Eye,light:Vector3,wind:readonly number[],air?:Air){
      const sun=light.y
      column.update(eye)
      column.faces.update(eye,glazing.nearby)
      sky?.update(eye)
      const scene=root.getScene()
      const installed=dock&&!dock.isDisposed()&&dock.isEnabled()&&!scene.activeCameras?.length&&!scene.activeCamera?.cameraRigMode
      if(streets.begin(eye,installed)){
        heat.begin(eye)
        populate(eye,installed?bayCover(theme,dock.position.y,eye):undefined)
        heat.publish()
        streets.end()
      }
      heat.update(time,light,wind,air)
      streets.stream()
      streets.light(sun)
      arrivals?.update(time,eye,sun)
      freight.update(time,eye)
      traffic.update(time,eye,express.update(time,eye),parking.visible(eye))
      regionalTraffic.update(time,eye)
      aerial.update(time,eye)
      walkers.update(time,eye)
      media.update(time,eye,sun)
      glazing.update(eye,sun)
      signs.update(time,eye,sun)
    },
    dispose(){
      arrivals?.dispose()
      column.dispose()
      sky?.dispose()
      regionalTraffic.dispose()
      express.dispose()
      heat.dispose()
      freight.dispose()
      traffic.dispose()
      aerial.dispose()
      walkers.dispose()
      glazing.dispose()
      media.dispose()
      signs.dispose()
    }
  }
}
