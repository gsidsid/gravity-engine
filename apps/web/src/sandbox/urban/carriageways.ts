import { portPaint } from '../port/sheets'
import { installWorks, worksMesh } from '../port/upload'
import type { Prepared } from '../port/prepared'
import { flightDetail } from '../renderer/motionDetail'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { PortTheme } from '../berths/reserve'
import type { Eye, Facilities } from '../metropolis/intercity'
import { Works } from '../port/kit'
import { advance, type Slices } from '../view/slices'
import { registerDye, roadDye } from '../citykit/mobility/workshop/dyes'
import { roadDemand, roadLot } from '../citykit/mobility/trafficPaint'
import { rollingContact } from '../citykit/mobility/motor/contact'
import type { Standing } from '../citykit/garages/parking'
import { chassis, coachSlot, coachworks } from '../citykit/mobility/workshop/identity'
import { webOf } from '../light/web'
import { place, type Streets } from './batches'
import type { Capital } from './chart'
import { roadModel, rolling, spec } from './fleet'
import { dispatch, type Passing } from './carriageways/dispatch'
import { spill } from './carriageways/lighting'
import { roadDetail, useSilhouette } from './fleet/roadDetail'
import { silhouette } from './fleet/silhouette'
import { controls } from './signals/controls'

const limits = [242, 35, 5]
// Stationary vehicles share the actual mobile mesh and one upload per
// detail. Always append to the working traffic and retain its full budget.
const reserved = [18, 7, 2]
const floorCapacity = 3
const inGallery = (car:Standing,eye:Eye) => car.showroom &&
  car.range<23**2 && eye.y>=car.y-1.2 && eye.y<car.y+4.4
const tau = Math.PI * 2

// Orient the body on the compound fall of a surveyed A1 approach.
// The wheel chord fixes pitch. Bank about that chord for the crossfall.
function seat(out:Float32Array,k:number,p:Passing['p'] & {bank?:number}){
  place(out,k,p.x,p.y,p.z,p.dz,p.dx,1,1,1,p.grade)
  if(!p.bank)return
  const c=1/Math.hypot(1,p.bank),s=c*p.bank
  for(let i=k;i<k+3;i++){
    const a=out[i],b=out[i+4]
    out[i]=a*c+b*s
    out[i+4]=b*c-a*s
  }
}

