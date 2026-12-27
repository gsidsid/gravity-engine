import type { Effect } from '@babylonjs/core/Materials/effect'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import type {Camera} from '@babylonjs/core/Cameras/camera'
import type {Region} from '../simulation/survey'
import type {Tick} from '../simulation/schema'
import type {Theme} from '../simulation/worlds'
import type {PlanetWeather} from './planet'
import {clamp} from '../simulation/frames'
import { pipelineOf } from '../light/pipeline'
import { shadeGround } from '../optics/geology'
import { installAtmosphere } from '../optics/atmosphere'
import { propulsionFor } from '../optics/propulsion'
import {createDust} from '../entrainment/index.ts'
import {observedAt} from '../transmission/observation.ts'
import {smooth} from './navigation'
import {finish} from './slices'

// Height and suspended aerosol are in metres. The RGB triplet is the forward
// scatter tint. Arid worlds carry a taller layer of dust, snow drifts down
// shaded slopes, and moist basins hold a shallow bank of condensation.
const phases:Record<Theme,[number,number,number,number,number]>={
  alpine: [133,1.25,.78,.852,.916],
  ice: [201,2.17,.877,.933,.989],
  meadow:[89,1.18,.792,.81,.729],
  badlands:[230,2.21,.946,.597,.347],
  dune:[182,2.29,.977,.732,.49],
  marsh:[57,3.3,.751,.777,.619],
  ocean:[71,.88,.724,.843,.883]
}

// A compact secondary field for the optical integral only. Preserve the
// origin of the non-uniform physical mesh and take its actual triangle split.
const fieldSpan=12288
const middleOf=(axis:ArrayLike<number>)=>axis[axis.length>>1]??0
const poolSize=512
function* poolField(region:Region,sun:Vector3):Generator<void,Uint8Array>{
 const n=poolSize,d=fieldSpan/n
 const pixels=new Uint8Array(n*n*4),floor=new Float32Array(n*n)
 const {east,south,vertices,sea}=region
 // The survey moves with the ship, and this map lies around its middle.
 const along=(axis:ArrayLike<number>)=>{
   const indices=new Uint16Array(n),weights=new Float32Array(n),middle=middleOf(axis)
   for(let i=0,j=0;i<n;i++){
     const x=middle+(i+.5-n/2)*d
     while(j<axis.length-2&&axis[j+1]<x)j++
     indices[i]=j
     weights[i]=clamp((x-axis[j])/(axis[j+1]-axis[j]))
   }
   return {indices,weights}
 }
 const w=east.length
 if(w>1){
   const across=along(east),down=along(south)
   for(let y=0;y<n;y++){
    if((y&63)===63)yield
    for(let x=0;x<n;x++){
      const k=4*(down.indices[y]*w+across.indices[x])
      const b=vertices[k+4],c=vertices[k+w*4]
      let a=vertices[k],u=across.weights[x],v=down.weights[y]
      if(u+v>1){a=vertices[k+4*(w+1)];[u,v]=[1-v,1-u]}
      floor[y*n+x]=Math.max(sea,a+u*(b-a)+v*(c-a))
    }
   }
 }else floor.fill(sea)
 const steps=[]
 for(let i=1;i<100;i*=1.63){
    steps.push({x:Math.round(i*sun.x),z:Math.round(i*sun.z),height:i*sun.y*d})
 }
 // Horizon height in the light direction allows shafts to continue
 // through the valley even when the sun is hidden from the surface itself.
 for(let y=0;y<n;y++){
   if((y&31)===31)yield
   for(let x=0;x<n;x++){
      const index=x+n*y,at=index*4
      const level=floor[index],height=Math.max(0,Math.min(65535,Math.round(level*16)))
      let blocker=level
      for(const s of steps){
         const i=x+s.x,j=y+s.z
         if(i<0||j<0||i>=n||j>=n)break
         blocker=Math.max(blocker,floor[i+n*j]-s.height)
      }
      pixels[at]=height>>8;pixels[at+1]=height&255
      pixels[at+2]=Math.min(255,(blocker-level)*.35)
      pixels[at+3]=255
   }
 }
 return pixels
}
function poolMap(scene:Scene,region:Region,sun:Vector3){
 const pixels=finish(poolField(region,sun)),n=poolSize
 const image=RawTexture.CreateRGBATexture(pixels,n,n,scene,false,false,Texture.BILINEAR_SAMPLINGMODE)
 image.name='Terrain height and solar horizon'
 image.wrapU=image.wrapV=Texture.CLAMP_ADDRESSMODE
 return image
}

// One region owns the density/illumination data. The camera owns the screen
// buffers so changing the survey does not allocate a second temporal history.
export type Medium = {
  amount: number
  time: number
  dust: boolean
  followsJets: boolean
  anchor: Vector3
  origin: Vector3
  sun: Vector3
  port: boolean
  bind(effect: Effect): void
}
const fields = new WeakMap<Scene, Medium>()
export const airFor = (scene: Scene) => fields.get(scene)

