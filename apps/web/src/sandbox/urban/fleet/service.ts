import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { PortTheme } from '../../berths/reserve'
import type { Route } from '../../citykit/mobility/lines'
import { bayPlaten } from '../../citykit/interline/bay'
import type { Eye, Facilities } from '../../metropolis/intercity'
import { Works } from '../../port/kit'
import { worksMesh } from '../../port/upload'
import type { Streets } from '../batches'
import { fleet, rolling } from '../fleet'
import { campFleet, campRolling } from './bodyworkCamp'
import { metroCar } from './metro'
import { type Run, cab, orient, pickup, platen, saloon, timetable } from './servicePath'

type Level = 0 | 1 | 2
const tau = Math.PI*2

function* prepare(garage: TransformNode, root: TransformNode, theme: PortTheme,
  hardware: Facilities, model: number, level: Level) {
  const g = new Works()
  const road = model<saloon
  const name = model>=platen ? 'lift tray' : road ? 'road' : 'metro'
  if (model>=platen) bayPlaten(g,theme,level,model-platen+1)
  else if (!road) metroCar(g,theme,level,model===cab)
  else if (model>=pickup) campFleet(g,theme,model-pickup,level)
  else fleet(g,theme,model,level)
  yield
  const mesh=yield* worksMesh(g,hardware.material,garage,'Regional • '+name+' '+model+'/'+level)
  mesh.metadata={gravityMobile:true,skipRadiance:true,city:true}
  mesh.alwaysSelectAsActiveMesh=true
  mesh.doNotSyncBoundingInfo=true
  mesh.isVisible=false
  mesh.parent=root
  const [radius,track] = road ? model>=pickup ? campRolling[model-pickup] : rolling[model] : [1,0]
  let count=0, capacity=level===2 ? 4 : level===1 ? 12 : 24
  let matrices=new Float32Array(capacity*16)
  let phase=new Float32Array(road ? capacity*4 : 0)
  let demand=new Float32Array(phase.length)
  function bind() {
    mesh.thinInstanceSetBuffer('matrix',matrices,16,false)
    if(road) {
      mesh.thinInstanceSetBuffer('motorPhase',phase,4,false)
      mesh.thinInstanceSetBuffer('motorDemand',demand,4,false)
    }
  }
  bind()
  function submit(line: Route, p: Run) {
    if (count===capacity) {
      // Density depends on the number of lines in view. Grow the pool
      // when required rather than cutting a consist off halfway.
      capacity*=2
      const expanded=new Float32Array(capacity*16)
      expanded.set(matrices)
      matrices=expanded
      if (road) {
        const wheels=new Float32Array(capacity*4), lamps=new Float32Array(capacity*4)
        wheels.set(phase)
        lamps.set(demand)
        phase=wheels
        demand=lamps
      }
      bind()
    }
    orient(matrices,count*16,line,p)
    if (road) {
      const j=count*4
      phase[j]=phase[j+1]=(p.wheel/radius)%tau
      demand[j]=track
      demand[j+3]=p.number*2+p.brake
    }
    count++
  }
  function finish() {
    mesh.isVisible=count>0
    mesh.thinInstanceCount=count
    if(count) {
      mesh.thinInstanceBufferUpdated('matrix')
      if (road) {
        mesh.thinInstanceBufferUpdated('motorPhase')
        mesh.thinInstanceBufferUpdated('motorDemand')
      }
    }
    count=0
  }
  return {model,level,submit,finish,dispose(){mesh.dispose(false,false)}}
}

type Batch = ReturnType<typeof prepare> extends Generator<unknown,infer T,unknown> ? T : never
const roadSight=2240, stationSight=3270, railSight=5170

/** One timetable per physical span. All visible routes share the same
 * rolling stock buffers. Only stock actually issued by a timetable is
 * prepared. Extra detail arrives in slices as the observer approaches. */
export function* regionalFleet(root: TransformNode, theme: PortTheme, hardware: Facilities,
  streets: Streets, lines: readonly Route[]) {
  const routes=lines.filter(p=>p.mode>=1 && p.mode<=3 && p.length>0 && p.profile.length>1).map(timetable)
  const garage=new TransformNode('Regional • assembly',root.getScene())
  garage.parent=root
  garage.setEnabled(false)
  const fleetByType: Batch[][]=[]
  const batches: Batch[]=[]
  const needed=new Set<number>()
  for(const p of routes) {
    needed.add(platen+p.line.mode-1)
    for (const lane of p.lanes) for (const model of lane.mix) needed.add(model)
    if(p.trains.length) {needed.add(cab); needed.add(saloon)}
  }
  const build=(model:number,detail:Level) => prepare(garage,root,theme,hardware,model,detail)
  function accept(batch:Batch) {
    const choices=fleetByType[batch.model] ??= []
    choices[batch.level]=batch
    batches.push(batch)
  }
  for (const model of needed) accept(yield* build(model,0))
  let pending: ReturnType<typeof build> | undefined
  let wanted=-1, next:Level=0, priority=Infinity
  let active:Route, view:Eye
  const draw=(p:Run)=>{
    const {model}=p
    const lift=model>=platen, rail=!lift && model>=saloon
    const x=active.x+p.x*active.dx-p.z*active.dz
    const z=active.z+p.x*active.dz+p.z*active.dx
    const y=p.y+(rail ? 2.7 : lift ? 2.4 : 1.25)
    const d=(view.x-x)**2+(view.y-y)**2+(view.z-z)**2
    const range=rail ? railSight : lift || p.x<0 || p.x>active.length ? stationSight : roadSight
    if (d>range*range || (d>108**2 && !streets.visible(x,y,z,rail ? 15 : lift ? 8 : 6))) return
    const near=rail ? 101 : lift ? 90 : 53
    const middle=rail ? 543 : lift ? 395 : 227
    const detail=d<near*near ? 2 : d<middle*middle ? 1 : 0
    const choices=fleetByType[model]
    if(detail && !choices[detail] && !pending) {
      const rank=d/(near*near)
      if(rank<priority) {
        priority=rank
        wanted=model
        next=detail
      }
    }
    const batch=choices[detail] ?? choices[1] ?? choices[0]
    batch.submit(active,p)
  }
  return {
    update(time: number, eye: Eye) {
      if(pending) {
        const part=pending.next()
        if(part.done) {accept(part.value); pending=undefined}
      }
      wanted=-1
      priority=Infinity
      view=eye
      for(const plan of routes) {
        const line=active=plan.line
        const dx=eye.x-line.x, dz=eye.z-line.z
        const cross=Math.abs(dz*line.dx-dx*line.dz)
        const sight=plan.trains.length ? railSight : stationSight
        if(cross>sight+24) continue
        const along=dx*line.dx+dz*line.dz
        if(along< -sight-39 || along>line.length+sight+39) continue
        if (cross<stationSight+24 && along> -stationSight-39 && along<line.length+stationSight+39)
          for (const lane of plan.lanes)
            lane.sample(time,along-stationSight-39,along+stationSight+39,draw)
        for (const train of plan.trains)
          train.sample(time,along-railSight-22,along+railSight+22,draw)
      }
      if(wanted>=0 && !pending) pending=build(wanted,next)
      for (const batch of batches) batch.finish()
    },
    dispose() {
      pending=undefined
      garage.dispose(false,false)
      for(const batch of batches) batch.dispose()
      batches.length=0
    },
  }
}
