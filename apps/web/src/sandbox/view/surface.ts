import {approachLights} from '../approachLights'
import {signalOptics} from '../berths/signal'
import {excavation,foundations} from '../berths/foundations'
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
import {createLand,portHalfExtents} from '../land'
import {groundOf as groundData,type Groundwork} from '../land/groundwork'
import type {Rocks} from '../land/rockface'
import type {TileData,TileKey} from '../land/tile'
import {buildDistricts} from '../districts'
import {airTraffic} from './airTraffic'
import {createCopper} from '../copper'
import {createArctic} from '../port/arctic'
import {createPort} from '../port'
import {distantPort} from '../port/distant'
import {webOf} from '../light/web'
import {createOcean} from '../ocean'
import {seas,type Sea} from '../ocean/liquids'
import {shoreline} from '../ocean/inView'
import type {Tick,Triple} from '../simulation/schema'
import type {Sounding} from '../simulation/relief'
import {seating,type Region,type Spot,type SurveyRequest,type SurveyResult} from '../simulation/survey'
import {worldFor,type WorldKey,type Theme} from '../simulation/worlds'
import {summon} from './crew'
import {spread} from '../genesis/natives'
import {keepTrees,treesOf} from '../simulation/trees'
import {rehearse} from './rehearse'
import {reveal,type Part} from './reveal'
import {fall} from '../land/curve'
import {TransformNode} from '@babylonjs/core/Meshes/transformNode'
import type {Built} from './slices'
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
/** What fills the seas of a world. Worlds without an entry have salt water. */
const liquid:Partial<Record<Theme,Sea>>={marsh:seas.estuary}
/** Development only: `?sea=methane` fills a world with another liquid. */
const trialSea=():Sea|undefined=>import.meta.env.DEV?seas[new URLSearchParams(location.search).get('sea') as keyof typeof seas]:undefined
/** When the survey follows the ship: metres from its middle, height above the
 * ground, speed in m/s, seconds to look ahead, and the grid its middles lie on. */
const roaming={away:1500,height:6000,speed:450,lead:8,step:128}
const mist:Record<Theme,Triple>={
 alpine:[.63,.687,.698],dune:[.806,.606,.432],ice:[.729,.814,.865],
 meadow:[.71,.746,.713],badlands:[.66,.48,.365],marsh:[.511,.607,.539],ocean:[.578,.711,.764]
}