function* batch(
  garage: TransformNode,
  root: TransformNode,
  theme: PortTheme,
  kit: Facilities,
  id: number,
  lod: 0 | 1 | 2 | 'profile',
  contact: ReturnType<typeof rollingContact>,
  prepared?: Prepared,
) {
  const name = 'Urban • traffic ' + id + '/' + lod
  let mesh: ReturnType<typeof installWorks>
  if (prepared) mesh = installWorks(prepared,kit.material,garage,name)
  else {
    const g = new Works()
    if (lod === 'profile') {
      silhouette(g,theme,id)
      registerDye(g,id)
    } else roadModel(g,{theme,vehicle:id,level:lod})
    mesh = yield* worksMesh(g,kit.material,garage,name)
  }
  mesh.metadata = { gravityMobile: true, skipRadiance: true, city: true }
  mesh.alwaysSelectAsActiveMesh = true
  mesh.doNotSyncBoundingInfo = true
  mesh.isVisible = false
  mesh.parent = root
  // An unfinished order cannot lose a reservation. The standard body
  // can carry both closer classes, even if all its own places are full.
  const size=lod==='profile' ? limits[0] : lod===2 ? limits[2]+floorCapacity :
    limits[2]+reserved[2]+limits[1]+reserved[1]+(lod ? 0 : limits[0]+reserved[0])
  const matrix = new Float32Array(16 * size)
  const motorSpeed = new Float32Array(size)
  const phase = new Float32Array(4 * size),
    demand = new Float32Array(phase.length)
  mesh.thinInstanceSetBuffer('matrix', matrix, 16, false)
  mesh.thinInstanceSetBuffer('motorPhase', phase, 4, false)
  mesh.thinInstanceSetBuffer('motorDemand', demand, 4, false)
  mesh.thinInstanceSetBuffer('motorSpeed', motorSpeed, 1, false)
  let count = 0,
    casts = 0,standing = 0
  const web = lod === 0 ? webOf(root.getScene()) : undefined
  const shadow = web ? new Float32Array(12 * 16) : undefined
  if (web && shadow)
    mesh.onDisposeObservable.addOnce(web.follow(mesh, shadow, () => casts, portPaint(mesh)))
  const gauge = chassis(id)
  // Only compact road batches carry this attribute and shader variant.
  // A parked car can reuse a row that held an express journey last frame.
  const motorLoad = gauge===0 || gauge===4 ? new Float32Array(size) : undefined
  if (motorLoad) mesh.thinInstanceSetBuffer('motorLoad', motorLoad, 1, false)
  const [radius, track] = rolling[gauge]
  const lot = roadLot(theme,gauge)
  function submit({ p, number, range, deflection = 0, contactBed = 0 }: Passing) {
    const index = count++
    seat(matrix,16*index,p)
    if (motorLoad) motorLoad[index] = deflection
    motorSpeed[index] = p.airSpeed ?? 0
    if (contactBed) contact.place(matrix, 16 * index, gauge, p.bend, range, id, deflection, contactBed)
    else contact.place(matrix, 16 * index, gauge, p.bend, range, id, deflection)
    const i = 4 * index
    phase[i] = ((p.wheel + track * p.yaw) / radius) % tau
    phase[i + 1] = ((p.wheel - track * p.yaw) / radius) % tau
    phase[i + 2] = roadDye(id, number)
    demand[i] = track
    demand[i + 1] = p.bend
    demand[i + 2] = p.signal
    demand[i + 3] = roadDemand(lot, number, p.brake)
  }
  function cast({ p }: Passing) {
    if (shadow && casts < 12) seat(shadow,16*casts++,p)
  }
  function park(car:Standing,patch:ReturnType<typeof rollingContact>){
    const {x,y,z,c,s,number,range}=car
    const k=count++
    if (motorLoad) motorLoad[k] = 0
    motorSpeed[k] = 0
    place(matrix,k*16,x,y,z,c,s)
    patch.place(matrix,k*16,gauge,0,range,id)
    const i=k*4
    phase[i]=phase[i+1]=0
    phase[i+2]=roadDye(id,number,car.showroom===true)
    demand[i]=track
    demand[i+1]=0
    // Signed signals occupy [-1,1]. Both parked values extinguish the
    // running lights. Only vehicles seated inside the showroom are dry.
    demand[i+2]=car.showroom?4:3
    demand[i+3]=roadDemand(lot,number,0)
    standing++
  }
  function shade({x,y,z,c,s}:Standing){
    if(shadow&&casts<12)place(shadow,16*casts++,x,y,z,c,s)
  }
  function commit() {
    mesh.isVisible = count > 0
    mesh.metadata.parked = standing
    mesh.thinInstanceCount = count
    if (count) {
      mesh.thinInstanceBufferUpdated('matrix')
      mesh.thinInstanceBufferUpdated('motorPhase')
      mesh.thinInstanceBufferUpdated('motorDemand')
      mesh.thinInstanceBufferUpdated('motorSpeed')
      if (motorLoad) mesh.thinInstanceBufferUpdated('motorLoad')
    }
  }
  return {
    submit,
    park,shade,
    cast,
    commit,
    begin() {
      count = casts = standing = 0
    },
    dispose() {
      mesh.dispose(false, false)
    },
  }
}

/** Distinct vehicles share a single draw per class and detail level.
 * The city geometry can stay cached while traffic advances every frame. */
