import {Engine} from '@babylonjs/core/Engines/engine'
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
import {createVessel} from '../vessel'
import {createStation} from '../station'
import {captureHorizon} from '../vessel/environment'
import {createThrusters} from '../thrusters'
import {createHeat} from '../heat'
import {createEffects} from '../particles'
import {airColumn} from '../particles/airflow'
import {lay,paved} from '../particles/ground'
import {landingRange,soundingAt,type Sounding} from '../simulation/relief'
import {lensLight} from './lensLight'
import {Pipeline} from '../light/pipeline'
import {adaptation} from '../light/haze'
import {guide} from '../simulation/guidance'
import {skinNames} from '../simulation/airframe'
import {deckReference} from '../cockpit/navigation'
import {instrument} from './navball'
import {createSurface,morning,surfaceLens} from './surface'
import {createTerrain} from '../terrain'
import {createCapsule} from '../capsule'
import {createShadows} from './shadows'
import {createPlanet} from './planet'
import {createRadiance} from './radiance'
import {calm} from './reader'
import {bindNavigation,navigation,smooth,type Band} from './navigation'
import {trackside} from './trackside'
import {dolly,mapLens,type Lens} from './dolly'
import {trajectory,type Cue} from './trajectory'
import {orbitalPlot} from './orbit'
import type {Plot} from '../maneuver/chart'
import {localPlot} from './radar'
import {equipment} from './hardware'
import {createCockpit,createManeuverScreen,createShipComputers,pilotRegions} from '../cockpit'
import {body,clamp,local,mag,rendezvous,scale,spin,sub,surfaceVelocity,unit,zero} from '../simulation/frames'
import {RADIUS,type Triple,type Tick,type Forecast,type Pod,type View} from '../simulation/schema'

