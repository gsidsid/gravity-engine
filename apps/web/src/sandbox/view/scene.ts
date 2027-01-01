import {landingPending} from '../renderer/landing'
import {flightCadence} from '../renderer/cadence'
import {displayRatio,outputPreference} from '../renderer/presentation'
import {launchFence} from './launch'
import {advanceSubstances,substancesReady} from '../light/substance'
import {localTime} from './localTime'
import {nativeGlass} from '../presentation/glass'
import {propulsionFor} from '../optics/propulsion'
import {chartPresentation} from '../presentation'
import '../presentation/plot.css'
import {delivered} from '../optics/nozzles'
import type {Vibration} from '../transmission'
import {drawable} from './reveal'
import {flightSharpness,look,sharpen} from './detail'
import {access, dockTime, selectedStand} from '../berths/operations'
import type {WebGPUEngine} from '@babylonjs/core/Engines/webgpuEngine'
import { renderFlight } from '../../gpu/flight'
import { surfacesPending } from '../../gpu/surfaces'
import { cameraMotion } from '../../presentation/cameraMotion.ts'
import { device, gpu, startGPU } from '../../gpu/device'
import {climate} from '../light/climate'
import {Scene} from '@babylonjs/core/scene'
import {ArcRotateCamera} from '@babylonjs/core/Cameras/arcRotateCamera'
import {DirectionalLight} from '@babylonjs/core/Lights/directionalLight'
import {HemisphericLight} from '@babylonjs/core/Lights/hemisphericLight'
import {CreateLineSystem} from '@babylonjs/core/Meshes/Builders/linesBuilder'
import {Color3,Color4} from '@babylonjs/core/Maths/math.color'
import {TransformNode} from '@babylonjs/core/Meshes/transformNode'
import {Vector3,Quaternion,Matrix} from '@babylonjs/core/Maths/math.vector'
import '@babylonjs/core/Culling/ray'
import type {Wounds} from '../vessel'
import {kestrelAssembly,type Assembly} from '../avionics/assembly'
import {createStation,stationRange} from '../station'
import {readyForDraw,warm} from './rehearse'
import {advance,finish,wait,type Built,type Slices} from './slices'
import {createEffects} from '../particles'
import {createWreckage} from '../particles/wreckage'
import {airColumn} from '../particles/airflow'
import {lay,paved} from '../particles/ground'
import {landingRange,snowAt,soundingAt,type Sounding} from '../simulation/relief'
import {sceneVisibility} from './visibility'
import {Pipeline} from '../light/pipeline'
import {entryFlow,stillAir} from '../light/shroud'
import {adaptation,thicknessFor,thicknessOf} from '../light/haze'
import {fogOf,sightWithout,withoutDust} from '../light/dust'
import {guide} from '../simulation/guidance'
import {skinNames} from '../simulation/airframe'
import {deckReference} from '../cockpit/navigation'
import {headLook,locateControls,turnEye} from '../cockpit/glance'
import {fullPlate} from '../cockpit/regions'
import type {Override} from '../flightdeck/selectors'
import {leaveSeat,rehearsalCoverage} from '../cockpit/travel'
import {instrument} from './navball'
import {offsetOn,sameChart} from '../simulation/stations'
import {flightSun,sunOver} from '../simulation/sun'
import {worldFor,type WorldKey} from '../simulation/worlds'
import {createSurface,surfaceLens} from './surface'
import {createHandover,localDaylight,trackingClarity} from './handover'
import {createTerrain} from '../terrain'
import {createCapsule} from '../capsule'
import {createPlanet} from './planet'
import {atRest,ringSun} from '../aloft/ringed'
import {createRadiance} from './radiance'
import {calm} from './reader'
import {bindNavigation,flightDrag,navigation,smooth,updateFlightCamera,type Band,type Camera} from './navigation'
import {pilotDepth} from './pilotDepth'
import {trackside} from './trackside'
import {dolly,frameAbove,mapLens,mapTilt,planetLens,type Lens} from './dolly'
import {orbitArc} from './orbitalZoom'
import {cityCamera} from './cityCamera'
import {trajectory,type Cue} from './trajectory'
import {dialVisible,hudVisible,retainedPaint} from './panel-paint'
import {orbitalPlot} from './orbit'
import {coastFor} from '../orbital/ascent'
import type {SurfaceMark} from '../avionics/waypoint'
import {reference} from '../simulation/neighborhood'
import {downed} from '../simulation/burn'
import {wreckView} from '../simulation/debris'
import type {Plot} from '../maneuver/chart'
import {localPlot} from './radar'
import {equipment} from './hardware'
import {prevailing} from '../simulation/weather'
import {engines} from '../avionics/vehicle.ts'
import {body,clamp,local,mag,rendezvous,scale,spin,sub,surfaceVelocity,unit,zero} from '../simulation/frames'
import {RADIUS,massWithoutFuel,type Triple,type Tick,type Forecast,type Pod,type View} from '../simulation/schema'

const plainAir=new Color3()
/** Among rings, up is out of their plane and not away from the planet. */
const outOfRings=Quaternion.RotationAxis(new Vector3(1,0,0),-Math.PI/2)

export type {Camera} from './navigation'
export type Controls={alerts?:import('../avionics/alerts').Warnings,override?:Override,worldPanel?:boolean,surfacePin?:SurfaceMark,placePin?:(pin:SurfaceMark)=>void,pathPlot?:Plot,hull?:Tick['setup']['hull'],view:View,local?:boolean,camera:Camera,pod:Pod,power:number,throttle?:number,assist?:boolean,steering?:boolean,align?:boolean,forecast?:Forecast,cue?:Cue,running:boolean,shield:number}
export type EntryFrame={altitude:number,time:number,angle:number,pitch:number,heat:number,skin:number,shield:number,failed:boolean}
const V=Vector3,tau=2*Math.PI
const from=(a:Triple)=>new V(...a)
const axes=Matrix.Identity()

// Rotating the camera basis about the line of sight preserves its spherical
// position, screen-space picking and the shader's true horizon.
class Observer extends ArcRotateCamera {
 bank=0
 seat?:{eye:Vector3,nose:Vector3,roof:Vector3}
 protected override _computeViewMatrix(position:Vector3,target:Vector3,up:Vector3){
   if(this.seat){position.copyFrom(this.seat.eye);super._computeViewMatrix(position,position.add(this.seat.nose),this.seat.roof);return}
   if(!this.bank){super._computeViewMatrix(position,target,up);return}
   const forward=target.subtract(position).normalize()
   const side=V.Cross(forward,up).normalize(),roof=V.Cross(side,forward)
   super._computeViewMatrix(position,target,roof.scale(Math.cos(this.bank)).add(side.scale(Math.sin(this.bank))))
 }
}
function grid(scene:Scene){
 const lines:Vector3[][]=[]
 for(let i=-21;i<=21;i++){
   const c=i*2
   lines.push([new V(-42,-6,c),new V(42,-6,c)],[new V(c,-6,-42),new V(c,-6,42)])
 }
 for(const r of [13,13.4,17]){
   lines.push(Array.from({length:161},(_,i)=>new V(r*Math.sin(i*tau/160),-5.99,r*Math.cos(i*tau/160))))
 }
 const mesh=CreateLineSystem('service-deck',{lines},scene)
 mesh.color=new Color3(.106,.202,.25);mesh.alpha=.2;mesh.isPickable=false
 return mesh
}
const ease=(a:number,b:number,x:number)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
export async function flightEngine(canvas: HTMLCanvasElement) {
 return startGPU(canvas,{flight:true})
}

