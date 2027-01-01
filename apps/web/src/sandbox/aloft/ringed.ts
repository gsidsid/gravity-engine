import {Buffer} from '@babylonjs/core/Buffers/buffer'
import {Constants} from '@babylonjs/core/Engines/constants'
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture'
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial'
import type {BaseTexture} from '@babylonjs/core/Materials/Textures/baseTexture'
import {Vector2,Vector3,Vector4} from '@babylonjs/core/Maths/math.vector'
import {Mesh} from '@babylonjs/core/Meshes/mesh'
import {TransformNode} from '@babylonjs/core/Meshes/transformNode'
import type {Scene} from '@babylonjs/core/scene'
import rings from '../../../../../worlds/rings.json' with {type:'json'}
import type {Loosened,Triple} from '../simulation/schema.ts'
import {along,levels,outlines,row,sorted} from './drift.ts'
import {ShaderLanguage} from '@babylonjs/core/Materials/shaderLanguage'
import {sight,skyVertex,skyFragment,pieceVertex,pieceFragment} from './rings.wgsl.ts'

// A flight through the rings of a planet: every piece near the ship as a body of
// its own, the same rings as a sheet further out, and the planet with its clouds.
// All of it is one recipe, `gravity_cosmos::debris`, so the sheet has the bands and
// gaps that the pieces have.

export type RingAsk={kind:'pieces',from:Triple,sight:number,time_s:number,loosened?:string}|
 {kind:'shape',outline:number,level:number}|{kind:'cover',count:number}|{kind:'planet',width:number}
export type RingAnswer={ask:RingAsk,rows:Float32Array}|{ask:RingAsk,corners:Float32Array}|
 {ask:RingAsk,pixels:Uint8Array}|{ask:RingAsk,fault:string}

/** Towards the sun, on the axes that do not turn. The rings lie in x and y. */
export const ringSun:Triple=[.3,.78,.42].map((v,_,a)=>v/Math.hypot(...a)) as Triple
const modulo=(v:number,by:number)=>v-by*Math.floor(v/by)
const {thick_m,inner_m,outer_m}=rings.look,R=rings.radius_m