export type Camera='track'|'chase'|'station'|'range'|'pilot'
export type Controls={pathPlot?:Plot,hull?:Tick['setup']['hull'],view:View,local?:boolean,camera:Camera,pod:Pod,power:number,throttle?:number,assist?:boolean,steering?:boolean,align?:boolean,forecast?:Forecast,cue?:Cue,running:boolean,shield:number}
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
export function display(canvas:HTMLCanvasElement,fault:(s:string)=>void,tickFrame:(elapsed:number)=>void,onPick:()=>void,planAt:(seconds:number)=>void,onBand?:(band:Band)=>void){
 const params=new URLSearchParams(location.search)
 const modern=params.get('light')!=='classic'
 const engine=new Engine(canvas,!modern,{preserveDrawingBuffer:false,stencil:false,powerPreference:'high-performance'})
 const scene=new Scene(engine)
 scene.useRightHandedSystem=true
 scene.clearColor=new Color4(.002,.006,.014,1)
 const camera=new Observer('observer',2.3,1.26,42,V.Zero(),scene)
 camera.minZ=.16;camera.maxZ=52000
 camera.fov=.69
 camera.panningSensibility=0
 camera.attachControl(canvas,true)
 camera.inputs.removeByType('ArcRotateCameraKeyboardMoveInput')
 camera.inputs.removeByType('ArcRotateCameraMouseWheelInput')
 camera.angularSensibilityX=610
 camera.angularSensibilityY=610
 // With reduced motion the camera stops with the pointer. The higher speed
 // covers what coasting would have added, so a drag still goes as far.
 // Compared on every frame: a query read this often can change without its
 // change event ever arriving.
 const still=calm()
 let settled:boolean|undefined
 const settle=()=>{
   if(settled===still.matches)return
   settled=still.matches
   const {movement,inertia}=camera
   movement.rotationInertia=movement.zoomInertia=settled?0:inertia
   movement.speed=settled?1/(1-inertia):1
 }
 const host=canvas.parentElement!
 const route=navigation()
 const roadside=trackside(scene,camera,canvas)
 const ribbon=trajectory(document.querySelector<HTMLCanvasElement>('#wake')??document.createElement('canvas'))
 const sun=new DirectionalLight('Sun',new V(-.63,-.54,.62),scene)
 const rim=new DirectionalLight('Earthshine',new V(.69,-.14,-.65),scene)
 const fill=new HemisphericLight('Cabin',new V(.15,.9,.4),scene)
 fill.diffuse=new Color3(.71,.82,1);fill.groundColor=new Color3(.21,.33,.5)
 const planet=createPlanet(scene,fault)
 // Materials ask for the pipeline while they are created. It needs the
 // ship's pose, which this empty node carries until the ship exists.
 const bay=new TransformNode('bay',scene)
 const lumen=modern&&engine.version>1?new Pipeline(scene,bay):undefined
 lumen?.setQuality(params.get('quality')??'balanced')
 if(lumen)lumen.view=Number(params.get('buffer')??0)
 // `glow=off` in the address leaves out the light of lamps in the air.
 if(lumen)lumen.haze.on=params.get('glow')!=='off'
 if(import.meta.env.DEV)Object.assign(window,{__scene:scene,__light:lumen})
 const vessel=createVessel(scene),port=createStation(scene),floor=grid(scene)
 const thrusters=createThrusters(scene,vessel.root),heat=createHeat(scene,vessel.root)
 // Dust, spray, smoke and sparks, and the air that moves all loose things.
 const effects=lumen?createEffects(scene,vessel.root):undefined
 let sounding:Sounding|undefined
 const shadows=createShadows(scene,sun,vessel.root,port.root)
 const surfaces=createSurface(scene,camera,fault)
 if(lumen)lumen.frame.ship=vessel.root
 const glass=lumen?undefined:lensLight(scene,camera)
 const radiance=createRadiance(scene,port.root)
 let terrain:ReturnType<typeof createTerrain>|undefined,capsule:ReturnType<typeof createCapsule>|undefined
 let cockpit:ReturnType<typeof createCockpit>|undefined
 let computers:ReturnType<typeof createShipComputers>|undefined
 const globeCanvas=document.createElement('canvas')
 const deckGlobe=instrument(globeCanvas,true)
 for(const [name,region] of Object.entries(pilotRegions)){
   for(const [key,value] of Object.entries(region))host.style.setProperty(`--${name}-${key}`,value*100+'%')
 }
 const warnings=equipment()
 let screen:ReturnType<typeof createManeuverScreen>|undefined,painted=-Infinity,projected=false
 const chart=document.querySelector<HTMLCanvasElement>('#radar')??document.createElement('canvas')
 const radar=localPlot(chart,document.getElementById('node')!,planAt)
 const plot=orbitalPlot(document.querySelector('#plot')!,document.getElementById('node')!)
 const pin=document.getElementById('bearing')!,drift=document.getElementById('slip')!
 let sample:Tick|undefined,storedPath:Tick['craft']['path_m']=[],entry:EntryFrame|undefined
 let ctrl:Controls={view:'flight',camera:'track',pod:'freight',power:0,running:true,shield:0}
 let form:Controls['hull']
 let loaded='',previousView='',elapsed=0,previous=performance.now(),ready=false
 let oldMap=false,forceFocus=true,priorBand:Band='ship'
 let exterior:Lens={alpha:2.28,beta:1.08,radius:60,roll:-.88,fov:.72}
 let globe=mapLens(),mapInput=false
 const surfaceView=()=>sample&&Object.hasOwn(surfaceLens,sample.setup.mission)?sample.setup.mission as keyof typeof surfaceLens:'track'
 const mode=()=>ctrl.view==='entry'||ctrl.view==='hangar'?ctrl.view:
   ctrl.camera!=='track'&&ctrl.camera!=='pilot'?ctrl.camera:
   sample?.setup.mission==='landing'?'land':sample?.setup.mission==='entry'?'reentry':surfaceView()
 const enter=(lens:Lens)=>{
    camera.inertialRadiusOffset=camera.inertialAlphaOffset=camera.inertialBetaOffset=0
    camera.alpha=lens.alpha;camera.beta=lens.beta
    camera.radius=lens.radius
 }
 function focus(){
   const view=mode()
   const lens={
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
   if(forceFocus)globe=mapLens()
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
      if(still.matches)camera.radius+=pull/(1-camera.inertia)
      else camera.inertialRadiusOffset-=pull
    }else route.scroll(pixels)
    return true
 })
 const resize=()=>{
   const dpr=Math.min(2,devicePixelRatio||1,Math.sqrt(3340000/Math.max(1,canvas.clientWidth*canvas.clientHeight)))
   engine.setHardwareScalingLevel(1/dpr);engine.resize()
 }
 const observer=new ResizeObserver(resize);observer.observe(canvas);resize()
 const lost=(e:Event)=>{e.preventDefault();canvas.dataset.state='lost'}
 const restored=()=>{ready=false;forceFocus=true}
 canvas.addEventListener('webglcontextlost',lost);canvas.addEventListener('webglcontextrestored',restored)
 const render=()=>{
  if(document.hidden)return
  const now=performance.now(),dt=Math.min(.125,(now-previous)/1000)
  previous=now
  tickFrame(dt)
  if(!sample)return
  const {craft,air}=sample,{view,camera:cam,pod,power,running}=ctrl
  const hangar=view==='hangar',lab=view==='entry',inFlight=!hangar&&!lab
  settle()
  const {level,band}=route.step(inFlight?dt:0,still.matches)
  const map=band==='orbit'&&inFlight,flight=inFlight&&!map
  const w=canvas.clientWidth,h=Math.max(1,canvas.clientHeight)
  if(inFlight&&priorBand!==band){
     priorBand=band
     onBand?.(band)
  }
  if(mode()!==previousView||forceFocus)focus()
  if(ctrl.hull!==form){form=ctrl.hull;vessel.reshape(form)}
  if(loaded!==pod){vessel.fit(pod);loaded=pod}
  const t=craft.state.time_s,skin=air?.thermal.skin_k??295
  if(running||hangar&&!still.matches)elapsed+=dt
  const site=sample.setup.mission==='landing'
  const surface=surfaces.set(sample),world=surface?.world
  const altitude=lab?entry?.altitude??115000:craft.altitude_m
  const clearance=altitude-(air?.ground_m??0)
  const mixed=clamp((200000-altitude)/80000)
  const stationView=inFlight&&cam==='station'&&sample.range<22000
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
  const foot=site?13:world?Math.min(13,2.25+Math.abs(horizon.project(axis.nose)[1])*10.75+Math.abs(horizon.project(axis.right)[1])*6.5):0
  const survey=surface?.sounding,[east,south]=air?.environment?.offset_m??[NaN,NaN]
  const land=survey&&((x:number,z:number)=>Math.max(soundingAt(survey,east+x,south+z),survey.sea??-Infinity)-altitude-foot)
  const lens=dolly(level,exterior,globe,horizon,pose,altitude,clearance+foot,stationView?offset:V.Zero(),w/h,land)
  // Fixed viewpoints for picture tests, in metres from the ship.
  const fixed=import.meta.env.DEV?(window as {__lens?:{eye:Triple,at:Triple,fov?:number}}).__lens:undefined
  if(fixed){
    const eye=from(fixed.eye),nose=from(fixed.at).subtract(eye).normalize()
    const right=V.Cross(nose,V.Up()).normalize()
    lens.view={nose,roof:V.Cross(right,nose),eye};lens.fov=fixed.fov??.8
  }
  const following=roadside.apply(lens,exterior,surface?.fleet,air?.environment?.offset_m,
     altitude+foot,t,dt,level,flight&&cam==='track'&&!ctrl.local&&!ctrl.power&&!ctrl.steering)
  const seated=flight&&lens.seat>0,low=flight&&lens.height<7500&&lens.range<11500
  const factor=inFlight?lens.factor:1
  const near=inFlight&&lens.range<6900
  if(inFlight){
   const label=level.toFixed(4)
   if(host.dataset.navigation!==label){
     host.dataset.navigation=label
     host.dataset.band=band
     host.style.setProperty('--seat',String(lens.seat))
     host.style.setProperty('--panel',String(lens.panel))
     host.style.setProperty('--far',String(lens.wide))
     host.style.setProperty('--orbit',String(lens.orbit))
   }
   camera.seat=lens.view
   camera.fov=lens.fov
   camera.minZ=fixed?.15:seated?.035:Math.max(.12,Math.min(60,lens.range*.001))
   // Focal height correction is also a function of travel, never a mode switch.
   const targetY=following?0:site&&cam==='track'?.155:world&&cam==='track'?.048:mode()==='track'?0:.045
   const shift=targetY*smooth(1.62,2,level)*(1-smooth(2,2.86,level))
   camera.targetScreenOffset.set(0,2*lens.range*factor*Math.tan(camera.fov*.5)*shift)
  }else{
   camera.seat=undefined
   const measure=2*camera.radius*Math.tan(camera.fov/2)/h
   camera.targetScreenOffset.set((hangar?-Math.min(w*.095,115):0)*measure,lab?.07*h*measure:0)
   camera.minZ=.1
  }
  vessel.root.position.setAll(0)
  vessel.root.rotationQuaternion=hangar?Quaternion.Identity():pose
  vessel.root.setEnabled(hangar||near&&lens.reveal>0)
  vessel.reveal(hangar?1:lens.reveal)
  port.root.position.copyFrom(offset).scaleInPlace(factor)
  port.root.scaling.setAll(factor)
  port.root.rotation.set(.18,-.38,.21)
  port.root.setEnabled(flight&&sample.range<22000&&lens.range<300000)
  if(seated){
    cockpit??=createCockpit(scene,camera)
    cockpit.root.position.z=.11*lens.panel
    cockpit.root.rotation.x=lens.angle
  }
  cockpit?.root.setEnabled(seated)
  floor.setEnabled(hangar)

  const intensity=air?clamp(Math.sqrt(Math.max(0,air.heat_w)/14000000)):0
  if(effects){
    const env=air?.environment,column=airColumn(altitude),[east,south]=env?.offset_m??[0,0]
    const map=site?landingRange():sounding,theme=site?'range':world?.theme??'range'
    const [x,,z]=site?horizon.project(sub([RADIUS*Math.cos(spin*t),RADIUS*Math.sin(spin*t),0],craft.state.position_m)):[-east,0,-south]
    const deep=lumen!.frame.weather.snowDepth,wet=lumen!.frame.weather.wet
    effects.feed({
      time_s:t,dt_s:dt,ended:!!(air?.landed||air?.crashed),origin_m:[-x,altitude+foot,-z],
      wind_m_s:env?.wind_m_s??[0,0,0],...column,temperature_k:env?.temperature_k??288,
      velocity_m_s:horizon.project(surfaceVelocity(craft.state)),
      throttle:flight?power:0,thrust_n:power*200000,weight_n:240000,
      failed:flight&&!!air?.failed,near:low&&!stationView&&!!map&&clearance<400,
      heightAt:(e,s)=>{const h=map?soundingAt(map,e,s):NaN;return map?.sea===undefined?h:h>map.sea?h:map.sea},
      groundAt:(e,s)=>lay(theme,{deck:site?Math.hypot(e,s)<44:!!world?.port&&paved(e,s),deep,wet,
        sea:map?.sea!==undefined&&!(soundingAt(map,e,s)>map.sea+.05)}),
    })
  }
  thrusters.update(elapsed,flight&&running?sample.pose.jets.map(v=>Math.abs(v)<.0001?0:v) as Triple:zero)
  heat.update(t,flight?(import.meta.env.DEV?(window as {__air?:{shock?:number}}).__air?.shock:undefined)??intensity:0,flight?skin:295,(hangar?ctrl.shield:air?.thermal.coating_kg??sample.setup.shield??0)/500,flight&&!!air?.failed,from(horizon.project(unit(air?.environment?.relative_air_m_s??surfaceVelocity(craft.state)))),!lumen)
  if(lab){
   capsule??=createCapsule(scene)
   capsule.root.rotation.z=entry?.pitch??-.09
   capsule.update(entry?.time??0,entry?.heat??0,entry?.skin??290,entry?.shield??1,!!entry?.failed)
  }
  capsule?.root.setEnabled(lab)
  if(site&&low&&!stationView){
    terrain??=createTerrain(scene)
    const rot=spin*t
    const datum:Triple=[RADIUS*Math.cos(rot),RADIUS*Math.sin(rot),0]
    const [x,,z]=horizon.project(sub(datum,craft.state.position_m))
    terrain.root.position.set(x,-altitude-13,z)
    terrain.update(t,Math.max(0,altitude-(air?.ground_m??0)),power)
  }
  terrain?.root.setEnabled(site&&low&&!stationView)
  camera.getViewMatrix(true)
  const eye=V.TransformCoordinates(V.Zero(),camera.getWorldMatrix())
  const center=inFlight?lens.center:new V(0,-1-altitude/RADIUS,0).subtract(eye.scale(1/RADIUS))
  const phi=lab?entry?.angle??0:Math.atan2(craft.state.position_m[1],craft.state.position_m[0])
  const time=lab?entry?.time??0:t
  const light=hangar?0:lab?1:mixed*mixed*(3-2*mixed)
  const sunDir=world&&!lab&&!hangar?from(morning[world.theme]).normalize():
    V.Lerp(from(horizon.project([-.17844,.63086,.7551])),new V(.55,.68,-.48),light).normalize()
  sun.direction.copyFrom(hangar?new V(-.4,-.74,.5):sunDir.negate())
  sun.diffuse.set(1,.856,.664);sun.intensity=hangar?1.8:2.65-.84*light
  rim.diffuse.set(.46,.76,.94);rim.intensity=hangar?.54:.19+.23*light
  fill.intensity=hangar?.47:.17+.39*clamp((22000-altitude)/15000)
  vessel.update(elapsed,flight?power:0)
  port.update(t)
  scene.fogMode=low?Scene.FOGMODE_EXP2:Scene.FOGMODE_NONE
  scene.fogColor.set(.73,.795,.832);scene.fogDensity=.000188*clamp((7500-lens.height)/3000)
  const planetScene=surface?.update(sample,time,sunDir,power,low&&!stationView,lens.range,foot,dt,eye,lens.panel)
  sounding=planetScene?.sounding
  // Rain or snow of a picture test falls from a sky that fits it.
  const staged=import.meta.env.DEV?(window as {__weather?:{rain?:number,snowfall?:number}}).__weather:undefined
  if(staged&&planetScene?.weather){
    const falls=Math.min(1,Math.max((staged.rain??0)/22,(staged.snowfall??0)/7)),seen=planetScene.weather
    seen.precipitation=Math.max(seen.precipitation,falls);seen.cloud=Math.max(seen.cloud,Math.min(1,3*falls))
  }
  if(world&&inFlight){
    canvas.dataset.surface=planetScene?.ready?world.theme:'loading'
    canvas.dataset.scenery=planetScene?.whole?'whole':'loading'
    canvas.dataset.detail=String(planetScene?.detail)
    canvas.dataset.atlas=String(planetScene?.chart??0)
    if(world.theme==='ice')sun.diffuse.set(1,.965,.912)
    if(world.theme==='badlands'||world.theme==='dune')sun.diffuse.set(1,.759,.481)
  }else if(canvas.dataset.surface){delete canvas.dataset.surface;delete canvas.dataset.scenery;delete canvas.dataset.detail;delete canvas.dataset.atlas}
  const meridian=(world&&inFlight?.5:.487)+(phi-time*spin)/tau
  const latitude=lab?0:Math.asin(clamp(horizon.up[2],-1,1)),sky=hangar?2:0
  planet(eye,center,camera.getDirection(V.Up()),sunDir,meridian,time,sky,latitude,(site||!!planetScene?.ready)&&low&&!stationView,inFlight?planetScene?.weather:undefined)
  const toGlass=seated&&level<=1.345
  const localMap=flight&&band==='maneuver'&&!!ctrl.local
  if(toGlass!==projected){
    projected=toGlass;painted=-Infinity
    host.toggleAttribute('data-projected',projected)
  }
  const dirty=flight&&(localMap||now-painted>(toGlass?1000/21:1000/28))
  if(dirty){
    radar.draw(sample,ctrl.forecast,localMap,toGlass,vessel.root,port.root,planetScene?.sounding,ctrl.pathPlot)
    painted=now
  }
  if(seated&&cockpit){
    cockpit.update(time,power,sunDir,lens.seat)
    if(dirty){
      const steering=ctrl.align?guide(sample):undefined
      const mode=deckReference(sample)
      const velocity=mode==='surface'?surfaceVelocity(sample.craft.state):sample.craft.state.velocity_m_s
      const distinct=steering&&mag(steering)>.001&&(mag(velocity)<.001||mag(sub(unit(steering),unit(velocity)))>.035)
      deckGlobe(sample,0,mode,ctrl.cue?.aim??(distinct?steering:undefined))
    }
    computers??=createShipComputers(scene,camera,cockpit.root,globeCanvas)
      computers.update(sample,{
          throttle:ctrl.throttle??0,assist:!!ctrl.assist,steering:!!ctrl.steering,
          align:!!ctrl.align,power,seat:lens.seat,panel:lens.panel
      },sunDir,dirty)
    if(toGlass){
      screen??=createManeuverScreen(scene,camera,cockpit.root,chart)
      screen.update(smooth(.34,.965,lens.panel),lens.seat,sunDir,dirty)
    }else screen?.update(0,0,sunDir,false)
  }
  radiance?.update(time,near&&lens.reveal>0&&lens.range<600&&!stationView,mode()+ (following?'Follow':'')+[sunDir.x,sunDir.y,sunDir.z,planetScene?.weather?.cloud??0].map(v=>Math.round(v*20)),
    planetScene?.ground??(terrain?.root.isEnabled()?terrain.root:undefined),
    following?eye.add(lens.view.nose.scale(lens.range)):undefined)
  captureHorizon(scene,center,sunDir,meridian,time,sky,latitude)
  const portSpan=world?.theme==='ice'?5900:world?.theme==='badlands'?4650:3850
  if(lumen){
    const frame=lumen.frame
    frame.site=planetScene?.apron??(port.root.isEnabled()?port.root:undefined)
    frame.ground=planetScene?.fixed
    frame.sunward.copyFrom(sun.direction).scaleInPlace(-1).normalize()
    frame.sun.set(sun.diffuse.r,sun.diffuse.g,sun.diffuse.b).scaleToRef(hangar?2.2:5.6,frame.sun)
    frame.sky=scene.metadata?.gravityRadiance
    frame.running=running||hangar
    frame.cabin=seated?6:0
    const trial=import.meta.env.DEV?(window as {__weather?:Partial<typeof frame.weather>&{drift?:number}}).__weather:undefined
    // The frozen port keeps its snow. Everything else follows the air.
    const frozen=world?.theme==='ice'
    const coats=sample.skin?.frost
    climate(frame.weather,t,frozen?.09:0,air?.environment,sample.ground,coats?[coats[skinNames.indexOf('roof')]]:[],clearance)
    frame.weather.yard=frozen?1:0
    if(trial){
      Object.assign(frame.weather,trial)
      const {rain,snowfall}=frame.weather,sky=frame.airborne
      if(rain||snowfall||trial.drift)Object.assign(sky,{rain:Math.min(1,rain/22),snow:Math.min(1,snowfall/7),drift:trial.drift??(snowfall?Math.min(.6,Math.max(0,Math.hypot(...frame.weather.wind)-8)/12):0),amount:1,seconds:t,past:frame.weather.wind,run:frame.weather.wind.map(v=>v*t)})
    }
    const open=planetScene?.ground,seen=planetScene?.weather
    frame.haze=open?.isEnabled()&&seen?[1,seen.precipitation,Math.max(frame.weather.snowfall?.1:.35,Math.min(seen.visibility_m*.001,frame.weather.snowfall?.9/frame.weather.snowfall:99,frame.weather.rain?10.7*frame.weather.rain**-.63:99)),(planetScene?.apron??open).getAbsolutePosition().y]:[0,0,80,0]
    // Lamps shine through the same air. Drops and flakes throw light ahead,
    // fine dust and thin haze more to the sides.
    const falls=Math.min(1,Math.max(seen?.precipitation??0,frame.weather.rain/22,frame.weather.snowfall/7))
    frame.air={sight_m:frame.haze[2]*1000,cloud:Math.max(seen?.cloud??0,Math.min(1,3*falls)),precipitation:falls,
      sunHeight:frame.sunward.y,sunshine:1,forward:.55+.35*Math.min(1,2*falls)}
    // Sun, haze and lamps follow the same hour and cloud as the drawn sky.
    const hour=frame.haze[0]?adaptation(frame.air):undefined
    frame.shown=hour?.shown??1
    frame.kindled=hour?.kindled??1
    if(hour)frame.sun.set(frame.sun.r*hour.sun[0],frame.sun.g*hour.sun[1],frame.sun.b*hour.sun[2])
    const h=flight?sample.hardware:undefined
    const run=air?.environment?.relative_air_m_s??surfaceVelocity(craft.state),speed=mag(run)
    const damp=Math.min(1,.25*(air?.environment?.cloud??0)+2*(air?.environment?.precipitation??0))
    const toBody=Matrix.Invert(vessel.root.computeWorldMatrix(true))
    const ahead=V.TransformNormal(from(horizon.project(run)),toBody).normalize()
    const mach=speed/Math.sqrt(401.8*(air?.environment?.temperature_k??230))
    frame.skin=h?[h.nose.temp_k,h.cabin.temp_k,h.pod.temp_k,h.drive.temp_k]:[290,290,290,290]
    frame.flow={ahead:speed>1&&flight?[ahead.x,ahead.y,ahead.z]:[1,0,0],mach,time:t,
      shock:intensity,vapour:damp*ease(.8,.97,mach)*(1-ease(1.04,1.2,mach))}
    const test=import.meta.env.DEV?(window as {__air?:Partial<typeof frame.flow>&{skin?:typeof frame.skin,ice?:number}}).__air:undefined
    // Stand-in until the simulation reports ice on each part.
    const cold=air?.environment?.temperature_k??290
    frame.ice=test?.ice??(flight&&!!air?.environment?.011*ease(272,258,cold)*damp*Math.min(1,.35+speed/140)*(1-ease(275,320,frame.skin[0])):0)
    if(test){Object.assign(frame.flow,test);if(test.skin)frame.skin=test.skin}
    frame.bloom=.035+.02*lens.seat
  }
  else shadows.update(planetScene?.apron??terrain?.root,planetScene?.apron?portSpan:0)
  glass?.update((1-lens.panel)*(world?.port?.125:world?.045:.092)*(1-.67*lens.seat))
  effects?.draw(near&&!stationView)
  scene.render()
  if(!ready&&(!world||planetScene?.ready)&&scene.isReady()){
    canvas.dataset.state='ready'
    ready=true
  }
  const viewport=camera.viewport.toGlobal(w,h)
  const project=(p:Vector3)=>V.Project(p,axes,scene.getTransformMatrix(),viewport)
  const projectWorld=(p:Triple)=>project(from(horizon.project(sub(p,craft.state.position_m))).scale(factor))
  warnings(sample,p=>project(V.TransformCoordinates(from(p),vessel.root.getWorldMatrix())),w,h,near&&!stationView&&!ctrl.local,seated)
  if(map){
    const projection=ctrl.forecast?.maneuver?.scope==='orbit'?ctrl.forecast:undefined
    plot.draw(craft.path_m.length?craft:{...craft,path_m:storedPath},sample.station,projection,projectWorld,lens.eciEye)
  }else if(oldMap)plot.reset()
  oldMap=map
  ribbon.draw(sample,flight&&!localMap?ctrl.cue:undefined,project,projectWorld,lens,flight)
  const mark=flight&&!localMap&&sample.setup.mission==='station'&&sample.range<22000&&lens.range<85000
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
 }

 let pressPoint:{x:number,y:number}|undefined
 const press=(e:PointerEvent)=>{pressPoint=e.isPrimary&&e.button===0?{x:e.clientX,y:e.clientY}:undefined}
 const release=(e:PointerEvent)=>{
  if(!pressPoint||Math.hypot(e.clientX-pressPoint.x,e.clientY-pressPoint.y)>5)return
  pressPoint=undefined
  if(ctrl.view==='map'){
    if(plot.select(e.clientX,e.clientY))return
    const t=plot.delayAt(e.clientX,e.clientY)
    if(t!==undefined)planAt(t)
    return
  }
  const other=ctrl.camera==='station'?vessel.root:port.root
  if(ctrl.view!=='flight'||ctrl.local||!other.isEnabled())return
  const hit=scene.pick(e.clientX,e.clientY,mesh=>mesh.isEnabled()&&mesh.isVisible&&(mesh.isDescendantOf(vessel.root)||mesh.isDescendantOf(port.root)))
  if(hit?.pickedMesh?.isDescendantOf(other))onPick()
 }
 const hover=(e:PointerEvent)=>{if(ctrl.view==='map')plot.hover(e.clientX,e.clientY)}
 canvas.addEventListener('pointermove',hover)
 canvas.addEventListener('pointerdown',press);canvas.addEventListener('pointerup',release)
 engine.runRenderLoop(render)
 return {
  navigate(level:number,instant=false){route.go(level,instant);if(instant)priorBand=route.band},
  observe(t:Tick){
    if(t.setup.mission!==sample?.setup.mission||t.setup.seed!==sample?.setup.seed){
      ready=false;canvas.dataset.state='loading'
      forceFocus=true;lumen?.cut()
    }
    sample=t
    if(t.craft.path_m.length)storedPath=t.craft.path_m
  },
  control(c:Controls){ctrl=c},
  entry(f:EntryFrame){entry=f},
  plot,radar,
  focus(){roadside.abandon(true);forceFocus=true;radar.recenter()},
  
  dispose(){
   roadside.dispose();unbind();canvas.removeEventListener('pointermove',hover);radar.dispose();computers?.dispose();screen?.dispose();cockpit?.dispose()
   canvas.removeEventListener('pointerdown',press);canvas.removeEventListener('pointerup',release)
   canvas.removeEventListener('webglcontextlost',lost);canvas.removeEventListener('webglcontextrestored',restored)
   engine.stopRenderLoop();observer.disconnect()
   glass?.dispose();lumen?.dispose();radiance?.dispose();shadows.dispose();surfaces.dispose();terrain?.dispose();capsule?.dispose();heat.dispose();effects?.dispose();thrusters.dispose();vessel.dispose();port.dispose();scene.dispose();engine.dispose()
  }
 }
}
export type Display=ReturnType<typeof display>