export function display(engine:WebGPUEngine,canvas:HTMLCanvasElement,fault:(s:string)=>void,tickFrame:(elapsed:number)=>void,onPick:()=>void,planAt:(seconds:number)=>void,onBand?:(band:Band)=>void,assembly:Assembly=kestrelAssembly,presentDial?:()=>void){
 const {ship, cockpit:deck}=assembly
 const {frame:createCockpit,scope:createManeuverScreen,computers:createShipComputers,regions:pilotRegions}=deck
 // Pictures are unpacked on another thread. The map of the planet held the page
 // for over a second otherwise.
 engine._features.forceBitmapOverHTMLImageElement=true
 // Only the initial opaque launch panel covers this work. Never enter
 // preparation on a change of altitude, focus, lens or surface chart.
 canvas.dataset.launch='preparing'
 let preferRate=outputPreference.preferRate
 const resetCadence=()=>{
   canvas.dataset.outputMode=preferRate?'rate':'detail'
   flightCadence.reset('RaySynapse · '+engine.getInfo().renderer)
 }
 resetCadence()
 document.addEventListener('visibilitychange',flightCadence.interrupt)
 const scene=new Scene(engine)
 const launch=launchFence(device(engine).queue,done=>engine.onEndFrameObservable.addOnce(done),
   previousMs=>advanceSubstances(scene,previousMs))
 scene.useRightHandedSystem=true
 scene.clearColor=new Color4(.002,.006,.014,1)
 const camera=new Observer('observer',2.3,1.26,42,V.Zero(),scene)
 camera.minZ=.16;camera.maxZ=52000
 camera.fov=.69
 camera.panningSensibility=0
 camera.attachControl(canvas,true)
 camera.inputs.removeByType('ArcRotateCameraKeyboardMoveInput')
 camera.inputs.removeByType('ArcRotateCameraMouseWheelInput')
 const still=calm(),motion=cameraMotion(camera)
 const host=canvas.parentElement!
 const positionControls=locateControls(host)
 let head=headLook()
 let route=navigation(),arc=orbitArc()
 const roadside=trackside(scene,camera,canvas)
 const ribbon=trajectory(document.querySelector<HTMLCanvasElement>('#wake')??document.createElement('canvas'))
 const sun=new DirectionalLight('Sun',new V(-.63,-.54,.62),scene)
 const rim=new DirectionalLight('Earthshine',new V(.69,-.14,-.65),scene)
 const fill=new HemisphericLight('Cabin',new V(.15,.9,.4),scene)
 fill.diffuse=new Color3(.71,.82,1);fill.groundColor=new Color3(.21,.33,.5)
 const planet=createPlanet(scene,fault)
 const handover=createHandover()
 let groundReady=false,mapped=false
 // Materials ask for the pipeline while they are created. It needs the
 // ship's pose, which this empty node carries until the ship exists.
 const bay=new TransformNode('bay',scene)
 const lumen=new Pipeline(scene,bay)
 canvas.dataset.lighting='hybrid'
 // The display and every surface worker use one projected-size rule.
 sharpen(flightSharpness)
 if(import.meta.env.DEV)Object.assign(window,{__scene:scene,__light:lumen})
 if(import.meta.env.MODE==='flight-proof')Object.assign(window,{__scene:scene,__light:lumen})
 const vessel=ship.vessel(scene),port=createStation(scene),floor=grid(scene)
 const thrusters=ship.thrusters(scene,vessel.root),heat=ship.heat(scene,vessel.root)
 // Dust, spray, smoke and sparks, and the air that moves all loose things.
 const effects=createEffects(scene,vessel.root)
 const wreckage=createWreckage(effects,vessel.root)
 let sounding:Sounding|undefined
 const gear=ship.undercarriage(scene,vessel.root,ship.wheels)
 const surfaces=createSurface(scene,camera,fault)
 lumen.frame.ship=vessel.root
 const releaseVisibility=sceneVisibility(scene,camera,lumen.frame)
 const radiance=createRadiance(scene,port.root)
 const sunlight=V.Zero()
 let terrain:ReturnType<typeof createTerrain>|undefined,capsule:ReturnType<typeof createCapsule>|undefined
 let cockpit:Built<typeof createCockpit>|undefined
 let computers:ReturnType<typeof createShipComputers>|undefined
 let fitting:ReturnType<typeof createCockpit>|undefined,rehearsal:Slices<void>|undefined,rehearsed=false,beheld=false,screens=0
 const globeCanvas=document.createElement('canvas')
 const deckGlobe=instrument(globeCanvas,true)
 const plate=retainedPaint(globeCanvas)
 for(const [name,region] of Object.entries(pilotRegions)){
   for(const [key,value] of Object.entries(region))host.style.setProperty(`--${name}-${key}`,value*100+'%')
 }
 const warnings=equipment()
 let screen:ReturnType<typeof createManeuverScreen>|undefined,painted=-Infinity,projected=host.hasAttribute('data-projected')
 const chart=document.querySelector<HTMLCanvasElement>('#radar')??document.createElement('canvas')
 const presentation=chartPresentation(host,chart)
 const faces=nativeGlass(scene,camera)
 let covered=false
 const radar=localPlot(chart,deck.plate,deck.palette,ship.scan)
 const plot=orbitalPlot(document.querySelector('#plot')!,document.getElementById('node')!,(a,b)=>{
    const follow=a===undefined||b===undefined
    globe=follow?mapLens(exterior.alpha):planetLens(a,b)
    aimed=true
    arc.reset()
    enter(globe)
    if(!follow)route.go(4)
 })
 const pin=document.getElementById('bearing')!,drift=document.getElementById('slip')!
 /** Gets the flight deck ready while the ship is seen from outside, a piece in
  * each frame. Otherwise the picture stands still when the pilot sits down. */
 function* fitOut():Slices<void>{
   cockpit??=yield* fitting??=createCockpit(scene,camera)
   // Its shaders start a few at a time.
   while(!warm(cockpit.root.getChildMeshes()))yield wait
   beheld=true
   // From here on it is drawn with nothing revealed. That asks the graphics card
   // for all that is new, and shows no pixel.
   for(;screens<3;screens++)do yield wait
   while(!cockpit.root.getChildMeshes().every(readyForDraw))
 }
 let sample:Tick|undefined,storedPath:Tick['craft']['path_m']=[],entry:EntryFrame|undefined
 const nightWatch=new URLSearchParams(location.search).get('watch')==='night'
 let vibration:Vibration|undefined
 let flown=0,restoreDamage=true
 let ctrl:Controls={view:'flight',camera:'track',pod:'freight',power:0,running:true,shield:0}
 let form:Controls['hull']
 let loaded='',previousView='',elapsed=0,previous=performance.now(),ready=false,failed=false
 let oldMap=false,forceFocus=true,priorBand:Band='ship'
 let exterior:Lens={alpha:2.28,beta:1.08,radius:60,roll:-.88,fov:.72}
 let globe=mapLens(),mapInput=false,aimed=false
 const clearStreets=cityCamera()
 const surfaceView=()=>sample&&Object.hasOwn(surfaceLens,sample.setup.mission)?sample.setup.mission as keyof typeof surfaceLens:'track'
 const mode=()=>ctrl.view==='entry'||ctrl.view==='hangar'?ctrl.view:
   ctrl.camera!=='track'&&ctrl.camera!=='pilot'?ctrl.camera:
   sample?.setup.mission==='landing'?'land':sample?.setup.mission==='entry'?'reentry':surfaceView()
 /** Towards the sun. A place has the sun of its latitude and season. In a
  * development build `window.__sun` sets another. */
 const daylight=(horizon:ReturnType<typeof local>,world:WorldKey|undefined,light:number,time=0)=>{
   const test=import.meta.env.DEV&&(window as unknown as {__sun?:Triple}).__sun
   if(test)return from(test).normalize()
   if(world&&!world.globe)return from(sunOver(world,time)).normalize()
   if(sample?.setup.mission==='rings')return from(horizon.project(ringSun)).normalize()
   const globe=sample?.setup.globe&&ctrl.view!=='entry'&&ctrl.view!=='hangar'
   const sun=globe?from(flightSun(sample!.setup,sample!.craft.state.position_m,time)):new V(.55,.68,-.48)
   if(globe&&sample!.setup.noon!==undefined)return sun
   return V.Lerp(from(horizon.project([-.17844,.63086,.7551])),sun,light).normalize()
 }
 const enter=(lens:Lens)=>{
    motion.reset()
    camera.alpha=lens.alpha;camera.beta=lens.beta
    camera.radius=lens.radius
 }
 function focus(){
   head.clear()
   const view=mode()
   const destination=sample&&ctrl.view==='flight'&&(ctrl.camera==='track'||ctrl.camera==='pilot')&&selectedStand(sample.setup)
   // Every placed ship has the same chase framing. Preserve the overhead
   // view for inspecting a stand and the lab's independent camera.
   const placed=sample?.setup.start&&ctrl.view==='flight'&&(ctrl.camera==='track'||ctrl.camera==='pilot')
   const lens=placed&&!destination?[(sample!.setup.heading??90)*Math.PI/180+Math.PI/2,1.34,52,.75,0]:destination?(destination.capital?[1.86,.254,162,1.014,0]:destination.type==='bay'?[1.201,.219,83,.9,0]:[1.884,.377,91,.881,0]):{
    ...surfaceLens,
    track:[2.28,1.08,60,.72,-.88],
    chase:[Math.PI,1.34,50,.73,0],
    station:[2.02,1.278,428,.69,-.52],
    hangar:[1.15,1.23,53,.69,0],
    land:[1.94,.195,71,.69,0],
    range:[5.77,1.755,77,.69,0],
    entry:[2.03,1.34,6.4,.69,0],
    reentry:[1.19,1.375,52,.69,.31]
   }[view]
   const [alpha,beta,radius,fov,roll]=lens
   exterior={alpha,beta,radius,roll,fov}
   if(forceFocus){globe=mapLens(alpha);aimed=false;arc.reset()}
   mapInput=route.band==='orbit'&&view!=='hangar'&&view!=='entry'
   enter(mapInput?globe:exterior)
   camera.bank=roll
   camera.fov=fov
   camera.lowerRadiusLimit=view==='entry'?2.3:20
   camera.upperRadiusLimit=view==='entry'?60:view==='hangar'?147:1e9
   camera.targetScreenOffset.set(0,0)
   previousView=view;forceFocus=false
 }
 const unbind=bindNavigation(host,pixels=>{
    if(host.classList.contains('overlay'))return false
    if(ctrl.view==='hangar'||ctrl.view==='entry'){
      const pull=clamp(pixels,-400,400)*camera.radius*.000136
      camera.movement.zoomAccumulatedPixels-=pull
    }else route.scroll(pixels)
    return true
 })
 let clock=localTime()
 const render=()=>{
  if(ctrl.worldPanel||document.hidden){flightCadence.interrupt();return}
  const now=performance.now(),dt=Math.min(.125,(now-previous)/1000)
  previous=now
  tickFrame(dt)
  if(!sample)return
  if(!port.prepare(sample.range,sample.relativeSpeed))return
  const atStation=sample.range<stationRange
  const {craft,air}=sample,{view,camera:cam,pod,running}=ctrl
  const hangar=view==='hangar',lab=view==='entry',inFlight=!hangar&&!lab
  const {level,band}=route.step(inFlight?dt:0,still.matches,mapped||!groundReady)
  const map=band==='orbit'&&inFlight,flight=inFlight&&!map
  const gas=flight?delivered(sample,ctrl.power):undefined,power=gas?.main??0
  const w=canvas.clientWidth,h=Math.max(1,canvas.clientHeight)
  if(preferRate!==outputPreference.preferRate){
    preferRate=outputPreference.preferRate
    resetCadence()
    lumen.cut()
  }
  const scaling=1/displayRatio(w,h,devicePixelRatio,preferRate)
  const outputHeight=Math.floor(h/scaling)
  if(inFlight&&priorBand!==band){
     priorBand=band
     onBand?.(band)
  }
  if(mode()!==previousView||forceFocus)focus()
  // The lens, terrain requests and draw must agree on this frame's pose.
  camera.upperBetaLimit=mapInput&&!globe.planet?mapTilt(craft.altitude_m):Math.PI-.025
  let turn:Quaternion|undefined
  if(flight&&level<=1.38){
    const delta=camera.movement.rotationAccumulatedPixels
    const gain=camera.angularSensibilityY/Math.max(320,h)
    turn=head.step(level,-delta.x*gain,-delta.y*gain,dt,still.matches)
    delta.setAll(0)
    motion.reset()
  }else head.clear()
  motion.step(still.matches)
  const earlyCamera=ready&&updateFlightCamera(camera)
  if(ctrl.hull!==form){form=ctrl.hull;vessel.reshape(form)}
  if(loaded!==pod){vessel.fit(pod);loaded=pod}
  const t=craft.state.time_s,skin=air?.thermal.skin_k??295
  // The flight ends at touchdown, but wind, snow, sea and traffic go on.
  const exposed=inFlight&&ready
  const animated=clock.read(t,dt,!!air?.landed||downed(sample)||!!sample.after?.wreck,exposed)
  if(running||hangar&&!still.matches)elapsed+=dt
  const site=sample.setup.mission==='landing'
  const surface=surfaces.set(sample),world=surface?.world
  const altitude=lab?entry?.altitude??115000:craft.altitude_m
  const clearance=altitude-(air?.ground_m??0)
  const mixed=clamp((200000-altitude)/80000)
  const stationView=inFlight&&cam==='station'&&atStation
  const horizon=local(craft.state.position_m),axis=body(sample.pose)
  const pose=Quaternion.RotationQuaternionFromAxis(from(horizon.project(axis.nose)),from(horizon.project(axis.roof)),from(horizon.project(axis.right)))
  const target=rendezvous(sample)
  const offset=from(horizon.project(target.r))
  if(inFlight){
     // Retain both orbits of the mouse. The reference frame changes only
     // for the drag input, never for the pose interpolated below.
     const active=mapInput?globe:exterior
     if(level>1.38){
       active.alpha=camera.alpha
       active.beta=clamp(camera.beta,.025,Math.PI-.025)
     }
     // Pick the target before interpolation begins. Waiting for the
     // input band to change re-aimed a lens already most of the way there.
     if(level<=3&&!mapInput)aimed=false
     if(!aimed&&route.wantsMap){
       globe=mapLens(exterior.alpha)
       aimed=true
       if(mapInput)enter(globe)
     }
     // Carry an azimuth drag across either side of the join. Keep the
     // independent inertial angles only for explicit globe presets.
     if(!globe.planet){
       if(mapInput&&cam!=='chase')exterior.alpha=globe.alpha
       else if(!mapInput)globe.alpha=exterior.alpha
     }
     if(mapInput!==map){
       mapInput=map
       enter(map?globe:exterior)
     }
     if(cam==='chase'){
       const back=from(horizon.project(axis.nose)).negate().add(from(horizon.project(axis.roof)).scale(.245)).normalize()
       exterior.alpha=Math.atan2(back.z,back.x)
       exterior.beta=Math.acos(clamp(back.y,-.999,.999))
     }
  }
  // The fitted vehicle is already at the centre of its swept contact
  // shape. Only the legacy point-craft recordings lack that support.
  const foot=sample.systems?0:site?13:world?Math.min(13,2.25+Math.abs(horizon.project(axis.nose)[1])*10.75+Math.abs(horizon.project(axis.right)[1])*6.5):0
  // Inside a shaft, keep the inspection orbit inside the walls. Preserve
  // the player's chosen orbit for the instant they clear the roof.
  const lane=flight&&world?.port?access(sample,dockTime(sample)):undefined
  let track=exterior
  if(lane?.bay.capital&&lane.open>.98){
    const dock=lane.bay.capital
    const clear=Math.min(dock.u-Math.abs(lane.dx),dock.v-Math.abs(lane.dz))
    if(clear>0&&altitude-180<dock.roof+127){
      const through=1-smooth(dock.roof,dock.roof+127,altitude-180)
      track={...exterior,radius:exterior.radius+through*(Math.min(exterior.radius,Math.max(34,clear-20))-exterior.radius)}
    }
  }else if(lane&&!lane.bay.capital&&((lane.open>.98&&altitude<395)||lane.inside)){
    const dx=Math.abs(lane.dx),dz=Math.abs(lane.dz)
    const clearance=clamp((395-altitude)/116)
    const r=clamp(51-Math.max(dx,dz),9,51)
    track={...exterior,radius:exterior.radius+clearance*(Math.min(r,exterior.radius)-exterior.radius)}
  }
  const approach=flight&&cam==='track'&&selectedStand(sample.setup)
  if(approach&&!still.matches){
    // Look into the receiving opening until the craft passes the coping.
    // Slide around to reveal the gallery and lift without losing user drag.
    const depth=1-smooth(3,approach.capital?673:approach.type==='bay'?101:111,clearance)
    track={...track,beta:clamp(track.beta+depth*(approach.capital?.997:approach.type==='bay'?.91:.67),.056,2.36)}
  }
  // Use the currently visible triangles for the chase camera. The radar
  // map remains the fallback while a world or contact tile loads.
  const rot=spin*t
  const legacy=site?horizon.project(sub([RADIUS*Math.cos(rot),RADIUS*Math.sin(rot),0],craft.state.position_m)):undefined
  // The drawn ground can be on another chart than the flight for a while.
  const survey=legacy?landingRange():surface?.sounding
  const seat=surface?.sounding&&!sameChart(surface.sounding.place,sample.setup.place)?offsetOn(surface.sounding.place,craft.state):air?.environment?.offset_m
  const [chartE,chartS]=legacy?[-legacy[0],-legacy[2]]:seat??[NaN,NaN]
  const drawn=surface?.displayedHeight
  const landBehind=survey&&Number.isFinite(chartE+chartS)&&!stationView&&!lane?.inside
      ?(x:number,z:number)=>{
        const e=chartE+x,n=chartS+z
        const h=drawn?.(e,n)??soundingAt(survey,e,n)
        return (Number.isFinite(h)?Math.max(h,survey.sea??-Infinity):survey.sea??NaN)-altitude-foot
       }
      : undefined
  const amongRings=sample.setup.mission==='rings'
  const urban=flight&&landBehind&&survey?.port&&survey.site&&level>1.2&&level<3.18&&altitude<4500
    ?clearStreets(survey.site,chartE,chartS,altitude+foot):undefined
  // Low over the ring, so that the planet stands over it.
  if(amongRings)track={...track,beta:Math.min(track.beta+.31,3)}
  const levelHorizon=!!sample.systems?.active&&sample.systems.switches.level&&!ctrl.steering
  const aimLens=(at:number,live=false)=>dolly(at,track,globe,horizon,pose,altitude,clearance+foot,
    stationView?offset:V.Zero(),w/h,levelHorizon,landBehind,amongRings?outOfRings:undefined,live?arc:undefined,urban)
  const lens=aimLens(level,true)
  const grip=inFlight?flightDrag(level,h,camera.movement.speed,
    map&&globe.planet?lens.height/RADIUS:undefined):610
  camera.angularSensibilityX=camera.angularSensibilityY=grip
  // Fixed viewpoints for picture tests, in metres from the ship.
  const fixed=import.meta.env.DEV?(window as {__lens?:{eye:Triple,at:Triple,fov?:number,/** The sky and the planet follow the eye, too. */aloft?:boolean}}).__lens:undefined
  if(fixed){
    const eye=from(fixed.eye),nose=from(fixed.at).subtract(eye).normalize()
    const right=V.Cross(nose,V.Up()).normalize()
    if(fixed.aloft){
      lens.center.subtractInPlace(eye.subtract(lens.view.eye).scale(1/RADIUS))
      lens.height=(lens.center.length()-1)*RADIUS
    }
    lens.view={nose,roof:V.Cross(right,nose),eye};lens.fov=fixed.fov??.8
  }
  const following=roadside.apply(lens,exterior,surface?.fleet,seat,
     altitude+foot,animated,dt,level,flight&&cam==='track'&&!ctrl.local&&!ctrl.power&&!ctrl.steering)
  // Prepare and retire ground on opposite sides of the overlap. At the
  // old 7.5 km boundary a single frame replaced the entire visible world.
  const land=handover({height:altitude,range:lens.range,standing:inFlight&&(site||groundReady),mapped,seconds:dt,preparing:canvas.dataset.launch==='preparing'})
  const seated=flight&&lens.seat>0,low=flight&&land.ground
  const factor=inFlight?lens.factor:1
  const near=inFlight&&lens.range<6900
  if(inFlight){
   const opticalRange=lens.range.toFixed(1)
   if(host.dataset.zoom!==opticalRange)host.dataset.zoom=opticalRange
   const label=level.toFixed(4)
   if(host.dataset.navigation!==label){
     host.dataset.navigation=label
     host.dataset.band=band
     host.style.setProperty('--seat',String(lens.seat))
     host.style.setProperty('--panel',String(lens.panel))
     host.style.setProperty('--far',String(lens.wide))
     host.style.setProperty('--orbit',String(lens.orbit))
   }
   camera.fov=lens.fov
   const inCapital=lane?.bay.capital&&lane.distance<2200
   camera.minZ=fixed?.15:seated?pilotDepth(lens.seat,lens.panel):Math.max(.12,Math.min(60,lens.range*(inCapital?.025:world?.port?.009:.001)))
   // Focal height correction is also a function of travel, never a mode switch.
   const targetY=following?0:approach?.048+.066*smooth(28,116,clearance):site&&cam==='track'?.155:world&&cam==='track'?.048:mode()==='track'?0:.045
   const shift=targetY*smooth(1.62,2,level)*(1-smooth(2,2.86,level))
   if(turn&&!fixed)lens.view=turnEye(lens.view,turn)
   camera.seat=frameAbove(lens.view,camera.fov,fixed?0:shift)
   camera.targetScreenOffset.set(0,0)
  }else{
   camera.seat=undefined
   const measure=2*camera.radius*Math.tan(camera.fov/2)/h
   camera.targetScreenOffset.set((hangar?-Math.min(w*.095,115):0)*measure,lab?.07*h*measure:0)
   camera.minZ=.1
  }
  look(camera.fov,outputHeight)
  vessel.root.position.setAll(0)
  vessel.root.rotationQuaternion=hangar?Quaternion.Identity():pose
  vessel.root.setEnabled(hangar||near&&lens.reveal>0)
  vessel.reveal(hangar?1:lens.reveal)
  const gearStroke=hangar?0:sample.systems?.gear??0
  gear.update(elapsed,{
    gear:gearStroke, distance:hangar?camera.radius:lens.range,
    lift:gas?.lift??0,
    lights:flight&&!!sample.systems?.switches.lights,
    vanes:sample.actuators?.vanes,
    balance:gas?.balance,
    rollout:flight?air?.rollout:undefined,rolloutTime_s:t,
    ground:flight&&air?clearance+foot:Infinity,
  })
  port.root.position.copyFrom(offset).scaleInPlace(factor)
  port.root.scaling.setAll(factor)
  port.root.rotation.set(.18,-.38,.21)
  port.root.setEnabled(flight&&atStation&&lens.range<300000)
  if(seated){
    cockpit??=finish(fitting??=createCockpit(scene,camera))
    rehearsed=true
    const k=still.matches?0:lens.seat*(1-lens.panel)
    const r=vibration?.rotation??zero, a=vibration?.position??zero
    cockpit.root.position.set(a[0]*k,a[1]*k,.11*lens.panel+a[2]*k)
    leaveSeat(cockpit.root.position,lens.seat)
    const rotation=Quaternion.RotationYawPitchRoll(r[1]*k,lens.angle+r[0]*k,r[2]*k)
    if(turn&&!fixed){
      const inverse=turn.conjugate()
      cockpit.root.position.applyRotationQuaternionInPlace(inverse)
      cockpit.root.rotationQuaternion=inverse.multiply(rotation)
    }else cockpit.root.rotationQuaternion=rotation
  }
  positionControls(w,h,level,camera.fov,lens.angle,seated?lens.seat:0,lens.panel,turn)
  const rehearsing=beheld&&!rehearsed&&flight
  cockpit?.root.setEnabled(seated||rehearsing)
  floor.setEnabled(hangar)

  const env=air?.environment,column=airColumn(altitude,sample.skin?.flow),[toEast,toSouth]=seat??[0,0]
  // Publish this pose before updating any material, including the shield.
  // Use the same visible gas in the cockpit as in the exterior volume.
  const wind=flight&&air?env?.relative_air_m_s??surfaceVelocity(craft.state):zero
  const stream=flight&&air?entryFlow(t,wind,axis,air.heat_w,air.dynamic_pressure_pa,
    env?.temperature_k??sample.skin?.flow.temperature_k??288):stillAir()
  {
    const frame=lumen.frame,h=flight?sample.hardware:undefined
    const damp=Math.min(1,.25*(env?.cloud??0)+2*(env?.precipitation??0))
    frame.skin=h?[h.nose.temp_k,h.cabin.temp_k,h.pod.temp_k,h.drive.temp_k]:[290,290,290,290]
    frame.flow=stream
    stream.vapour=damp*ease(.8,.97,stream.mach)*(1-ease(1.04,1.2,stream.mach))
    const test=import.meta.env.DEV?(window as {__air?:Partial<typeof stream>&{skin?:typeof frame.skin,ice?:number}}).__air:undefined
    if(test){Object.assign(stream,{heat:test.shock??stream.heat},test);if(test.skin)frame.skin=test.skin}
    const cold=env?.temperature_k??290
    frame.ice=test?.ice??(flight&&!!env?.011*ease(272,258,cold)*damp*Math.min(1,.35+mag(wind)/140)*(1-ease(275,320,frame.skin[0])):0)
  }
  const relief=site?landingRange():sounding,theme=site?'range':world?.theme??'range'
  const [gx,,gz]=site?horizon.project(sub([RADIUS*Math.cos(spin*t),RADIUS*Math.sin(spin*t),0],craft.state.position_m)):[-toEast,0,-toSouth]
  // The wind of a picture test moves the air as well, not only the flakes.
  const breeze=import.meta.env.DEV?(window as {__weather?:{wind?:Triple}}).__weather?.wind:undefined
  const down=downed(sample),lostShip=!down&&!air?.landed&&!!(air?.failed||sample.hardware?.failed)
  const around={
    mainOutlets:gas?.outlets?.main,
    debris:sample.debris?{rows:sample.debris,reference:craft.state.position_m,horizon,
      visible:factor===1,time_s:animated,engines:engines(sample.setup)}:undefined,
    origin_m:[-gx,altitude+foot,-gz] as Triple,wind_m_s:breeze??env?.wind_m_s??zero,density_kg_m3:column.density_kg_m3,
    velocity_m_s:horizon.project(surfaceVelocity(craft.state)),gravity_m_s2:9.81,
    heightAt:(e:number,s:number)=>{const h=relief?soundingAt(relief,e,s):NaN;return relief?.sea===undefined?h:h>relief.sea?h:relief.sea},
    // The clock of the flight stands still once it is over. What broke off goes on.
    omega_rad_s:sample.pose.omega_rad_s,
    restored:restoreDamage||Math.abs(t-flown)>5,ended:down,adrift:!down&&(lostShip||!env),step_s:down||lostShip?(exposed?dt:0):clamp(t-flown,0,.25),blow_m_s:env?.speed_m_s??air?.airspeed_m_s??0,
    flex:.08*clamp((sample.air?.airframe?.lift_n??0)/560000)*Math.sign(sample.air?.airframe?.angle_rad[0]??0),
  }
  flown=t
  {
    const deep=lumen.frame.weather.snowDepth,wet=lumen.frame.weather.wet,{bare,tone}=lumen.frame.dust
    const engineSet=engines(sample.setup)
    const mass=massWithoutFuel(sample.setup,sample.hardware,air)+craft.state.fuel_kg
    const soil=bare===undefined?undefined:{bare,tone}
    effects.feed({
      time_s:animated,ended:!!air?.landed||down,origin_m:around.origin_m,
      wind_m_s:around.wind_m_s,steady_m_s:breeze??env?.steady_m_s,gust_m_s:breeze?0:env?.turbulence_m_s,
      ...column,temperature_k:env?.temperature_k??288,delivery:gas,engines:engineSet,
      velocity_m_s:around.velocity_m_s,
      throttle:flight?power:0,thrust_n:power*engineSet.mainN,weight_n:mass*around.gravity_m_s2,
      lift:gas?.lift?{thrust_n:gas.lift*engineSet.liftN,speed_m_s:engineSet.liftExhaust,vanes:gas.vanes,balance:gas.balance}:undefined,
      failed:flight&&!!air?.failed,near:low&&!stationView&&!!relief&&clearance<400,
      heightAt:around.heightAt,heatAt:site||!low||stationView||!relief?undefined:surface?.heatAt,
      groundAt:(e,s)=>{
        const ground=lay(theme,{deck:site?Math.hypot(e,s)<44:!!relief?.port&&paved(e,s,world?.theme),deep,wet,soil,
          sea:(relief?.sea!==undefined&&!(soundingAt(relief,e,s)>relief.sea+.05))||!!surface?.poolAt(e,s)})
        // Scour each footprint separately so the bare centre can have a snowy rim.
        return deep>.02&&!ground.wet?{...ground,dust:ground.dust*(1-lumen.bared(e,s))}:ground
      },
    })
  }
  const wounds=!flight?undefined:(import.meta.env.DEV?(window as {__wounds?:Wounds}).__wounds:undefined)??sample
  thrusters.update(elapsed,gas&&running?gas.jets.map(v=>Math.abs(v)<.0001?0:v) as Triple:zero)
  if(flight)propulsionFor(scene)?.observe(sample,power)
  heat.update(t,flight?stream.shock:0,flight?skin:295,(hangar?ctrl.shield:air?.thermal.coating_kg??sample.setup.shield??0)/500,
    flight&&!!air?.failed,from(stream.ahead),flight?lens.seat:0,false)
  if(lab){
   capsule??=createCapsule(scene)
   capsule.root.rotation.z=entry?.pitch??-.09
   capsule.update(entry?.time??0,entry?.heat??0,entry?.skin??290,entry?.shield??1,!!entry?.failed)
  }
  capsule?.root.setEnabled(lab)
  if(site&&low&&!stationView){
    terrain??=createTerrain(scene)
    terrain.root.position.set(-chartE,-altitude-foot,-chartS)
    terrain.update(t,Math.max(0,altitude-(air?.ground_m??0)))
  }
  terrain?.root.setEnabled(site&&low&&!stationView)
  camera.getViewMatrix(true)
  const eye=V.TransformCoordinates(V.Zero(),camera.getWorldMatrix())
  const center=inFlight?lens.center:new V(0,-1-altitude/RADIUS,0).subtract(eye.scale(1/RADIUS))
  const phi=lab?entry?.angle??0:Math.atan2(craft.state.position_m[1],craft.state.position_m[0])
  const time=lab?entry?.time??0:animated
  const light=hangar?0:lab?1:mixed*mixed*(3-2*mixed)
  const night=nightWatch&&sample.setup.noon===undefined&&world?.port&&inFlight&&!lab&&!hangar
  const sunDir=night?new V(.591,-.273,-.779).normalize():daylight(horizon,lab||hangar?undefined:world,light,craft.state.time_s)
  sun.direction.copyFrom(hangar?new V(-.4,-.74,.5):sunDir.negate())
  sun.diffuse.set(1,.856,.664);sun.intensity=hangar?1.8:2.65-.84*light
  rim.diffuse.set(.46,.76,.94);rim.intensity=hangar?.54:.19+.23*light
  fill.intensity=hangar?.47:.17+.39*clamp((22000-altitude)/15000)
  // Atmospheric twilight and orbital eclipse both depend on whether
  // the sun clears the local limb. Fade the fill through dusk.
  const limb=Math.sqrt(Math.max(0,1-(RADIUS/(RADIUS+Math.max(0,altitude)))**2))
  const dark=night?1:inFlight&&sample.setup.noon!==undefined?1-smooth(-.16,.035,sunDir.y+limb):0
  if(dark){
    sun.intensity+=(.042-sun.intensity)*dark
    rim.intensity+=(.105-rim.intensity)*dark
    fill.intensity+=(.131-fill.intensity)*dark
  }
  vessel.update(elapsed,flight&&!down&&!lostShip?power:0,flight?sample.air?.airframe?.flaps_rad:undefined,wounds,dt,undefined,
    flight?around:undefined,flight&&exposed?wreckage.shed:undefined)
  if(flight){
    // Resolve impacts only after the joints have moved to their new carriers.
    wreckage.update(around.step_s,wounds?.hardware?.marks,around.blow_m_s,vessel.carrier,{
      restored:around.restored||!exposed,ended:down||lostShip,
      velocity_m_s:around.velocity_m_s,density_kg_m3:around.density_kg_m3,
    })
  }
  restoreDamage=!flight
  port.update(t)
  // Babylon recompiles every fog-aware material when the mode changes. The
  // planet, ship and sky can all be missing for the first frames above the
  // atmosphere. Keep one program and reach vacuum through its density.
  scene.fogMode=Scene.FOGMODE_EXP2
  scene.fogColor.set(.73,.795,.832);scene.fogDensity=low?.000188*clamp((7500-lens.height)/3000):0
  // Project in ship metres, then let each live chart apply its own origin.
  // Sampling a future pose must never advance the current orbit or camera.
  const path=low&&!fixed&&!following&&!stationView&&route.destination!==level
    ?route.forecast(mapped||!groundReady)?.filter(s=>s.level<=3.05)
      .map(({seconds,level})=>({seconds,eye:aimLens(level).view.eye}))
    :undefined
  const planetScene=surface?.update(sample,time,sunDir,power,low&&!stationView,lens.range,foot,dt,eye,lens.panel,clock.stoppedAt,path,following)
  sounding=planetScene?.sounding
  if(world&&inFlight){
    canvas.dataset.surface=planetScene?.ready?world.theme:'loading'
    canvas.dataset.scenery=planetScene?.whole?'whole':'loading'
    canvas.dataset.detail=String(planetScene?.detail)
    const stats=planetScene?.terrain
    const stage=stats?(stats.settled?'settled':stats.focused?'focused':stats.covered?'covered':'loading'):'inactive'
    if(canvas.dataset.terrain!==stage)canvas.dataset.terrain=stage
    const local=world.globe?planetScene?.weather?.colours:undefined
    if(local)sun.diffuse.set(...local.sun)
    else if(world.theme==='ice')sun.diffuse.set(1,.965,.912)
    else if(world.theme==='badlands'||world.theme==='dune')sun.diffuse.set(1,.759,.481)
  }else if(canvas.dataset.surface){delete canvas.dataset.surface;delete canvas.dataset.scenery;delete canvas.dataset.detail;delete canvas.dataset.terrain}
  if(dark){
    const c=scene.fogColor,d=sun.diffuse
    c.set(c.r+(.045-c.r)*dark,c.g+(.079-c.g)*dark,c.b+(.118-c.b)*dark)
    d.set(d.r+(.38-d.r)*dark,d.g+(.51-d.g)*dark,d.b+(.76-d.b)*dark)
  }
  // Inertial position and spin must use the same instant, including at rest.
  const meridian=phi-(lab?time:t)*spin
  const latitude=lab?0:Math.asin(clamp(horizon.up[2],-1,1)),sky=hangar?2:0
  groundReady=!!planetScene?.ready
  const preparing=canvas.dataset.launch==='preparing'
  mapped=planet(eye,center,camera.getDirection(V.Up()),sunDir,meridian,time,sky,latitude,(site||!!planetScene?.ready)&&low&&!stationView,world??(sample.setup.globe?worldFor(sample.setup):undefined),inFlight?planetScene?.weather:undefined,
   {from:craft.state.position_m,project:horizon.project,rings:inFlight&&sample.setup.mission==='rings',loosened:sample.loosened},low&&!stationView?land.share:undefined,land.reach,route.wantsMap,preparing,planetScene?.basin)
  if(preparing){
    // Assembly and shader preparation continue while the device serves
    // a material generation job or the preceding camera submission.
    const assembling=planetScene&&!planetScene.whole
    if(!launch.camera(now,!!(assembling&&flight&&low),!!world?.port,!!planetScene?.litPort,rehearsed)){
      if(assembling){
        planetScene.assemble()
        if(planetScene.litPort)lumen.web.stageForLaunch(8)
      }
      return
    }
  }
  const toGlass=seated&&level<=1.345
  const localMap=flight&&band==='maneuver'&&!!ctrl.local
  if(toGlass!==projected){
    projected=toGlass;painted=-Infinity
    host.toggleAttribute('data-projected',projected)
  }
  if(dialVisible(host))presentDial?.()
  const expansion=smooth(.34,.965,lens.panel)
  const focusChanged=presentation.prepare(localMap&&toGlass&&expansion===1)
  const dirty=flight&&(focusChanged||localMap||now-painted>(toGlass?1000/21:1000/28))
  const chartDirty=dirty&&radar.draw(sample,ctrl.forecast,localMap,toGlass,vessel.root,port.root,planetScene?.sounding,ctrl.pathPlot,expansion)
  if(dirty)painted=now
  const direct=presentation.present(chartDirty,ready&&canvas.dataset.state==='ready')
  if(direct!==covered){
    covered=direct
    lumen.cut()
    if(!direct)painted=-Infinity
  }else if(direct&&(!world||planetScene?.whole)){
    flightCadence.interrupt()
    // On entry draw once to retire pilot overlays. Keep the scenery
    // builder ticking until its last onAfterRender job has finished.
    return
  }
  const under=env?1-smooth(env.cloud_base_m,Math.max(env.cloud_top_m,env.cloud_base_m+1),altitude):0
  if((seated||rehearsing)&&cockpit){
    const seat=seated?lens.seat:rehearsalCoverage
    // Apparent horizon retreats with altitude. Include local cloud
    // transmission and the opening fraction above a pressure lock.
    const tangent=Math.sqrt(Math.max(0,1-(RADIUS/(RADIUS+Math.max(0,altitude)))**2))
    const daylight=smooth(-.035,.036,sunDir.y+tangent)*(lane?.inside?lane.open:1)
    // Broken cloud throws its own shadows. Only a closed sky dims all.
    const cover=env?.cloud??0,closed=smooth(.7,1,cover)
    const direct=daylight*Math.exp(-under*(2.05*closed*cover**2+2.4*clamp((env?.precipitation??0))))
    sunlight.set(sun.diffuse.r,sun.diffuse.g,sun.diffuse.b).scaleInPlace(sun.intensity*direct)
    const mounted=fullPlate(w,h)
    cockpit.update(power,sunDir,seat,stream.shock,sunlight,sample,lane?.inside?1:0,seated?lens.panel:1,mounted)
    let refresh=dirty
    if(dirty&&(seated||screens)){
      const steering=ctrl.align?guide(sample):undefined
      const mode=deckReference(sample)
      const velocity=mode==='surface'?surfaceVelocity(sample.craft.state):sample.craft.state.velocity_m_s
      const distinct=steering&&mag(steering)>.001&&(mag(velocity)<.001||mag(sub(unit(steering),unit(velocity)))>.035)
      const aim=ctrl.cue?.aim??(distinct?steering:undefined)
      // Keep updating geometry, controls and light between samples. Only
      // the stock displays can reuse a telemetry raster on an unchanged tick.
      refresh=!seated||createShipComputers!==kestrelAssembly.cockpit.computers||
        !plate.same(sample,mode,aim?.[0],aim?.[1],aim?.[2],ctrl.throttle,
          engine.getRenderWidth(),engine.getRenderHeight())
      if(refresh)deckGlobe(sample,0,mode,aim)
    }
    if(seated||screens)computers??=createShipComputers(scene,camera,cockpit.root,globeCanvas)
      computers?.update(sample,{
          throttle:ctrl.throttle??0,assist:!!ctrl.assist,steering:!!ctrl.steering,
          align:!!ctrl.align,power,seat,panel:seated?lens.panel:0,override:ctrl.override,plate:mounted,alerts:ctrl.alerts
      },sunDir,refresh,daylight)
    if(toGlass||rehearsing&&screens>1){
      screen??=createManeuverScreen(scene,camera,cockpit.root,chart)
      screen.update(seated?expansion:0,seat,sunDir,chartDirty,daylight)
    }else screen?.update(0,0,sunDir,false)
  }
  radiance?.update(time,(near&&lens.reveal>0&&lens.range<600||seated)&&!stationView,mode()+ (following?'Follow':'')+(planetScene?.whole?'Whole':'Building')+(planetScene?.litPort?'Lit':'')+[sunDir.x,sunDir.y,sunDir.z,planetScene?.weather?.cloud??0].map(v=>Math.round(v*20)),
    planetScene?.ground??(terrain?.root.isEnabled()?terrain.root:undefined),
    following?{eye,nose:lens.view.nose,range:lens.range}:undefined,
    flight&&planetScene?.ground&&air?clearance:0)
  {
    const frame=lumen.frame
    lumen.portShare=planetScene?.portShare??1
    frame.apronLevel=planetScene?.apronLevel
    frame.snowField=world?.theme==='ice'?'ice':world?.theme==='badlands'?'badlands':'alpine'
    frame.site=planetScene?.apron??(port.root.isEnabled()?port.root:undefined)
    frame.raySite=planetScene?.raySite
    frame.incoming=planetScene?.incoming
    frame.ground=planetScene?.fixed??(inFlight&&sample.setup.mission==='rings'?scene.getTransformNodeByName(atRest)??undefined:undefined)
    frame.sunward.copyFrom(sun.direction).scaleInPlace(-1).normalize()
    frame.sun.set(sun.diffuse.r,sun.diffuse.g,sun.diffuse.b).scaleToRef(hangar?2.2:5.6,frame.sun)
    frame.sky=scene.metadata?.gravityRadiance
    frame.running=running||hangar
    frame.cabin=seated?6:0
    const trial=import.meta.env.DEV?(window as {__weather?:Partial<typeof frame.weather>&{drift?:number}}).__weather:undefined
    // Where snow stays for good, a port has it too. Everything else follows the air.
    const frozen=world?.theme==='ice',plain=planetScene?.sounding?.base
    const kept=!frozen||!frame.site?0:world.globe?.22*Math.min(1,Math.max(0,2*(plain?snowAt(plain,0,0):0)-.5)):.22
    const coats=sample.skin?.frost
    climate(frame.weather,time,kept,air?.environment,sample.ground,coats?[coats[skinNames.indexOf('roof')]]:[],clearance,-altitude-foot)
    frame.weather.yard=!frame.site?-1:frozen?1:0
    frame.overWater=air?.environment?.water===true
    if(world)frame.weather.blow=prevailing({theme:world.theme,wind:world.globe?planetScene?.sounding?.base.wind:undefined})
    if(trial){
      Object.assign(frame.weather,trial)
      const {rain,snowfall}=frame.weather,sky=frame.airborne
      if(rain||snowfall||trial.drift)Object.assign(sky,{rain:Math.min(1,rain/22),snow:Math.min(1,snowfall/7),drift:trial.drift??(snowfall?Math.min(.6,Math.max(0,Math.hypot(...frame.weather.wind)-8)/12):0),amount:1,seconds:t,past:frame.weather.wind,run:frame.weather.wind.map(v=>v*t)})
    }
    const open=planetScene?.ground,seen=planetScene?.weather
    // The air around the ship is known before the survey reaches the GPU.
    // Only the height used to fog local geometry needs a live ground mesh.
    const inAir=low&&!stationView&&seen
    const sight=inAir?Math.max(frame.weather.snowfall?.1:.35,Math.min(
      sightWithout(inAir.visibility_m*.001,env?.dust_kg_m3??0,fogOf(env??{},clearance)),
      frame.weather.snowfall?.9/frame.weather.snowfall:99,frame.weather.rain?10.7*frame.weather.rain**-.63:99)):80
    frame.haze=open?.isEnabled()&&seen?[1,seen.precipitation,sight,(planetScene?.apron??open).getAbsolutePosition().y]:[0,0,80,0]
    frame.overview=inAir?trackingClarity(eye.y,seated):0
    const dusty=frame.haze[0]?frame.dust.loss_per_km+fogOf(air?.environment??{},clearance):0
    thicknessOf(scene).value=thicknessFor(frame.haze,withoutDust(scene.fogColor,plainAir))+dusty*.001
    // Lamps shine through the same air. Drops and flakes throw light ahead,
    // fine dust and thin haze more to the sides.
    const falls=Math.min(1,Math.max(seen?.precipitation??0,frame.weather.rain/22,frame.weather.snowfall/7))
    frame.air={sight_m:3912/(3.912/sight+dusty),cloud:Math.max(seen?.cloud??0,Math.min(1,3*falls)),precipitation:falls,
      sunHeight:frame.sunward.y,sunshine:1,forward:.55+.35*Math.min(1,2*falls)}
    // Sun, haze and lamps follow the same hour and cloud as the drawn sky.
    const hour=inAir?adaptation(frame.air,under,localDaylight(altitude,lens.range)):undefined
    frame.shown=hour?.shown??1
    frame.kindled=hour?.kindled??1
    if(hour)frame.sun.set(frame.sun.r*hour.sun[0],frame.sun.g*hour.sun[1],frame.sun.b*hour.sun[2])
    frame.bloom=.035+.02*lens.seat
  }
  // Decide before entering the scene. Returning from a draw observer
  // would send every four-output material straight to the canvas.
  if(!lumen.ready(preparing))return
  // Changing the backing size clears the browser's canvas. Keep the last
  // picture until this task can replace it, including on a DPR-only change.
  if(w&&(Math.floor(w/scaling)!==canvas.width||outputHeight!==canvas.height||scaling!==engine.getHardwareScalingLevel()))
    gpu(engine).resizeFlight(scaling)
  lumen.fields.flush()
  effects.draw(near&&!stationView)
  const film=lumen.filmSubmissions
  lumen.render(!earlyCamera)
  if(failed)return
  if(seated&&lens.seat>=.99&&lens.panel<.025)faces?.draw()
  // The simulation starts on the first exposed picture. Let the flight
  // builder finish its initial visible layers while controls are locked.
  // Only include the bounded first flight corridor, never the general job queue.
  const departure=canvas.dataset.launch==='preparing'&&flight&&!!world&&low
  const terrainStatus=departure?planetScene?.terrain:undefined
  const prepared=!departure||rehearsed&&planetScene?.whole&&!surfacesPending(scene)&&!landingPending(planetScene.ground)&&
    (!terrainStatus||terrainStatus.lensReady&&!terrainStatus.departureMissing)&&
    (lumen.web.complete&&canvas.dataset.shadows==='ready')
  const complete=!!(!ready&&prepared&&substancesReady(scene)&&!radiance?.staging&&planet.ready()&&lumen.presented&&(world?planetScene?.ready&&drawable(scene):scene.isReady()))
  if(preparing?launch.submitted(complete):complete){
    delete canvas.dataset.launch
    canvas.dataset.state='ready'
    ready=true
  }
  // Populate the flight deck while the initial survey is streaming. A
  // first use of these shaders can block even a terrain buffer upload
  // hundreds of milliseconds later. Drive the rehearsal only after real
  // draws, so the display textures and the pipeline have been exercised.
  if(!rehearsed&&flight&&!seated&&(departure||ready)){
    const slice=departure?9:2
    if(advance(rehearsal??=fitOut(),slice)){
      rehearsed=true
      canvas.dataset.cockpit='ready'
    }
  }
  const viewport=camera.viewport.toGlobal(w,h)
  const project=(p:Vector3)=>V.Project(p,axes,scene.getTransformMatrix(),viewport)
  const projectWorld=(p:Triple)=>project(from(horizon.project(sub(p,craft.state.position_m))).scale(factor))
  warnings(sample,p=>project(V.TransformCoordinates(from(p),vessel.root.getWorldMatrix())),w,h,near&&!stationView&&!ctrl.local,seated)
  if(map){
    const projection=ctrl.forecast?.maneuver?.scope==='orbit'?ctrl.forecast:undefined
    const surfaceMap=reference(sample)==='surface'
    plot.draw(surfaceMap||craft.path_m.length?craft:{...craft,path_m:storedPath},sample.station,projection,projectWorld,
      lens.eciEye,surfaceMap,ctrl.surfacePin,lens.eciBack,coastFor(sample))
  }else if(oldMap)plot.reset()
  oldMap=map
  ribbon.draw(sample,flight&&!localMap?ctrl.cue:undefined,project,projectWorld,lens,flight&&hudVisible(host),turn)
  const mark=flight&&!localMap&&sample.setup.mission==='station'&&atStation&&lens.range<85000
  pin.hidden=!mark
  if(mark){
    const p=project(stationView&&lens.station>.5?vessel.root.position:port.root.position)
    let x=p.x,y=p.y
    const behind=p.z>=1||p.z<0
    if(behind){x=w-x;y=h-y}
    const out=behind||x<70||y<104||x>w-70||y>h-166
    const a=Math.atan2(y-h/2,x-w/2)
    if(out){
      const length=Math.min((w*.5-74)/Math.max(.001,Math.abs(Math.cos(a))),(h*.5-106)/Math.max(.001,Math.abs(Math.sin(a))))
      x=w/2+length*Math.cos(a);y=h/2+length*Math.sin(a)
    }
    const radius=out?12:clamp(h*(stationView?20:155)/Math.max(1,sample.range),12,Math.min(w*.2,h*.19))
    pin.classList.toggle('offscreen',out)
    pin.classList.toggle('west',x>w-235)
    pin.style.setProperty('--bearing',a+'rad')
    pin.style.setProperty('--radius',radius+'px')
    pin.style.transform='translate3d('+Math.round(x)+'px,'+Math.round(y)+'px,0)'
    const slip=from(horizon.project(scale(target.slip,stationView?-1:1)))
    const s=project((stationView?vessel.root.position:port.root.position).add(slip.scale(25)))
    drift.style.transform='rotate('+Math.atan2(s.y-p.y,s.x-p.x)+'rad)'
    drift.style.width=clamp(9+mag(target.slip)*12,10,40)+'px'
  }
  if(!inFlight||preparing||direct||!ready)flightCadence.interrupt()
  else if(film!==lumen.filmSubmissions){
    flightCadence.resolution(canvas.width,canvas.height,canvas.dataset.renderSize)
    flightCadence.submit(now,performance.now(),planetScene?.terrain,canvas.dataset.scenery==='loading')
  }
 }

 let pressPoint:{id:number,x:number,y:number,view:View}|undefined
 const press=(e:PointerEvent)=>{pressPoint=e.isPrimary&&e.button===0?{id:e.pointerId,x:e.clientX,y:e.clientY,view:ctrl.view}:undefined}
 const dragged=(e:PointerEvent)=>!pressPoint||pressPoint.id!==e.pointerId||ctrl.view!==pressPoint.view||
   Math.hypot(e.clientX-pressPoint.x,e.clientY-pressPoint.y)>5
 const cancelPress=()=>{pressPoint=undefined}
 const release=(e:PointerEvent)=>{
  const ignore=dragged(e)
  cancelPress()
  if(ignore)return
  if(ctrl.view==='map'){
    const bounds=canvas.getBoundingClientRect(),x=e.clientX-bounds.left,y=e.clientY-bounds.top
    // The orbital track retains priority where it crosses the globe.
    const t=plot.delayAt(x,y)
    if(t!==undefined){planAt(t);return}
    const ray=scene.createPickingRay(x,y,axes,camera).direction
    const mark=plot.select(x,y,[ray.x,ray.y,ray.z])
    if(mark)ctrl.placePin?.(mark)
    return
  }
  const other=ctrl.camera==='station'?vessel.root:port.root
  if(ctrl.view!=='flight'||ctrl.local||!other.isEnabled())return
  const hit=scene.pick(e.clientX,e.clientY,mesh=>mesh.isEnabled()&&mesh.isVisible&&(mesh.isDescendantOf(vessel.root)||mesh.isDescendantOf(port.root)))
  if(hit?.pickedMesh?.isDescendantOf(other))onPick()
 }
 const hover=(e:PointerEvent)=>{
   if(pressPoint&&dragged(e))cancelPress()
   if(ctrl.view==='map')plot.hover(e.clientX,e.clientY)
 }
 canvas.addEventListener('pointermove',hover)
 canvas.addEventListener('pointercancel',cancelPress)
 canvas.addEventListener('pointerdown',press);canvas.addEventListener('pointerup',release)
 const stopFlight=renderFlight(engine,render,message=>{
   failed=true
   launch.reset()
   delete canvas.dataset.launch
   canvas.dataset.state='failed'
   fault(message)
 })
 // Transfer the CPU navigation state, never the old camera or scene. The
 // route owns the precise zoom, velocity and destination. The arc remembers
 // which way around the globe the lens was travelling during a transition.
 const checkpoint=()=>({
   route,arc,clock,elapsed,storedPath,entry,head,
   exterior:{...exterior},globe:{...globe},aimed,mapInput,priorBand,previousView,forceFocus,
   camera:{
     alpha:camera.alpha,beta:camera.beta,radius:camera.radius,bank:camera.bank,fov:camera.fov,
     lowerRadiusLimit:camera.lowerRadiusLimit,upperRadiusLimit:camera.upperRadiusLimit,
   },
 })
 return {
  checkpoint,
  // Apply after observe(), which treats a new device's first sample as a
  // teleport. Keep a more recent trajectory received during the outage.
  resume(state:ReturnType<typeof checkpoint>){
    ;({route,arc,clock,elapsed,entry,head,exterior,globe,aimed,mapInput,priorBand,previousView,forceFocus}=state)
    if(!storedPath.length)storedPath=state.storedPath
    Object.assign(camera,state.camera)
  },
  get targetBand(){return route.targetBand},
  navigate(level:number,instant=false){route.go(level,instant);if(instant)priorBand=route.band},
  canReuse(setup:Tick['setup']){return surfaces.canReuse(setup,sample?.setup)},
  observe(t:Tick,restart=false){
    // The first simulation reply can arrive after a shader rejected the
    // launch. Only a new display can start this render loop again.
    if(failed)return
    // A teleport may keep the same mission, seed and stand. Invalidate every
    // temporal cache and gate the first complete picture on explicit resets.
    if(restart||t.setup.mission!==sample?.setup.mission||t.setup.seed!==sample?.setup.seed){
      resetCadence();launch.reset();clock.reset();ready=false;restoreDamage=true;canvas.dataset.state='loading'
      if(restart){
        lumen.restartWeather()
        effects.restart()
        wreckage.restart()
        surfaces.restart(t,sample?.setup)
        canvas.dataset.launch='preparing';groundReady=false
      }
      storedPath=[];forceFocus=true;lumen.cut()
    }
    if(t.setup.stand!==sample?.setup.stand&&t.craft.state.time_s===0)forceFocus=true
    sample=wreckView(t)
    if(t.craft.path_m.length)storedPath=t.craft.path_m
  },
  partAt(clientX:number,clientY:number){
    if(ctrl.view!=='flight'||ctrl.local||ctrl.camera==='pilot'||!vessel.root.isEnabled())return
    const rect=canvas.getBoundingClientRect()
    const hit=scene.pick(clientX-rect.left,clientY-rect.top,m=>m.isEnabled()&&m.isVisible&&m.isPickable&&m.isDescendantOf(vessel.root))
    const part=gear.part(hit?.pickedMesh)
    return part??(hit?.pickedMesh?'hull' as const:undefined)
  },
  vibration(v:Vibration){vibration=v},
  control(c:Controls){ctrl=c;plate.reset()},
  entry(f:EntryFrame){entry=f},
  plot,radar,
  focus(){roadside.abandon(true);forceFocus=true;radar.recenter()},
  
  dispose(){
   roadside.dispose();unbind();canvas.removeEventListener('pointermove',hover);radar.dispose();computers?.dispose();screen?.dispose();cockpit?.dispose()
   canvas.removeEventListener('pointerdown',press);canvas.removeEventListener('pointerup',release)
   canvas.removeEventListener('pointercancel',cancelPress)
   faces?.dispose();plate.dispose();ribbon.dispose()
   presentation.dispose()
   document.removeEventListener('visibilitychange',flightCadence.interrupt)
   stopFlight();launch.reset()
   releaseVisibility();lumen.dispose();radiance?.dispose();surfaces.dispose();terrain?.dispose();capsule?.dispose();heat.dispose();effects.dispose();thrusters.dispose();gear.dispose();vessel.dispose();port.dispose();scene.dispose();engine.dispose()
  }
 }
}
export type Display=ReturnType<typeof display>
