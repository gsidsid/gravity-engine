import { bakeWorks, installWorks } from '../port/upload'
import { prepareWorks, type Prepared } from '../port/prepared'
import type { StreetModel } from '../view/streetModels'
import { StreetQueue } from '../view/streetQueue'
import { streetSkyFor } from '../view/streetSky'
import { supplySky } from '../vessel/buffers'
import { takeWalls, type Drawing as StaticDrawing } from '../view/streetWarm'
import { streetMotion } from '../view/citySight'
import type { Drawing } from './admiralty/drawing'
import { Workshop, type Court } from './admiralty/workshop'
import { shellBaked } from '../vessel/upload'
import { advance, patient } from '../view/slices'
import type {Daylight} from './daylight'
import { copyPlacement,place,type Placements,type Source } from './placements'
import type { PanelRun } from './panelRun'
import { grain } from '../view/detail'
import { fall } from '../land/curve'
import { Frustum } from '@babylonjs/core/Maths/math.frustum'
import type { Plane } from '@babylonjs/core/Maths/math.plane'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Facilities, Eye } from '../metropolis/intercity'
import { nearLights, sources, streetLighting } from './illuminance'
import { Works } from '../port/kit'
import type { Pose } from '../port/fabrication'
import { roadSwitch } from '../citykit/roadlights/switch'
import type { WallReserve } from './wallReserve'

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
  combine?:(part:Prepared)=>boolean
  mesh?:Mesh
  sources?:Float32Array
  data:Float32Array
  count:number
  used:number
  distance:number
  built:boolean
  dirty:boolean
  transient:boolean
  placements?:Placements
}
const empty=new Float32Array(0)
const put=(p:Prototype,rows:Float32Array,i:number)=>{
  const j=p.count
  if(j+16>p.data.length){
    const d=new Float32Array(Math.max(64,p.data.length*2))
    d.set(p.data)
    p.data=d
    p.built=false
    p.dirty=false
  }
  p.count+=16
  const data=p.data
  if(p.built&&!p.dirty){
    let k=0
    while(k<16&&data[j+k]===rows[i+k])k++
    if(k===16)return
    p.dirty=true
  }
  copyPlacement(data,j,rows,i)
}

export { place }

// Equivalent to consecutive put() calls. A capacity change still follows
// the scalar growth path. Leave identical rows (including signed zeros)
// untouched until the first different row makes the buffer dirty.
function putStrip(part:Prototype,rows:Float32Array){
  const start=part.count,end=start+rows.length
  if(end>part.data.length){
    for(let i=0;i<rows.length;i+=16)put(part,rows,i)
    return
  }
  part.count=end
  if(part.built&&!part.dirty){
    let i=0
    while(i<rows.length&&part.data[start+i]===rows[i])i++
    if(i===rows.length)return
    part.dirty=true
    i-=i%16
    if(i){
      part.data.set(rows.subarray(i),start+i)
      return
    }
  }
  part.data.set(rows,start)
}

export function incline(out:Float32Array,index:number,pose:Pose){
  const [x,y,z,a=0,u=1,h=1,v=1,,,]=pose
  place(out,index,x,y,z,Math.cos(a*Math.PI/2),Math.sin(a*Math.PI/2),u,h,v,pose[8])
}

/** Arrays of addresses live on the survey. GPU buffers only contain streets in
 * the current field of view. A model selected for closer inspection replaces
 * its full distant silhouette in a single update, never a half-built shell. */
