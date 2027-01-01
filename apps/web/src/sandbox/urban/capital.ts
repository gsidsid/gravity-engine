import type { Air } from '../citykit/effluent/ports'
import { plantGlass } from '../citykit/garages/plantGlass'
import { returnPanes } from '../citykit/tenants/returnsFilm'
import { streetMirrors } from '../citykit/roadlights/streetscape'
import { roofStudy } from './daylight/relief'
import { elevations } from '../view/elevations'
import type { Study } from './daylight/roofs'
import {hallFor,showroomPlan} from '../citykit/showrooms/survey'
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
import { driveReady } from '../citykit/access/routes'
import { goodsDraw } from '../citykit/courtyards/goodsDraw'
import { mailDraw } from '../citykit/courtyards/postDraw'
import {command} from './admiralty/mount'
import {motorways} from './motorways'
import {deliveries} from './galleries/traffic'
import {exchangers} from './exchangers'
import {Vector3} from '@babylonjs/core/Maths/math.vector'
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
import { address, building,radarSectors,type Address,type Capital,type Ward } from './chart'
import { addressBook,bases,stride } from './addressBook'
import { Streets,type Prototype,place } from './batches'
import { Placements, residency } from './placements'
import { facades } from './facades'
import { profileError, streetLens } from './profileError'
import { sharedWall, wallApproach, wallCourse, wallDistance, wallLevel, wallReach } from './wallDemand'
import { drawStreet, secondHouse } from '../view/streetModels'
import { bayCover, streetMotion } from '../view/citySight'
import { docks } from './docks'
import { farPodium,farFoundation,podium,foundation } from './podium'
import {crossings} from './viaducts/spans'
import {cableways} from './viaducts/cable'
import {levels,sillSteps} from './terraces'
import {pavementLens,skylineLens,street} from './pavement/level'
import {railwaySteps} from '../citykit/mobility/metro'
import {interchangeSteps} from '../citykit/mobility/interchanges'
import {portRail} from '../citykit/mobility/portway'
import {regionalFleet} from './fleet/service'
import {airport} from '../citykit/mobility/arterial'
import {regionals} from '../citykit/mobility/regional'
import {lines} from '../citykit/mobility/lines'
import {orbitSteps} from '../citykit/orbits/survey'
import {districts,horizonBench,silhouette,type Sector} from './horizon'
import {flightDetail,groupTier,type DetailTier} from '../renderer/motionDetail.ts'
import {distantStreet} from './distantView'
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
  const sectors=districts()
  const cables:number[]=[]
  let extent=0
  const heights=new Float64Array(city.wards.length)
  const sky=daylight(root,city,profiles,templates,archived?.paper,{local:sectors.catchment,heights})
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
  const terminal=city.gate&&command(root,city.gate,theme,streets)
  const berths=docks(streets,city.basins,theme,archived?.docks)
  const count=houses.length+(city.frontage?.length??0)
  const mass:Prototype[]=[]
  const paired:Prototype[]=[]
  const horizon:(Placements|undefined)[]=[]
  const sizes:number[]=[]
  const slots=new Uint32Array(count)
  const drawn=new Uint8Array(count)
  const landmarks=new Uint8Array(wards.length)
  const {previous,seen,finish}=residency(wards.length)
  const distant=new Set<Sector>(),settled=new Uint8Array(wards.length)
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
  const camera=root.getScene().activeCamera
  camera?.getViewMatrix()
  const arrival=camera&&Vector3.TransformCoordinates(camera.globalPosition,root.computeWorldMatrix(true).clone().invert())
  const occupied=new Set<number>(),middle:Prototype[]=[]
  const wallFor=(type:number)=>middle[type]??=asset(type>>2,type&3,1)
  const lead=wallApproach(),approach=wallApproach(2,1080)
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
    extent=Math.max(extent,u+v)
    const nearby=arrival&&(arrival.x-x)**2+(arrival.z-z)**2<(1640+streetMotion)**2
    const plaza=plazas.at.get(w)
    const branch=banks.get(w)
    const garage=!plaza?garagePlot(city,w):undefined
    if(plaza)tallest[j]=plaza.y-y
    place(blocks,j*32,x,y,z,c,s,u/168,1,v/102)
    const height=w[10]>=4?32:12
    place(blocks,j*32+16,x,y-height,z,c,s,u/168,(d-height)/100,v/102)
    let total=0
    for(let i=start;i<start+n;i++){
      if(plaza&&retired(plaza,i))continue
      const a=address(city,i,frontageRow),lot=building(w,a,scratch),[,,width,depth,h,f]=a
      total+=h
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
      if(arrival&&nearby&&sharedWall(f,k)&&!occupied.has(type)&&
        wallLevel(i,wallDistance(stakes,i,arrival,width,depth,h)-streetMotion,h,0,false))occupied.add(type)
    }
    heights[j]=total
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
    if(walks[i][7]===4){cables.push(i);continue}
    spans.plan(i,outward)
    const k=i*16
    // The radar tests the first landing, the render sector the span.
    extent=Math.max(extent,340+Math.max(Math.abs(bridges[k+12]-walks[i][0]),Math.abs(bridges[k+14]-walks[i][2])))
    const clearance=walks[i][7]===3&&Math.abs(walks[i][1]-walks[i][4])>280?256:164
    const zone=sectors.at(bridges[k+12],bridges[k+13],bridges[k+14],clearance,clearance)
    if(walks[i][7]===3)zone.lifts.push(i)
    else zone.bridges.push(i)
    if((i&1023)===1023)yield
  }
  const freight=yield* deliveries(root,theme,hardware)
  const heat=exchangers(root,streets,theme,entry)
  const lower=yield* galleries(streets,sectors,city,theme,freight,heat.offer)
  const release=radarSectors(city,sectors.radar(extent,cables))
  root.onDisposeObservable.addOnce(release)
  const aerial=yield* cableways(root,city,outward,theme,hardware,streets)
  const glazing=returnPanes(root,theme,city,i=>!!(stakes[i*stride+3]||stakes[i*stride+4]))
  const mirrors=streetMirrors(root,theme,glazing.nearby)
  const booth=plantGlass(city,theme)
  const streetLife=furnishings(streets,frontage,theme,glazing)
  yield
  const upper=levels(streets,city,theme,blocks,masks,roadsBelow)
  // Keep all profiles. Only assemble the heavier wall designs in reach
  // of this arrival, including behind the pilot for an immediate turn.
  for(const type of [...occupied].sort((a,b)=>a-b))wallFor(type)
  const express=yield* motorways(root,city,theme,hardware,streets)
  const regional=regionals(city,theme,streets)
  const regionalTraffic=yield* regionalFleet(root,theme,hardware,streets,[...lines(city),...airport(city).roads],portRail(city))
  yield* streets.prepare()
  const errors:number[]=[]
  if(sky)for(let type=0;type<roofBook.length;type++){
    const study=roofBook[type]
    if(study)errors[type]=profileError(sky.paper,study,profiles[type])
    if((type&31)===31)yield
  }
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
  const near=(i:number,distance:number,h:number,w:Ward,tier:DetailTier)=>{
    const type=templates[i],f=type>>2,k=type&3
    const commission=f>=9&&f<=15&&!hallFor(f,k)
    const wanted=wallLevel(i,distance,h,drawn[i],commission)
    if(!wanted)return false
    const use=(level:number)=>{
      const mesh=level===1&&sharedWall(f,k)?wallFor(type):asset(f,k,level,true,f<3&&secondHouse(w,i))
      const priority=level===1&&sharedWall(f,k)?distance-1024:distance+(level===2?3:0)
      // Acceleration may briefly retain a model that is on screen, but
      // must not put new close orders ahead of the active flight band.
      if(tier<streets.tier&&!mesh.mesh)return false
      if(!streets.request(mesh,priority))return false
      drawn[i]=level
      stand(mesh,i)
      if(f===86&&k===3)post(i,book.matrix,distance,level,glazing)
      if(!tier&&distance<260){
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
    // On a fly-by the resident profiles keep the footprint and silhouette.
    // Cruise can use the shared middle stock without ordering a close
    // interior for every address that briefly passes beneath the camera.
    if(tier)return use(1)
    return (wanted===2&&use(2))||(!commission&&use(1))
  }
  // Keep the immediate return to the ship warm during a camera pullback.
  // The worker uses spare slots between current orders. These reservations
  // may never select a drawing, submit an instance or change a light.
  function reserve(time:number){
    const ship=streets.vessel,next=approach(ship,time)
    if(streets.preparing===2)return
    const braking=streets.tier>0&&streets.preparing===0
    const warm=streets.preparing===0&&(!!next||braking)
    const course=wallCourse(ship,next??ship)
    const {centre,halfTravel}=course,radius=1640+halfTravel
    for(const zone of sectors.around(centre,radius))for(const i of zone.streets){
      const w=wards[i],x=w[0],z=w[1]
      if((centre.x-x)**2+(centre.z-z)**2>radius*radius)continue
      const end=w[8]+w[9],plaza=plazas.at.get(w)
      for(let j=w[8];j<end;j++){
        const type=templates[j],f=type>>2,k=type&3
        const common=sharedWall(f,k), missing=common&&!middle[type]?.mesh
        if((!warm&&!missing)||plaza&&retired(plaza,j))continue
        // Reject distant lots from the packed book before resolving the
        // signed address or constructing a transient model key.
        const p=j*stride,size=sizes[type]
        const limit=wallReach(size)*1.125+1.25*size+24+halfTravel
        if((centre.x-stakes[p])**2+(centre.z-stakes[p+2])**2>limit*limit)continue
        const [,,u,v,h]=address(city,j,frontageRow)
        const distance=course.distance(stakes,j,u,v,h)
        const commission=f>=9&&f<=15&&!hallFor(f,k)
        const wanted=wallLevel(j,distance-24,h,drawn[j],commission)
        if(missing&&wanted)streets.reserve(wallFor(type),distance*.3+64)
        if(!warm||!wanted)continue
        const alternate=f<3&&secondHouse(w,j)
        if(!common&&!commission&&!drawn[j])
          streets.reserve(asset(f,k,1,true,alternate),distance+48)
        if(drawn[j]!==2&&(wanted===2||braking&&distance<Math.max(170,h*.47)))
          streets.reserve(asset(f,k,2,true,alternate),distance)
      }
    }
  }
  function deck(i:number,use:number,distance:number,eye:Eye,quarter:boolean,tier:DetailTier){
    if(use>=4)return upper(i,distance,eye,quarter)
    const near=tier<2&&distance<921,close=!tier&&distance<167
    for (let t=0;t<2;t++){
      const offset=i*32+t*16
      if(near){
        const build=t?foundation:podium
        const version=(fine:boolean)=>{
          const model=streets.part('deck '+[t,use,+fine].join('/'),g=>{
            build(g,use,theme,false)
            if(fine)build(g,use,theme,true)
          })
          if(tier<streets.tier&&!model.mesh)return false
          if(!streets.request(model,distance+47))return false
          streets.add(model,blocks,offset)
          return true
        }
        if((close&&version(true))||version(false))continue
      }
      streets.add((t?foundations:podiums)[use],blocks,offset)
    }
  }
  function populate(eye:Eye,covered?:ReturnType<typeof bayCover>,ahead?:Eye){
    if(streets.newView){
      previous.fill(0)
      drawn.fill(0)
      horizonBase.clear()
      for(const model of distantModels)model?.clear()
      lower.clear()
    }
    freight.begin()
    streetLife.begin()
    parking.begin()
    walkers.begin()
    signs.begin()
    const capture=streets.beginDistant()
    const vicinity=sectors.visible(eye,streets)
    const wall=streetLens()
    const paving=pavementLens()
    const skyline=skylineLens()
    function survey(sector:Sector){
      // A wholly visible remote street only contributes its two persistent
      // placements. Preserve the order of plaza and landmark draws. From
      // inside a bay, each street still needs its own panel test.
      const remote=sector.whole&&sector.nearest>skyline.far&&!covered
      if(remote)for(const i of sector.streets)seen[i]=street.skyline
      for(const i of remote?sector.special:sector.streets){
        const ward=wards[i],x=ward[0],z=ward[1],u=ward[2],v=ward[3],y=ward[4],d=ward[5]
        const r2=(x-eye.x)**2+(z-eye.z)**2
        const high=tallest[i]
        if(!sector.whole&&r2>440**2&&!streets.visible(x,y+(high-d)*.5,z,Math.sqrt(u*u+v*v+((high+d)*.5)**2)))continue
        const start=ward[8],count=ward[9],plaza=plazas.at.get(ward)
        if(plaza)project(plaza,Math.hypot(Math.max(0,Math.sqrt(r2)-58),Math.max(0,y-eye.y,eye.y-plaza.y)))
        if(covered?.(x-eye.x,z-eye.z,Math.sqrt(u*u+v*v),y-d,y+high))continue
        if(r2+Math.max(0,eye.y-y-high,y-d-eye.y)**2>skyline.range(i,previous[i])**2){
          seen[i]=street.skyline
          if(landmarks[i])for(let j=start;j<start+count;j++){
            if(plaza&&retired(plaza,j))continue
            const type=templates[j]
            if(!horizon[type])stand(type<12&&secondHouse(ward,j)?paired[type]:mass[type],j)
          }
          continue
        }
        const a=eye.x-x,b=eye.z-z,c=ward[6],s=ward[7],use=ward[10]
        const distance=r2<2400**2?Math.hypot(Math.max(0,Math.abs(a*c-b*s)-u),Math.max(0,Math.abs(a*s+b*c)-v), Math.max(0,eye.y-y,y-d-eye.y)):Math.sqrt(r2)
        // All the floor plates, walls, roof and paving of a ward change
        // on the same draw. Adjacent wards join on different draws.
        const tier=groupTier(streets.handover,i)
        const level=seen[i]=tier===2?street.quarter:paving(i,previous[i],distance)
        if(previous[i]===street.skyline)horizonBase.set(i,false)
        deck(i,use,distance,eye,level===street.quarter,tier)
        if(!tier&&use>=4&&distance<530&&eye.y>=y-48){
          const seats=streetLife.visit(i,eye)
          walkers.visit(i,eye,seats)
          signs.visit(i,eye)
        }
        for(let j=start;j<start+count;j++){
          if(plaza&&retired(plaza,j))continue
          const type=templates[j],far=horizon[type],p=j*stride
          let distant=false
          if(far){
            // Keep every footprint, even below two pixels. A projected-size
            // transition replaces just the wall model with its surveyed roof.
            const range=wall(sizes[type],errors[type]??Infinity,j,!!slots[j],tier===2)
            distant=(eye.x-stakes[p])**2+(eye.z-stakes[p+2])**2+(eye.y-stakes[p+1])**2>range*range
            far.set(j,distant)
            if(distant&&drawn[j])drawn[j]=0
          }
          if(tier<2&&r2<1640**2&&(!tier||sharedWall(type>>2,type&3))){
            const arriving=ahead&&sharedWall(type>>2,type&3)&&!middle[type]?.mesh
            if(distant&&!arriving)continue
            const [,,u,v,h]=address(city,j,frontageRow),reach=wallReach(h)
            if(!distant){
              const dist=wallDistance(stakes,j,eye,u,v,h)
              if(dist<reach*1.125&&near(j,dist,h,ward,tier))continue
              // Even the resident shell contains the complete display stages.
              // Use their ordinary fleet while both new walls are in flight.
              // A successful near() above has already offered the lot once.
              if(dist<203&&salesFloor(type>>2,type&3)){
                book.matrix(placed,0,j)
                parking.offer(placed,j,type>>2,2,0)
                if(dist<132)salesGlass(glazing,placed,0,type>>2)
              }
            }
            if(arriving&&ahead){
              const next=wallDistance(stakes,j,ahead,u,v,h)
              // An approaching wall never outranks a current close drawing.
              if(next<reach*1.05)streets.reserve(wallFor(type),next)
            }
          }
          if(!distant){
            drawn[j]=0
            const profile=type<12&&secondHouse(ward,j)?paired[type]:mass[type]
            stand(profile,j)
          }
        }
      }
    }
    // A sector belongs to exactly one survey until the distant view
    // expires. Its slab, occupied walls, profiles and galleries move as
    // a unit even when crossing the live radius between surveys.
    if(streets.reusing){
      seen.set(settled)
      lower.reuse()
    }else{
      distant.clear()
      if(capture){
        for(const sector of vicinity)if(sector.nearest>distantStreet){
          distant.add(sector)
          survey(sector)
          lower.draw(sector.galleries,eye,sector.whole)
          transfers(sector.galleries,eye)
        }
        settled.set(seen)
        lower.retain()
        express.retain(eye)
        streets.endDistant()
      }
    }
    for(const sector of vicinity)if(!distant.has(sector))survey(sector)
    // Retire exactly those wards that left the view or went behind a closed
    // bay. A stationary distant ward never revisits its individual addresses.
    finish((i,level)=>{
      if(level===street.skyline)horizonBase.set(i,false)
      const w=wards[i],end=w[8]+w[9]
      for(let j=w[8];j<end;j++){
        drawn[j]=0
        if(slots[j])horizon[templates[j]]!.set(j,false)
      }
    },(i,level)=>{
      if(level!==street.skyline)return
      horizonBase.set(i,true)
      const w=wards[i],end=w[8]+w[9],plaza=plazas.at.get(w)
      for(let j=w[8];j<end;j++)if(!plaza||!retired(plaza,j))horizon[templates[j]]?.set(j,true)
    })
    streetLife.draw(eye)
    booth(glazing,eye)
    glazing.publish()
    signs.draw()
    for(const sector of vicinity)if(!distant.has(sector)){
      lower.draw(sector.galleries,eye,sector.whole)
      transfers(sector.galleries,eye)
    }
    spans.draw(eye,vicinity)
    lower.finish()
    express.draw(eye,capture||streets.reusing)
    regional(eye)
    aerial.draw(eye)
    terminal?.draw(eye)
    berths(eye)
  }
  return {
    update(time:number,eye:Eye,light:Vector3,wind:readonly number[],air?:Air){
      const sun=light.y
      sky?.update(eye)
      const scene=root.getScene()
      const installed=dock&&!dock.isDisposed()&&dock.isEnabled()&&!scene.activeCameras?.length&&!scene.activeCamera?.cameraRigMode
      const cover=installed?bayCover(theme,dock.position.y,eye):undefined
      const overhead=installed&&eye.y>dock.position.y+135
      let clearance=overhead?eye.y-dock.position.y:0
      if(clearance>1100)for(const zone of sectors.around(eye,distantStreet))
        clearance=Math.min(clearance,eye.y-zone.high)
      const flight=flightDetail(scene)
      if(streets.begin(eye,installed,!!cover,overhead||flight.tier?time:NaN,clearance)){
        heat.begin(eye)
        populate(eye,cover,lead(eye,time,streets.newView))
        reserve(time)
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
      mirrors.update(eye)
      signs.update(time,eye,sun)
    },
    dispose(){
      arrivals?.dispose()
      sky?.dispose()
      regionalTraffic.dispose()
      express.dispose()
      heat.dispose()
      freight.dispose()
      traffic.dispose()
      aerial.dispose()
      walkers.dispose()
      glazing.dispose()
      mirrors.dispose()
      media.dispose()
      signs.dispose()
    }
  }
}