/** Name of the node that goes round with the pieces near the ship. */
export const atRest='Ring at rest'
export function createRinged(scene:Scene,noise:BaseTexture){
 const engine=scene.getEngine()
 const material=new ShaderMaterial('Rings',scene,{vertexSource:skyVertex,fragmentSource:skyFragment},{
  shaderLanguage:ShaderLanguage.WGSL,
  attributes:['position'],uniforms:['worldViewProjection','eye','axis','prime','sun','cameraAxis','sheet','below','along'],samplers:['noiseMap','ringCover','planetMap'],
 })
 material.backFaceCulling=false;material.disableDepthWrite=true
 const solid=new ShaderMaterial('Ring pieces',scene,{vertexSource:pieceVertex,fragmentSource:pieceFragment},{
  shaderLanguage:ShaderLanguage.WGSL,
  attributes:['position','normal','place','motion','turning','kind'],
  uniforms:['viewProjection','east','north','axis','shift','since','deep','sun','eyeAt','planetWay','day','planetLight'],samplers:['noiseMap'],
 })
 solid.backFaceCulling=false
 for(const m of [material,solid]){m.setTexture('noiseMap',noise);m.onError=(_,why)=>console.error(why)}
 const texture=(data:Uint8Array,wide:number,high:number,format:number)=>{
  const t=new RawTexture(data,wide,high,format,scene,false,false,Constants.TEXTURE_BILINEAR_SAMPLINGMODE)
  t.wrapU=high>1?Constants.TEXTURE_WRAP_ADDRESSMODE:Constants.TEXTURE_CLAMP_ADDRESSMODE;t.wrapV=Constants.TEXTURE_CLAMP_ADDRESSMODE
  return t
 }
 let map=texture(new Uint8Array([190,170,130,255,190,170,130,255]),2,1,Constants.TEXTUREFORMAT_RGBA)
 material.setTexture('planetMap',map)
 let cover=texture(new Uint8Array(4),4,1,Constants.TEXTUREFORMAT_R)
 material.setTexture('ringCover',cover)
 const meshes:{mesh:Mesh,shape?:Buffer,buffer?:Buffer}[]=Array.from({length:outlines*levels},(_,i)=>{
  const mesh=new Mesh('Ring pieces '+i,scene)
  mesh.material=solid;mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;mesh.metadata={skipRadiance:true}
  mesh.setEnabled(false)
  return {mesh}
 })
 const worker=new Worker(new URL('./rings.worker.ts',import.meta.url),{type:'module'})
 const lists=new Worker(new URL('./rings.worker.ts',import.meta.url),{type:'module'})
 let waiting=false,shapes=0,drawn=-1,asked:{from:Triple,time_s:number}|undefined,shown:typeof asked
 const accept=({data}:MessageEvent<RingAnswer>)=>{
  const {ask}=data
  if('fault' in data){console.error('The rings could not be made: '+data.fault);return}
  if('corners' in data&&ask.kind==='shape'){
   const m=meshes[ask.outline*levels+ask.level],{mesh}=m,count=data.corners.length/6
   const buffer=new Buffer(engine,data.corners,false,6)
   m.shape?.dispose();m.shape=buffer
   mesh.setVerticesBuffer(buffer.createVertexBuffer('position',0,3))
   mesh.setVerticesBuffer(buffer.createVertexBuffer('normal',3,3))
   mesh.setIndices(Uint32Array.from({length:count},(_,i)=>i),count)
   shapes++
  }else if('pixels' in data&&ask.kind==='cover'){
   const old=cover
   material.setTexture('ringCover',cover=texture(data.pixels,ask.count,1,Constants.TEXTUREFORMAT_R));old.dispose()
  }else if('pixels' in data&&ask.kind==='planet'){
   const old=map
   material.setTexture('planetMap',map=texture(data.pixels,ask.width,ask.width/2,Constants.TEXTUREFORMAT_RGBA));old.dispose()
  }else if('rows' in data&&ask.kind==='pieces'){
   waiting=false;shown=ask
   sorted(data.rows).forEach((rows,i)=>{
    const m=meshes[i],count=rows.length/row
    m.buffer?.dispose();m.buffer=undefined
    m.mesh.setEnabled(count>0)
    if(!count)return
    m.buffer=new Buffer(engine,rows,false,row,false,true)
    for(const [k,name] of ['place','motion','turning','kind'].entries())m.mesh.setVerticesBuffer(m.buffer.createVertexBuffer(name,4*k,4))
    m.mesh.forcedInstanceCount=count
   })
  }
 }
 worker.onmessage=lists.onmessage=accept
 const ask=(q:RingAsk,to=worker)=>to.postMessage(q)
 for(let level=0;level<levels;level++)for(let outline=0;outline<outlines;outline++)ask({kind:'shape',outline,level})
 ask({kind:'cover',count:4096});ask({kind:'planet',width:512});ask({kind:'planet',width:2048})
 const close=()=>{
  worker.onmessage=lists.onmessage=null
  worker.terminate();lists.terminate()
  // createVertexBuffer lends a view. Neither the position/normal nor the
  // four instance attributes own their interleaved backing buffer.
  for(const m of meshes){m.shape?.dispose();m.buffer?.dispose()}
 }
 scene.onDisposeObservable.addOnce(close)
 const v=()=>new Vector3(),[eye,axis,prime,east,north,shift,way,own]=[v(),v(),v(),v(),v(),v(),v(),v()]
 const sheet=new Vector4(),below=new Vector2()
 // Stays with the pieces while the ship moves, so that the picture can follow them from frame to frame.
 const rest=new TransformNode(atRest,scene);let before:{from:Triple,time_s:number}|undefined
 scene.onBeforeCameraRenderObservable.add(camera=>solid.setVector3('eyeAt',own.copyFrom(camera.globalPosition)))
 return {
  material,
  /** The ship at `from`, in metres from the planet on axes that do not turn, and the
   * middle of the planet as the eye sees it, in radii on the axes of the picture.
   * `project` gives east, up and south of the picture. */
  update(from:Triple,center:Vector3,time_s:number,project:(v:Triple)=>Triple,sun:Vector3,cameraAxis:Vector3,loosened?:Loosened){
   const shot=import.meta.env.DEV&&(window as unknown as {__from?:Triple}).__from
   if(shot)from=shot
   axis.set(...project([0,0,1]))
   const spin=2*Math.PI*time_s/13000
   if(shot)eye.set(...project(from)).scaleInPlace(1/R)
   else center.scaleToRef(-1,eye)
   material.setVector3('eye',eye).setVector3('axis',axis)
    .setVector3('prime',prime.set(...project([Math.cos(spin),Math.sin(spin),0]))).setVector3('sun',sun).setVector3('cameraAxis',cameraAxis)
   // The grain drifts with the rings, or it would stream past at the speed of the orbit.
   const far0=Math.hypot(from[0],from[1]),tile=3.5*4096,wrap=(v:number)=>modulo(v,tile)
   // A whole number of tiles for a whole turn, so that nothing jumps where the angle wraps.
   const ahead=Math.PI-modulo(Math.PI-Math.atan2(from[1],from[0])+time_s*Math.sqrt(rings.mu_m3_s2/rings.start_m**3),2*Math.PI)
   const gone=wrap(ahead/(2*Math.PI)*Math.round(2*Math.PI*rings.start_m/tile)*tile)
   material.setVector2('below',below.set(gone,wrap(far0))).setVector3('along',way.set(...project([-from[1]/far0,from[0]/far0,0])))
   material.setVector4('sheet',sheet.set(inner_m/R,outer_m/R,.5*thick_m/R,Vector3.Dot(eye,axis)))
   // A new list when a piece was hit, and before the ship has gone a fifth of the way
   // that the smallest are seen.
   const moved=asked?Math.hypot(...along(asked.from,time_s-asked.time_s).at.map((v,i)=>v-from[i])):Infinity
   if(!waiting&&shapes===outlines*levels&&(moved>3||Math.abs(time_s-asked!.time_s)>4||drawn!==(loosened?.turn??-1))){
    waiting=true;drawn=loosened?.turn??-1;asked={from:[...from],time_s}
    ask({kind:'pieces',from,sight,time_s,loosened:loosened?.text},lists)
   }
   if(before){
    const {at}=along(before.from,time_s-before.time_s),[x,y,z]=project([at[0]-from[0],at[1]-from[1],at[2]-from[2]])
    rest.position.addInPlaceFromFloats(x,y,z)
    // Far from zero its place would be rough.
    if(rest.position.length()>2000)rest.position.setAll(0)
   }
   before={from:[...from],time_s};rest.setEnabled(true)
   if(!shown)return
   const since=time_s-shown.time_s,{turn,at}=along(shown.from,since),[s,c]=[Math.sin(turn),Math.cos(turn)]
   const far=Math.hypot(...from),behind=from[0]*ringSun[0]+from[1]*ringSun[1]+from[2]*ringSun[2]
   const aside=Math.sqrt(Math.max(0,far*far-behind*behind))/R
   solid.setVector3('east',east.set(...project([c,s,0]))).setVector3('north',north.set(...project([-s,c,0]))).setVector3('axis',axis)
    .setVector3('shift',shift.set(...project([at[0]-from[0],at[1]-from[1],at[2]-from[2]]))).setFloat('since',since).setFloat('deep',from[2]).setVector3('sun',sun)
    .setFloat('day',behind>0?1:Math.min(1,Math.max(0,(aside-.997)/.007)))
    .setVector3('planetWay',way.set(...project(from)).scaleInPlace(-1/far)).setFloat('planetLight',.16*Math.max(0,.5+.5*behind/far))
  },
  hide(){rest.setEnabled(false);rest.position.setAll(0);before=undefined;for(const {mesh} of meshes)mesh.setEnabled(false);asked=shown=undefined;waiting=false},
 }
}