export function* carriageways(
  root: TransformNode,
  city: Capital,
  theme: PortTheme,
  hardware: Facilities,
  streets: Streets,
  masks?: readonly number[],
) {
  const traffic = yield* dispatch(city, theme, streets, masks)
  yield
  // Works.build yields between creating a mesh and finishing its optical
  // attributes. Keep partially built vehicles out of the live scene.
  const garage = new TransformNode('Urban • Vehicle assembly', root.getScene())
  garage.parent = root
  garage.setEnabled(false)
  const contact = rollingContact(root, 'Urban')
  const parking = rollingContact(root, 'Forecourt')
  type Batch = ReturnType<typeof batch> extends Generator<unknown, infer T, unknown> ? T : never
  type Level = 1 | 2
  const scene = root.getScene()
  const models: [Batch,Batch?,Batch?][] = [], profiles: Batch[] = [], batches: Batch[] = []
  function* prepare(id:number, lod:0|Level|'profile', prepared?:Prepared) {
    const body = yield* batch(garage,root,theme,hardware,id,lod,contact,prepared)
    batches.push(body)
    return body
  }
  for (let i = 0; i < spec.length + coachworks.length; i++) {
    const base = yield* prepare(i,0)
    // Keep the full street library for launches on the ground. In flight
    // only build the street drawings the player actually approaches.
    const mid = flightDetail(scene).preparing ? undefined : yield* prepare(i,1)
    models.push([base,mid])
    profiles.push(yield* prepare(i,'profile'))
  }
  const glow = spill(root)
  const posts = yield* controls(root,garage,theme,hardware)
  function* commission(id:number,level:Level,ticket:Slices<Prepared|undefined>) {
    const prepared = yield* ticket
    if (root.isDisposed()) return
    models[id][level]=yield* prepare(id,level,prepared)
  }
  let pending: ReturnType<typeof commission> | undefined
  // A sales floor is underneath a public garage. Straight-line distance
  // ranks a car through a concrete slab ahead of the next display stand.
  // Cache just the stand references on this floor, never the whole block.
  const display:Standing[]=[]
  return {
    update(time: number, eye: Eye, express?: readonly Passing[],standing?:readonly Standing[]) {
      // Finish an issued ticket, but never queue a second one. Recompute
      // the best unstarted request from this view after every turn or seek.
      const busy = !!pending
      if (pending && advance(pending,0)) pending=undefined
      const road = roadDetail(scene)
      const near2 = (47*road.shown)**2, middle2 = (196*road.shown)**2
      const request2 = (84*road.warm)**2
      let wanted=-1, level:Level=1, priority=Infinity
      function seek(id:number,range:number,near:number,warm:number,street:number) {
        if (busy) return
        const row=models[id]
        const fine=range<warm && !row[2]
        // A brief pass should not start a middle drawing that will
        // delay a nearer one. Braking or a long lens restores demand.
        if (!fine && (road.warm<1 || row[1] || range<near || range>=street)) return
        const rank=(fine ? 0 : 1) + range/(fine ? warm : street)
        if (rank<priority) {
          wanted=id
          level=fine ? 2 : 1
          priority=rank
        }
      }
      display.length=0
      if(standing)for(const car of standing){
        if(car.range>=23**2||display.length===floorCapacity)break
        if(!inGallery(car,eye))continue
        display.push(car)
        // Submit a close exhibit first. Use the existing commission
        // queue. All moving traffic retains its own batch allocation.
        seek(car.id,0,23**2,63**2,87**2)
      }
      posts.begin(time)
      const visible = traffic(time, eye, posts.visit)
      posts.finish()
      // The two road classes share the nearest-first fleet, shadows and lights.
      if (express?.length) {
        visible.push(...express)
        visible.sort((a, b) => a.range - b.range)
      }
      for (const part of batches) part.begin()
      const streetRequest = (225*road.warm)**2
      let close = 0,
        mid = 0,
        far = 0
      for (const car of visible) {
        const { range } = car
        const id = coachSlot(car.id, car.number, !car.local)
        const [distant, street=distant, detail] = models[id]
        if (range < 188 ** 2) distant.cast(car)
        // Prewarm on braking, without switching visible detail early.
        // At rest retain 37 m for the 26-slice fine assembly.
        seek(id,range,near2,request2,streetRequest)
        if (range < 47**2 && detail && close < limits[2]) {
          const body = range < near2 ? detail : street
          body.submit(car)
          close++
        } else if (range < 196**2 && mid < limits[1]) {
          const body = range < middle2 ? street : distant
          body.submit(car)
          mid++
        } else if (far < limits[0]) {
          const body = useSilhouette(range,id,road.far) ? profiles[id] : distant
          body.submit(car)
          far++
        }
      }
      if(standing){
        let curb=0,apron=0,edge=0
        // A third display stand can borrow one street place while the
        // observer is on the same floor. Retain the 27-car parking cap
        // and the full 23 m close inspection radius in every speed band.
        const curb2=Math.max(23**2,(31*road.shown)**2)
        const apron2=(87*road.shown)**2, warm2=(63*road.warm)**2
        const upClose=Math.max(display.length,reserved[2])
        const nearby=reserved[1]+reserved[2]-upClose
        const count=display.length
        for(let i=-count;i<standing.length;i++){
          const car=i<0?display[count+i]:standing[i]
          if(i>=0&&count&&car.showroom&&display.includes(car))continue
          if(car.range>=195**2)break
          const [distant,street=distant,detail]=models[car.id]
          seek(car.id,car.range,curb2,warm2,(108*road.warm)**2)
          if(car.range<148**2)distant.shade(car)
          if(car.range<31**2&&detail&&curb<upClose){
            const body=car.range<curb2 ? detail : street
            body.park(car,parking)
            curb++
          }else if(car.range<87**2&&apron<nearby){
            const body=car.range<apron2 ? street : distant
            body.park(car,parking)
            apron++
          }else if(edge<reserved[0]){
            distant.park(car,parking)
            edge++
          }
        }
      }
      for (const part of batches) part.commit()
      contact.commit()
      parking.commit()
      glow?.update(visible)
      if (wanted>=0) {
        const ticket=streets.requestVehicle({theme,vehicle:wanted,level})
        if (ticket) {
          pending=commission(wanted,level,ticket)
          if (advance(pending,0)) pending=undefined
        }
      }
    },
    dispose() {
      pending?.return()
      pending = undefined
      garage.dispose(false, false)
      contact.dispose()
      parking.dispose()
      glow?.dispose()
      posts.dispose()
      for (const part of batches) part.dispose()
    },
  }
}