export function valleyAir(scene:Scene, camera:Camera, region:Region, theme:Theme, sun:Vector3){
 const volume=scene.getMaterialByName('Horizon')?.getActiveTextures().find(t=>t.name==='Drifting vapour')
 if(scene.getEngine().version<2||!volume)return
 const floor=poolMap(scene,region,sun)
 const light=pipelineOf(scene)
 if(!light)shadeGround(scene)
 const deferred=!!light
 const drift=light?'weatherDrift':'drift'
 // The direct WebGL fallback has no depth-resolved aerosol pass.
 // Skip simulating and uploading a surface atlas it cannot consume.
 const caps=scene.getEngine().getCaps()
 const jets=theme!=='ocean' && caps.depthTextureExtension && caps.textureHalfFloatRender &&
   caps.textureHalfFloatLinearFiltering
 const dust=!deferred && jets ? createDust(scene,theme,region) : undefined
 let [height,density,r,g,b]=phases[theme]
 let port=region.site && scene.getTextureByName('Terminal • work lights and structural proximity')
 let basin=region.site && scene.getTransformNodeByName('Basin • '+theme)
 // The flight-line and outlying terminals use different cell pitches in
 // port/irradiance. Reuse their baked warm/cool energy in the air as well.
 const step=theme==='alpine'?22:theme==='ice'?36:35
 const base=(region.site?.base??0)-(theme==='alpine'?0:5*step)
 const field:Medium={
   origin: new Vector3(), anchor:new Vector3(), sun:sun.clone(),
   port:!!port,amount:0,time:0,dust:false,followsJets:false,
   bind(effect){
     const engine=propulsionFor(scene)
     if(engine)engine.bind(effect,light?undefined:camera.globalPosition)
     else {
       effect.setFloat4('jetInfo',0,0,0,0)
       if(!light)effect.setFloat('lamps',0)
     }
     if(field.dust) dust!.bind(effect)
     else {
       // Keep a valid 2D sampler bound even before the first burst.
       effect.setTexture('dustMap',floor)
       effect.setFloat4('dustSite',0,0,0,0)
     }
     effect.setTexture('bottom',floor)
     effect.setFloat2('surveyed',middleOf(region.east),middleOf(region.south))
     effect.setTexture('bank',volume)
     if(!light)effect.setTexture('portFlux',port||volume)
     effect.setVector3('sun',field.sun)
     effect.setFloat('altitudeMix',field.amount)
     effect.setVector3('positionLocal',field.origin)
     effect.setFloat4('grid',step,base,port?1:0,region.sea)
     const wind=state.wind_m_s,seconds=state.seconds
     if(state.transport_m)effect.setFloat3(drift,...state.transport_m)
     else effect.setFloat3(drift,wind[0]*seconds,wind[1]*seconds,wind[2]*seconds)
     effect.setFloat3('tint',r,g,b)
     // What the climate gives is whole. The older worlds thicken it here.
     const thick=state.colours?1:.72+.31*state.cloud+.52*state.precipitation+clamp(6600/state.visibility_m)*.45
     effect.setFloat4('weather',height,density*thick,
       theme==='marsh'&&!state.colours?.73+.27*state.precipitation:state.precipitation,state.cloud)
   }
 }
 const disposeVeil=light?installAtmosphere(light,camera,volume,field,!!region.site && (theme==='badlands'||theme==='ice')):undefined
 let state:PlanetWeather
 return {
   // This camera already owns a compiled atmosphere and its optical
   // history. Replacing the shader before its successor links can omit
   // a whole frame of dust. Prepare only the new horizon, then exchange
   // its pixels and coordinates together between frames. Canceled work
   // never mutates the texture the flight is still sampling.
   *prepare(next:Region):Generator<void,(()=>void)|undefined>{
     if(dust || !!next.site!==!!region.site || next.site?.base!==region.site?.base)return
     const pixels=yield* poolField(next,field.sun.clone())
     return ()=>{
       floor.update(pixels)
       region=next
     }
   },
   update(active:boolean,weather:PlanetWeather,eye:Vector3,light:Vector3,east:number,altitude:number,south:number,tick?:Tick,power=0){
     state=weather
     if(weather.colours)[height,density,r,g,b]=weather.colours.valley
     // The weather can be ready many frames before the terminal.
     if(region.site) {
       if(!port && !deferred){
         port=scene.getTextureByName('Terminal • work lights and structural proximity')
         field.port=!!port
       }
       basin??=scene.getTransformNodeByName('Basin • '+theme)
     }
     tick??=observedAt(weather.wind_m_s,weather.seconds)
     if(tick)dust?.update(tick,power,weather.seconds)
     field.followsJets=!!(tick && jets)
     // The lighting pass already handles wind-driven dust and fallout.
     field.dust=!!(tick && dust?.active && (active || basin?.isEnabled()))
     // During service the table lifts the ship after the flight clock
     // stops. The port walls and the survey keep moving under the camera.
     const level=basin?.isEnabled()?-basin.position.y:altitude
     field.origin.set(eye.x+east,eye.y+level,eye.z+south)
     field.anchor.set(east,level,south)
     field.sun.copyFrom(light)
     field.time=weather.seconds
     field.amount=active?1-smooth(2500,7100,field.origin.y):0
     if(scene.activeCamera===camera)fields.set(scene,field)
     else if(fields.get(scene)===field)fields.delete(scene)
   },
   dispose(){
     if(fields.get(scene)===field)fields.delete(scene)
     disposeVeil?.()
     dust?.dispose()
     floor.dispose()
   }
 }
}