export class Streets {
  private models=new Map<string,Prototype>()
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
  private tick=0
  private crossing=false
  private singleView=false
  private changed=false
  private cut=false
  get newView(){return this.cut}
  private dockVisible=false
  private backlog:Prototype[]=[]
  private refresh=false
  private readonly lights: ReturnType<typeof streetLighting>
  private readonly utility=roadSwitch()
  private readonly workshop:TransformNode
  private readonly terminal=new Workshop()
  private readonly root:TransformNode
  private readonly kit:Facilities
  private readonly placeOne=new Float32Array(16)
  private readonly daylight?:Daylight
  private readonly entry?:{share:number}
  private reserve?:WallReserve
  private readonly parked=new Map<Prototype,{slot:Mesh,part:Prepared,distance:number}>()
  constructor(root:TransformNode,kit:Facilities,sky?:Daylight,entry?:{share:number}){
    this.entry=entry
    this.daylight=sky
    this.root=root
    root.onDisposeObservable.addOnce(()=>{
      this.cancel()
      this.parked.clear()
      this.terminal.dispose()
    })
    // A partial WebGL update does not keep a recoverable copy in Babylon's
    // vertex buffer. The complete matrix arrays still live on the survey.
    const restored=root.getScene().getEngine().onContextRestoredObservable
    const observer=restored.add(()=>{
      for(const part of this.models.values())part.built=part.dirty=false
      this.refresh=true
    })
    root.onDisposeObservable.addOnce(()=>restored.remove(observer))
    // shellMesh can yield before colour, normals or instance matrices
    // are ready. Never expose a partially uploaded model at the origin.
    this.workshop=new TransformNode('Urban • assembly',root.getScene())
    this.workshop.parent=root
    this.workshop.setEnabled(false)
    this.lights=streetLighting(root)
    this.kit=kit
  }
  part(key:string,make:Model,transient=false){
    let model=this.models.get(key)
    if(!model){
      model={key,make,transient,data:empty,count:0,used:0,distance:Infinity,built:false,dirty:false}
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
    if(model.mesh||this.parked.has(model))return
    // Startup has its own ordered stock queue. The single close-up worker
    // also handles walls and individual courts requested during flight.
    const order=model.drawing??(this.loading===model?model.street??(model.court&&{paving:model.court}):undefined)
    const built=assembly??(!prepared&&order?yield* this.terminal.build(order):undefined)
    if(this.root.isDisposed())return
    const part=built??(yield* prepareWorks(prepared??(yield* this.shape(model))))
    const surveyed=!!model.combine
    const absorbed=model.combine?.(part)
    model.combine=undefined
    if(absorbed){
      this.models.delete(model.key)
      return
    }
    // Keep the worker's complete drawing. A disabled mesh reserves the
    // original scene order even if the camera cuts to a different ward.
    // Never defer survey, recorded lights or a live workshop order.
    const distance=!this.loading&&!surveyed&&!model.record&&!model.early&&!model.drawing&&!model.transient&&model.street
      ?this.reserve?.later(model.street):undefined
    if(distance!==undefined){
      const slot=new Mesh('Urban • '+model.key+' • launch facilities',this.root.getScene())
      slot.parent=this.workshop
      slot.isPickable=slot.isVisible=false
      slot.setEnabled(false)
      this.parked.set(model,{slot,part,distance})
      return
    }
    this.install(model,part,surveyed)
  }
  private install(model:Prototype,part:Prepared,surveyed:boolean,slot?:Mesh){
    const mesh=installWorks(part,this.kit.material,this.workshop,'Urban • '+model.key,surveyed,slot)
    model.sources=this.lights?sources(mesh,part.lamps):undefined
    if(!surveyed&&(model.street||this.daylight)){
      // Measure the finished local drawings before thin instances can
      // enlarge their bounds. Leave swinging fittings and crew on the
      // complete draw. Their shader can put them outside the static box.
      const uv=mesh.getVerticesData('uv')
      let rigid=!mesh.isVerticesDataPresent('motorPhase')
      if(uv)for(let i=1;i<uv.length;i+=2)if(uv[i]<-1.87&&uv[i]>-3.45){
        rigid=false
        break
      }
      const {center:c,extendSize:e}=mesh.getBoundingInfo().boundingBox
      // The road switch can turn these on again without another survey.
      if(rigid)model.bounds={x:c.x,y:c.y,z:c.z,u:e.x,v:e.y,w:e.z,fixtures:!!model.sources}
    }
    mesh.metadata={gravityMobile:true,skipRadiance:true,city:true,streetInstances:true,daylight:this.daylight,cityEntry:this.entry}
    // Restrict the alternate pane stream to inspected rigid street assets.
    // Naming alone is insufficient for a commissioned or moving model.
    if(model.bounds&&(model.street?.level===1||model.street?.level===2))mesh.metadata.streetWall=true
    mesh.alwaysSelectAsActiveMesh=true
    mesh.doNotSyncBoundingInfo=true
    mesh.isVisible=false
    mesh.setEnabled(false)
    mesh.parent=this.root
    model.mesh=mesh
    this.utility.install(model)
  }
  *prepare(reserve?:WallReserve){
    this.reserve=reserve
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
    const sky=designs.length?streetSkyFor(designs[0].theme):undefined
    const lane=new StreetQueue(designs,sky)
    const close=()=>{lane.dispose();sky?.close()}
    const dispose=this.root.onDisposeObservable.addOnce(close)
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
          if(model.street&&sky)supplySky(works.g,sky.get(model.street))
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
      close()
    }
  }
  /** Queue prototypes lazily. A prototype ordered midflight can finish on
   * a subsequent tick without rendering the proxy and full model together. */
  request(part:Prototype,distance=0){
    if(part.mesh)return true
    // Even an instantaneous cut beyond the entire reserve gets the
    // original wall and lights in this survey. No extra worker or LOD.
    if(this.parked.has(part)){
      this.promote(part)
      return true
    }
    if(part.used!==this.tick){
      this.backlog.push(part)
      part.distance=distance
      part.used=this.tick
    }else part.distance=Math.min(part.distance,distance)
    return false
  }
  add(part:Prototype,source:Float32Array,offset=0){
    // Unlike houses these draw lists double as the local survey of lights.
    if(part.bounds&&this.singleView&&
      !(part.bounds.fixtures&&nearLights(source[offset+12],source[offset+14],this.last))&&
      !this.inFrame(part.bounds,source,offset))return
    put(part,source,offset)
  }
  /** A visible ward may straddle the frustum or reach behind the camera.
   * Keep survey and level decisions independent of its individual draws. */
  house(part:Prototype,stakes:Source,offset:number){
    // A packed source takes an address. A full matrix table takes a float offset.
    const matrix=typeof stakes==='function'?this.placeOne:stakes
    const row=typeof stakes==='function'?0:offset
    if(typeof stakes==='function')stakes(matrix,row,offset)
    const x=matrix[row+12],z=matrix[row+14]
    if(part.sources&&nearLights(x,z,this.last)){
      // Keep the original survey order, even for a lamp just behind the
      // observer. Stakes are immutable for the lifetime of this district.
      const lamps=part.lightPlacements??={stakes,offsets:[]}
      lamps.offsets.push(offset)
    }
    if(part.bounds&&this.singleView&&!this.inFrame(part.bounds,matrix,row))return
    put(part,matrix,row)
  }
  /** Prove every centre in a truss passes both visible() and inFrame()
   * with the actual lens. Neither of those can reject a centre inside
   * every plane. Any doubt, including an approaching LOD, uses the original
   * per-chord tests. No visibility decision survives into the next view. */
  tryPanel(run:PanelRun,eye:Eye){
    if(!this.planes)return false
    const {x,y,z,u,v,w}=run
    const dx=Math.max(0,Math.abs(x-eye.x)-u)
    const dy=Math.max(0,Math.abs(y-eye.y)-v)
    const dz=Math.max(0,Math.abs(z-eye.z)-w)
    if(!(dx*dx+dy*dy+dz*dz>1051**2))return false
    const a=x*this.xx+z*this.zx+this.ox,c=x*this.xz+z*this.zz+this.oz
    const b=y+this.oy-this.curve*(a*a+c*c)
    const h=Math.abs(this.xx)*u+Math.abs(this.zx)*w
    const k=Math.abs(this.xz)*u+Math.abs(this.zz)*w
    const bend=Math.abs(this.curve)*(h*(2*Math.abs(a)+h)+k*(2*Math.abs(c)+k))
    for(const plane of this.planes){
      const n=plane.normal
      const extent=Math.abs(n.x)*h+Math.abs(n.y)*(v+bend)+Math.abs(n.z)*k
      if(!(n.x*a+n.y*b+n.z*c+plane.d>extent+1))return false
    }
    for(const strip of run.strips)if(strip.part.bounds!==strip.bounds)return false
    for(const strip of run.strips)if(strip.rows.length)putStrip(strip.part,strip.rows)
    return true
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
    const margin=12+(this.crossing ? .015 : .055)*(range+radius+ey)
    for(const plane of this.planes!){
      const n=plane.normal
      const distance=n.x*a+n.y*b+n.z*c+plane.d
      if(distance>=-margin)continue
      const px=n.x*this.xx+n.z*this.xz,pz=n.x*this.zx+n.z*this.zz
      if(distance < -margin-Math.abs(px)*ex-Math.abs(n.y)*(ey+bend)-Math.abs(pz)*ez)return false
    }
    return true
  }
  begin(eye:Eye,dockVisible=false){
    const scene=this.root.getScene()
    const camera=scene.activeCamera
    if(!camera)return false
    const world=this.root.computeWorldMatrix(true).m
    this.ox=world[12]
    this.oy=world[13]
    this.oz=world[14]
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
    let change=rotated||singleView!==this.singleView||dockVisible!==this.dockVisible||Math.abs(grain()-this.pixel)>.05*this.pixel||motion>streetMotion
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
    // A camera cut replaces most of the list. Refill its existing storage
    // directly instead of moving those houses twice, out and back in.
    this.cut=motion>4096
    for(let j=0;j<20;j+=4){
      const turn=(a[j]-b[j])**2+(a[j+1]-b[j+1])**2+(a[j+2]-b[j+2])**2
      if(turn>(this.crossing ? .012**2 : .048**2)||Math.abs(a[j+3]-b[j+3])>1)change=true
      if(turn>.65**2)this.cut=true
    }
    if(Math.abs(a[20]-b[20])>1)change=true
    this.changed=this.refresh||change
    if(!this.changed)return false
    this.refresh=false
    this.singleView=singleView
    this.crossing=singleView&&motion>streetMotion&&Number.isFinite(motion)
    this.dockVisible=dockVisible
    this.curve=fall(1)
    this.pixel=grain()
    this.last.x=eye.x;this.last.y=eye.y;this.last.z=eye.z
    b.set(a)
    this.tick++
    this.backlog.length=0
    for(const part of this.models.values()){
      if(!part.placements)part.count=0
      if(part.lightPlacements)part.lightPlacements.offsets.length=0
      // A landing pilot may visit thousands of different platforms.
      // Only bespoke slabs and close-range furniture age out. The shared
      // city silhouettes and approaches must always stay resident.
      if(part.transient&&this.tick-part.used>180&&part!==this.loading){
        part.mesh?.dispose(false,false)
        this.models.delete(part.key)
      }
    }
    return true
  }
  // Prove visible() for every centre in a sector. Bound the horizontal
  // columns after chart rotation and the additional drop of the furthest
  // corner. The smallest possible range gives the least generous margin.
  contains(x:number,y:number,z:number,half:number,height:number,nearest:number){
    if(!this.planes)return true
    const a=x*this.xx+z*this.zx+this.ox,c=x*this.xz+z*this.zz+this.oz
    const b=y+this.oy-this.curve*(a*a+c*c)
    const u=half*(Math.abs(this.xx)+Math.abs(this.zx))
    const v=half*(Math.abs(this.xz)+Math.abs(this.zz))
    const drop=Math.abs(this.curve)*(u*(2*Math.abs(a)+u)+v*(2*Math.abs(c)+v))
    const margin=34+.055*nearest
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
    const margin=radius+35+.055*range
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
    for(const part of this.models.values()){
      const {mesh,data,count}=part
      if(!mesh)continue
      if(mesh.isVisible!==(count>0)){
        mesh.isVisible=count>0
        mesh.setEnabled(mesh.isVisible)
      }
      if(!count)continue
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
      if(part.dirty){
        mesh.thinInstanceBufferUpdated('matrix')
        part.dirty=false
      }
    }
  }
  private loading?:Prototype
  private pending?:Generator<void|'wait',void,void>
  private promote(model:Prototype){
    const {slot,part}=this.parked.get(model)!
    this.install(model,part,false,slot)
    this.parked.delete(model)
  }
  private approach(){
    if(!this.parked.size||!this.reserve||!Number.isFinite(this.last.x))return
    let nearest=this.reserve.ahead(this.last),next:Prototype|undefined
    for(const [model,{distance}] of this.parked){
      if(distance>nearest)continue
      nearest=distance
      next=model
    }
    if(next)this.promote(next)
  }
  private cancel(){
    this.pending?.return()
    this.loading=undefined
    this.pending=undefined
  }
  /** Generation itself yields between the same small steps used by port
   * fabrication. No high-resolution model for an unseen street is built. */
  stream(){
    const start=performance.now()
    // A new survey did not request the active drawing. Release its
    // worker and any unconsumed reply before starting the next one.
    if(this.terminal.active&&this.loading?.used!==this.tick)this.cancel()
    while(performance.now()-start<2.1){
      if(!this.pending){
        const p=this.backlog.pop()
        if(!p)break
        if(p.mesh)continue
        this.loading=p
        this.pending=this.load(p)
      }
      // Keep the same worker-enabled execution context used at arrival.
      // A direct .next() would bake all close-up lighting on this thread.
      if(!advance(this.pending,2.1-(performance.now()-start)))break
      this.loading=undefined
      this.pending=undefined
      this.refresh=true
    }
    // At most one unrequested upload, only from spare streaming time.
    if(this.parked.size&&performance.now()-start<1)this.approach()
  }
}
