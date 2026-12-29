import type { Effect } from '@babylonjs/core/Materials/effect'
import { Field } from '../../gpu/fields.ts'
import { horizonInputs, horizonKernel, horizonSize, middleOf } from './horizonField'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import type {Camera} from '@babylonjs/core/Cameras/camera'
import type {Region} from '../simulation/survey'
import type {Tick} from '../simulation/schema'
import type {Theme} from '../simulation/worlds'
import type {PlanetWeather} from './planet'
import {clamp} from '../simulation/frames'
import { pipelineOf } from '../light/pipeline'
import { installAtmosphere } from '../optics/atmosphere'
import { propulsionFor } from '../optics/propulsion'
import {observedAt} from '../transmission/observation.ts'
import {smooth} from './navigation'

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

function horizon(scene: Scene) {
  return new Field(scene, pipelineOf(scene)!.fields, horizonKernel, horizonSize)
}

// One region owns the density/illumination data. The camera owns the screen
// buffers so changing the survey does not allocate a second temporal history.
export type Medium = {
  amount: number
  followsJets: boolean
  origin: Vector3
  sun: Vector3
  bind(effect: Effect): void
}
const fields = new WeakMap<Scene, Medium>()
export const airFor = (scene: Scene) => fields.get(scene)

export function valleyAir(scene:Scene, camera:Camera, region:Region, theme:Theme, sun:Vector3, allocate=horizon){
 const volume=scene.getMaterialByName('Horizon')?.getActiveTextures().find(t=>t.name==='Drifting vapour')
 if(!volume)return
 const floor=allocate(scene)
 const survey=(next:Region, light:Vector3)=>{
   const direction=light.clone()
   floor.schedule(()=>horizonInputs(next,direction))
   region=next
 }
 survey(region,sun)
 const light=pipelineOf(scene)
 let [height,density,r,g,b]=phases[theme]
 let basin=region.site && scene.getTransformNodeByName('Basin • '+theme)
 const field:Medium={
   origin:new Vector3(),sun:sun.clone(),amount:0,followsJets:false,
   bind(effect){
     const engine=propulsionFor(scene)
     if(engine)engine.bind(effect)
     else effect.setFloat4('jetInfo',0,0,0,0)
     effect.setTexture('bottom',floor.texture)
     effect.setFloat2('surveyed',middleOf(region.east),middleOf(region.south))
     effect.setTexture('bank',volume)
     effect.setVector3('sun',field.sun)
     effect.setVector3('positionLocal',field.origin)
     effect.setFloat('seaLevel',region.sea)
     const wind=state.wind_m_s,seconds=state.seconds
     if(state.transport_m)effect.setFloat3('weatherDrift',...state.transport_m)
     else effect.setFloat3('weatherDrift',wind[0]*seconds,wind[1]*seconds,wind[2]*seconds)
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
   // Publish coordinates and enqueue their matching field together. A
   // replacement cancelled during planting never reaches the GPU.
   prepare(next:Region){
     if(!!next.site!==!!region.site || next.site?.base!==region.site?.base)return
     return ()=>survey(next,field.sun)
   },
   update(active:boolean,weather:PlanetWeather,eye:Vector3,light:Vector3,east:number,altitude:number,south:number,tick?:Tick){
     state=weather
     if(weather.colours)[height,density,r,g,b]=weather.colours.valley
     // The weather can be ready many frames before the terminal.
     if(region.site)basin??=scene.getTransformNodeByName('Basin • '+theme)
     // The surface handles wind-driven dust and the particles follow each
     // jet. Tell lift ventilation when it only needs the pressure pulse.
     field.followsJets=theme!=='ocean'&&!!(tick??observedAt(weather.wind_m_s,weather.seconds))
     // During service the table lifts the ship after the flight clock
     // stops. The port walls and the survey keep moving under the camera.
     const level=basin?.isEnabled()?-basin.position.y:altitude
     field.origin.set(eye.x+east,eye.y+level,eye.z+south)
     field.sun.copyFrom(light)
     field.amount=active?1-smooth(2500,7100,field.origin.y):0
     if(scene.activeCamera===camera)fields.set(scene,field)
     else if(fields.get(scene)===field)fields.delete(scene)
   },
   dispose(){
     if(fields.get(scene)===field)fields.delete(scene)
     disposeVeil?.()
     floor.dispose()
   }
 }
}
