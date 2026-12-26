import {approachLights} from '../approachLights'
import {signalOptics} from '../berths/signal'
import {excavation} from '../berths/foundations'
import {createStreetscape} from '../streetscape'
import {extraction} from '../extraction'
import {portTheme} from '../berths/reserve'
import {access,dockTime} from '../berths/operations'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import {valleyAir} from './weather'
import type { Camera } from '@babylonjs/core/Cameras/camera'
import type { Scene } from '@babylonjs/core/scene'
import {createLand} from '../land'
import {createDistricts} from '../districts'
import {airTraffic} from './airTraffic'
import {createCopper} from '../copper'
import {createArctic} from '../port/arctic'
import {createPort} from '../port'
import {createOcean} from '../ocean'
import {seas,type Sea} from '../ocean/liquids'
import type {Tick,Triple} from '../simulation/schema'
import type {Sounding} from '../simulation/relief'
import {seating,type Region,type SurveyRequest,type SurveyResult} from '../simulation/survey'
import {worldFor,type WorldKey,type Theme} from '../simulation/worlds'
import {crew} from './crew'
import {reveal} from './reveal'
import {clamp,local} from '../simulation/frames'
import {transport} from '../simulation/weather'
import {createFallout} from './fallout'
import type {PlanetWeather} from './planet'

export const surfaceLens={
 forest:[5.44,1.28,56,.82,-.03],
 alpine:[3.61,1.413,61,.75,0],meadow:[3.57,1.413,61,.75,0],
 badlands:[4.73,1.39,61,.75,0],ice:[6.01,1.39,61,.75,0],
 marsh:[1.83,1.218,45,.77,0],dune:[3.61,1.413,61,.75,0],
 ocean:[2.28,1.33,52,.75,0],spaceport:[3.065,1.36,61,.75,0],
 snowport:[3.91,1.22,68,.823,-.09],dustport:[1.292,1.288,68,.816,-.048],
}
export const morning:Record<Theme,Triple>={
 alpine:[-.29,.34,-.91],meadow:[.56,.51,.665],badlands:[-.72,.225,-.63],
 ice:[.31,.27,-.89],dune:[.68,.26,.63],marsh:[.905,.24,-.34],ocean:[.307,.247,-.91],
}
const liquid:Partial<Record<Theme,Sea>>={marsh:seas.estuary}
const trialSea=():Sea|undefined=>import.meta.env.DEV?seas[new URLSearchParams(location.search).get('sea') as keyof typeof seas]:undefined
const mist:Record<Theme,Triple>={
 alpine:[.63,.687,.698],dune:[.806,.606,.432],ice:[.729,.814,.865],
 meadow:[.71,.746,.713],badlands:[.66,.48,.365],marsh:[.511,.607,.539],ocean:[.578,.711,.764]
}

