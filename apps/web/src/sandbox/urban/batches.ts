import { flightDetail, type DetailTier } from '../renderer/motionDetail.ts'
import { bakeWorks, installInStages, installWorks } from '../port/upload'
import { writeRows } from '../port/instanceRows'
import { prepareWorks, type Prepared } from '../port/prepared'
import type { StreetModel } from '../view/streetModels'
import { StreetQueue } from '../view/streetQueue'
import { takeWalls, type Drawing as StaticDrawing } from '../view/streetWarm'
import { streetMotion } from '../view/citySight'
import type { RoadModel } from './fleet'
import type { Drawing } from './admiralty/drawing'
import { Workshop, type Court } from './admiralty/workshop'
import { shellBaked } from '../vessel/upload'
import { advance, patient } from '../view/slices'
import type {Daylight} from './daylight'
import { copyPlacement,place,type Placements,type Source } from './placements'
import { grain } from '../view/detail'
import { streetView } from './distantView'
import { wallApproach } from './wallDemand'
import { fall } from '../land/curve'
import { rigidFootprint } from '../visibility/charts'
import { Frustum } from '@babylonjs/core/Maths/math.frustum'
import type { Plane } from '@babylonjs/core/Maths/math.plane'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Facilities, Eye } from '../metropolis/intercity'
import { glaze } from '../light/glass'
import { shopfronts } from '../citykit/nightfall/shopfront'
import { nearLights, sources, streetLighting } from './illuminance'
import { Works } from '../port/kit'
import type { Pose } from '../port/fabrication'
import { roadSwitch } from '../citykit/roadlights/switch'
import { bufferBytes, IdleDrawings } from '../citykit/layers/residency'

export type Model = (g:Works)=>void|Generator<void,void>
type Bounds={x:number,y:number,z:number,u:number,v:number,w:number,fixtures:boolean}
export type Prototype = {
  key:string
  make:Model
  drawing?:Drawing
  street?:StreetModel
  court?:Court
  bounds?:Bounds
  lightPlacements?:{stakes:Source;offsets:number[]}
  early?:StaticDrawing
  record?:(lamps:Prepared['lamps'])=>void
  approach?:(mesh:Mesh,part:Prepared)=>void
  combine?:(part:Prepared)=>boolean
  mesh?:Mesh
  sources?:Float32Array
  outlets?:Prepared['outlets']
  data:Float32Array
  count:number
  prefix?:number
  used:number
  distance:number
  reserved?:boolean
  built:boolean
  firstDirty?:number
  transient:boolean
  bytes?:number
  placements?:Placements
}
const empty=new Float32Array(0)
const prototype=(key:string,make:Model,transient=false):Prototype=>
  ({key,make,transient,data:empty,count:0,used:0,distance:Infinity,built:false})
const put=(p:Prototype,rows:Float32Array,i:number)=>{
  const j=p.count
  if(j+16>p.data.length){
    const d=new Float32Array(Math.max(64,p.data.length*2))
    d.set(p.data)
    p.data=d
    p.built=false
    p.firstDirty=undefined
  }
  p.count+=16
  const data=p.data
  if(p.built&&p.firstDirty===undefined){
    let k=0
    while(k<16&&data[j+k]===rows[i+k])k++
    if(k===16)return
    p.firstDirty=j/16
  }
  copyPlacement(data,j,rows,i)
}

export { place }

export function incline(out:Float32Array,index:number,pose:Pose){
  const [x,y,z,a=0,u=1,h=1,v=1,,,]=pose
  place(out,index,x,y,z,Math.cos(a*Math.PI/2),Math.sin(a*Math.PI/2),u,h,v,pose[8])
}

/** Arrays of addresses live on the survey. GPU buffers only contain streets in
 * the current field of view. A model selected for closer inspection replaces
 * its full distant silhouette in a single update, never a half-built shell. */
