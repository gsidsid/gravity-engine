import {needsSurface,samePlanet} from '../simulation/chartTransfer'
import {cityApproach} from './cityApproach'
import {designSeed} from '../simulation/home.ts'
import type {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture'
import type {approachLights} from '../approachLights'
import type {signalOptics} from '../berths/signal'
import {foundation,foundations} from '../berths/foundations'
import type {createStreetscape} from '../streetscape'
import type {extraction} from '../extraction'
import {portTheme} from '../berths/reserve'
import {access,dockTime} from '../berths/operations'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import {valleyAir} from './weather'
import type { Camera } from '@babylonjs/core/Cameras/camera'
import type { Scene } from '@babylonjs/core/scene'
import {createLand,portHalfExtents} from '../land'
import type {LensPath} from '../land/lensPath'
import {canReplace,chartVelocity,nextSurvey,surveyMotion,surveyTurn} from '../land/prediction'
import {contactReach,nextContact,usefulContact} from '../land/route'
import {groundOf as groundData,type Groundwork} from '../land/groundwork'
import {carryPool,type PoolFrame} from '../land/poolFrame'
import type {Rocks} from '../land/rockface'
import {surveyReach,type TileData,type TileKey} from '../land/tile'
import type {buildDistricts} from '../districts'
import type {regionalTransit} from '../metropolis'
import type {neighbourhoods} from '../urban'
import type {airTraffic} from './airTraffic'
import type {createPort} from '../port'
import {distantPort,nearbyPort} from '../port/distant'
import {neighborOf} from './neighbor'
import {webOf} from '../light/web'
import {substances} from '../light/substance'
import {createOcean} from '../ocean'
import {waterStrike} from '../ocean/wash.ts'
import {inlandWater} from '../ocean/inland'
import {inClimate,seas,type Sea} from '../ocean/liquids'
import {shoreline} from '../ocean/inView'
import type {Felled,Tick,Triple} from '../simulation/schema'
import {elevation,type Sounding} from '../simulation/relief'
import {pipelineOf} from '../light/pipeline'
import {highest_m,liftsSand,liftsSnow} from '../light/creep'
import {stir,toneOf,type Soils} from '../light/dust'
import {reading} from '../land/reading'
import {emptySeat,grain,seating,type Region,type Seat,type Spot,type SurveyRequest,type SurveyResult} from '../simulation/survey'
import {worldFor,type Place,type WorldKey,type Theme} from '../simulation/worlds'
import {felledOn,offsetOn,sameChart} from '../simulation/stations'
import {spare,summon} from './crew'
import {arrivalSurvey} from './reseat'
import {initialSurvey} from '../simulation/launch'
import {spread} from '../genesis/natives'
import {keepTrees,treesOf} from '../simulation/trees'
import {rehearse} from './rehearse'
import {reveal,type Part} from './reveal'
import {fall} from '../land/curve'
import {TransformNode} from '@babylonjs/core/Meshes/transformNode'
import type {Built} from './slices'
import {trackFlight,viewCourse,type TrackedCourse} from '../renderer/motionDetail'
import {overlapGrass} from '../renderer/grassFlight'
import {clamp,local} from '../simulation/frames'
import {airColours,transport} from '../simulation/weather'
import type {Environment} from '../simulation/worlds'
import {createFallout} from './fallout'
import type {PlanetWeather} from './planet'
import {needGround,revealWeight} from './handover'

export const surfaceLens={
 forest:[5.44,1.28,56,.82,-.03],
 alpine:[3.61,1.413,61,.75,0],meadow:[3.57,1.413,61,.75,0],
 badlands:[4.73,1.39,61,.75,0],ice:[6.01,1.39,61,.75,0],
 marsh:[1.83,1.218,45,.77,0],dune:[3.61,1.413,61,.75,0],
 ocean:[2.28,1.33,52,.75,0],spaceport:[3.065,1.36,61,.75,0],
 snowport:[3.91,1.22,68,.823,-.09],dustport:[1.292,1.288,68,.816,-.048],
}
/** What fills the seas of a world. Worlds without an entry have salt water. */
const liquid:Partial<Record<Theme,Sea>>={marsh:seas.estuary}
/** Development only: `?sea=methane` fills a world with another liquid. */
const trialSea=():Sea|undefined=>import.meta.env.DEV?seas[new URLSearchParams(location.search).get('sea') as keyof typeof seas]:undefined
/** Start moving the vegetation survey this far above ground. */
const roamingHeight=13500
/** Metres from the middle of its chart at which a ground is out of sight for
 * good, and height below which a ship needs one. */
const gone=(key:WorldKey)=>key.port?surveyReach(true):30000,needed=15600
const unbroken:readonly never[]=[]
const mist:Record<Theme,Triple>={
 alpine:[.63,.687,.698],dune:[.806,.606,.432],ice:[.729,.814,.865],
 meadow:[.71,.746,.713],badlands:[.66,.48,.365],marsh:[.511,.607,.539],ocean:[.578,.711,.764]
}

// The renderer receives one immutable planet description per flight. Terminate
// the old producer before accepting a different seed. A late reply from that
// worker can never replace the new planet or invalidate a checkpoint.
// A flight changes its chart every 10 km or so. Then only the ground is new.
function region(scene:Scene,camera:Camera,world:WorldKey,onFailure:(s:string)=>void,start:Spot){
 // Ground stands as soon as its survey is here. The port and plants follow.
 let whole=world.theme==='ocean',standing=false,ported=false
 // A port's deck is solid from the start. A ship close above it must see it,
 // at least in its simple version.
 let close=false,retired=false,fieldSeen=false
 let enterPort=revealWeight(.65)
 let portShare=0
 let wings:TransformNode|undefined,hub:Built<typeof createPort>|undefined
 // What stands in for the port until it is built.
 let sketch:ReturnType<typeof distantPort>|undefined
 // The survey and the ground under plants arrive in any order.
 let seated=0
 let seat={step:seating.step,...emptySeat(world.theme==='ocean'?0:seating.rows**2)}
 // Plants stand around the middle of a survey. When the ship has come some way
 // from there, a second ground around the ship is made out of sight, with the
 // same plants wherever the two overlap, and takes the place of the first.
 let middle=start,grounds=0
 let coming:{at:Spot,id:number,world:WorldKey,restart?:boolean,data?:Region,land?:ReturnType<typeof createLand>,seat?:Seat,stop?:ReturnType<typeof reveal>,settlement?:{guide?:RawTexture}}|undefined
 /** The world on the chart that the ground lies on, and how often that changed. */
 let chart=world,turns=0
 /** Tiles made lately. A new ground asks for the same ones as the last. */
 const made=new Map<string,TileData>(),keep=360
 const nameOf=({place}:WorldKey,{level,x,z}:TileKey)=>`${place}:${level}:${x}:${z}`
 let current=0,tileRoute=0,rocks:Rocks|undefined,closeup:Region|undefined
 const observer=new Vector3(),course=new Vector3()
 let fallout:ReturnType<typeof createFallout>|undefined
 const localAir=(a:Environment)=>{
   const dust=pipelineOf(scene)?.frame.dust
   return {local:{dust_kg_m3:a.dust_kg_m3,lying:dust?.lying??0},colours:airColours(a,dust?.tone??toneOf(.5,.63))}
 }
 let soils:{of:Region,read:Soils}|undefined
 const soilsOf=(of:Region)=>(soils?.of===of?soils:soils={of,read:reading(groundData(chart,of))}).read
 let data:Region|undefined,land:ReturnType<typeof createLand>|undefined,
     port:Built<typeof createPort>|undefined,ocean:ReturnType<typeof createOcean>|undefined
 // Ebb water belongs to the sea mesh. Higher still pools have their
 // own free surface at the height of the visible terrain triangles.
 function poolLevel(x:number,z:number){
   if(!data)return
   const h=land?.displayedHeight(x,z)??elevation(data,x,z)
   return h>data.sea+1.6?h:undefined
 }
 function poolAt(x:number,z:number){
   const depth=land?.liquidAt?.(x,z)
   return depth&&poolLevel(x,z)!==undefined?depth:0
 }
 const pools=world.globe?inlandWater(scene,poolAt,(x,z)=>land?.liquidAt?.(x,z)?poolLevel(x,z):undefined):undefined
 let transit:Built<typeof regionalTransit>|undefined
 let boroughs:Built<typeof neighbourhoods>|undefined
 let flights:Built<typeof airTraffic>|undefined
 let districts:Built<typeof buildDistricts>|undefined
 let sounding:Sounding|undefined
 let streetscape:ReturnType<typeof createStreetscape>|undefined
 let approach:ReturnType<typeof approachLights>|undefined
 let warning:ReturnType<typeof signalOptics>|undefined
 let scrub:ReturnType<typeof extraction>|undefined
 let airlight:ReturnType<typeof valleyAir>
 let working=false,issued=0,turnaround=0,priorDelay=0
 let arrived:Region|undefined
 let regionalRequested=false
 let focus:[number,number]|undefined
 function receive(reply:SurveyResult){
   if(reply.kind==='failure'){onFailure(reply.message);return}
   if(reply.kind==='tile'){
     const from=(reply.to??0)===tileRoute?chart:coming&&reply.to===coming.id?coming.world:undefined
     if(!from)return
     const name=nameOf(from,reply.tile)
     // The oldest goes first, so the map holds about what one ground keeps.
     made.delete(name);made.set(name,reply.data)
     if(made.size>keep)made.delete(made.keys().next().value!)
     tileGround(reply.to)?.receive(reply.tile,reply.data);return
   }
   if(reply.kind==='rocks'){
     rocks=reply.rocks
     // The first ground is drawn before anything is built for its rocks.
     if(standing)land?.receiveRocks(rocks)
     coming?.land?.receiveRocks(rocks)
     return
   }
   if(reply.kind==='rubble'){groundOf(reply.to)?.receiveRubble(reply.tile,reply.data);return}
   if(reply.kind==='gravel'){tileGround(reply.to)?.receiveGravel(reply.x,reply.z,reply.pixels);return}
   if(reply.kind==='seat'){
     if(coming){coming.seat=reply;replace();return}
     seat.heights.set(reply.heights,reply.from*seating.rows)
     seat.cover.set(reply.cover,grain*reply.from*seating.rows);seated+=reply.heights.length
     return
   }
   // The crew keeps these for itself.
   if(reply.kind==='paint'||reply.kind==='ground')return
   const d=reply.data
   // Closer looks at a chart that the flight has left.
   if((reply.kind==='region'||reply.kind==='detail')&&reply.to!==turns)return
   if(reply.kind==='region'){if(sounding)sounding.regional=d;return}
   if(reply.kind==='detail'){
     // A worker may finish during a long draw. Test this window against
     // the next flight pose before building its contact mesh and plants.
     arrived=d;working=false
     return
   }
   if(coming&&world.theme==='ocean'){
     change(coming,d)
     ocean?.setSeabed(undefined,d.sea,true);ocean?.setSeabed(d,d.sea,false,chart.place)
   }else if(coming){
     coming.data=d;coming.land=lay(d,coming.at,coming.id,reply.kind==='terrain'?reply.made:undefined)
     coming.land.root.setEnabled(false)
     if(rocks)coming.land.receiveRocks(rocks)
     replace()
   }else raise(d,reply.kind==='terrain'?reply.made:undefined)
 }
 let settlement:{guide?:RawTexture}={}
 /** The ground that asked for a tile, if it is still there. */
 // Tile and gravel IDs follow the resident grid. Vegetation, rubble and
 // survey replies still belong to a single, replaceable local window.
 const tileGround=(id=0)=>id===tileRoute?land:id===coming?.id?coming.land:undefined
 const groundOf=(id=0)=>id===current?land:id===coming?.id?coming.land:undefined
 function digs(d:Region,target:WorldKey){
   if(!d.site)return
   const dug=d.site.districts.some(b=>b.openGround)?foundations(portTheme(target.theme)):[]
   // Every landscape window must cut the same opening in both the
   // coarse landscape and the close triangles, including during a rebase.
   for(const [x,z,,,c,s,,a,b] of d.site.capital?.basins??[]){
     const u=a+8,v=b+8
     dug.push(foundation([[-u,-v],[u,-v],[u,v],[-u,v]].map(([i,j]):[number,number]=>[x+c*i+s*j,z-s*i+c*j])))
   }
   return dug.length?dug:undefined
 }
 const sound=(d:Region):Sounding=>({base:d,site:d.site,sea:d.waves.length?d.sea:undefined,port:chart.port,place:chart.place})
 /** Mist and cloud shade are laid out from the middle of the drawn chart. This is
  * how far to shift them, so that a new chart doesn't change those over the ship. */
 const slip:[number,number]=[0,0]
 let state:Tick['craft']['state']|undefined
 /** Where the port stands on the drawn chart, in metres east and south, and how
  * its own axes are turned there. Nothing on the chart of the port. */
 let seen:{x:number,z:number,cos:number,sin:number}|undefined
 function settle(){
   for(const node of [wings,sketch?.root])if(node){node.position.x=seen?.x??0;node.position.z=seen?.z??0;node.rotation.y=seen?-Math.atan2(seen.sin,seen.cos):0}
   const near=chart.port||!!seen
   wings?.setEnabled(ported&&near)
   sketch?.root.setEnabled(near)
 }
 /** From now on the flight is over the ground that was coming. */
 function change(next:NonNullable<typeof coming>,d:Region,waves?:PoolFrame){
   data=d;middle=next.at;current=next.id;coming=undefined
   if(next.world===chart){
     if(waves)land?.setWaves(waves)
     if(sounding)sounding.base=d
     return
   }
   if(state){
     const from=offsetOn(chart.place,state),to=offsetOn(next.world.place,state)
     // Align only when the incoming ground is actually revealed. Preparation
     // can begin kilometres earlier and can be cancelled by a turn. Above
     // the horizon one or both offsets can be infinite, with no common
     // surface. Let the new land keep its own origin on that descent.
     if(Math.hypot(...from)<gone(chart)&&Math.hypot(...to)<gone(next.world)){
       slip[0]+=to[0]-from[0];slip[1]+=to[1]-from[1]
       if(waves&&chart.place&&next.world.place)
         land?.setWaves(carryPool(waves,chart.place,next.world.place,from,to))
     }else slip[0]=slip[1]=0
   }
   pools?.restart(land)
   chart=next.world;turns++
   const neighbor=neighborOf(chart,world)
   seen=neighbor?.home?neighbor:undefined
   focus=closeup=arrived=undefined;working=regionalRequested=false;turnaround=priorDelay=0
   sounding=sound(d)
 }
 /** One plan of the site serves every survey, and what is built from it stays. */
 let town:Region['site']
 function lay(d:Region,at:Spot,to:number,work?:Groundwork){
   const target=coming?.world??chart
   const neighbor=neighborOf(target,world),plan=neighbor?.home?town:d.nearby
   const takePort=target.port&&(!world.port||!sameChart(world.place,target.place))
   if(takePort&&coming)coming.settlement={}
   if(target.port&&!takePort)town??=d.site
   const site=target.port&&!takePort?town:d.site
   if(target.port&&!site)throw Error('Settlement survey missing')
   const data={...groundData(target,{...d,site},at,neighbor&&plan?neighbor.land(plan):undefined),site}
   const ask=(tile:TileKey)=>{
     const known=made.get(nameOf(target,tile))
     // Asked from inside a frame, so answer after it, as a worker would.
     if(known)queueMicrotask(()=>tileGround(to)?.receive(tile,known))
     else send({world:target,kind:'tile',tile,to})
   }
   const fresh=createLand(scene,data,ask,tile=>send({world:target,kind:'rubble',tile,to}),
     digs({...d,site},target),(x,z)=>send({world:target,kind:'gravel',x,z,to}),work,coming?.settlement??settlement,
     target===chart?land?.terrain:undefined)
   if(neighbor&&!neighbor.home&&plan)nearbyPort(fresh.root,neighbor,plan)
   return fresh
 }
 function raise(d:Region,made?:Groundwork){
   if(world.theme!=='ocean'){
      land=lay(d,middle,current,made)
      send({world,kind:'rocks'})
   }
   else flood(d)
   sounding=sound(d)
   data=d
   if(world.port&&!d.site)throw Error('Settlement survey missing')
   if(land&&wings)wings.parent=land.root
   if(land&&sketch){
     if(town)sketch.survey(town)
     sketch.root.parent=land.root
     sketch.root.setEnabled(true)
   }
 }
 // The first visible coast sets the water colour. Preparation over dry
 // ground may be several surveys away from that coast.
 let tintAtCoast=false
 function seaAt(d:Region){
   const own=trialSea()??liquid[chart.theme]??seas.ocean
   // Vertices hold height, moisture, rock and warmth. The middle one stands for the coast.
   const {east,south,vertices}=d,middle_=4*(Math.floor(south.length/2)*east.length+Math.floor(east.length/2))
   return world.globe&&own===seas.ocean?inClimate(own,vertices[middle_+3]):own
 }
 function flood(d:Region){
   ocean=createOcean(scene,seaAt(d))
   if(closeup&&focus)ocean.setSeabed(closeup,d.sea,true)
   ocean.setSeabed(d,d.sea,false,chart.place)
   if(land?.heights)ocean.setGround(land.heights,land.above,land.seabed)
 }
 let moved:{list:readonly Felled[],from?:Place,to?:Place,on:readonly Felled[]}|undefined
 /** The trees that the ship broke, on the drawn chart. */
 function brokenTrees({felled,setup}:Tick):readonly Felled[]{
   const {place}=chart
   if(!felled||sameChart(setup.place,place))return felled??unbroken
   if(moved?.list!==felled||!sameChart(moved.from,setup.place)||!sameChart(moved.to,place))
     moved={list:felled,from:setup.place,to:place,on:felledOn(setup.place,place,felled)}
   return moved.on
 }
 const tellTrees=()=>{if(land)keepTrees({world:chart,list:treesOf(land.plants,spread)})}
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
 function scenery(planted=false):Part[]{
   if(world.theme==='ocean')return []
   const plants:Part={
     idle:true,
     when:()=>!!land&&seated>=seat.heights.length,
     work:()=>land!.plant(seat),
     show(){land!.unveil();tellTrees()},
   }
   if(!world.port)return [plants]
   // The street worker can fetch its own modules alongside the survey.
   // Landing aids and the roof atlas need not wait for the city library.
   let terminal:typeof import('./terminal')|undefined
   let city:typeof import('./city')|undefined
   const failed=(e:unknown)=>{if(!retired)onFailure(String(e))}
   import('./terminal').then(m=>{terminal=m},failed)
   import('./cityEntry').then(m=>{if(!retired)m.prepareCity(theme,preparing)},failed)
   import('./city').then(m=>{if(!retired)city=m},failed)
   const location={...world,seed:designSeed(world)}
   const initial=planted?data:undefined,firstLand=planted?land?.data:undefined
   const web=webOf(scene),theme=portTheme(world.theme)
   const site=wings=new TransformNode('Settlement',scene)
   site.setEnabled(false)
   web?.hide(site)
   // Both port models used to be constructed and drawn behind the opaque
   // launch screen. In flight the lighter one remains the immediate view.
   const preparing=scene.getEngine().getRenderingCanvas()?.dataset.launch==='preparing'
   if(preparing)substances(scene)
   else{
     sketch=distantPort(scene,world)
     sketch.root.setEnabled(false)
   }
   let skies:TransformNode|undefined
   let belt:Built<typeof buildDistricts>
   // The order matters. A port finds the roads of its surroundings in the scene
   // and builds what stands along them, so the districts come first. It
   // stands on levelled land and needn't wait for the ground under plants, only for
   // that on screen, which would come later otherwise.
   return [{
     idle:true,
     when:()=>!!land&&!!terminal,
     *work(){districts=belt=yield* terminal!.buildDistricts(scene,location,town!.districts,firstLand??land!.data,site)},
   },{
     idle:true,
     when:()=>standing,
     *work(){
       hub=yield* world.theme==='ice'?terminal!.createArctic(scene,site):world.theme==='badlands'?terminal!.createCopper(scene,site):terminal!.createPort(scene,world.theme,site)
       const plan=town!
       hub.root.position.y=plan.base
       yield
       streetscape=terminal!.createStreetscape(scene,site,location,plan.districts,belt)
       yield
       if(world.theme!=='alpine')warning=terminal!.signalOptics(scene,hub!.root)
       scrub=terminal!.extraction(scene,hub!.root,theme)
       approach=terminal!.approachLights(scene,hub!.root,theme,hub!.receiving)
       port=hub!
     },
     meshes:()=>site.getChildMeshes(false,mesh=>!skies||!mesh.isDescendantOf(skies)),
     trial:()=>rehearse(site,skies),
     // The next stage can prepare ray geometry while shaders warm up.
     // Keep the old port while the replacement cannot yet cast shadows.
     show(){},
   },{
     idle:true,
     *work(){if(web)yield* web.prepare(site)},
     show(){web?.show(site);ported=true;settle()},
   },...planted?[]:[plants],{
     idle:true,
     *work(){
       skies=new TransformNode('Air traffic',scene)
       skies.parent=hub!.root;skies.setEnabled(false)
       web?.hide(skies)
       const plan=initial??data!
       if(plan.flights?.length)flights=yield* terminal!.airTraffic(scene,skies,world.theme,plan.flights,plan.site!.base)
       if(web)yield* web.prepare(skies)
     },
     meshes:()=>skies!.getChildMeshes(),
     trial:()=>rehearse(skies!),
     show(){skies!.setEnabled(true);web?.show(skies!)},
   },{
     // Keep the airborne approach live while the regional street library
     // arrives, using the same survey as the physical settlement.
     idle:true,
     // During first assembly the worker queue can start on the street
     // library while flight hardware finishes linking shaders. The
     // terminal snapshot precedes the last regional models. Check their
     // own finished buffers even when the departure camera faces away.
     ...(preparing?{show(){},preflight:true}:{}),
     when:()=>!!city&&(!town?.stationBoxes?.length||seated>=seat.heights.length),
     *work(){
       const plan=town!
       if(plan.stationBoxes?.length){
         transit=yield* city!.regionalTransit(scene,site,{...firstLand??land!.data,seat,seed:location.seed},plan,hub!.hardware)
         yield
       }
       boroughs=yield* city!.neighbourhoods(scene,site,plan,theme,hub!.hardware,hub!.receiving?hub!.root:undefined,sketch?.entry)
       if(sketch)yield* sketch.releaseCity()
       sketch?.dispose();sketch=undefined
     },
   }]
 }
 /** Plant the ground that is coming, then let it take over between two frames. */
 function replace(){
   const next=coming
   if(!next?.land||!next.seat||next.stop)return
   const fresh=next.land,{heights,cover}=next.seat
   // Recentring the survey doesn't change the physical tile lattice. A
   // different planetary chart, however, has different axes and origins.
   const shared=!!fresh.terrain&&fresh.terrain===land?.terrain
   // Both stands must use the same chart coordinates and live tile ledger.
   // A changing bearing, a stop or a zoom does not invalidate a plot.
   // Leave room for the next terrain before the old survey reaches its rim.
   const previousGrass=()=>{
     if(!shared||next.world!==chart||!chart.globe||chart.port||chart.town||!land?.root.isEnabled())return
     const {x,z}=land.root.position
     if(Math.max(Math.abs(x+middle[0]),Math.abs(z+middle[1]))>=seating.half*seating.step-1024)return
     return land.grass
   }
   const previous=()=>!shared&&next.world===chart&&land?.root.isEnabled()?land.handoff:undefined
   const settled=()=>{
     if(!canReplace(fresh.tiles,land?.tiles))return false
     const source=previous()
     return !source||!!fresh.handoff?.fits(source)
   }
   const atmosphere=airlight
   let transfer:(()=>void)|undefined
   // The existing terrain stays visible until the complete new stand
   // passes the draw checks. Use spare time between frames to copy roots,
   // merge worker results and build the hidden buffers. Only a frame
   // boundary may publish the new land or touch the flight camera.
   next.stop=reveal(scene,settled,()=>false,[{idle:shared,*work(){
       yield* fresh.plant({step:seating.step,heights,cover},next.world===chart?land?.plants:undefined)
       const lawn=fresh.grass
       if(lawn)yield* overlapGrass(()=>scene.getFrameId(),()=>!lawn.ready&&!!previousGrass()?.visible)
       if(atmosphere&&next.world===chart)transfer=atmosphere.prepare(next.data!)
     },
     meshes:()=>fresh.root.getChildMeshes(),
     show(){
     const old=land!
     const data=next.data!
     const source=previous()
     if(source)fresh.handoff?.inherit(source)
     const grass=previousGrass()
     if(grass)fresh.grass?.inherit(grass.offer)
     if(shared)fresh.takeTerrain()
     else tileRoute=next.id
     land=fresh;change(next,data,old.waves)
     if(next.settlement||world.port&&!chart.port&&!chart.town){
       // Swap the city only after the incoming chart has actual ground.
       // Reuse the live workers, air, ocean and tile handoff above.
       removePort()
       world=chart
       if(next.settlement){
         settlement=next.settlement;town=data.site
         seat={step:seating.step,heights,cover};seated=heights.length
         conceal=assemble(true)
         if(sketch&&town)sketch.survey(town)
       }
     }
     if(focus&&closeup)land.setDetail(closeup,old.contactShare)
     if(wings){wings.parent=land.root;settle()}
     if(sketch){sketch.root.parent=land.root;settle()}
     ocean?.setSeabed(focus?closeup:undefined,data.sea,true);ocean?.setSeabed(data,data.sea,false,chart.place)
     if(land.heights)ocean?.setGround(land.heights,land.above,land.seabed)
     if(transfer&&airlight===atmosphere)transfer()
     else {airlight?.dispose();airlight=undefined}
     land.root.setEnabled(old.root.isEnabled())
     land.unveil();tellTrees();old.dispose()
   }}],e=>onFailure(String(e)))
 }
 let moving=surveyMotion(),turn=surveyTurn()
 /** Ask for the ground ahead once the ship is far from the middle of this one. */
 function advance({setup,craft,air}:Tick,east:number,south:number,velocity:Triple){
   const travel=moving(middle,east,south,velocity,craft.state.time_s)
   if(travel)workers.travel(Math.hypot(...velocity))
   const rate=turn(velocity,craft.state.time_s,!sameChart(setup.place,chart.place))
   if(!whole||coming)return
   let next=chart
   if(!sameChart(setup.place,chart.place)){
     next=sameChart(setup.place,world.place)?world:worldFor(setup)!;
     [east,south]=offsetOn(next.place,craft.state)
     velocity=chartVelocity(next.place,craft.state)
   }else if(!travel)return
   const at=nextSurvey(middle,east,south,velocity,next!==chart,air?.ground_m===undefined?undefined:craft.altitude_m-air.ground_m,surveyReach(next.port),rate)
   if(!at)return
   coming={at,id:++grounds,world:next}
   workers.move(at,next)
 }
 function assemble(planted=false){
   const parts=scenery(planted)
   return reveal(scene,()=>standing,()=>close&&!ported&&!sketch?.stands,[...parts,{*work(){whole=true}}],e=>onFailure(String(e)))
 }
 let conceal=assemble()
 function removePort(){
   conceal()
   streetscape?.dispose();warning?.dispose();approach?.dispose();scrub?.dispose()
   transit?.dispose();boroughs?.dispose();sketch?.dispose()
   if(!port){hub?.dispose();wings?.dispose(false,true)}
   flights?.dispose();port?.dispose();districts?.dispose();settlement.guide?.dispose()
   streetscape=warning=approach=scrub=transit=boroughs=sketch=hub=wings=flights=port=districts=town=undefined
   settlement={};ported=fieldSeen=close=false;portShare=0;enterPort=revealWeight(.65)
 }
 const workers=summon(world,receive,onFailure,start)
 const send=(q:SurveyRequest)=>workers.ask(q)
 function releaseDetail(){
   focus=closeup=undefined;land?.setDetail()
   if(sounding)sounding.detail=undefined
   if(data)ocean?.setSeabed(undefined,data.sea,true)
 }
 function update(sample:Tick,time:number,sun:Vector3,power:number,low:boolean,distance:number,foot:number,dt:number,eye:Vector3,panel:number,stoppedAt=sample.craft.state.time_s,path?:LensPath,tracked?:TrackedCourse){
   const {air,craft}=sample
   if(world.port)workers.departure(low&&scene.getEngine().getRenderingCanvas()?.dataset.launch==='preparing')
   if(panel>.3&&sounding&&!regionalRequested&&world.theme!=='ocean'){
     send({world:chart,kind:'region',to:turns});regionalRequested=true
   }
   const a=air?.environment
   const same=sameChart(sample.setup.place,chart.place)
   const [east,south]=same?a?.offset_m??[0,0]:offsetOn(chart.place,craft.state)
   // Where the ship is among the buildings only counts on their own chart.
   const docked=chart.port&&same
   const clearance=craft.altitude_m-(air?.ground_m??0)
   const nearBay=docked?access(sample,dockTime(sample)):undefined
   const sheltered=nearBay?.inside ?clamp((180+(nearBay.bay.capital?.roof??100)-craft.altitude_m)/19):0
   const weather:PlanetWeather={
     theme:chart.theme,seconds:time,cloud:a?.cloud??0,wind_m_s:a?.wind_m_s??[0,0,0],
     selectedAt_m:a&&sample.setup.weather!==undefined?craft.altitude_m:undefined,
     visibility_m:a?.visibility_m??80000,precipitation:(a?.precipitation??0)*(1-sheltered),
     base_m:a?.cloud_base_m,top_m:a?.cloud_top_m,kind:a?.cloud_kind,
     clouds:a&&{kg_m3:a.cloud_kg_m3,cell_m:a.cloud_cell_m,convection:a.convection,shear_m_s:a.cloud_shear_m_s,cirrus:a.cirrus,
       rolls:a.rolls,anvil:a.anvil,veil:a.veil,wave:a.wave,middle:a.middle},
     ...world.globe&&a?localAir(a):{}
   }
   const previous=state
   state=craft.state
   // Picture tests must set precipitation before the terrain, particles
   // and atmospheric scattering consume the same conditions.
   let temperature=a?.temperature_k??293
   const staged=import.meta.env.DEV?(window as {__weather?:{rain?:number,snowfall?:number,sky?:Partial<PlanetWeather>}}).__weather:undefined
   if(staged){
     Object.assign(weather,staged.sky)
     const rain=clamp((staged.rain??0)/22), snow=clamp((staged.snowfall??0)/7)
     const falls=rain+snow
     if(falls>0){
       weather.precipitation=clamp(falls)*(1-sheltered)
       weather.cloud=Math.max(weather.cloud,clamp(3*falls))
       temperature=275.15-4*snow/falls
     }
   }
   const [x,y,z]=weather.aloft_m=transport(world.globe?'globe':world.theme,time,weather.wind_m_s)
   weather.transport_m=[x+slip[0],y,z+slip[1]]
   const active=low&&!!a&&Math.hypot(east,south)<gone(chart)
   // A reversal or a fast transit can cross a chart before its survey
   // finishes. Drain that survey, then discard it before revealing anything.
   if(coming?.land&&coming.seat&&!sameChart(coming.world.place,sample.setup.place)){
     coming.stop?.();coming.land.dispose();coming.settlement?.guide?.dispose();coming=undefined
   }
   if(land)land.root.setEnabled(active)
   // The map may already be in orbit while the craft is close to landing.
   // Prepare on the descent path even if the pilot is looking at the map.
   let approachingPort=false
   if(!active&&land&&a&&clearance<48000&&Math.hypot(east,south)<gone(chart)){
     const velocity=chartVelocity(chart.place,craft.state)
     if(needGround(clearance,velocity[1])){
       approachingPort=!!chart.port&&velocity[1]<0
       observer.set(east,craft.altitude_m+foot,south)
       course.set(...velocity)
       land.warm(observer,course)
       if(coming?.land){
         const destination=coming.world.place
         const [x,z]=offsetOn(destination,craft.state)
         observer.set(x,craft.altitude_m+foot,z)
         course.set(...chartVelocity(destination,craft.state))
         coming.land.warm(observer,course)
       }
       advance(sample,east,south,velocity)
     }
   }
   if(active)land?.fell(brokenTrees(sample),craft.state.time_s)
   const wet=active&&!!data&&seesWater(data,east,south,craft.altitude_m+foot,eye,weather.visibility_m)
   // A dry launch can prepare the water layout for a quick turn towards
   // the coast. Only a visible sea may draw, advance waves or wet the land.
   const opening=active&&(wet||!!data?.waves.length)&&
     scene.getEngine().getRenderingCanvas()?.dataset.launch==='preparing'
   if((wet||opening&&standing)&&!ocean){flood(data!);tintAtCoast=!wet}
   if(wet&&ocean&&tintAtCoast){ocean.tint(seaAt(data!));tintAtCoast=false}
   if(ocean)ocean.root.setEnabled(wet)
   // A higher-detail contact mesh is requested on demand, with one request
   // in flight. A moving window changes resolution, never collision authority.
   if(data&&a&&land){
     const near=active&&clearance<185&&distance<780
     const threshold=clearance<22?6:clearance<70?21:43
     let accepted:Region|undefined
     if(arrived){
       const d=arrived
       arrived=undefined
       priorDelay=turnaround
       turnaround=craft.state.time_s-issued
       const at=near&&usefulContact(d,east,south,focus,threshold)
       if(at){
         focus=at;closeup=accepted=d
       }
     }
     const delta=focus?Math.max(Math.abs(focus[0]-east),Math.abs(focus[1]-south)):Infinity
     const limit=surveyReach(chart.port)-(chart.port?128:61)
     if(!working&&near&&Math.max(Math.abs(east),Math.abs(south))<limit){
       const step=previous?craft.state.time_s-previous.time_s:0
       const next=nextContact(east,south,chartVelocity(chart.place,craft.state),threshold,turnaround,limit,
         focus,step,previous&&chartVelocity(chart.place,previous),priorDelay)
       if(next){
         issued=craft.state.time_s
         working=true;send({world:chart,kind:'detail',east:next[0],south:next[1],to:turns})
       }
     }
     // Once a new centre is known, the next sample can run on the worker
     // during this upload. Still install this one on the current frame.
     if(accepted){
       if(sounding)sounding.detail=accepted
       ocean?.setSeabed(accepted,accepted.sea,true)
       land.setDetail(accepted)
     }
     if(focus&&(!near&&clearance>224||delta>=contactReach))releaseDetail()
   }
   if(land&&active){
      const lift=docked&&port?.receiving?.update(east,south,craft.altitude_m-180,nearBay?.handling??0)||0
      if(docked&&port?.receiving){
        const metadata=port.root.metadata??={}
        port.receiving.signal=nearBay
        warning?.update(nearBay)
        metadata.doorCycle=port.receiving.progress
      }
      const velocity=chartVelocity(chart.place,craft.state)
      // The display follows its subject. Contact, the survey handoff and
      // the pilot's flight below continue to use the craft's own velocity.
      const observed=viewCourse(velocity,tracked)
      trackFlight(scene,craft.state.time_s,observed)
      const altitude=craft.altitude_m+foot+lift
      for(const ground of [land,coming?.land]){
        if(!ground)continue
        // Each chart has its own origin. Looking up the old coordinates
        // on the new chart can put the detailed tiles 10 km off target.
        const other=coming?.land===ground&&coming.world!==chart?coming.world:undefined
        const [x,z]=other?offsetOn(other.place,craft.state):[east,south]
        // Avoid waking the entire city on a paused frame. Terrain changes
        // update their own bounds with the current world matrix.
        const origin=ground.root.position
        if(origin.x!==-x||origin.y!==-altitude||origin.z!==-z)origin.set(-x,-altitude,-z)
        observer.set(eye.x+x,eye.y+altitude,eye.z+z)
        course.set(...(other?chartVelocity(other.place,craft.state):observed))
        ground.follow(observer,2*Math.tan(camera.fov*.5)/scene.getEngine().getRenderHeight(),course,path)
        ground.update(time,weather,sun)
      }
      if(clearance<roamingHeight)advance(sample,east,south,velocity)
      if(!standing)close=docked&&clearance<60
      if(!standing&&land.tiles?.covered&&rocks)land.receiveRocks(rocks)
      standing=!!land.tiles?.covered
      if((port||sketch)&&(chart.port||seen)&&town){
        // Far ground sinks with the planet. The port sinks as a whole, never
        // further than the ground under its nearest edge.
        const away=Math.hypot(land.root.position.x+(seen?.x??0),land.root.position.z+(seen?.z??0))-Math.hypot(...portHalfExtents(world.theme))
        const level=town.base-fall(Math.max(0,away))
        if(sketch)sketch.root.position.y=level
        if(port)port.root.position.y=level
      }
      if(chart.port||chart.town){
        // The last ground followed above may belong to the next chart.
        // Traffic still occupies the drawn chart until that ground takes over.
        observer.set(eye.x+east,eye.y+altitude,eye.z+south)
        // Transport, windows and pedestrians use metres on the port chart.
        // Convert back through the port chart's rotation, including at
        // high latitudes. Observer altitude already includes deck motion.
        const {x:px,z:pz,cos,sin}=seen??{x:0,z:0,cos:1,sin:0}
        const x=observer.x-px,z=observer.z-pz
        const here=seen?{x:x*cos+z*sin,y:observer.y,z:z*cos-x*sin}:observer
        transit?.update(time,here)
        boroughs?.update(time,here,sun,weather.wind_m_s,{
          temperature,humidity:a?.humidity,cloud:weather.cloud,
          precipitation:weather.precipitation,visibility_m:weather.visibility_m,
        })
      }
      port?.update(time)
      flights?.update(time)
   }
   pools?.update(active?land:undefined,sample,time,east,south,foot,power,sun,stoppedAt)
   if(ocean&&data&&a&&wet){
     if(!land&&!same&&clearance<roamingHeight)advance(sample,east,south,[0,0,0])
     // Contact stops the physical clock. Continue just the spray and outgoing
     // ripple long enough to show the energy of the recorded impact.
     ocean.root.position.set(0,data.sea-craft.altitude_m-foot,0)
     ocean.update({tick:sample,time,offset:[east,south],
       clearance:Math.max(0,craft.altitude_m-data.sea),power,wind:a.wind_m_s,air_k:a.temperature_k,ice:data.ice,sun,waves:data.waves,
       contact:a.pool_m?undefined:waterStrike(air,stoppedAt)})
   }
   if(data&&active)airlight??=valleyAir(scene,camera,data,chart.theme,sun)
   const lumen=pipelineOf(scene)
   if(data&&active&&a&&lumen)fallout??=createFallout(lumen.frame)
   const [ex,ez]=[eye.x+east,eye.z+south]
   const aboveBed=active&&a&&data&&sheltered<1?eye.y+craft.altitude_m+foot-elevation(data,ex,ez):Infinity
   if(fallout){
     observer.set(ex,eye.y+craft.altitude_m+foot,ez)
     const speed=a?local(craft.state.position_m).project(a.relative_air_m_s):[0,0,0]
     const amount=active&&distance<9000?clamp(1-panel*1.7)*clamp((5500-observer.y)/1950):0
     fallout.update(weather,temperature,observer,speed,amount*(1-sheltered),aboveBed)
   }
   const dusty=lumen?.frame.dust
   if(dusty){
     if(active&&a&&data&&sheltered<1)stir(dusty,{air:a,at:[east,south],above_m:clearance,seconds:time,sunHeight:sun.y,cloud:weather.cloud,
       run:weather.transport_m??[0,0,0],floor:(x,z)=>elevation(data!,x,z)-craft.altitude_m-foot,
       thrust:power>.05?25+4*Math.max(0,40-clearance):0,soils:world.globe?soilsOf(data):undefined})
     else dusty.loss_per_km=dusty.fog_per_km=0
     const {creep,airborne,weather:lies}=lumen!.frame
     creep.dry=0
     if(a&&data&&aboveBed<highest_m){
       creep.clearance=aboveBed
       const high=a.steady_m_s??a.wind_m_s,lift=-craft.altitude_m-foot,soil=world.globe?soilsOf(data):undefined,ground=data
       const fresh=clamp(lies.snowDepth/.03),sandy=chart.theme==='dune'||chart.theme==='badlands'?1:0
       creep.at=[east,south];creep.lift=lift;creep.wind=[...a.ground_wind_m_s??[high[0],high[2]] as const]
       creep.run=[airborne.run[0],airborne.run[2]]
       creep.snow_m_s=liftsSnow(a.temperature_k);creep.sand_m_s=liftsSand
       // Rain and wet ground hold everything down.
       creep.dry=(1-clamp(1.6*(sample.ground?.wet??0)))*(1-clamp((a.rain_mm_h??0)/1.5))*(1-sheltered)
       if(Math.hypot(...creep.wind)>4)creep.creep.update(ex,ez,{
         height:(x,z)=>elevation(ground,x,z)+lift,
         loose(x,z,into){
           if(ocean&&elevation(ground,x,z)<ground.sea+.1)return void(into.snow=into.sand=0)
           soil?.go(x,z)
           into.snow=Math.max(fresh,soil?soil.cover(6):chart.theme==='ice'?1:0)
           into.sand=soil?clamp(soil.sand()+soil.pan()+.35*soil.cover(5))*(1-into.snow):sandy
         }},ground,lift)
     }
   }
   airlight?.update(active&&panel<.97&&sheltered<1,weather,eye,sun,east,craft.altitude_m+foot,south)
   if(docked)scrub?.update(sample,power)
   if(active){
     scene.fogColor.set(...weather.colours?.mist??mist[chart.theme])
     scene.fogDensity=clamp(2.1/weather.visibility_m,.000047,.00085)
     if(sheltered>0){
       const inside=nearBay?.bay.capital?.00137:.0026
       scene.fogDensity+=(inside-scene.fogDensity)*sheltered
       const f=scene.fogColor
       f.r+=(.151-f.r)*sheltered
       f.g+=(.216-f.g)*sheltered
       f.b+=(.262-f.b)*sheltered
     }
     const {x:px,z:pz,cos,sin}=seen??{x:0,z:0,cos:1,sin:0},ex=east-px+eye.x,ez=south-pz+eye.z
     const observerPosition:Triple=[ex*cos+ez*sin,craft.altitude_m+foot+eye.y,ez*cos-ex*sin]
     districts?.update(time,observerPosition)
     streetscape?.update(time,observerPosition,sun,weather.wind_m_s)
   }
   if(ported&&sketch&&!fieldSeen){
     // The old skyline dissolves only over a complete replacement, including
     // the moving roof of the berth. Offscreen work need not hold both.
     const lights=webOf(scene)
     portShare=active&&sketch.root.isEnabled()?enterPort(dt,!lights||lights.ready):1
     sketch.retire(portShare)
     if(portShare>=1){
       fieldSeen=true
       if(!sketch.retireField()){sketch.dispose();sketch=undefined}
     }
   }
   const share=sketch?portShare:1
   if(active&&land&&a&&docked)approach?.update(sample,time,sun.y,panel,share)
   if(!active||ocean&&!land)standing=!!data
   // Under an opaque reset panel, turns that skip the draw should still
   // assemble the destination. The first launch's builder has finished.
   const assemble=coming?.restart&&coming.stop?coming.stop.prepare:conceal.prepare
   return {weather,sounding,assemble,litPort:ported&&(!sketch||fieldSeen),portShare:share,ground:active?land?.root:undefined,apron:active&&chart.port?port?.root??(standing?wings:undefined):undefined,
     raySite:active&&seen?port?.root:undefined,
     incoming:approachingPort?port?.root:undefined,
     apronLevel:active&&chart.port?sketch?.root.position.y??port?.root.position.y??town?.base:undefined,
     fixed:active?land?.root??ocean?.anchor:undefined,
     terrain:active?land?.tiles:undefined,
     basin:land?.basin,
     ready:standing&&(!opening||!!(wet?ocean?.drawn:ocean?.prepared))&&(ported||!close||!!sketch?.stands),whole:whole&&!coming?.restart,detail:!!focus}
 }
 return {get world(){return chart},update,
  /** An explicit reset must start on its own terrain. Normal flight can
   * keep using a different chart while the next one is being assembled. */
  canReuse(next:WorldKey){
    return whole&&!!data&&!coming&&chart.theme===next.theme&&samePlanet(chart,next)&&sameChart(chart.place,next.place)&&
      next.port===chart.port&&next.town===chart.town
  },
  restart(t:Tick){
    // A jump isn't a turn or a bank. Drop that history and check the real
    // flight pose, which can be kilometres from a saved launch position.
    moving=surveyMotion();turn=surveyTurn()
    slip[0]=slip[1]=0
    fallout?.restart()
    ocean?.restart()
    pools?.restart(land)
    if(land?.waves)land.setWaves()
    issued=t.craft.state.time_s;turnaround=priorDelay=0
    const offset=t.air?.environment?.offset_m
    // The camera reads sounding before the next update. A patch at the
    // old stand must not set the floor for the newly accepted position.
    if(focus&&(!offset||Math.max(Math.abs(focus[0]-offset[0]),Math.abs(focus[1]-offset[1]))>=contactReach||
      t.craft.altitude_m-(t.air?.ground_m??0)>224))releaseDetail()
    const at=arrivalSurvey(chart,middle,offset,t)
    if(at[0]===middle[0]&&at[1]===middle[1])return
    // Keep the city, crews and chart-local meshes. A reset can only expose
    // the new view once its plants and water window have actually arrived.
    coming={at,id:++grounds,world:chart,restart:true}
    workers.move(at,chart)
  },
  /** Whether this ground still serves a flight, or can bring the next one. */
  serves(t:Tick){
    const next=worldFor(t.setup)
    if(!next||!samePlanet(world,next))return false
    // Some flights begin over the same land without its port.
    if(!next.place&&next.port!==world.port)return false
    if(sameChart(next.place,chart.place))return true
    const {altitude_m,state}=t.craft
    const clearance=altitude_m-(t.air?.ground_m??0)
    if(altitude_m>needed){
      // Never wait for the visible handoff before warming ground on a
      // steep descent. The orbital image still covers us here, but an
      // obsolete chart cannot follow a ship beyond its survey extent.
      if(!t.air?.environment||clearance>=48000||!needGround(clearance,chartVelocity(next.place,state)[1]))return true
      return Math.hypot(...offsetOn(chart.place,state))<gone(chart)
    }
    return whole&&Math.hypot(...offsetOn(chart.place,state))<gone(chart)
  },
  /** Warm ground that steams, 0 to 1, on the axes of the chart. */
  heatAt(east:number,south:number){if(!data||!world?.globe)return 0;const soil=soilsOf(data);soil.go(east,south);return soil.heat()},
  poolAt,
  get sounding(){return sounding},get displayedHeight(){return land?.displayedHeight},get fleet(){
    return port&&chart.port&&data?{routes:port.routes,flights:flights?.routes,base:data.site!.base}:undefined
 },dispose(){
    retired=true;removePort();coming?.stop?.();coming?.land?.dispose();coming?.settlement?.guide?.dispose();workers.dispose()
    airlight?.dispose();fallout?.dispose();land?.dispose();pools?.dispose();ocean?.dispose()
 }}
}
export function createSurface(scene:Scene,camera:Camera,report:(s:string)=>void){
 let current:ReturnType<typeof region>|undefined
 const incoming=cityApproach()
 const dispose=()=>{incoming.clear();current?.dispose();current=undefined}
 const canReuse=(setup:Tick['setup'],previous?:Tick['setup'])=>{
   if(!current||!previous||!sameChart(setup.place,previous.place)||
     !sameChart(setup.startPlace,previous.startPlace))return false
   const world=worldFor(setup)
   return !!world&&current.canReuse(world)
 }
 const restart=(t:Tick,previous?:Tick['setup'])=>{
   incoming.clear()
   if(!current)return
   if(!needsSurface(t)||!canReuse(t.setup,previous))return dispose()
   // Only the accepted reset can release a speculative crew. During a
   // pending jump the old flight may render many more frames.
   spare(worldFor(t.setup))
   current.restart(t)
 }
 const set=(t:Tick)=>{
   incoming.watch(t)
   if(!needsSurface(t)){
     // The orbital atlas already covers the whole body. Never queue a
     // city or grow a stand of trees below a distant spacecraft.
     current?.dispose();current=undefined;return
   }
   if(!current?.serves(t)){
     const world=worldFor(t.setup)
     const at=world&&arrivalSurvey(world,initialSurvey(t.setup),t.air?.environment?.offset_m,t)
     current?.dispose();current=world&&at?region(scene,camera,world,report,at):undefined
   }
   return current
 }
 return {set,canReuse,restart,dispose}
}