// The renderer receives one immutable planet description per flight. Terminate
// the old producer before accepting a different seed. A late reply from that
// worker can never replace the new planet or invalidate a checkpoint.
function region(scene:Scene,camera:Camera,world:WorldKey,onFailure:(s:string)=>void){
 // Ground stands as soon as its survey is here. Plants and the port follow.
 let whole=world.theme==='ocean',standing=false,conceal=()=>{}
 const steps:(()=>void)[]=[]
 // The survey and the ground under plants arrive in any order.
 let survey:Region|undefined,seated=0
 const seat={step:seating.step,heights:new Float32Array(world.theme==='ocean'?0:seating.rows**2)}
 const observer=new Vector3()
 let fallout:ReturnType<typeof createFallout>|undefined
 let data:Region|undefined,land:ReturnType<typeof createLand>|undefined,
     port:ReturnType<typeof createPort>|undefined,ocean:ReturnType<typeof createOcean>|undefined
 let flights:ReturnType<typeof airTraffic>|undefined
 let districts:ReturnType<typeof createDistricts>|undefined
 let sounding:Sounding|undefined
 let excavate:(()=>void)|undefined
 let streetscape:ReturnType<typeof createStreetscape>|undefined
 let approach:ReturnType<typeof approachLights>|undefined
 let warning:ReturnType<typeof signalOptics>|undefined
 let scrub:ReturnType<typeof extraction>|undefined
 let atlas:RawTexture|undefined,airlight:ReturnType<typeof valleyAir>
 let requested=0,working=false,ended=0
 let regionalRequested=false
 let focus:[number,number]|undefined
 function texture(width:number,pixels:Uint8Array){
    const t=RawTexture.CreateRGBATexture(pixels,width,width/2,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE)
    t.name='Planetary reflectance'
    t.wrapU=Texture.WRAP_ADDRESSMODE;t.wrapV=Texture.CLAMP_ADDRESSMODE;t.anisotropicFilteringLevel=4
    const old=atlas;atlas=t;old?.dispose()
 }
 function receive(reply:SurveyResult){
   if(reply.kind==='failure'){onFailure(reply.message);return}
   if(reply.kind==='tile'){land?.receive(reply.tile,reply.data);return}
   if(reply.kind==='rocks'){land?.receiveRocks(reply.rocks);return}
   if(reply.kind==='rubble'){land?.receiveRubble(reply.tile,reply.data);return}
   if(reply.kind==='seat'){
     seat.heights.set(reply.heights,reply.from*seating.rows);seated+=reply.heights.length
     if(survey&&!data)raise(survey)
     else furnish()
     return
   }
   if(reply.kind==='atlas'){texture(reply.width,reply.pixels);return}
   const d=reply.data
   if(reply.kind==='region'){if(sounding)sounding.regional=d;return}
   if(reply.kind==='detail'){
     const i=d.east.length>>1
     focus=[d.east[i],d.south[i]]
     if(sounding)sounding.detail=d
     ocean?.setSeabed(d,d.sea,true)
     land?.setDetail(d);excavate?.();working=false
     return
   }
   survey=d
   // Roads are laid on the seats, so a port needs both.
   if(!world.port||seated===seat.heights.length)raise(d)
 }
 function raise(d:Region){
   if(world.theme!=='ocean'){
      const data={theme:world.theme,seed:world.seed,port:world.port,
       axis:d.east,vertices:d.vertices,biomes:d.biomes,districts:d.site?.districts,roads:d.site?.roads,seat:world.port?seat:undefined}
      land=createLand(scene,data,tile=>send({world,kind:'tile',tile}),tile=>send({world,kind:'rubble',tile}))
      send({world,kind:'rocks'})
      steps.push(()=>land!.plant(seat))
      if(world.port)steps.push(()=>{
        if(!d.site)throw Error('Settlement survey missing')
        if(d.site.districts.some(b=>b.openGround)){
          excavate=excavation(land!.root,portTheme(world.theme))
          excavate()
        }
        districts=createDistricts(scene,world,d.site.districts,data)
        districts.root.parent=land!.root
        streetscape=createStreetscape(scene,land!.root,world,d.site.districts,districts)
        port=world.theme==='ice'?createArctic(scene):world.theme==='badlands'?createCopper(scene):createPort(scene,world.theme)
        port.root.parent=land!.root
        port.root.position.y=d.site.base
        if(world.theme!=='alpine')warning=signalOptics(scene,port.root)
        scrub=extraction(scene,port.root,portTheme(world.theme))
        approach=approachLights(scene,port.root,portTheme(world.theme),port.receiving)
        if(d.flights?.length)flights=airTraffic(scene,port.root,world.theme,d.flights,d.site.base)
        for(const {root} of [districts,port])root.setEnabled(false)
      })
   }
   if(d.waves.length){ocean=createOcean(scene,trialSea()??liquid[world.theme]);ocean.setSeabed(d,d.sea)}
   sounding={base:d,site:d.site,sea:d.waves.length?d.sea:undefined,port:world.port}
   data=d
   furnish()
 }
 /** Plants and the port take longer than the ground they stand on. */
 function furnish(){
   if(!data||seated<seat.heights.length||!steps.length)return
   conceal=reveal(scene,()=>standing,steps,()=>{
     land!.unveil();districts?.root.setEnabled(true);port?.root.setEnabled(true);whole=true
   },e=>onFailure(String(e)))
 }
 const workers=crew(world,receive,onFailure)
 const send=(q:SurveyRequest)=>workers.ask(q)
 function update(sample:Tick,time:number,sun:Vector3,power:number,low:boolean,distance:number,foot:number,dt:number,eye:Vector3,panel:number){
   const {air,craft}=sample
   if(panel>.3&&sounding&&!regionalRequested&&world.theme!=='ocean'){
     send({world,kind:'region'});regionalRequested=true
   }
   const a=air?.environment
   const [east,south]=a?.offset_m??[0,0]
   const clearance=craft.altitude_m-(air?.ground_m??0)
   const nearBay=world.port?access(sample,dockTime(sample)):undefined
   const sheltered=nearBay?.inside ?clamp((180+(nearBay.bay.capital?.roof??100)-craft.altitude_m)/19):0
   const weather:PlanetWeather={
     theme:world.theme,seconds:time,cloud:a?.cloud??0,wind_m_s:a?.wind_m_s??[0,0,0],
     visibility_m:a?.visibility_m??80000,precipitation:(a?.precipitation??0)*(1-sheltered),map:atlas
   }
   weather.transport_m=transport(world.theme,time,weather.wind_m_s)
   const active=low&&!!a
   if(land)land.root.setEnabled(active)
   if(ocean)ocean.root.setEnabled(active)
   // A higher-detail contact mesh is requested on demand, with one request
   // in flight. A moving window changes resolution, never collision authority.
   if(data&&a&&land&&!working){
     const near=active&&clearance<185&&distance<780
     const delta=focus?Math.max(Math.abs(focus[0]-east),Math.abs(focus[1]-south)):Infinity
     const threshold=clearance<22?6:clearance<70?21:43
     if(near&&delta>threshold&&Math.max(Math.abs(east),Math.abs(south))<20419){
       working=true;send({world,kind:'detail',east,south})
     }else if(focus&&(!near&&clearance>224||delta>=120)){
       focus=undefined;land.setDetail()
       if(sounding)sounding.detail=undefined
       ocean?.setSeabed(undefined,data.sea,true)
     }
   }
   const desired=distance>=150000?1024:distance>=12500?512:256
   if(data&&requested<desired&&!working){
      requested=desired;send({world,kind:'atlas',width:desired})
   }
   if(land&&active){
      const lift=port?.receiving?.update(east,south,craft.altitude_m-180,dockTime(sample))??0
      if(port?.receiving){
        const metadata=port.root.metadata??={}
        port.receiving.signal=nearBay
        warning?.update(nearBay)
        metadata.doorCycle=port.receiving.progress
      }
      land.root.position.set(-east,-craft.altitude_m-foot-lift,-south)
      observer.set(eye.x+east,eye.y+craft.altitude_m+foot+lift,eye.z+south)
      land.follow(observer,2*Math.tan(camera.fov*.5)/scene.getEngine().getRenderHeight())
      land.update(time,weather,sun)
      standing=!!land.tiles?.shown
      port?.update(time,Math.max(0,craft.altitude_m-180),power)
      approach?.update(sample,time,sun.y,panel)
      flights?.update(time,sun,mist[world.theme],clamp(2.1/weather.visibility_m,.000047,.00085),weather.cloud)
   }
   if(ocean&&data&&a&&active){
     // Contact stops the physical clock. Continue just the spray and outgoing
     // ripple long enough to show the energy of the recorded impact.
     const strike=a.water&&(air?.landed||air?.crashed)
     ended=strike?Math.min(8,ended+dt):0
     ocean.root.position.set(0,data.sea-craft.altitude_m-foot,0)
     ocean.update({time:time+ended,offset:a.offset_m,
       clearance:Math.max(0,craft.altitude_m-data.sea),power,wind:a.wind_m_s,air_k:a.temperature_k,sun,waves:data.waves,
       contact:strike?{time,speed:a.speed_m_s}:undefined})
   }
   if(data&&active)airlight??=valleyAir(scene,camera,data,world.theme,sun)
   if(data&&active&&a)fallout??=createFallout(scene,world.seed)
   if(fallout){
     observer.set(eye.x+east,eye.y+craft.altitude_m+foot,eye.z+south)
     const speed=a?local(craft.state.position_m).project(a.relative_air_m_s):[0,0,0]
     const amount=active&&distance<9000?clamp(1-panel*1.7)*clamp((5500-observer.y)/1950):0
     fallout.update(weather,a?.temperature_k??293,observer,speed,sun,amount*(1-sheltered))
   }
   airlight?.update(active&&panel<.97&&sheltered<1,weather,eye,sun,east,craft.altitude_m+foot,south)
   scrub?.update(sample,power)
   if(active){
     scene.fogColor.set(...mist[world.theme])
     scene.fogDensity=clamp(2.1/weather.visibility_m,.000047,.00085)
     if(sheltered>0){
       const inside=nearBay?.bay.capital?.00137:.0026
       scene.fogDensity+=(inside-scene.fogDensity)*sheltered
       const f=scene.fogColor
       f.r+=(.151-f.r)*sheltered
       f.g+=(.216-f.g)*sheltered
       f.b+=(.262-f.b)*sheltered
     }
     const observerPosition:Triple=[observer.x,observer.y,observer.z]
     districts?.update(time,observerPosition)
     streetscape?.update(time,observerPosition,sun,weather.wind_m_s)
   }
   if(!active||ocean&&!land)standing=!!data
   return {weather,sounding,ground:active?land?.root:undefined,apron:active&&whole?port?.root:undefined,
     fixed:active?land?.root??ocean?.anchor:undefined,
     ready:standing,whole,detail:!!focus,chart:atlas?.getSize().width??0}
 }
 return {world,update,get fleet(){
    return port&&data?{routes:port.routes,flights:flights?.routes,base:data.site!.base}:undefined
 },dispose(){
    conceal();workers.dispose()
    streetscape?.dispose();warning?.dispose();approach?.dispose();scrub?.dispose()
    airlight?.dispose();fallout?.dispose();flights?.dispose();port?.dispose();districts?.dispose();land?.dispose();ocean?.dispose();atlas?.dispose()
 }}
}
export function createSurface(scene:Scene,camera:Camera,report:(s:string)=>void){
 let current:ReturnType<typeof region>|undefined
 const set=(t:Tick)=>{
   const world=worldFor(t.setup)
   if(world?.seed!==current?.world.seed||world?.port!==current?.world.port||world?.theme!==current?.world.theme){
     current?.dispose();current=world?region(scene,camera,world,report):undefined
   }
   return current
 }
 return {set,dispose(){current?.dispose();current=undefined}}
}