export class Streets {
  private models=new Map<string,Prototype>()
  private idle=new IdleDrawings()
  private planes?:Plane[]
  private ox=0
  private curve=0
  private pixel=0
  private oy=0
  private oz=0
  private xx=1
  private xz=0
  private zx=0
  private zz=1
  private turn=new Float64Array(21)
  private lens=new Float64Array(21)
  private last={x:Infinity,y:Infinity,z:Infinity}
  readonly vessel={x:0,y:0,z:0}
  private sheltered=false
  private camera?:number
  private tick=0
  tier:DetailTier=0
  handover=0
  preparing:DetailTier=0
  private crossing=false
  private singleView=false
  private sample=NaN
  private flyby?:ReturnType<typeof streetView>
  private expires=0
  private arrived=false
  private cut=false
  get newView(){return this.cut}
  private dockVisible=false
  private aligned=false
  private recording?:ReturnType<typeof streetView>
  private retained?:ReturnType<typeof streetView>
  get reusing(){return !!this.retained}
  private backlog:Prototype[]=[]
  private ahead:Prototype[]=[]
  private readonly lead=wallApproach(1,200)
  private forecast?:Eye
  get terminalEye(){return this.forecast}
  private candidate?:Prototype
  private spare?:Prototype
  private refresh=false
  private readonly lights: ReturnType<typeof streetLighting>
  private readonly utility=roadSwitch()
  private readonly workshop:TransformNode
  private readonly terminal=new Workshop()
  private inspection=false
  private readonly root:TransformNode
  private readonly kit:Facilities
  private readonly placeOne=new Float32Array(16)
  private readonly daylight?:Daylight
  private readonly entry?:{share:number}
  constructor(root:TransformNode,kit:Facilities,sky?:Daylight,entry?:{share:number}){
    this.entry=entry
    this.daylight=sky
    this.root=root
    root.onDisposeObservable.addOnce(()=>{
      this.releaseSpare()
      this.cancel()
      this.terminal.dispose()
    })
    // A partial buffer update does not keep a recoverable copy in Babylon's
    // vertex buffer. The complete matrix arrays still live on the survey.
    const restored=root.getScene().getEngine().onContextRestoredObservable
    const observer=restored.add(()=>{
      for(const part of this.models.values()){
        part.built=false
        part.firstDirty=undefined
      }
      this.refresh=true
    })
    root.onDisposeObservable.addOnce(()=>restored.remove(observer))
    // shellMesh can yield before colour, normals or instance matrices
    // are ready. Never expose a partially uploaded model at the origin.
    this.workshop=new TransformNode('Urban • assembly',root.getScene())
    this.workshop.parent=root
    this.workshop.setEnabled(false)
    this.lights=streetLighting(root,shopfronts(glaze))
    this.kit=kit
  }
  part(key:string,make:Model,transient=false){
    let model=this.models.get(key)
    if(!model){
      // Enter the placement and lighting survey in exactly the order in
      // which the real view requested these drawings, even on a cache hit.
      if(this.spare?.key===key){
        model=this.spare
        this.spare=undefined
      }else model=prototype(key,make,transient)
      this.models.set(key,model)
    }
    return model
  }
  private *shape(model:Prototype){
    const works=new Works()
    const scope=model.make(works)
    if(scope)yield* scope
    if(works.g.idx.length===0)throw Error('Empty city prototype '+model.key)
    return works
  }
  *load(model:Prototype,prepared?:Works,assembly?:Prepared){
    if(model.mesh)return
    // Startup has its own ordered stock queue. The single close-up worker
    // also handles walls and individual courts requested during flight.
    const order=model.drawing??(this.loading===model?model.street??(model.court&&{paving:model.court}):undefined)
    const built=assembly??(!prepared&&order?yield* this.terminal.build(order):undefined)
    // A speculative order must never fall back to synchronous modelling
    // when workers are absent, cancelled or fail. The current draw remains
    // complete and can request the ordinary fallback once it needs it.
    if(this.root.isDisposed()||!built&&model.reserved)return
    const name='Urban • '+model.key
    const part:Prepared=built??(yield* prepareWorks(prepared??(yield* this.shape(model)),false,model.transient))
    const surveyed=!!model.combine
    const absorbed=model.combine?.(part)
    model.combine=undefined
    if(absorbed){
      this.models.delete(model.key)
      return
    }
    // Leave the last complete elevation in the survey while the close
    // terminal drawing uploads under the disabled workshop.
    const mesh=this.loading===model&&model.drawing
      ?yield* installInStages(part,this.kit.material,this.workshop,name,surveyed)
      :installWorks(part,this.kit.material,this.workshop,name,surveyed)
    model.approach?.(mesh,part)
    if(model.street)model.outlets=part.outlets
    model.sources=this.lights?sources(mesh,part.lamps,this.lights.sills,part.fixtures):undefined
    if(!surveyed&&(model.street||this.daylight)){
      // Measure the finished local drawings before thin instances can
      // enlarge their bounds. Leave swinging fittings and crew on the
      // complete draw. Their shader can put them outside the static box.
      // The road switch can turn these on again without another survey.
      if(part.rigid&&!mesh.isVerticesDataPresent('motorPhase'))
        model.bounds={...rigidFootprint(mesh),fixtures:!!model.sources}
    }
    mesh.metadata={gravityMobile:true,skipRadiance:true,city:true,streetInstances:true,daylight:this.daylight,cityEntry:this.entry}
    mesh.alwaysSelectAsActiveMesh=true
    mesh.doNotSyncBoundingInfo=true
    mesh.isVisible=false
    mesh.setEnabled(false)
    mesh.parent=this.root
    model.mesh=mesh
    if(model.transient)model.bytes=bufferBytes(part)
    this.utility.install(model)
  }
  *prepare(){
    if(!patient()||typeof Worker==='undefined'){
      for(const model of this.models.values())yield* this.load(model)
      return
    }
    // Keep four small orders per ordinary bake thread. Large drawings
    // drain sooner, before their double-precision authoring arrays pile
    // up. Install only in registration order, including approach lights.
    const designs:StreetModel[]=[],early=takeWalls()
    const available=new Map<Prototype,Prepared>()
    for(const model of this.models.values()){
      if(model.mesh)continue
      const ready=early?.(model.early??model.street)
      if(ready)available.set(model,ready)
      else if(model.street)designs.push(model.street)
    }
    const lane=new StreetQueue(designs)
    const dispose=this.root.onDisposeObservable.addOnce(()=>lane.dispose())
    const queue:{model:Prototype,works?:Works}[]=[]
    let vertices=0
    const next=function*(this:Streets){
      const {model,works}=queue.shift()!
      if(works)vertices-=works.g.pos.length/3
      const part=available.get(model)??(!works&&model.street?yield* lane.take(model.street):undefined)
      available.delete(model)
      yield* this.load(model,works,part)
    }.bind(this)
    try{
      for(const model of this.models.values()){
        if(this.root.isDisposed())return
        if(model.mesh)continue
        let works:Works|undefined
        const ready=available.get(model)
        if(ready)model.record?.(ready.lamps)
        else if(!lane.claim(model.street)){
          works=yield* this.shape(model)
          bakeWorks(works)
          vertices+=works.g.pos.length/3
        }
        queue.push({model,works})
        yield
        const first=queue[0]
        const baked=first.works?shellBaked(first.works.g):available.has(first.model)||lane.ready(first.model.street)
        if(queue.length>=12||queue.length>1&&baked)yield* next()
        while(vertices>=65536)yield* next()
      }
      while(queue.length)yield* next()
    }finally{
      this.root.onDisposeObservable.remove(dispose)
      lane.dispose()
    }
  }
  /** Queue prototypes lazily. A prototype ordered midflight can finish on
   * a subsequent tick without rendering the proxy and full model together. */
  request(part:Prototype,distance=0){
    if(part.mesh){
      // Requested fallbacks may be covered by finer detail this survey.
      part.used=this.tick
      part.reserved=false
      return true
    }
    if(part.used!==this.tick||part.reserved){
      this.backlog.push(part)
      part.reserved=false
      part.distance=distance
      part.used=this.tick
    }else part.distance=Math.min(part.distance,distance)
    return false
  }
  /** Missing wall behind the pilot or ahead on the approach. A visible
   * request always owns its rank and the subsequent survey invalidation. */
  reserve(part:Prototype,distance:number){
    if(!part.street||part.mesh||typeof Worker==='undefined')return
    if(part.used===this.tick){
      if(part.reserved)part.distance=Math.min(part.distance,distance)
      return
    }
    part.reserved=true
    part.distance=distance
    part.used=this.tick
    this.ahead.push(part)
  }
  /** Offer a crossing without registering a permanent model. Keep a
   * qualifying job underway when neighbouring thresholds trade places. */
  reserveTerminal(key:string,drawing:Drawing,make:Model,distance:number){
    if(!this.forecast||drawing.level!==1||this.models.has(key))return
    if(this.spare?.key===key&&(this.spare.mesh||this.loading===this.spare)){
      this.candidate=this.spare
      return
    }
    if(this.candidate&&(this.candidate===this.spare||this.candidate.distance<=distance))return
    const part=prototype(key,make)
    part.drawing=drawing
    part.distance=distance
    part.reserved=true
    this.candidate=part
  }
  private releaseSpare(){
    const part=this.spare
    if(!part)return
    if(this.loading===part)this.cancel()
    part.reserved=false
    part.mesh?.dispose(false,false)
    this.spare=undefined
  }
  add(part:Prototype,source:Float32Array,offset=0){
    if(this.accepts(part,source,offset))put(part,source,offset)
  }
  accepts(part:Prototype,source:Float32Array,offset=0){
    // Unlike houses these draw lists double as the local survey of lights.
    return !part.bounds||!this.singleView||
      part.bounds.fixtures&&nearLights(source[offset+12],source[offset+14],this.last,part.sources,source,offset)||
      this.inFrame(part.bounds,source,offset)
  }
  /** A visible ward may straddle the frustum or reach behind the camera.
   * Keep survey and level decisions independent of its individual draws. */
  house(part:Prototype,stakes:Source,offset:number){
    // A packed source takes an address. A full matrix table takes a float offset.
    const matrix=typeof stakes==='function'?this.placeOne:stakes
    const row=typeof stakes==='function'?0:offset
    if(typeof stakes==='function')stakes(matrix,row,offset)
    const x=matrix[row+12],z=matrix[row+14]
    if(part.sources&&nearLights(x,z,this.last,part.sources,matrix,row)){
      // Keep the original survey order, even for a lamp just behind the
      // observer. Stakes are immutable for the lifetime of this district.
      const lamps=part.lightPlacements??={stakes,offsets:[]}
      lamps.offsets.push(offset)
    }
    if(part.bounds&&this.singleView&&!this.inFrame(part.bounds,matrix,row))return
    put(part,matrix,row)
    return part.outlets
  }
  stand(part:Prototype,x:number,y:number,z:number,c:number,s:number,sx=1,sy=1,sz=1,grade=0){
    place(this.placeOne,0,x,y,z,c,s,sx,sy,sz,grade)
    this.add(part,this.placeOne)
  }
  // The sphere of a tall building can reach well beyond the edge of a
  // street. Test its actual footprint and vertical span. Rows may also
  // contain a grade or non-uniform scale for bridges and foundations.
  private inFrame(box:Bounds,m:Float32Array,i:number){
    const {x,y,z,u,v,w}=box
    const X=m[i+12]+m[i]*x+m[i+4]*y+m[i+8]*z
    const Y=m[i+13]+m[i+1]*x+m[i+5]*y+m[i+9]*z
    const Z=m[i+14]+m[i+2]*x+m[i+6]*y+m[i+10]*z
    const a=X*this.xx+Z*this.zx+this.ox,c=X*this.xz+Z*this.zz+this.oz
    const b=Y+this.oy-this.curve*(a*a+c*c)
    const dx=X-this.last.x,dy=Y-this.last.y,dz=Z-this.last.z
    const range=Math.sqrt(dx*dx+dy*dy+dz*dz)
    const ex=Math.abs(m[i])*u+Math.abs(m[i+4])*v+Math.abs(m[i+8])*w
    const ey=Math.abs(m[i+1])*u+Math.abs(m[i+5])*v+Math.abs(m[i+9])*w
    const ez=Math.abs(m[i+2])*u+Math.abs(m[i+6])*v+Math.abs(m[i+10])*w
    const radius=Math.sqrt(ex*ex+ez*ez)
    const bend=this.curve*radius*(2*Math.sqrt(a*a+c*c)+radius)
    // Keep the entire pan and motion allowance until the next survey,
    // including the far corner of an offset or very large piece.
    const margin=(this.recording??this.flyby)?.margin(range+radius+ey)??(12+(this.crossing ? .015 : .055)*(range+radius+ey))
    for(const plane of this.planes!){
      const n=plane.normal
      const distance=n.x*a+n.y*b+n.z*c+plane.d
      if(distance>=-margin)continue
      const px=n.x*this.xx+n.z*this.xz,pz=n.x*this.zx+n.z*this.zz
      if(distance < -margin-Math.abs(px)*ex-Math.abs(n.y)*(ey+bend)-Math.abs(pz)*ez)return false
    }
    return true
  }
  begin(eye:Eye,dockVisible=false,sheltered=false,flightTime=NaN,clearance=0){
    const scene=this.root.getScene()
    const camera=scene.activeCamera
    if(!camera){
      this.releaseSpare()
      return false
    }
    const world=this.root.computeWorldMatrix(true).m
    this.ox=world[12]
    this.oy=world[13]
    this.oz=world[14]
    // The world origin follows the ship. Transform it back through the
    // chart's yaw for reservations independent of the current camera.
    const {x,y,z}=this.vessel
    this.vessel.x=-(world[0]*this.ox+world[2]*this.oz)
    this.vessel.y=-this.oy
    this.vessel.z=-(world[8]*this.ox+world[10]*this.oz)
    // The visible band and the orders being prepared have independent
    // lifetimes. A braking event can invalidate the queue even on a held view.
    const {tier,preparing,handover}=flightDetail(scene)
    const changed=this.tier!==tier||this.preparing!==preparing||this.handover!==handover
    this.handover=handover
    this.tier=tier
    this.preparing=preparing
    const dt=flightTime-this.sample
    this.sample=flightTime
    const flying=dt>0&&dt<.2&&Math.hypot(this.vessel.x-x,this.vessel.y-y,this.vessel.z-z)>150*dt
    // On an adjoining chart the port is yawed as well as translated.
    // Cache both horizontal world columns once for every culling test.
    const rotated=this.xx!==world[0]||this.xz!==world[2]||
      this.zx!==world[8]||this.zz!==world[10]
    this.xx=world[0];this.xz=world[2]
    this.zx=world[8];this.zz=world[10]
    const basis=camera.getViewMatrix().m
    camera.getProjectionMatrix()
    const clip=camera.getTransformationMatrix()
    const motion=Math.hypot(eye.x-this.last.x,eye.y-this.last.y,eye.z-this.last.z)
    const singleView=!camera.cameraRigMode&&!scene.activeCameras?.length
    let change=changed||rotated||camera.uniqueId!==this.camera||singleView!==this.singleView||
      dockVisible!==this.dockVisible||sheltered!==this.sheltered||
      Math.abs(grain()-this.pixel)>.05*this.pixel
    // Moving traffic also queries the current lens between surveys.
    const halfZ=scene.getEngine().isNDCHalfZRange
    if(!this.planes)this.planes=Frustum.GetPlanes(clip,halfZ)
    else Frustum.GetPlanesToRef(clip,this.planes,halfZ)
    // Measure turns and zoom by the actual change of each clipping
    // plane. A unit normal moving by .048 can change the classification
    // by at most 4.8% of range, inside visible()'s 5.5% guard. In flight
    // we already recheck every few metres and can trim the spare margin
    // on individual houses. Use the limit set by the last survey. Depth uses
    // the view axis directly to avoid far-plane cancellation in float32.
    const a=this.lens,b=this.turn
    for(let i=0;i<4;i++){
      const p=this.planes[i+2],n=p.normal,j=i*4
      a[j]=n.x;a[j+1]=n.y;a[j+2]=n.z
      a[j+3]=p.dotCoordinate(camera.globalPosition)
    }
    a[16]=basis[2];a[17]=basis[6];a[18]=basis[10]
    a[19]=camera.minZ;a[20]=camera.maxZ
    // Only retain placements in a single, upright perspective chart
    // whose rendering camera coincides with the caller's local eye.
    const p=camera.globalPosition
    this.aligned=singleView&&!sheltered&&camera.mode===0&&world[5]===1&&
      Math.abs(this.xx*this.xx+this.xz*this.xz-1)<1e-5&&this.xx===this.zz&&this.xz===-this.zx&&
      Math.abs(this.xx*eye.x+this.zx*eye.z+this.ox-p.x)<1&&Math.abs(eye.y+this.oy-p.y)<1&&
      Math.abs(this.xz*eye.x+this.zz*eye.z+this.oz-p.z)<1
    const steady=this.aligned&&!rotated&&camera.uniqueId===this.camera&&preparing!==2&&dt>=0&&dt<.6
    // A reversal or time jump can precede the next six-metre survey.
    // Release an unused result even if the pilot stops changing the view.
    if(this.spare&&this.forecast){
      const f=this.forecast,l=this.last,v=this.vessel
      const progress=(v.x-x)*(f.x-l.x)+(v.y-y)*(f.y-l.y)+(v.z-z)*(f.z-l.z)
      if(!steady||dt>0&&progress<=0)this.releaseSpare()
    }
    if(this.retained&&(changed||!this.aligned||rotated||camera.uniqueId!==this.camera||dockVisible!==this.dockVisible||
       this.flyby&&!flying||
       !this.retained.holds(eye,this.vessel,a,grain(),fall(1)))){
      this.retained=undefined
      change=true
    }
    // Static blocks stay valid across several moving frames, including
    // a bounded interval for coalescing newly finished facades. Keep
    // immediate camera, bay, device and brake transitions. The parked or
    // slow observer always returns to the six-metre survey.
    if(this.flyby){
      if(!change&&!this.refresh&&flying&&this.aligned&&flightTime<this.expires&&
          this.flyby.holds(eye,this.vessel,a,grain(),fall(1)))return false
      this.flyby=undefined
      change=true
    }
    // A camera cut replaces most of the list. Refill its existing storage
    // directly instead of moving those houses twice, out and back in.
    this.cut=motion>4096
    for(let j=0;j<20;j+=4){
      const turn=(a[j]-b[j])**2+(a[j+1]-b[j+1])**2+(a[j+2]-b[j+2])**2
      if(turn>(this.crossing ? .012**2 : .048**2)||Math.abs(a[j+3]-b[j+3])>1)change=true
      if(turn>.65**2)this.cut=true
    }
    if(Math.abs(a[20]-b[20])>1)change=true
    if(!change&&!this.refresh&&!this.arrived&&motion<=streetMotion)return false
    // Advance the current eye by chart travel. A camera boom swinging
    // towards the terminal must never supply the predicted velocity.
    this.forecast=this.lead(this.vessel,flightTime,!steady||this.cut||typeof Worker==='undefined')
    if(this.forecast){
      this.forecast.x+=eye.x-this.vessel.x
      this.forecast.y+=eye.y-this.vessel.y
      this.forecast.z+=eye.z-this.vessel.z
    }
    this.refresh=this.arrived=false
    this.singleView=singleView
    this.crossing=singleView&&motion>streetMotion&&Number.isFinite(motion)
    this.camera=camera.uniqueId
    this.sheltered=sheltered
    this.dockVisible=dockVisible
    this.curve=fall(1)
    this.pixel=grain()
    this.last.x=eye.x;this.last.y=eye.y;this.last.z=eye.z
    b.set(a)
    if(this.aligned&&flying&&!this.cut){
      // Passing a nearby wall should refresh before the entire next
      // block joins the view. Keep long reuse for open high overflights.
      const spare=Math.min(1,Math.max(tier===2 ? .25 : 0,(clearance-1100)*this.pixel))
      this.flyby=streetView(eye,this.vessel,a,this.pixel,this.curve,48+72*spare)
      this.expires=flightTime+.09+.12*spare
    }
    this.tick++
    this.backlog.length=0
    this.ahead.length=0
    for(const part of this.models.values()){
      if(!part.placements)part.count=this.retained?part.prefix??0:0
      if(part.lightPlacements)part.lightPlacements.offsets.length=0
      // A landing pilot may visit thousands of different platforms.
      // Only bodies resolved afresh by key can age out. Shared city
      // silhouettes, placement tables and approaches stay resident.
      if(part.transient&&!part.placements&&this.tick-part.used>180&&part!==this.loading){
        part.mesh?.dispose(false,false)
        this.models.delete(part.key)
      }
    }
    return true
  }
  // Distant static placements own the leading rows of each instance
  // buffer. Near streets append to that prefix in ordinary survey order.
  beginDistant(){
    if(!this.aligned||this.retained)return false
    // Trade spare pan for translation on fast flights. Even the first
    // retained sector (1900 m) stays outside the live 1640 m survey.
    this.recording=streetView(this.last,this.vessel,this.turn,this.pixel,this.curve,
      this.flyby?224:144,this.flyby ? .012 : .022)
    return true
  }
  endDistant(){
    // Never pin a fallback drawing if a future asset class starts
    // streaming finer geometry in these sectors.
    if(!this.backlog.length){
      for(const part of this.models.values())if(!part.placements)part.prefix=part.count
      this.retained=this.recording
    }
    this.recording=undefined
  }
  // Prove visible() for every centre in a sector. Bound the horizontal
  // columns after chart rotation and the additional drop of the furthest
  // corner. The smallest possible range gives the least generous margin.
  contains(x:number,y:number,z:number,half:number,height:number,nearest:number,interior=false){
    if(!this.planes)return true
    const a=x*this.xx+z*this.zx+this.ox,c=x*this.xz+z*this.zz+this.oz
    const b=y+this.oy-this.curve*(a*a+c*c)
    const u=half*(Math.abs(this.xx)+Math.abs(this.zx))
    const v=half*(Math.abs(this.xz)+Math.abs(this.zz))
    const drop=Math.abs(this.curve)*(u*(2*Math.abs(a)+u)+v*(2*Math.abs(c)+v))
    const margin=interior?0:34+.055*nearest
    for(const plane of this.planes){
      const n=plane.normal
      const extent=Math.abs(n.x)*u+Math.abs(n.y)*(height+drop)+Math.abs(n.z)*v
      if(n.x*a+n.y*b+n.z*c+plane.d<extent-margin)return false
    }
    return true
  }
  visible(x:number,y:number,z:number,radius:number){
    if(!this.planes)return true
    const a=x*this.xx+z*this.zx+this.ox,c=x*this.xz+z*this.zz+this.oz
    const b=y+this.oy-this.curve*(a*a+c*c)
    const dx=x-this.last.x,dy=y-this.last.y,dz=z-this.last.z
    const range=Math.sqrt(dx*dx+dy*dy+dz*dz)
    const margin=radius+((this.recording??this.flyby)?.margin(range+radius)??(35+.055*range))
    for(const plane of this.planes){
      const n=plane.normal
      if(n.x*a+n.y*b+n.z*c+plane.d < -margin)return false
    }
    return true
  }
  light(sun:number){
    // A horizon crossing can happen while the camera is stationary.
    if(this.utility.update(sun))this.lights?.survey(this.models.values(),this.last)
    this.lights?.update(sun)
  }
  end(){
    this.lights?.survey(this.models.values(),this.last)
    // A shared mesh may be ordered by a hundred windows. Its closest
    // instance wins, independent of which neighbourhood was surveyed last.
    this.backlog.sort((a,b)=>b.distance-a.distance)
    // At most six different designs per survey, after all visible orders.
    this.ahead.sort((a,b)=>b.distance-a.distance)
    if(this.ahead.length>6)this.ahead.splice(0,this.ahead.length-6)
    // One terminal drawing can use the tail of the existing reserve queue.
    // It owns at most one hidden mesh, outside the permanent catalogue.
    const next=this.candidate
    this.candidate=undefined
    if(this.spare!==next)this.releaseSpare()
    if(next&&!next.mesh){
      if(this.backlog.length||this.inspection)this.releaseSpare()
      else if(this.loading===next)next.used=this.tick
      else if(!this.pending&&!this.terminal.active){
        this.spare=next
        next.used=this.tick
        this.ahead.unshift(next)
      }
    }
    for(const part of this.models.values()){
      const {mesh,data,count}=part
      if(!mesh)continue
      if(mesh.isVisible!==(count>0)){
        mesh.isVisible=count>0
        mesh.setEnabled(mesh.isVisible)
      }
      if(!count){
        this.idle.consider(part,this.tick,this.loading)
        continue
      }
      part.used=this.tick
      if(!part.built){
        mesh.thinInstanceSetBuffer('matrix',data,16,false)
        part.placements?.install(mesh)
        part.built=true
      }
      // Babylon uploads only the active prefix. Growing the draw after
      // updating it would expose stale placements from the previous view.
      mesh.thinInstanceCount=count/16
      part.placements?.publish(mesh)
      if(part.firstDirty!==undefined){
        // A new car, shop or approach must not upload thousands of
        // unchanged background rows. Offsets are in instance matrices.
        writeRows(mesh,'world0',data,part.firstDirty,count/16)
        part.firstDirty=undefined
      }
    }
    this.idle.release(this.models)
  }
  /** Defer to the current owner without keeping a stale draw request.
   * If a fine vehicle is waiting, leave it one turn after a street job. */
  requestVehicle(order:RoadModel) {
    if(this.spare&&this.loading===this.spare)this.releaseSpare()
    if(this.terminal.active){
      this.inspection=order.level===2
      return
    }
    return this.terminal.build(order)
  }
  private loading?:Prototype
  private pending?:Generator<void|'wait',void,void>
  private cancel(){
    this.pending?.return()
    this.loading=undefined
    this.pending=undefined
  }
  /** Generation yields between the same small steps as port fabrication.
   * A spare slot can prepare one more design without invalidating the view. */
  stream(){
    const start=performance.now(),inspection=this.inspection
    this.inspection=false
    // A new survey did not request the active drawing. Release its
    // worker or partially uploaded elevation before starting the next one.
    if(this.loading&&this.loading.used!==this.tick&&(this.terminal.active||this.loading.drawing))this.cancel()
    while(performance.now()-start<2.1){
      if(!this.pending){
        if(inspection)break
        const visible=this.backlog.pop()
        const p=visible??this.ahead.pop()
        if(!p)break
        if(p.mesh||!visible&&!p.reserved)continue
        if(p===this.spare&&this.terminal.active)break
        this.loading=p
        this.pending=this.load(p)
      }
      // Keep the same worker-enabled execution context used at arrival.
      // A direct .next() would bake all close-up lighting on this thread.
      if(!advance(this.pending,2.1-(performance.now()-start)))break
      const reserve=this.loading?.reserved
      this.loading=undefined
      this.pending=undefined
      if(reserve)break
      this.arrived=true
    }
  }
}