// The renderer receives one immutable planet description per flight. Terminate
// the old producer before accepting a different seed. A late reply from that
// worker can never replace the new planet or invalidate a checkpoint.
function region(scene:Scene,camera:Camera,world:WorldKey,onFailure:(s:string)=>void){
 // Ground stands as soon as its survey is here. The port and plants follow.
 let whole=world.theme==='ocean',standing=false,ported=false
 // A port's deck is solid from the start. A ship close above it must see it,
 // at least in its simple version.
 let close=false
 let wings:TransformNode|undefined,hub:Built<typeof createPort>|undefined
 // What stands in for the port until it is built.
 let sketch:ReturnType<typeof distantPort>|undefined
 // The survey and the ground under plants arrive in any order.
 let seated=0
 const seat={step:seating.step,heights:new Float32Array(world.theme==='ocean'?0:seating.rows**2)}
 // Plants stand around the middle of a survey. When the ship has come some way
 // from there, a second ground around the ship is made out of sight, with the
 // same plants wherever the two overlap, and takes the place of the first.
 let middle:Spot=[0,0],grounds=0
 let coming:{at:Spot,id:number,data?:Region,land?:ReturnType<typeof createLand>,heights?:Float32Array,stop?:()=>void}|undefined
 /** Tiles made lately. A new ground asks for the same ones as the last. */
 const made=new Map<string,TileData>(),keep=360
 const nameOf=({level,x,z}:TileKey)=>`${level}:${x}:${z}`
 let current=0,rocks:Rocks|undefined,closeup:Region|undefined
 const observer=new Vector3(),course=new Vector3()
 let fallout:ReturnType<typeof createFallout>|undefined
 let data:Region|undefined,land:ReturnType<typeof createLand>|undefined,
     port:Built<typeof createPort>|undefined,ocean:ReturnType<typeof createOcean>|undefined
 let flights:Built<typeof airTraffic>|undefined
 let districts:Built<typeof buildDistricts>|undefined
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
   if(reply.kind==='tile'){
     const name=nameOf(reply.tile)
     // The oldest goes first, so the map holds about what one ground keeps.
     made.delete(name);made.set(name,reply.data)
     if(made.size>keep)made.delete(made.keys().next().value!)
     groundOf(reply.to)?.receive(reply.tile,reply.data);return
   }
   if(reply.kind==='rocks'){
     rocks=reply.rocks
     // The first ground is drawn before anything is built for its rocks.
     if(standing)land?.receiveRocks(rocks)
     coming?.land?.receiveRocks(rocks)
     return
   }
   if(reply.kind==='rubble'){groundOf(reply.to)?.receiveRubble(reply.tile,reply.data);return}
   if(reply.kind==='gravel'){groundOf(reply.to)?.receiveGravel(reply.x,reply.z,reply.pixels);return}
   if(reply.kind==='seat'){
     if(coming){coming.heights=reply.heights;replace();return}
     seat.heights.set(reply.heights,reply.from*seating.rows);seated+=reply.heights.length
     return
   }
   if(reply.kind==='atlas'){texture(reply.width,reply.pixels);return}
   // The crew keeps these for itself.
   if(reply.kind==='paint'||reply.kind==='ground')return
   const d=reply.data
   if(reply.kind==='region'){if(sounding)sounding.regional=d;return}
   if(reply.kind==='detail'){
     const i=d.east.length>>1
     focus=[d.east[i],d.south[i]]
     closeup=d
     if(sounding)sounding.detail=d
     ocean?.setSeabed(d,d.sea,true)
     land?.setDetail(d);excavate?.();working=false
     return
   }
   if(coming){
     coming.data=d;coming.land=lay(d,coming.at,coming.id,reply.kind==='terrain'?reply.made:undefined)
     coming.land.root.setEnabled(false)
     if(rocks)coming.land.receiveRocks(rocks)
     replace()
   }else raise(d,reply.kind==='terrain'?reply.made:undefined)
 }
 /** The ground that asked for a tile, if it is still there. */
 const groundOf=(id=0)=>id===current?land:id===coming?.id?coming.land:undefined
 const digs=(d:Region)=>world.port&&!!d.site?.districts.some(b=>b.openGround)
 /** One plan of the site serves every survey, and what is built from it stays. */
 let town:Region['site']
 function lay(d:Region,at:Spot,to:number,work?:Groundwork){
   town??=d.site
   const theme=world.theme as Exclude<Theme,'ocean'>
   const data=groundData(world,{...d,site:town},at)
   const ask=(tile:TileKey)=>{
     const known=made.get(nameOf(tile))
     // Asked from inside a frame, so answer after it, as a worker would.
     if(known)queueMicrotask(()=>groundOf(to)?.receive(tile,known))
     else send({world,kind:'tile',tile,to})
   }
   return createLand(scene,data,ask,tile=>send({world,kind:'rubble',tile,to}),
     digs(d)?foundations(portTheme(theme)):undefined,(x,z)=>send({world,kind:'gravel',x,z,to}),work)
 }
 function raise(d:Region,made?:Groundwork){
   if(world.theme!=='ocean'){
      land=lay(d,middle,current,made)
      send({world,kind:'rocks'})
      if(digs(d))excavate=excavation(land.root,portTheme(world.theme))
   }
   else flood(d)
   sounding={base:d,site:d.site,sea:d.waves.length?d.sea:undefined,port:world.port}
   data=d
   if(world.port&&!d.site)throw Error('Settlement survey missing')
   if(land&&wings)wings.parent=land.root
   if(land&&sketch){sketch.root.parent=land.root;sketch.root.setEnabled(true)}
 }
 /** The sea of land comes after its ground, and only once it can be seen. */
 function flood(d:Region){
   ocean=createOcean(scene,trialSea()??liquid[world.theme])
   if(closeup&&focus)ocean.setSeabed(closeup,d.sea,true)
   ocean.setSeabed(d,d.sea)
   if(land?.heights)ocean.setGround(land.heights)
 }
 const tellTrees=()=>{if(land)keepTrees({world,list:treesOf(land.plants,spread)})}
 let shore:ReturnType<typeof shoreline>|undefined,surveyed:Region|undefined
 const ahead=new Vector3()
 function seesWater(d:Region,east:number,south:number,altitude:number,eye:Vector3,visibility:number){
   if(world.theme==='ocean')return true
   if(!d.waves.length||!standing)return false
   if(surveyed!==d){surveyed=d;shore=shoreline(d,d.sea)}
   const half=Math.tan(camera.fov*.5),aspect=scene.getEngine().getAspectRatio(camera)
   camera.getDirectionToRef(Vector3.Forward(scene.useRightHandedSystem),ahead)
   observer.set(eye.x+east,eye.y+altitude,eye.z+south)
   return shore!(observer,ahead,1/Math.hypot(1,half*aspect),visibility*1.3)
 }
 /** The port comes first, then the plants, then what flies above. */
 function scenery():Part[]{
   if(world.theme==='ocean')return []
   const plants:Part={
     when:()=>!!land&&seated>=seat.heights.length,
     work:()=>land!.plant(seat),
     show(){land!.unveil();tellTrees()},
   }
   if(!world.port)return [plants]
   const web=webOf(scene),theme=portTheme(world.theme)
   const site=wings=new TransformNode('Settlement',scene)
   site.setEnabled(false)
   web?.hide(site)
   sketch=distantPort(scene,world)
   sketch.root.setEnabled(false)
   let skies:TransformNode
   let belt:Built<typeof buildDistricts>
   // The order matters. A port finds the roads of its surroundings in the scene
   // and builds what stands along them, so the districts come first. Those roads
   // lie on the finer ground under plants.
   return [{
     when:()=>!!land,
     *work(){belt=yield* buildDistricts(scene,world,town!.districts,land!.data,site)},
   },{
     when:()=>seated>=seat.heights.length,
     *work(){
       land!.data.seat=seat
       hub=yield* world.theme==='ice'?createArctic(scene,site):world.theme==='badlands'?createCopper(scene,site):createPort(scene,world.theme,site)
       const plan=town!
       hub.root.position.y=plan.base
       yield
       streetscape=createStreetscape(scene,site,world,plan.districts,belt)
       yield
       if(world.theme!=='alpine')warning=signalOptics(scene,hub!.root)
       scrub=extraction(scene,hub!.root,theme)
       approach=approachLights(scene,hub!.root,theme,hub!.receiving)
       districts=belt;port=hub!
     },
     trial:()=>rehearse(site),
     show(){site.setEnabled(true);ported=true;sketch?.dispose();sketch=undefined},
   },{
     *work(){if(web)yield* web.prepare()},
     show(){web?.show()},
   },plants,{
     *work(){
       skies=new TransformNode('Air traffic',scene)
       skies.parent=hub!.root;skies.setEnabled(false)
       web?.hide(skies)
       const plan=data!
       if(plan.flights?.length)flights=yield* airTraffic(scene,skies,world.theme,plan.flights,plan.site!.base)
       if(web)yield* web.prepare()
     },
     trial:()=>rehearse(skies),
     show(){skies.setEnabled(true);web?.show()},
   }]
 }
 /** Plant the ground that is coming, then let it take over between two frames. */
 function replace(){
   const next=coming
   if(!next?.land||!next.heights||next.stop)return
   const fresh=next.land,heights=next.heights
   // It must be about as fine as the ground on screen.
   const settled=()=>(fresh.tiles?.shown??0)>.9*(land?.tiles?.shown??0)
   next.stop=reveal(scene,settled,()=>false,[{work:()=>fresh.plant({step:seating.step,heights}),fades:false,show(){
     const old=land!
     land=fresh;data=next.data!;middle=next.at;current=next.id;coming=undefined
     if(sounding)sounding.base=data
     if(focus&&closeup)land.setDetail(closeup)
     if(digs(data))(excavate=excavation(land.root,portTheme(world.theme)))()
     if(wings)wings.parent=land.root
     if(sketch)sketch.root.parent=land.root
     ocean?.setSeabed(focus?closeup:undefined,data.sea,true);ocean?.setSeabed(data,data.sea)
     if(land.heights)ocean?.setGround(land.heights)
     airlight?.dispose();airlight=undefined
     land.root.position.copyFrom(old.root.position);land.root.setEnabled(old.root.isEnabled())
     land.unveil();tellTrees();old.dispose()
   }}],e=>onFailure(String(e)))
 }
 /** Ask for the ground ahead once the ship is far from the middle of this one. */
 function advance(east:number,south:number,velocity:Triple){
   if(!whole||!land||coming)return
   const speed=Math.hypot(velocity[0],velocity[2])
   if(speed>roaming.speed||Math.hypot(east-middle[0],south-middle[1])<roaming.away)return
   // A few seconds pass before it is there.
   const place=(v:number,rate:number)=>roaming.step*Math.round(clamp((v+rate*roaming.lead)/20480,-1,1)*20480/roaming.step)
   const at=[place(east,velocity[0]),place(south,velocity[2])] as const
   coming={at,id:++grounds}
   workers.move(at)
 }
 const parts=scenery()
 const conceal=reveal(scene,()=>standing,()=>close&&!ported&&!sketch?.stands,[...parts,{*work(){whole=true}}],e=>onFailure(String(e)))
 const workers=summon(world,receive,onFailure)
 const send=(q:SurveyRequest)=>workers.ask(q)
 function update(sample:Tick,time:number,sun:Vector3,power:number,low:boolean,distance:number,foot:number,dt:number,eye:Vector3,panel:number,seatedView=false){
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
   // Picture tests must set precipitation before the terrain, particles
   // and atmospheric scattering consume the same conditions.
   let temperature=a?.temperature_k??293
   const staged=import.meta.env.DEV?(window as {__weather?:{rain?:number,snowfall?:number}}).__weather:undefined
   if(staged){
     const rain=clamp((staged.rain??0)/22), snow=clamp((staged.snowfall??0)/7)
     const falls=rain+snow
     if(falls>0){
       weather.precipitation=clamp(falls)*(1-sheltered)
       weather.cloud=Math.max(weather.cloud,clamp(3*falls))
       temperature=275.15-4*snow/falls
     }
   }
   weather.transport_m=transport(world.theme,time,weather.wind_m_s)
   const active=low&&!!a
   if(land)land.root.setEnabled(active)
   const wet=active&&!!data&&seesWater(data,east,south,craft.altitude_m+foot,eye,weather.visibility_m)
   if(wet&&!ocean)flood(data!)
   if(ocean)ocean.root.setEnabled(wet)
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
      const [x,y,z]=a.relative_air_m_s?local(craft.state.position_m).project(a.relative_air_m_s):[0,0,0]
      course.set(x,y,z)
      for(const ground of [land,coming?.land]){
        if(!ground)continue
        ground.root.position.copyFrom(land.root.position)
        ground.follow(observer,2*Math.tan(camera.fov*.5)/scene.getEngine().getRenderHeight(),course)
        ground.update(time,weather,sun)
      }
      if(clearance<roaming.height)advance(east,south,[x,y,z])
      if(!standing)close=world.port&&clearance<60
      if(!standing&&land.tiles?.shown&&rocks)land.receiveRocks(rocks)
      standing=!!land.tiles?.shown
      const built=port?.root??sketch?.root
      if(built&&data?.site){
        // Far ground sinks with the planet. The port sinks as a whole, never
        // further than the ground under its nearest edge.
        const away=Math.hypot(land.root.position.x,land.root.position.z)-Math.hypot(...portHalfExtents(world.theme))
        built.position.y=data.site.base-fall(Math.max(0,away))
      }
      port?.update(time,Math.max(0,craft.altitude_m-180),power)
      approach?.update(sample,time,sun.y,panel)
      flights?.update(time,sun,mist[world.theme],clamp(2.1/weather.visibility_m,.000047,.00085),weather.cloud)
   }
   if(ocean&&data&&a&&wet){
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
     fallout.update(weather,temperature,observer,speed,sun,amount*(1-sheltered),seatedView)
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
     const observerPosition:Triple=[east+eye.x,craft.altitude_m+foot+eye.y,south+eye.z]
     districts?.update(time,observerPosition)
     streetscape?.update(time,observerPosition,sun,weather.wind_m_s)
   }
   if(!active||ocean&&!land)standing=!!data
   return {weather,sounding,ground:active?land?.root:undefined,apron:active?port?.root??(standing?wings:undefined):undefined,
     fixed:active?land?.root??ocean?.anchor:undefined,
     ready:standing&&(ported||!close||!!sketch?.stands),whole,detail:!!focus,chart:atlas?.getSize().width??0}
 }
 return {world,update,get sounding(){return sounding},get displayedHeight(){return land?.displayedHeight},get fleet(){
    return port&&data?{routes:port.routes,flights:flights?.routes,base:data.site!.base}:undefined
 },dispose(){
    conceal();coming?.stop?.();coming?.land?.dispose();workers.dispose()
    streetscape?.dispose();warning?.dispose();approach?.dispose();scrub?.dispose()
    sketch?.dispose()
    if(!port){hub?.dispose();wings?.dispose(false,true)}
    airlight?.dispose();fallout?.dispose();flights?.dispose();port?.dispose();districts?.dispose();land?.dispose();ocean?.dispose();atlas?.dispose()
 }}
}
export function createSurface(scene:Scene,camera:Camera,report:(s:string)=>void){
 let current:ReturnType<typeof region>|undefined
 const set=(t:Tick)=>{
   const world=worldFor(t.setup)
   if(JSON.stringify(world)!==JSON.stringify(current?.world)){
     current?.dispose();current=world?region(scene,camera,world,report):undefined
   }
   return current
 }
 return {set,dispose(){current?.dispose();current=undefined}}
}

