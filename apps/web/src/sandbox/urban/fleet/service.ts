import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { PortTheme } from '../../berths/reserve'
import type { Route } from '../../citykit/mobility/lines'
import type { PortRail } from '../../citykit/mobility/portway'
import { bayPlaten } from '../../citykit/interline/bay'
import { roadDemand, roadLot } from '../../citykit/mobility/trafficPaint'
import { doorDemand } from '../../citykit/rail/expressDoors'
import type { Eye, Facilities } from '../../metropolis/intercity'
import { rollingContact } from '../../citykit/mobility/motor/contact'
import { webOf } from '../../light/web'
import { advance } from '../../view/slices'
import { Works } from '../../port/kit'
import { portPaint } from '../../port/sheets'
import { worksMesh } from '../../port/upload'
import type { Streets } from '../batches'
import { fleet, rolling } from '../fleet'
import { campFleet, campRolling } from './bodyworkCamp'
import { railStock } from './serviceStock'
import { roadDetail, useSilhouette } from './roadDetail'
import { silhouette } from './silhouette'
import { serviceLight } from './serviceLight'
import { liftSchedule } from './rampSeats'
import {
  type Alignment, type Run, cab, orient, pickup, platen, portService, saloon, timetable, truck,
} from './servicePath'

type Level = 0 | 1 | 2
const tau = Math.PI*2

function* prepare(garage: TransformNode, root: TransformNode, theme: PortTheme,
  hardware: Facilities, model: number, level: Level, contact: ReturnType<typeof rollingContact>, profile=false) {
  const g = new Works()
  const road = model<saloon
  const coach = model===cab || model===saloon
  const driven = road || coach
  const lift = model>=platen && model<truck
  const name = lift ? 'lift tray' : road ? 'road' : model===truck ? 'bogie' : 'metro'
  if (lift) bayPlaten(g,theme,level,model-platen+1)
  else if (!road) railStock(g,theme,level,model)
  else if (profile) silhouette(g,theme,model,true)
  else if (model>=pickup) campFleet(g,theme,model-pickup,level)
  else fleet(g,theme,model,level)
  yield
  const mesh=yield* worksMesh(g,hardware.material,garage,'Regional • '+name+' '+model+'/'+(profile ? 'profile' : level))
  mesh.metadata={gravityMobile:true,skipRadiance:true,city:true}
  mesh.alwaysSelectAsActiveMesh=true
  mesh.doNotSyncBoundingInfo=true
  mesh.isVisible=false
  mesh.parent=root
  const [radius,track] = road ? model>=pickup ? campRolling[model-pickup] : rolling[model] : [1,0]
  const lot = road ? roadLot(theme,model) : 0
  let count=0, capacity=level===2 ? 4 : level===1 ? 12 : 24
  let matrices=new Float32Array(capacity*16)
  let phase=new Float32Array(driven ? capacity*4 : 0)
  let demand=new Float32Array(phase.length)
  let motorSpeed=road ? new Float32Array(capacity) : undefined
  // Follow only nearby movers in the ray scene. Use the same distant
  // silhouette for every visual detail so an approaching cab does not
  // rebuild the shadow tree at each change of detail.
  const web=level===0 && !profile ? webOf(root.getScene()) : undefined
  const shadows=web ? new Float32Array((model===truck ? 24 : 12)*16) : undefined
  let live=0, casts=0
  if (web && shadows)
    mesh.onDisposeObservable.addOnce(web.follow(mesh,shadows,()=>live,portPaint(mesh)))
  function cast(line:Alignment,p:Run) {
    if(shadows && casts*16<shadows.length) orient(shadows,16*casts++,line,p)
  }
  function bind() {
    mesh.thinInstanceSetBuffer('matrix',matrices,16,false)
    if(driven) {
      mesh.thinInstanceSetBuffer('motorPhase',phase,4,false)
      mesh.thinInstanceSetBuffer('motorDemand',demand,4,false)
      if(motorSpeed) mesh.thinInstanceSetBuffer('motorSpeed',motorSpeed,1,false)
    }
  }
  bind()
  function submit(line: Alignment, p: Run, range: number, opening=0) {
    if (count===capacity) {
      // Density depends on the number of lines in view. Grow the pool
      // when required rather than cutting a consist off halfway.
      capacity*=2
      const expanded=new Float32Array(capacity*16)
      expanded.set(matrices)
      matrices=expanded
      if (driven) {
        const wheels=new Float32Array(capacity*4), lamps=new Float32Array(capacity*4)
        wheels.set(phase)
        lamps.set(demand)
        phase=wheels
        demand=lamps
        if(motorSpeed){
          const speeds=new Float32Array(capacity)
          speeds.set(motorSpeed)
          motorSpeed=speeds
        }
      }
      bind()
    }
    orient(matrices,count*16,line,p)
    if (road) {
      contact.place(matrices,count*16,model,0,range)
      const j=count*4
      phase[j]=phase[j+1]=(p.wheel/radius)%tau
      demand[j]=track
      demand[j+3]=roadDemand(lot,p.number,p.brake)
      if(motorSpeed) motorSpeed[count]=p.airSpeed??0
    } else if(coach) {
      // Reverse the local boarding side on the opposite driving cab.
      // A negative track selects the door linkage. Leave lot zero clear.
      phase[count*4]=opening*p.facing
      demand[count*4]=-1
    }
    count++
  }
  function finish() {
    live=casts
    casts=0
    mesh.isVisible=count>0
    mesh.thinInstanceCount=count
    if(count) {
      mesh.thinInstanceBufferUpdated('matrix')
      if (driven) {
        mesh.thinInstanceBufferUpdated('motorPhase')
        mesh.thinInstanceBufferUpdated('motorDemand')
        if(motorSpeed) mesh.thinInstanceBufferUpdated('motorSpeed')
      }
    }
    count=0
  }
  return {model,level,submit,cast,finish,dispose(){mesh.dispose(false,false)}}
}

type Batch = ReturnType<typeof prepare> extends Generator<unknown,infer T,unknown> ? T : never
type Service = ReturnType<typeof timetable> | ReturnType<typeof portService>
const roadSight=2240, stationSight=3270, railSight=5170

/** One timetable per physical span. All visible routes share the same
 * rolling stock buffers. Only stock actually issued by a timetable is
 * prepared. Extra detail arrives in slices as the observer approaches. */
export function* regionalFleet(root: TransformNode, theme: PortTheme, hardware: Facilities,
  streets: Streets, lines: readonly Route[], express?: PortRail) {
  const routes:Service[]=lines.filter(p=>p.mode>=1 && p.mode<=3 && p.length>0 && p.profile.length>1)
    .map((line,i)=>liftSchedule.get(line)??timetable(line,i))
  if (express && express.length>0) routes.push(portService(express))
  const garage=new TransformNode('Regional • assembly',root.getScene())
  garage.parent=root
  garage.setEnabled(false)
  const fleetByType: Batch[][]=[]
  const batches: Batch[]=[]
  const needed=new Set<number>()
  for(const p of routes) {
    if ('mode' in p.line) needed.add(platen+p.line.mode-1)
    for (const lane of p.lanes) for (const model of lane.mix) needed.add(model)
    if(p.trains.length) {needed.add(cab); needed.add(saloon); needed.add(truck)}
  }
  const contact=rollingContact(root,'Regional')
  const build=(model:number,detail:Level) => prepare(garage,root,theme,hardware,model,detail,contact)
  function accept(batch:Batch) {
    const choices=fleetByType[batch.model] ??= []
    choices[batch.level]=batch
    batches.push(batch)
  }
  const profiles:Batch[]=[]
  for (const model of needed) {
    accept(yield* build(model,0))
    if (model<saloon) {
      const profile=yield* prepare(garage,root,theme,hardware,model,0,contact,true)
      profiles[model]=profile
      batches.push(profile)
    }
  }
  let road=roadDetail(root.getScene())
  const lighting = routes.length ? serviceLight(root) : undefined
  function* commission(model:number,detail:Level){
    accept(yield* build(model,detail))
  }
  let pending: ReturnType<typeof commission> | undefined
  let wanted=-1, next:Level=0, priority=Infinity
  let active:Alignment, view:Eye
  let opening=0
  const draw=(p:Run)=>{
    const {model}=p
    const lift=model>=platen && model<truck, rail=!lift && model>=saloon
    const x=active.x+p.x*active.dx-p.z*active.dz
    const z=active.z+p.x*active.dz+p.z*active.dx
    const y=p.y+(rail ? 2.7 : lift ? 2.4 : 1.25)
    const d=(view.x-x)**2+(view.y-y)**2+(view.z-z)**2
    const range=lift || p.x<0 || p.x>active.length ? stationSight : roadSight
    if (!rail && (d>range*range || (d>108**2 && !streets.visible(x,y,z,lift ? 8 : 6)))) return
    const near=rail ? 101 : lift ? 90 : 53*road.shown
    const middle=rail ? 543 : lift ? 395 : 227*road.shown
    const detail=d<near*near ? 2 : d<middle*middle ? 1 : 0
    const choices=fleetByType[model]
    if (d<188**2) choices[0].cast(active,p)
    // Prewarm before the exchange, without extending the draw ranges.
    // A P1 train approaching at 47 m/s needs the cab, saloon and bogie.
    // Allow 26 slices per prototype at 24 Hz even on the fallback path.
    if(!pending) {
      const lead=rail?164:lift?27:43
      const fineRequest=model<saloon ? (53+lead)*road.warm : near+lead
      const midRequest=model<saloon ? (227+lead)*road.warm : middle+lead
      const request:Level=d<fineRequest**2&&!choices[2]?2:
        detail!==2&&d<midRequest**2&&!choices[1]?1:0
      const rank=request?d/(near*near):Infinity
      if(rank<priority) {
        priority=rank
        wanted=model
        next=request
      }
    }
    const batch=model<saloon && useSilhouette(d,model,road.far,true)
      ? profiles[model] : choices[detail] ?? choices[1] ?? choices[0]
    batch.submit(active,p,d,opening)
    if (d<186**2) lighting?.submit(active,p,d)
  }
  return {
    update(time: number, eye: Eye) {
      // Issue or collect one worker ticket per frame. Calling .next()
      // directly disables tickets in the occlusion baker.
      if(pending&&advance(pending,0))pending=undefined
      wanted=-1
      priority=Infinity
      view=eye
      road=roadDetail(root.getScene())
      for(const plan of routes) {
        const line=active=plan.line
        const dx=eye.x-line.x, dz=eye.z-line.z
        const cross=Math.abs(dz*line.dx-dx*line.dz)
        const sight=plan.trains.length ? railSight : stationSight
        if(cross>sight+24) continue
        const along=dx*line.dx+dz*line.dz
        if(along< -sight-156 || along>line.length+sight+39) continue
        if (cross<stationSight+24 && along> -stationSight-39 && along<line.length+stationSight+39)
          for (const lane of plan.lanes)
            lane.sample(time,along-stationSight-39,along+stationSight+39,draw)
        for (const train of plan.trains) {
          // Keep the full 88 m consist and suspension in a single
          // visibility volume. A range cut cannot leave half a train.
          const at=plan.grade.horizontal(train.center(time))
          const x=line.x+at*line.dx-train.s*8*line.dz
          const z=line.z+at*line.dz+train.s*8*line.dx
          const y=plan.grade.y(at)+train.level+2.7
          const d=(eye.x-x)**2+(eye.y-y)**2+(eye.z-z)**2
          if (d>railSight**2 || (d>108**2 && !streets.visible(x,y,z,48))) continue
          opening=doorDemand(train,time,plan.line===express)
          train.sample(time,Math.min(0,train.first-44),line.length,draw,draw)
          opening=0
        }
      }
      if(wanted>=0 && !pending) pending=commission(wanted,next)
      for (const batch of batches) batch.finish()
      contact.commit()
      lighting?.finish()
    },
    dispose() {
      pending=undefined
      contact.dispose()
      lighting?.dispose()
      garage.dispose(false,false)
      for(const batch of batches) batch.dispose()
      batches.length=0
    },
  }
}
