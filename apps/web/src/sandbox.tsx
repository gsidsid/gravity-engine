import { kestrelDeck, themed } from './sandbox/avionics/deck'
import { themeFor, themeStyle } from './sandbox/avionics/theme'
import { engines, equipment } from './sandbox/avionics/vehicle'
import { flightMonitor, sounding, type Warnings } from './sandbox/avionics/alerts'
import type { SurfaceMark } from './sandbox/avionics/waypoint'
import type { PartMenu } from './sandbox/flightdeck/panel'
import type { Switches } from './sandbox/flightdeck/regulation'
import { switchForKey, type Contact } from './sandbox/flightdeck/selectors'
import { runwayStart } from './sandbox/simulation/rollout'
import { runwayMark } from './sandbox/flightdeck/runway'
import {airframe} from './sandbox/transmission'
import { Arrivals } from './sandbox/berths/landing'
import { finalApproach } from './sandbox/berths/final'
import { createDeparture } from './sandbox/berths/departure'
import { access, dockTime } from './sandbox/berths/operations'
import { createRoot } from 'react-dom/client'
import { Component,useEffect,useRef,useState,type PointerEvent,type ReactNode,type RefObject } from 'react'
import { Aperture,ArrowDown,ArrowUp,Box,Globe2,ChevronLeft,ChevronRight,Download,Ellipsis,Flame,Focus,History,Maximize,Minimize,Orbit,Pause,Play,RotateCcw,Save as SaveIcon,Volume2,VolumeX,Target,Compass,X,Check,Scan,Plane,TriangleAlert,LocateFixed } from 'lucide-react'
import '@fontsource-variable/inter'
import '@fontsource/ibm-plex-mono/latin-400.css'
import './sandbox.css'
import './sandbox/flightdeck/flightdeck.css'
import {HullEditor} from './sandbox/shipyard'
import type {Camera,Display} from './sandbox/view/scene'
import {recoverGraphics} from './sandbox/view/recovery'
import {cabin} from './sandbox/view/sound'
import {audibleJets,audibleThrust} from './sandbox/acoustics/flight'
import {foresee} from './sandbox/view/crew'
import {prepareTerrain} from './sandbox/view/reseat'
import {stock} from './sandbox/vessel/stock'
import {goTo} from './sandbox/simulation/body'
import {resumeChart} from './sandbox/simulation/chartTransfer'
import {simulator} from './sandbox/simulation/client'
import {instrument} from './sandbox/view/navball'
import {externalDial} from './sandbox/view/panel-paint'
import {EntryLab} from './sandbox/view/entryLab'
import {checkpointSetup,launchParameters,flightAddress,nextSetup,onApproach,restartSetup} from './sandbox/simulation/launch'
import {airAt,canDepart,clock,pretty,rangeLabel,saveFrame,validSave,type Setup,type Tick,type View,type Forecast,type Triple,type NodeSpec} from './sandbox/simulation/schema'
import {clamp,mag,rendezvous,surfaceVelocity,zero} from './sandbox/simulation/frames'
import {elapsed,stopped} from './sandbox/simulation/burn'
import {debrisInterval,lostHull} from './sandbox/simulation/debris'
import {advanceProgram,guide,loadProgram,nextPulse,pointingError,rates,stepRate,type Program} from './sandbox/simulation/guidance'
import {pathNode} from './sandbox/maneuver/editor'
import {canStart,residual,suggestion,until} from './sandbox/maneuver/path'
import {cycleCamera,stops,type Band} from './sandbox/view/navigation'
import {reference,relativeFrame} from './sandbox/simulation/neighborhood'
import {WorldPanel} from './sandbox/view/WorldPanel'
import {CoastPanel} from './sandbox/orbital/coastPanel'
import {shipLocation} from './sandbox/simulation/stations'
import {Key,Workshop,Components,Result,emptyNode} from './sandbox/view/instruments'

const SAVE='gravity.sandbox.kestrel.v1'
const deck=themed(kestrelDeck,themeFor(new URLSearchParams(window.location.search).get('hud')))
const {FlightReadout,WaypointHud,FlightSystems,Editor,ScannerTools,OrbitalEditor,OrbitGrips}=deck.panels
const address=launchParameters(window.location.search,deck.vehicle)
const query=new URLSearchParams(window.location.search)
function prepare(setup:Setup){
 if(navigator.gpu)void stock.prepare()
 goTo(setup)
 // The globe map is sufficient until approach. Starting every worker for a
 // city under an orbit would finish long after the ship flew away from it.
 prepareTerrain(setup)
}
const direct=!address.problem&&(query.has('flight')||query.has('start')||query.has('camera'))
if(direct)prepare(address.setup)
function Sandbox(){
 const [initial,start]=useState<Setup|undefined>(direct?address.setup:undefined)
 const startingSound=useRef<ReturnType<typeof cabin>|null>(null)
 // The flight owns the mixer once mounted. Close an abandoned launch here.
 useEffect(()=>()=>startingSound.current?.close(),[])
 if(initial)return <App initial={initial} firstView={direct?address.band:'ship'} startingSound={startingSound}/>
 return <main className="sandbox">
   <WorldPanel setup={address.setup} problem={address.problem} jump={s=>{
      const selected={...s,vehicle:deck.vehicle}
      history.replaceState(history.state,'',flightAddress(location.href,selected))
      prepare(selected)
      startingSound.current??=cabin()
      startingSound.current.prime()
      start(selected)
   }}/>
 </main>
}
const axes=['KeyE','KeyQ','KeyA','KeyD','KeyS','KeyW']
// Each of these comes with a sound or needs an answer, so it is also in words.
const notices={reserve:'Orbit ended · reserve for next lap too low',vectors:'Arrival vectors received',released:'Clearance released',gear:'Gear locked near ground',missed:'Window missed',saved:'Checkpoint saved',complete:'Maneuver complete',goal:'Goal reached',window:'Burn window',atmosphere:'Atmosphere',lost:'Approach disengaged · paused',fault:'Could not do that'}
const signed=(v:number,d=1)=>(v>0?'+':'')+pretty(v,d)
function readSave(){
 try {const s=JSON.parse(localStorage.getItem(SAVE)||'null');return validSave(s)?s:null}
 catch{return null}
}
function output(text:string,name:string){
 const blob=new Blob([text],{type:'application/json'})
 const link=document.createElement('a')
 link.href=URL.createObjectURL(blob);link.download=name+'.json';link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),1300)
}
function readAxes(keys:Set<string>,stick:Triple):Triple{
 return [0,2,4].map((i,j)=>clamp(stick[j]+Number(keys.has(axes[i]))-Number(keys.has(axes[i+1])),-1,1)) as Triple
}

// A render error stays inside. Without this, React removes the whole page.
class Guard extends Component<{children:ReactNode,failed?:()=>void,fallback?:ReactNode},{broken:boolean}>{
 state={broken:false}
 static getDerivedStateFromError(){return {broken:true}}
 componentDidCatch(){this.props.failed?.()}
 render(){return this.state.broken?this.props.fallback??null:this.props.children}
}

// A replacement device may take time to start. Never discard a flight on a timer.
function GraphicsInterrupted({world}:{world:()=>void}){
 const [delayed,offerRestart]=useState(false)
 useEffect(()=>{
   const timer=window.setTimeout(()=>offerRestart(true),12_000)
   return ()=>window.clearTimeout(timer)
 },[])
 return <div className="fault" role="status" aria-live="polite">
   <strong>Graphics interrupted</strong>
   <span>{delayed?'Still waiting for graphics. Restarting will discard this flight.':'Flight paused while graphics recover.'}</span>
   {delayed&&<button onClick={()=>location.reload()}>Restart flight</button>}
   <button onClick={world}>World</button>
 </div>
}

function App({initial,firstView,startingSound}:{initial:Setup,firstView:Band,startingSound:RefObject<ReturnType<typeof cabin>|null>}){
 const pendingJump=useRef<(()=>void)|undefined>(undefined)
 const lifting=useRef(false)
 const [departure]=useState(createDeparture)
 const [departing,waitingToLift]=useState(false)
 const [jumpError,explain]=useState('')
 const [jumping,travel]=useState(false)
 const [departError,grounded]=useState('')
 const canvas=useRef<HTMLCanvasElement>(null),ball=useRef<HTMLCanvasElement>(null)
 const ui=useRef<Display|null>(null)
 const worker=useRef<ReturnType<typeof simulator>|null>(null)
 const trials=useRef<ReturnType<typeof simulator>|null>(null)
 const [monitor]=useState(()=>flightMonitor(deck.alerts))
 const [alerts,announce]=useState<Warnings>([])
 const indicated=useRef<Warnings>(alerts)
 function displayAlerts(){
   const next=monitor.panel()
   if(next!==indicated.current){indicated.current=next;announce(next)}
   return next
 }
 function silence(){
   const c=control.current
   if(c.cam!=='pilot'||c.view!=='flight'||!indicated.current.length)return
   monitor.silence(indicated.current)
   const next=displayAlerts()
   sound.current?.warn(c.active?sounding(next):undefined,true)
 }
 const sound=useRef<ReturnType<typeof cabin>|null>(null)
 const latest=useRef<Tick|undefined>(undefined)
 const held=useRef(new Set<string>()),stick=useRef<Triple>(zero)
 const orders=useRef<Parameters<Display['control']>[0]>(undefined)
 const activated=useRef(false),loaded=useRef(false),restarting=useRef(false)
 const lastEvent=useRef(0),revision=useRef(0),due=useRef(0)
 const [tick,setTick]=useState<Tick>()
 const [forecast,predict]=useState<Forecast>()
 const [route,setRoute]=useState<Forecast>()
 const [localDraft,previewLocal]=useState<NodeSpec>()
 const drafts=useRef<{orbit?:NodeSpec,local?:NodeSpec}>({})
 const [waypoint,selectPoint]=useState(0)
 const [surfacePin,placePin]=useState<SurfaceMark>()
 const [spec,editNode]=useState<NodeSpec>(()=>emptyNode())
 // A moving ship can outrun a prediction. Hold exactly one accepted pilot
 // boundary while the worker validates the chosen path against that state.
 // A revision change, manual command or focus loss cancels this handoff.
 const checking=useRef<number|undefined>(undefined)
 const [checkingNow,markCheck]=useState(false)
 function abandonCheck(){
   if(checking.current===undefined)return
   checking.current=undefined;markCheck(false)
 }
 const [fresh,confirm]=useState(false)
 const [paused,pause]=useState(onApproach(initial)),[rate,speed]=useState(1)
 const [throttle,adjust]=useState(onApproach(initial)?100:65),[manual,fire]=useState(false)
 const [latched,latch]=useState(false)
 const [systemsPage,openSystems]=useState<true|PartMenu>()
 const requested=useRef<Switches|undefined>(undefined)
 const liftKey=useRef<-1|0|1>(0)
 const [assist,sas]=useState(true),[steering,point]=useState(false)
 const [program,arm]=useState<Program>()
 const [view,setView]=useState<View>('flight'),[local,expand]=useState(false)
 const [cam,setCam]=useState<Camera>('track')
 const [panel,pane]=useState<'world'|'options'|'ports'|null>(null)
 const [coupled,couple]=useState(false)
 const [setup,configure]=useState(initial),[draft,edit]=useState(initial)
 const [saved,save]=useState(readSave)
 const [hide,cinema]=useState(false),[isFull,full]=useState(false),[audio,mute]=useState(true)
 const [error,fail]=useState(''),[ready,show]=useState(false)
 const [interrupted,graphicsLost]=useState(false)
 const [notice,signal]=useState<keyof typeof notices|null>(null)
 const mission=setup.mission
 const craft=tick?.craft,fuel=craft?.state.fuel_kg??setup.fuel,air=airAt(tick)
 const hit=stopped(tick)
 const linedUp=!!tick&&hit&&canDepart(tick)&&!!runwayStart(tick,1,false)
 const rolling=air?.rollout&&tick?runwayMark(air,tick.setup):undefined
 const flight=view==='flight',map=view==='map',yard=view==='hangar',study=view==='entry'
 const planning=map||local
 const surfaceMap=map&&!!tick&&reference(tick)==='surface'
 const active=ready&&!paused&&!hit&&(flight||map)&&panel!=='world'&&panel!=='ports'&&!error
 const t=craft?.state.time_s??0
 const target=tick?guide(tick,program):undefined
 const course=program?.node.course
 const remaining=course&&tick?residual(tick,course).error:program?mag(program.left):0
 const offset=tick?pointingError(tick,target):0
 const range=tick&&rendezvous(tick)
 const ignition=program?program.node.at-t:0
 const power=active&&(manual||coupled||program?.automatic&&program.started)?(craft?.thrust_n??0)/engines(setup).mainN:0
 const actualRate=tick?stepRate(tick,rate,manual,steering,program):rate
 const velocity=air&&craft?mag(surfaceVelocity(craft.state)):craft?.speed_m_s??0
 const clearance=craft?Math.max(0,craft.altitude_m-(air?.ground_m??0)-(air?.support_m??0)):0
 const status=hit?'Ended':!active?'Paused':air?.rollout?air.rollout.braking?'Braking':'Rolling':power?'Thrusting':tick?.systems?.lift?'Lifting':'Coasting'
 const controls={active,coupled,localDraft,rate,assist,steering,program,manual,view,local,planning,throttle:throttle/100,cam,spec}
 const control=useRef(controls)
 control.current=controls
 const epoch=()=>latest.current?elapsed(latest.current):0
 function unlock(){
  if(activated.current)return
  activated.current=true;mute(sound.current?.enable()??false)
 }
 function firing(){
   const keys=held.current
   const on=keys.has('Space')||keys.has('EngineSwitch')||keys.has('EngineButton')
   fire(on);control.current.manual=on;latch(keys.has('EngineSwitch'))
 }
 function stop(){
   for(const key of ['Space','EngineSwitch','EngineButton'])held.current.delete(key)
   firing()
 }
 function switchBurn(){
   if(held.current.has('EngineSwitch'))up('EngineSwitch')
   else engage('EngineSwitch')
 }
 function flip(key:Contact){
   // Multiple taps can reach us before the worker acknowledges the first.
   const switches=requested.current??latest.current?.systems?.switches
   if(switches)changeSystems({[key]:!switches[key]})
 }
 function changeSystems(patch:Partial<Switches>){
   const live=latest.current
   if(!live?.systems||restarting.current)return
   const settings={...requested.current??live.systems.switches,...patch}
   const a=live.air
   if(!settings.down&&live.systems.gear===1&&live.craft.altitude_m-(a?.ground_m??0)-(a?.support_m??0)<(equipment(live.setup.vehicle).gear?.lockHeightM??0)){
     settings.down=true;signal('gear')
   }
   if((control.current.program||control.current.coupled)&&Object.keys(patch).some(k=>k!=='lights'))takeControl()
   if(worker.current?.send({kind:'systems',settings})){
     requested.current=settings
     invalidate()
   }
 }
 function changeLift(value:-1|0|1){
   if(value){
     if(!latest.current?.systems?.active||stopped(latest.current))return
     takeControl();speed(1);pause(false)
   }
   liftKey.current=value
 }
 function clearanceTo(stand:string|null){
   if(!latest.current?.air?.environment||stopped(latest.current)||restarting.current)return
   // Keep the pilot's position, velocity, attitude, fuel and pause state.
   // Clearance supplies a target. Only the separate Auto-land command flies.
   takeControl()
   if(worker.current?.send({kind:'systems',stand})){
     pane(null);invalidate()
     signal(stand?'vectors':'released')
     sound.current?.cue('lock')
   }
 }
 function release(){
  stop();held.current.clear();liftKey.current=0;point(false);stick.current=zero
 }
 function disconnect(){
   control.current.coupled=false;couple(false)
 }
 function autoLand(){
   if(control.current.coupled){disconnect();return}
   const t=latest.current
   if(!t||!ready||!finalApproach(t,.05))return
   release();cancel();speed(1);sas(true);pause(false)
   control.current.coupled=true;couple(true)
   sound.current?.cue('lock')
 }
 function disarm(){
   disconnect()
   arm(undefined);control.current.program=undefined;point(false);control.current.steering=false;stop()
 }
 function defaultPlan(detail:boolean){
   const live=latest.current
   return detail&&live?pathNode(suggestion(live)):emptyNode(epoch())
 }
 function resetPlan(){
   selectPoint(0)
   editPlan(defaultPlan(control.current.local))
 }
 function clearLocal(){
   if(!control.current.localDraft&&control.current.program?.node.scope!=='local'&&!control.current.spec.path)return
   delete drafts.current.local
   previewLocal(undefined);control.current.localDraft=undefined;setRoute(undefined)
   if(control.current.spec.scope==='local'){
     const replacement=defaultPlan(control.current.local)
     control.current.spec=replacement;editNode(replacement);predict(undefined)
   }
   invalidate()
 }
 function cancel(){
   abandonCheck()
   const plan=control.current.program
   if(plan?.node.scope==='orbit')delete drafts.current.orbit
   clearLocal();disarm()
 }
 function takeControl(){
   abandonCheck()
   disconnect()
   const c=control.current
   // Never let a pending local command survive a stick, throttle or jet
   // input, no matter which lens the pilot is looking through.
   if(c.program?.automatic||c.program?.node.scope==='local')cancel()
   else clearLocal()
   point(false);c.steering=false
 }
 function invalidate(){
   abandonCheck()
   revision.current++;confirm(false);due.current=0
 }
 function wipe(s:Setup,prepared=false){
   grounded('');explain('');lifting.current=false;departure.cancel();waitingToLift(false)
   sound.current?.reset()
   placePin(undefined)
   monitor.reset();displayAlerts()
   requested.current=undefined;openSystems(undefined)
   release();cancel();drafts.current={};setRoute(undefined);pane(null);predict(undefined);editNode(emptyNode());invalidate()
   ui.current?.navigate(stops.ship,true)
   setView('flight');expand(false);setCam('track');sas(true)
   fail('');signal(null);cinema(false)
   loaded.current=false;show(false)
   // The flight worker plans for seconds before it names the new world.
   if(!prepared)prepareTerrain(s,ui.current)
   configure(s);edit(s);speed(1)
   adjust(onApproach(s)?100:65);restarting.current=true
   history.replaceState(history.state,'',flightAddress(location.href,s))
   ui.current?.focus()
 }
 function jump(s:Setup){
   if(pendingJump.current)return
   if(!s.vehicle)s={...s,vehicle:'kestrel'}
   // A wet or obstructed landing may be rejected. Keep the previous flight,
   // address and controls intact until physics has accepted the placement.
   if(!worker.current||interrupted||error&&latest.current){location.replace(flightAddress(location.href,s));return}
   restarting.current=true;travel(true);explain('')
   pendingJump.current=()=>{wipe(s,true);pause(onApproach(s))}
   prepareTerrain(s,ui.current)
   worker.current.send({kind:'reset',setup:s})
 }
 function sendDepart(){
   // A launch can replace a switch message queued behind a settling
   // fragment. Carry the last requested panel state across that boundary.
   lifting.current=!!worker.current?.send({kind:'depart',settings:requested.current})
   if(!lifting.current){departure.cancel();waitingToLift(false);grounded('Lift off unavailable. Try again.')}
 }
 function depart(){
   const live=latest.current
   if(!live||!canDepart(live)||departure.active||lifting.current||!worker.current)return
   release();cancel();speed(1);grounded('');waitingToLift(true)
   if(!departure.begin(live))sendDepart()
 }
 function takeoffRoll(source:'Space'|'EngineSwitch'|'EngineButton',launch=false){
   const live=latest.current
   if(!live?.systems||!linedUp||!ready||restarting.current||departure.active||lifting.current||!worker.current)return
   const switches=requested.current??live.systems.switches
   const settings=launch?{...switches,brake:false}:switches
   const power=launch?1:control.current.throttle||.65
   if(!runwayStart(live,power,settings.brake))return
   // Send brake release and power as one command, including when a
   // lights or parking brake change is still awaiting its reply.
   if(!worker.current.send({kind:'depart',roll:{throttle:power,settings}}))return
   takeControl();speed(1);grounded('');waitingToLift(true)
   lifting.current=true;requested.current=settings;invalidate()
   held.current.add(source);firing();adjust(Math.round(100*power))
 }
 function reset(s:Setup=setup){
   s=restartSetup(s)
   if(!s.vehicle)s={...s,vehicle:'kestrel'}
   wipe(s);pause(onApproach(s))
   worker.current?.send({kind:'reset',setup:s})
 }
 function restore(){
  if(!saved)return
  wipe(checkpointSetup(resumeChart(saved)));pause(true)
  worker.current?.send({kind:'restore',save:saved})
 }
 function remember(){
  if(!latest.current||hit&&!canDepart(latest.current))return
  const data=saveFrame(latest.current);save(data)
  try{localStorage.setItem(SAVE,JSON.stringify(data));signal('saved')}catch{signal('fault')}
  pane(null)
 }
 function download(){
   if(latest.current)output(JSON.stringify(saveFrame(latest.current),null,2),'kestrel-'+Math.floor(t))
 }
 function popup(id:'world'|'options'|'ports'){
   if(id==='world')sound.current?.reset()
   abandonCheck();openSystems(undefined);release();explain('');pane(panel===id?null:id)
 }
 function chooseSpec(s:NodeSpec){
   control.current.spec=s;editNode(s);invalidate()
   // A path starts at the newest state, so the panel must not draw it with an older one.
   if(s.path&&latest.current)setTick(latest.current)
   if(s.path)due.current=performance.now()+55
   else selectPoint(0)
 }
 function editPlan(s:NodeSpec){
   const which=s.scope??'orbit'
   if(control.current.program?.node.scope===which)disarm()
   const pending=s.path||mag(s.dv)>0?s:undefined
   drafts.current[which]=pending
   if(which==='local'){
     control.current.localDraft=pending
     previewLocal(pending)
     if(!pending)setRoute(undefined)
   }
   chooseSpec(s)
 }
 function retime(seconds:number){
   const live=latest.current
   if(!live)return
   const delay=Math.max(.01,seconds)
   editPlan({...control.current.spec,delay,at:elapsed(live)+delay})
 }
 function changeBand(b:Band){
   const c=control.current
   const next=b==='orbit'?'map':'flight'
   const detail=b==='maneuver'
   const scope=detail?'local':'orbit'
   const plans=detail||next==='map'
   if(c.view===next&&c.local===detail&&(detail||b==='cockpit')===(c.cam==='pilot'))return
   if(plans&&c.coupled){disconnect();pause(true)}
   // Retain the pilot's clock and a running burn while plotting.
   openSystems(undefined)
   if(plans&&!(next==='map'&&latest.current&&reference(latest.current)==='surface')){liftKey.current=0;held.current.delete('KeyI');held.current.delete('KeyK')}
   c.view=next;c.local=detail;c.planning=plans
   setView(next);expand(detail)
   if(b==='cockpit'||detail){setCam('pilot');c.cam='pilot'}
   else if(c.cam==='pilot'){setCam('track');c.cam='track'}
   invalidate()
   if(!plans)return
   const n=c.program?.node
   const existing=n?.scope===scope?n:drafts.current[scope]
   const node=existing??defaultPlan(detail)
   if(node.path)selectPoint(i=>Math.min(i,node.path!.points.length-1))
   chooseSpec(node)
   predict(p=>p?.maneuver?.scope===scope?p:undefined)
   if(!detail&&latest.current&&reference(latest.current)!=='surface')
     worker.current?.send({kind:'pilot',axes:zero,assist:c.assist,dt:0,throttle:0,samples:true})
 }
 function switchView(next:View,detail=false,level?:number){
   openSystems(undefined);pane(null);signal(null)
   if(next==='hangar'||next==='entry'){
     if(control.current.coupled){disconnect();pause(true)}
     release();expand(false);setView(next);setCam('track')
     if(next==='hangar')edit(setup)
     invalidate()
     return
   }
   const dest=level??(detail?stops.maneuver:next==='map'?stops.orbit:control.current.local?stops.cockpit:stops.ship)
   if(control.current.view==='hangar'||control.current.view==='entry'){
      ui.current?.navigate(stops.ship,true)
      changeBand('ship')
   }
   ui.current?.navigate(dest)
 }
 function dismiss(){
   if(checking.current!==undefined){abandonCheck();return}
   if(hide){cinema(false);return}
   if(systemsPage){openSystems(undefined);return}
   if(panel){pane(null);return}
   if(planning||!flight){switchView('flight');return}
   if(coupled||program||manual||steering||localDraft){cancel();return}
   popup('options')
 }
 function commit(automatic:boolean){
   const live=latest.current
   if(!live||stopped(live))return
   if(automatic&&control.current.local&&control.current.spec.path){
     if(checking.current!==undefined){abandonCheck();return}
     if(!fresh||worker.current?.busy()||!forecast?.maneuver?.course||!canStart(live,forecast.maneuver.course)){
       invalidate()
       checking.current=revision.current
       markCheck(true)
       return
     }
   }
   if(fresh&&forecast)dispatchPlan(forecast,automatic)
 }
 function dispatchPlan(trial:Forecast,automatic:boolean){
   const n=trial.maneuver
   if(!n?.enough||!latest.current||stopped(latest.current)||trial.revision!==revision.current)return
   if(automatic&&n.scope==='orbit'&&n.slew_s!==undefined&&(n.slew_s===null||n.at-epoch()+1e-7<n.slew_s))return
   if(n.path?(!n.course||!automatic||!control.current.spec.path||!canStart(latest.current,n.course)):mag(n.dv)===0||n.at<=epoch())return
   disarm()
   const pending=loadProgram(n,automatic,latest.current)
   if(n.scope==='local'){
     setRoute(trial)
     previewLocal(undefined);control.current.localDraft=undefined
     delete drafts.current.local
   }else delete drafts.current.orbit
   control.current.program=pending;arm(pending)
   switchView('flight',false,n.scope==='local'?stops.cockpit:stops.ship)
   if(n.path)speed(1)
   else adjust(Math.round(n.throttle*100))
   if(automatic){sas(true);pause(false)}
   sound.current?.cue('lock')
 }
 function engage(source:'Space'|'EngineSwitch'|'EngineButton'){
   if(linedUp){takeoffRoll(source);return}
   if(hit||!fuel||!ready)return
   takeControl()
   // An early manual burn abandons the scheduled guidance, never delays a
   // pilot command until the computer thinks it should take effect.
   if(program&&program.node.at>epoch()+.01)cancel()
   if(!throttle)adjust(65)
   held.current.add(source);firing();pause(false);if(rate>10)speed(1)
 }
 function changeRate(dir:number){
   const i=clamp(rates.indexOf(actualRate)+dir,0,rates.length-1)
   speed(rates[i]);pause(false)
 }
 function togglePoint(){
   if(control.current.coupled)disconnect()
   if(!target||hit)return
   if(program?.automatic){cancel();return}
   point(!steering);sas(true);pause(false)
 }
 function targetBand(){
   // The workshop and lab retain the last flight lens while it is hidden.
   return (flight||map)&&ui.current?ui.current.targetBand:'ship'
 }
 function nextCamera(){
   const target=targetBand()
   const next=cycleCamera(control.current.cam,target,mission)
   if(next==='pilot'){ui.current?.navigate(stops.cockpit);return}
   if(target!=='ship')ui.current?.navigate(stops.ship)
   control.current.cam=next
   setCam(next)
 }
 async function fullscreen(){
   try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
   catch{signal('fault')}
 }
 function down(code:string){
   if(axes.includes(code)){
     takeControl();if(rate>1)speed(1);pause(false)
   }
   if(code.startsWith('Shift')||code.startsWith('Control')){
    takeControl();adjust(v=>clamp(v+(code.startsWith('Shift')?2:-2),0,100));lastEvent.current=performance.now()
   }
   if(code==='Space'){engage('Space');return}
   held.current.add(code)
 }
 function up(code:string){
   held.current.delete(code)
   if(code==='Space'||code==='EngineButton'||code==='EngineSwitch')firing()
 }
 function throttleAt(e:PointerEvent<HTMLElement>){
  if(e.type!=='pointerdown'&&!e.currentTarget.hasPointerCapture(e.pointerId))return
  if(e.type==='pointerdown'){takeControl();e.currentTarget.setPointerCapture(e.pointerId)}
  const r=e.currentTarget.getBoundingClientRect()
  const v=Math.round(clamp(1-(e.clientY-r.top)/r.height)*100)
  adjust(v);if(!v)stop()
 }
 function steerAt(e:PointerEvent<HTMLElement>){
   if(e.type==='pointerdown'){
     e.currentTarget.setPointerCapture(e.pointerId);takeControl()
     if(rate>1)speed(1);pause(false)
   }
   if(!e.currentTarget.hasPointerCapture(e.pointerId))return
   const r=e.currentTarget.getBoundingClientRect()
   const x=clamp(2*(e.clientX-r.left)/r.width-1,-1,1),y=clamp(1-2*(e.clientY-r.top)/r.height,-1,1)
   stick.current=e.shiftKey||e.buttons===2?[x,0,0]:[0,-x,y]
 }


 useEffect(()=>{
   let step=0,settling=0,reported=0,dialTime=0,lastPower=-1,lastSample=-Infinity,opening=true
   let present=true
   const lifetime=new AbortController()
   let savedView:ReturnType<Display['checkpoint']>|undefined,initialBand:Band|undefined
   const dial=externalDial(instrument(ball.current!))
   const frameLoads=airframe()
   sound.current=startingSound.current??cabin()
   startingSound.current=null
   const letGo=()=>{abandonCheck();release();sound.current?.reset()}
   const freeze=()=>{pause(true);letGo()}
   const hidden=()=>{if(document.hidden)freeze()}
   const onFull=()=>full(!!document.fullscreenElement)
   document.addEventListener('visibilitychange',hidden)
   document.addEventListener('fullscreenchange',onFull)
   window.addEventListener('blur',freeze)
   try{
    trials.current=simulator(reply=>{
     if(reply.kind==='error'){abandonCheck();confirm(false);if(control.current.planning)signal('fault');return}
     if(reply.kind==='forecast'&&reply.revision===revision.current){
        if(reply.maneuver?.scope==='local')setRoute(reply)
        predict(reply);confirm(control.current.planning)
        if(checking.current===reply.revision&&checking.current!==undefined){
           abandonCheck()
           if(control.current.local&&reply.maneuver?.course&&reply.maneuver.enough)dispatchPlan(reply,true)
           else sound.current?.cue('warning')
        }
     }
    })
    worker.current=simulator(reply=>{
     if(reply.kind==='error'){
       if(pendingJump.current){
         pendingJump.current=undefined;travel(false);restarting.current=false;foresee()
         explain(reply.message);return
       }
       if(lifting.current){
         lifting.current=false;departure.cancel();waitingToLift(false);requested.current=undefined;stop()
         // A parked collision can finish while launch is queued behind it.
         // Keep the actual failure visible when the worker then rejects lift.
         if(latest.current&&lostHull(latest.current))freeze()
         else grounded(reply.message)
         return
       }
       fail(reply.message);freeze();return
     }
     if(reply.kind!=='tick')return
     if(pendingJump.current){
       const accepted=pendingJump.current
       pendingJump.current=undefined;travel(false)
       // Graphics can fail while physics checks the destination. A reset
       // clears the fault but cannot restart a stopped renderer.
       if(canvas.current?.dataset.state==='failed'){
         location.replace(flightAddress(location.href,reply.tick.setup))
         return
       }
       accepted()
     }
     // A returning fragment can halt a launch before gear unloads.
     // Wait for the launch reply, including a new terminal result.
     if(lifting.current&&reply.departure){
       lifting.current=false;requested.current=undefined;waitingToLift(false);pause(false)
     }else if(departure.active&&lostHull(reply.tick)){
       departure.cancel();waitingToLift(false)
     }
     const c=control.current,s=reply.tick
     const prior=restarting.current?undefined:latest.current
     restarting.current=false
     goTo(s.setup)
     latest.current=s;ui.current?.observe(s,!prior)
     // The pilot is stopped. Physical wreckage movement alone must
     // not republish an outcome, freeze controls or replay the alarm.
     if(reply.settling&&prior)return
     monitor.sample(s)
     displayAlerts()
     if(s.systems&&requested.current){
       const desired=requested.current
       if((Object.keys(desired) as (keyof Switches)[]).every(k=>desired[k]===s.systems!.switches[k]))requested.current=undefined
     }
     if(prior&&prior.setup.stand!==s.setup.stand){
       configure(s.setup);edit(s.setup);setTick(s)
       history.replaceState(history.state,'',flightAddress(location.href,s.setup))
     }
     if(!prior){
       // A reset accepted while graphics are down supersedes the old flight.
       savedView=undefined;initialBand=undefined
       frameLoads.reset();lastSample=elapsed(s);invalidate();step=settling=0
     }
     if(opening){
       opening=false
       if(firstView!=='ship'){
         if(ui.current)ui.current.navigate(stops[firstView],true)
         else initialBand=firstView
         changeBand(firstView)
       }
     }
     if(s.complete&&!prior?.complete&&!stopped(s)){signal('goal');sound.current?.cue('success')}
     if(stopped(s)||s.craft.state.fuel_kg<=0&&(prior?.craft.state.fuel_kg??0)>0){
       if(!stopped(prior)&&stopped(s)||prior&&!lostHull(prior)&&lostHull(s))
         sound.current?.cue(s.air?.landed&&!lostHull(s)?'success':'warning')
       cancel()
       if(stopped(s)&&!lifting.current){
         freeze()
         if(c.planning){
           if(ui.current)ui.current.navigate(stops.ship)
           else savedView?.route.go(stops.ship)
           invalidate()
         }
       }
     }else if(c.program&&prior&&elapsed(s)>elapsed(prior)){
       const next=advanceProgram(c.program,prior,s)
       if(!next){
         const reserve=!!c.program.node.course?.points.at(-1)?.orbit?.repeat
         cancel();speed(1);sound.current?.cue(reserve?'warning':'success');signal(reserve?'reserve':'complete')
       }else if(next.missed){
         cancel();speed(1);signal('missed');sound.current?.cue('warning')
       }else if(next!==c.program){
         if(mag(next.left)>mag(c.program.left)+.000001&&mag(next.left)<.5)stop()
         if(next.node.course!==c.program.node.course&&next.node.path){
           // The old intercept, timestamps and fuel estimate belong to
           // the completed lap. Only the live circuit is current now.
           setRoute({craft:s.craft,range:s.range,maneuver:next.node})
           if(c.local)chooseSpec(next.node)
           selectPoint(0)
         }
         c.program=next;arm(next)
       }
     }
     if(airAt(s)&&!airAt(prior)&&elapsed(s)>1){speed(1);signal('atmosphere');sound.current?.cue('warning')}
     const stamp=performance.now()
     if(!prior||stamp-reported>=43||!c.active||stopped(s)||elapsed(s)===0||
       s.craft.state.fuel_kg===0||!!prior.craft.thrust_n!==!!s.craft.thrust_n||c.program){
       setTick(s);reported=stamp
     }
    },true)
    worker.current.send({kind:'reset',setup:initial})
    import('./sandbox/view/scene').then(({display,flightEngine})=>{
    if(!present)return
    const screen=canvas.current!
    const mount=(engine:Awaited<ReturnType<typeof flightEngine>>)=>display(engine,screen,message=>{
     if(present&&!engine.isDisposed)fail(message)
    },dt=>{
     if(!loaded.current&&!restarting.current&&canvas.current?.dataset.state==='ready'){loaded.current=true;show(true)}
     const c=control.current,live=latest.current,sim=worker.current,predictor=trials.current
     if(!sim||!live||restarting.current)return
     const active=loaded.current&&c.active&&!stopped(live)
     const inCabin=c.cam==='pilot'&&c.view==='flight'
     const panelAlerts=displayAlerts()
     sound.current?.warn(active&&c.view==='flight'?sounding(panelAlerts):undefined,inCabin)
     const jets=active?audibleJets(live):zero,ambient=airAt(live)
     const delivered=active?audibleThrust(live)/engines(live.setup).mainN:0
     sound.current?.update(delivered,jets,active&&ambient?clamp(ambient.heat_w/16000000):0)
     if(departure.frame(live,dt,loaded.current&&c.view==='flight'&&!document.hidden&&!orders.current?.worldPanel))sendDepart()
     const shake=frameLoads.sample(live,active,inCabin,dt)
     ui.current?.vibration(shake)
     sound.current?.frame(live,active,inCabin,access(live,dockTime(live)),shake)
     const stamp=performance.now(),time=elapsed(live)
     const gauge=c.coupled||c.program?.node.course?delivered:c.throttle
     if(c.view==='flight'&&(stamp-dialTime>=34||lastPower!==gauge)){
       dial.sample(live,gauge,ambient?'surface':'orbit',guide(live,c.program))
       lastPower=gauge;dialTime=stamp
     }
     if(checking.current!==undefined){
       step=0
       if(!c.local||!c.spec.path||stopped(live)||!predictor||checking.current!==revision.current){abandonCheck();return}
       if(!sim.busy()&&!predictor.busy()){
         predictor.send({kind:'plan',snapshot:live,spec:{...c.spec,assist:c.assist},revision:checking.current})
       }
       return
     }
     // The orbital solver cannot start a burn in the atmosphere. The
     // surface map instead shows the unpowered coast and ideal insertion.
     const orbital=c.view==='map'&&reference(live)!=='surface'
     // A paused map may request this revision only once. Wait for the
     // worker's switch acknowledgement before forecasting the turn.
     if(predictor&&!predictor.busy()&&!(requested.current&&sim.busy())&&(c.view==='flight'||orbital)&&!stopped(live)&&stamp>=due.current&&
       !(c.program?.node.course&&(c.local||c.view==='flight'))){
       // A separate worker means a costly closest-pass forecast cannot
       // stall a burn. Keep the last image until another revision is ready.
       let trial=c.planning?c.spec:c.localDraft??emptyNode(time,true,live)
       if(c.program?.node.scope==='local'&&(!c.planning||c.local)){
         const program=c.program
         if(!program.started)trial=program.node
         else{
           const [east,up,south]=relativeFrame(live).basis(live).project(program.left)
           trial={...program.node,at:time,delay:0,dv:[east,up,-south]}
         }
       }
       predictor.send({kind:'plan',snapshot:live,spec:{...trial,assist:c.assist},revision:revision.current})
       due.current=active?stamp+(c.planning?ambient?180:480:ambient?350:1100):Infinity
     }
     const settleEvery=loaded.current&&stopped(live)&&!lifting.current&&!document.hidden&&
       (c.view==='flight'||c.view==='map')?debrisInterval(live):0
     if(settleEvery){
       settling=Math.min(.2,settling+dt)
       if(settling>=settleEvery&&!sim.busy()&&sim.send({kind:'settle',dt:settling}))settling=0
     }else settling=0
     if(!active){step=0;return}
     const keys=held.current
     const raising=keys.has('ShiftLeft')||keys.has('ShiftRight'),lowering=keys.has('ControlLeft')||keys.has('ControlRight')
     if((raising||lowering)&&stamp-lastEvent.current>31){
      adjust(prev=>Math.round(clamp(prev+(raising?2:-2),0,100)));lastEvent.current=stamp
     }
     step=Math.min(.20,step+dt)
     if(sim.busy()||step<1/105)return
     const samples=orbital&&Math.abs(time-lastSample)>=.48
     const input=readAxes(keys,stick.current)
     if(c.coupled){
       const command=!c.manual&&!mag(input)&&finalApproach(live,step)
       if(command){
         if(sim.send(command))step=0
         return
       }
       disconnect()
       if(!c.manual&&!mag(input)){pause(true);signal('lost');sound.current?.cue('warning');step=0;return}
     }
     const pulse=nextPulse(live,c,step,input,samples)
     const vertical=liftKey.current||Number(keys.has('KeyI'))-Number(keys.has('KeyK'))
     if(vertical&&live.systems?.active&&(!c.planning||c.view==='map'&&!orbital)&&!pulse.request.instruments?.inhibit){
       pulse.request.instruments={...pulse.request.instruments,vertical}
     }
     if(samples)lastSample=time
     if(pulse.missed){
       cancel();speed(1);signal('missed');sound.current?.cue('warning')
     }else if(pulse.window||pulse.ignition){
       if(c.rate>1)speed(1)
       if(pulse.window){signal('window');sound.current?.cue('lock')}
     }
     if(sim.send(pulse.request))step=0
    },()=>setCam(k=>k==='station'?'track':'station'),retime,changeBand,deck.assembly,dial.present)
    // Rebuild all device-owned tiles and render targets together. Simulation,
    // camera and latched controls stay alive across device replacement.
    let losses=0,lastLoss=-Infinity
    const failed=(error:unknown)=>{
      if(!present)return
      screen.dataset.state='failed'
      graphicsLost(false)
      fail(error instanceof Error?error.message:String(error))
    }
    async function start(recovering=false){
      const open=()=>flightEngine(screen)
      const engine=recovering?await recoverGraphics(lifetime.signal,open):await open()
      const decoding=stock.finishLocal()
      if(decoding)await decoding
      if(!present){engine.dispose();return}
      screen.dataset.state='loading'
      try{
        const next=ui.current=mount(engine)
        // World already primed its mixer during the launch gesture. A
        // direct link can use idle time after the first renderer turn.
        if(direct&&!recovering)engine.onEndFrameObservable.addOnce(()=>{
          sound.current?.prepare(lifetime.signal,()=>ui.current===next&&!document.hidden&&
            !activated.current&&screen.dataset.launch==='preparing')
        })
        // Read the current orders and worker tick only after the device is
        // ready. An in-flight reply may have completed during the outage.
        if(orders.current)next.control(orders.current)
        if(latest.current)next.observe(latest.current)
        if(savedView)next.resume(savedView)
        else if(initialBand)next.navigate(stops[initialBand],true)
        savedView=undefined;initialBand=undefined
        if(recovering)graphicsLost(false)
        engine._device.lost.then(info=>{
          if(!present||ui.current!==next||info.reason==='destroyed')return
          savedView=next.checkpoint()
          const burning=held.current.has('EngineSwitch'),aimed=control.current.steering
          step=0;letGo();loaded.current=false;show(false);graphicsLost(true)
          if(burning){held.current.add('EngineSwitch');firing()}
          if(aimed)point(true)
          ui.current=null
          screen.dataset.state='lost'
          next.dispose()
          const now=performance.now()
          if(now-lastLoss>120_000)losses=0
          lastLoss=now
          if(++losses>3)throw Error('Graphics were interrupted several times')
          return start(true)
        }).catch(failed)
      }catch(e){
        const failedView=ui.current
        ui.current=null
        if(failedView)failedView.dispose()
        else engine.dispose()
        throw e
      }
    }
    screen.dataset.state='loading'
    return start().catch(failed)
    }).catch(e=>{if(present)fail(String(e))})
   }catch(e){fail(String(e))}
   return ()=>{
    present=false;lifetime.abort();departure.cancel()
    document.removeEventListener('fullscreenchange',onFull);document.removeEventListener('visibilitychange',hidden)
    window.removeEventListener('blur',freeze)
    worker.current?.dispose();trials.current?.dispose();ui.current?.dispose();sound.current?.close()
   }
 },[])
 useEffect(()=>{
  const current=yard?draft:setup
  const planned=program?.node??localDraft
  const trial=planned?.scope==='local'?route:forecast
  const pending=trial?.maneuver
  const path=local?spec.path:planned?.path
  const pathPlot=path?{path,focus:waypoint,active:program?.node.course,current:!!program?.node.course||!!route?.maneuver?.course&&route.revision===revision.current}:undefined
  const aim=program?.left??pending?.direction
  const cue=planned&&aim&&mag(aim)>0&&(!program?planned.path?pathPlot?.current:pending?.at===planned.at:true)?{
    trial,aim,started:!!program?.started,local:planned.scope==='local',draft:!program,at:planned.at??pending?.at??0
  }:undefined
  orders.current={worldPanel:panel==='world',view,local,pathPlot,surfacePin,placePin,camera:cam,power,throttle:coupled||program?.node.course?power:throttle/100,assist,steering,align:!!target&&!program?.automatic,pod:current.pod,hull:current.hull,shield:current.shield??0,forecast:view==='map'?forecast:route,running:active,cue,
    alerts:cam==='pilot'&&view==='flight'&&!hit?alerts:undefined,override:coupled?'approach':program?.automatic?'program':undefined}
  ui.current?.control(orders.current)
  if(!active&&latest.current&&!restarting.current)setTick(latest.current)
 },[view,local,cam,power,throttle,assist,steering,!!target,draft,setup,forecast,route,active,yard,program,localDraft,spec,waypoint,surfacePin,panel,alerts,hit])
 useEffect(()=>{due.current=0},[active,program?.node,assist])
 useEffect(()=>{
  if(!notice)return
  const id=setTimeout(()=>signal(null),2000)
  return ()=>clearTimeout(id)
 },[notice])
 useEffect(()=>{
  const handler=(e:KeyboardEvent)=>{
   if(e.metaKey||e.altKey||e.isComposing)return
   if(panel==='world')return
   if(e.code==='F2'&&!e.repeat&&panel!=='ports'){
     e.preventDefault();cinema(false);popup('world');return
   }
   // The window listener bypasses the inert HUD. Match its lock through
   // device loss and the replacement scene, keeping World and keyup live.
   if(!loaded.current||!ready||error)return
   if(e.key!=='Escape'&&e.target instanceof HTMLElement&&
      (e.target.isContentEditable||e.target.matches('textarea, select, input:not([type=range])')))return
   if(e.code==='Space'&&!(e.target instanceof HTMLButtonElement&&e.target.matches(':focus-visible')))e.preventDefault()
   if(e.repeat)return
   if(panel==='ports')return
   if(e.key==='Escape'){dismiss();return}
   if(e.ctrlKey&&!e.code.startsWith('Control'))return
   if(e.target instanceof HTMLInputElement&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End'].includes(e.code))return
   if(e.code==='Space'&&e.target instanceof HTMLButtonElement&&e.target.matches(':focus-visible')&&!held.current.has('Space'))return
   unlock()
   if(e.code==='KeyY'&&alerts.length&&flight&&cam==='pilot'){
     if(!e.repeat){sound.current?.click();silence()}
     return
   }
   if(e.code==='KeyH'){cinema(!hide);return}
   if(e.code==='KeyF'){ui.current?.focus();return}
   if(e.code==='KeyM'||e.code==='Digit2'){switchView(targetBand()==='orbit'?'flight':'map');return}
   if(e.code==='KeyV'){
     const open=targetBand()!=='maneuver'
     switchView('flight',open,open?stops.maneuver:stops.cockpit);return
   }
   if(e.code==='Digit1'){switchView('flight');return}
   if(e.code==='Digit3'){switchView('hangar');return}
   if(e.code==='Digit4'){switchView('entry');return}
   if(planning&&(e.code==='Backspace'||e.code==='Delete')){
     if(e.target instanceof HTMLInputElement)return
     e.preventDefault()
     if(surfaceMap){placePin(undefined);return}
     if(local&&spec.path&&spec.path.points.length>1){
       const points=spec.path.points.filter((_,i)=>i!==waypoint)
       selectPoint(Math.min(waypoint,points.length-1))
       editPlan(pathNode({...spec.path,points}))
     }else resetPlan()
     return
   }
   if(hit&&flight&&!departing&&tick&&canDepart(tick)){
     const key=switchForKey(e.code)
     if(key==='lights'||key==='rcs'){sound.current?.click();flip(key);return}
   }
   if(linedUp&&flight&&!departing&&!panel){
     if(e.code==='KeyB'){sound.current?.click();flip('brake');return}
     if(e.code==='Space'){engage('Space');return}
     if(e.code==='Enter'&&!(e.target instanceof HTMLButtonElement)){switchBurn();return}
   }
   if((!flight&&!map)||hit)return
   if(map&&!surfaceMap&&tick?.systems&&e.code==='KeyN'){
     sound.current?.click();flip('rcs');return
   }
   if(planning&&!surfaceMap&&(e.code.startsWith('Shift')||e.code.startsWith('Control')))return
   if([...axes,'Space','ShiftLeft','ShiftRight','ControlLeft','ControlRight'].includes(e.code)){
    down(e.code);return
   }
   if((!planning||surfaceMap)&&tick?.systems){
     const s=requested.current??tick.systems.switches
     if(e.code==='KeyI'||e.code==='KeyK'){
       if(tick.systems.active){takeControl();speed(1);pause(false);held.current.add(e.code)}
       return
     }
     const key=switchForKey(e.code)
     if(key){sound.current?.click();flip(key);return}
     if(e.code==='KeyJ'){changeSystems({mode:s.mode==='on'||s.mode==='auto'&&tick.systems.active?'off':'on'});return}
   }
   switch(e.code){
    case 'KeyZ':takeControl();adjust(100);break
    case 'KeyX':cancel();adjust(0);break
    case 'KeyT':takeControl();sas(!assist);point(false);break
    case 'KeyC':if(!planning)nextCamera();break
    case 'KeyR':if(!planning)togglePoint();break
    case 'KeyP':abandonCheck();stop();pause(!paused);break
    case 'Comma':changeRate(-1);break
    case 'Period':changeRate(1);break
    case 'Enter':if(!(e.target instanceof HTMLButtonElement)&&(!planning||surfaceMap))switchBurn();break
   }
  }
  const release=(e:KeyboardEvent)=>up(e.code)
  window.addEventListener('keydown',handler);window.addEventListener('keyup',release)
  return ()=>{window.removeEventListener('keydown',handler);window.removeEventListener('keyup',release)}
 })
 const flying=flight&&!local
 const altitude=clearance>1e4?pretty(clearance/1000,1):pretty(clearance,clearance<200?1:0)
 const units=clearance>1e4?'km':'m'
 const issued=program?.automatic
 return <main className={['sandbox',view,hide?'cinema':'',panel?'overlay':'',local?'local':'',cam==='pilot'?'seated':'',air?'inside-air':''].join(' ')}
   data-globe={setup.globe} data-at={setup.place?.join(',')} data-start={setup.start} data-heading={setup.heading} data-noon={setup.noon} data-weather={setup.weather}
   data-hud={deck.theme.id} style={themeStyle(deck.theme)} data-view={local?'local':view} data-maneuver={program?.node.scope==='local'?program.started?'active':'pending':localDraft?'draft':'none'} data-status={status} data-camera={cam} data-mission={mission} data-seed={setup.seed} data-pod={yard?draft.pod:setup.pod} data-clock={t.toFixed(5)} data-fuel={fuel.toFixed(6)}
   data-rain={tick?.air?.environment?.rain_mm_h.toFixed(3)} data-snow={tick?.air?.environment?.snow_mm_h.toFixed(3)}
   data-dust={tick?.air?.environment?.dust_kg_m3.toExponential(3)} data-visibility={tick?.air?.environment?.visibility_m.toFixed(1)}
   data-flight={tick?.systems?.active?'active':tick?.systems?.switches.mode} data-gear={tick?.systems?.gear.toFixed(4)}
   data-brake={tick?.systems?.switches.brake} data-jets={tick?.systems?.switches.rcs} data-hold={tick?.systems?.switches.hold} data-level={tick?.systems?.switches.level}
   data-lit={tick?.systems?.switches.lights} data-lift={tick?.actuators?.ventral.toFixed(5)} data-latched={latched}
   data-stand={setup.stand} data-approach={coupled?'coupled':'free'}
   data-rcs={tick?.pose.rcs_kg.toFixed(5)} data-attitude={tick?.pose.attitude_xyzw.map(v=>v.toFixed(6)).join(',')}
   data-alignment={offset.toFixed(4)} data-temperature={air?.thermal.skin_k.toFixed(3)} data-throttle={coupled?Math.round(power*100):throttle} data-burn={power} data-clearance={clearance.toFixed(3)} data-remaining={remaining.toFixed(6)}
   data-program={program?issued?'auto':'manual':'none'} data-path={course?'active':spec.path?'path':'impulse'} data-epoch={spec.at} data-rate={actualRate} data-dv={spec.dv.join(',')}
   onPointerDownCapture={e=>{
     if(!loaded.current||!ready||error)return
     unlock();if((e.target as Element).closest('button'))sound.current?.click()
   }}
   onClickCapture={e=>{
     const button=(e.target as HTMLElement).closest('button')
     // Return Space to thrust after a mouse click in flight. The World
     // dialog owns its keyboard focus, including its performance switch.
     if(e.detail>0&&panel!=='world')button?.blur()
     else if(button?.hasAttribute('data-contact'))sound.current?.click()
   }}>
  <canvas id="space" ref={canvas} aria-label="Flight camera" tabIndex={-1} onContextMenu={e=>{
    e.preventDefault()
    if(flying&&!hit&&!panel&&tick?.systems){
      const part=ui.current?.partAt(e.clientX,e.clientY)
      openSystems(part?{part,x:e.clientX,y:e.clientY}:undefined)
    }
  }}/>
  <div className="shade"/>
  <div className="hud" inert={panel==='world'||!ready||!!error}>
   <canvas id="plot" aria-hidden/>
   <canvas id="wake" aria-hidden/>
   <Components/>
   <div className="bearing" id="bearing" hidden>
    <button aria-label="Switch tracking target" onClick={()=>setCam(cam==='station'?'track':'station')}>
     <span className="tgt-brackets"><i/><i/><i/><i/><span id="slip"/></span>
     <span className="tgt-text"><b>{cam==='station'?'KESTREL':'MERIDIAN'}</b> {tick&&rangeLabel(tick.range)}
       <em>{range&&signed(range.closing,2)} m/s</em></span>
     <span className="edge-tip">▸</span>
    </button>
   </div>
   <div className="dock">
    <button className="choose" aria-label="World" aria-keyshortcuts="F2" title="World (F2)" onClick={()=>popup('world')}>
      <Globe2/><span>World</span>
    </button>
    {(flight||map)&&<div className="time">
      <Key label={paused?'Resume flight':'Pause flight'} onClick={()=>{abandonCheck();stop();pause(!paused)}} disabled={hit}>{paused?<Play fill="currentColor"/>:<Pause fill="currentColor"/>}</Key>
      <time>{clock(t)}</time>
      <Key label="Slow down" disabled={actualRate===rates[0]||hit} onClick={()=>changeRate(-1)}><ChevronLeft/></Key>
      <b data-fast={actualRate>1}>{actualRate}×</b>
      <Key label="Speed up" disabled={actualRate===rates.at(-1)||hit} onClick={()=>changeRate(1)}><ChevronRight/></Key>
    </div>}
   </div>
   {(flight||map)&&tick&&!hit&&!panel&&<FlightReadout data={deck.sample(tick)} alerts={alerts} cockpit={flight&&cam==='pilot'} local={local} silence={silence}/>}
   {flying&&!hit&&!panel&&rolling&&<output className="runway-mark" data-short={air!.rollout!.remaining_m<300}>{rolling}</output>}
   {(flying||map)&&tick&&!hit&&!panel&&<WaypointHud tick={tick} map={map} surface={surfaceMap} pin={surfacePin}
      center={position=>position?ui.current?.plot.center(position):ui.current?.plot.look('ship')} clear={()=>placePin(undefined)}/>}
   {flying&&<Arrivals setup={restarting.current?setup:tick?.setup??setup} tick={tick} open={panel==='ports'} automatic={coupled}
     toggle={()=>popup('ports')} start={reset} land={autoLand} request={clearanceTo}/>}
   {flying&&tick?.systems&&!panel&&(!hit||!departing&&canDepart(tick))&&<FlightSystems t={tick} stopped={hit} open={systemsPage} setOpen={openSystems}
     change={changeSystems} flip={flip} override={coupled?'approach':issued?'program':undefined}
     vertical={changeLift} latched={latched} toggle={switchBurn}/>}
   <div className="instruments">
    {!flying&&<Key label="Flight" onClick={()=>switchView('flight')}><Plane/></Key>}
    {!map&&<Key label="Orbit" onClick={()=>switchView('map')}><Orbit/></Key>}
    {flying&&<Key label="Cockpit" active={cam==='pilot'} onClick={()=>ui.current?.navigate(targetBand()==='cockpit'?stops.ship:stops.cockpit)}><Scan/></Key>}
    {!planning&&!yard&&<Key label="Shipyard" onClick={()=>switchView('hangar')}><Box/></Key>}
    {!planning&&!study&&<Key label="Thermal lab" onClick={()=>switchView('entry')}><Flame/></Key>}
    <Key label="Instruments" active={panel==='options'} onClick={()=>popup('options')}><Ellipsis/></Key>
   </div>
   {panel==='options'&&<div className="utilities">
     {flying&&<Key label="Cycle camera" onClick={nextCamera}><Aperture/></Key>}
     <Key label="Recenter" onClick={()=>ui.current?.focus()}><Focus/></Key>
     <Key label={audio?'Mute sound':'Enable sound'} onClick={()=>mute(sound.current?.toggle()??false)}>{audio?<Volume2/>:<VolumeX/>}</Key>
     <Key label={isFull?'Exit full screen':'Full screen'} onClick={fullscreen}>{isFull?<Minimize/>:<Maximize/>}</Key>
     <Key label="Save checkpoint" disabled={hit&&(!tick||!canDepart(tick))} onClick={remember}><SaveIcon/></Key>
     <Key label="Restore checkpoint" disabled={!saved} onClick={restore}><History/></Key>
     <Key label="Download checkpoint" onClick={download}><Download/></Key>
     <Key label="Reset vehicle" onClick={()=>reset()}><RotateCcw/></Key>
   </div>}


   {flying&&<div className="altimeter" aria-label="Altitude"><i/><span>{altitude}<em>{units}</em></span>
     {air&&<span className="vertical">{air.vertical_m_s>0?<ArrowUp/>:<ArrowDown/>}{pretty(Math.abs(air.vertical_m_s),1)}<em>m/s</em></span>}<i/></div>}
   <div className="radar-socket">
     <canvas id="radar" aria-label={local?'Local trajectories':'Local object map'}/>
     {!local&&<button aria-label="Plan Maneuver" onClick={()=>switchView('flight',true)}/>}
   </div>
   <div id="node" hidden>{map&&!surfaceMap&&spec.scope==='orbit'&&<OrbitGrips value={spec} change={editPlan} epoch={epoch} screen={()=>ui.current?.plot}/>}</div>
   <div className="sphere">
     <canvas id="globe" ref={ball} aria-label="Attitude indicator"/>
     <div className="speed">{pretty(velocity,air&&velocity<300?1:0)}<em>m/s</em></div>
     <div role="slider" aria-label="Throttle" aria-valuemin={0} aria-valuemax={100} aria-valuenow={coupled?Math.round(power*100):throttle} tabIndex={0} className="throttle" onPointerDown={throttleAt} onPointerMove={throttleAt}
       onKeyDown={e=>{if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();takeControl();adjust(v=>clamp(v+(e.key==='ArrowUp'?1:-1),0,100))}}}/>
     <div role="application" aria-label="Attitude stick" className="stick" onPointerDown={steerAt} onPointerMove={steerAt}
      onPointerUp={()=>stick.current=zero} onLostPointerCapture={()=>stick.current=zero} onPointerCancel={()=>stick.current=zero} onContextMenu={e=>e.preventDefault()}/>
   </div>
   {flying&&<div className="controls">
     <span className="delta">Δv <b>{pretty(craft?.delta_v_m_s??0)}</b> <em>m/s</em></span>
     <div className="switches">
      <button className={'valve'+(power?' live':'')} aria-label="Main engine" aria-pressed={!!power}
       onPointerDown={e=>{e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);engage('EngineButton')}}
       onLostPointerCapture={()=>up('EngineButton')} onPointerUp={()=>up('EngineButton')} onPointerCancel={()=>up('EngineButton')}
       onClick={e=>{if(!e.detail)switchBurn()}} disabled={hit&&(!linedUp||departing||tick?.systems?.switches.brake)||!fuel||!tick?.hardware?.thrust_fraction}><Flame/></button>
      <Key className="assist" label="Stabilization" active={assist} onClick={()=>{takeControl();sas(!assist)}}><LocateFixed/></Key>
      {target&&!issued&&<Key className="align" label="Align with cue" active={steering} onClick={togglePoint}><Compass/></Key>}
     </div>
   </div>}
   {flying&&program&&<div className={'guidance '+(program.node.scope==='local'?'maneuver':'burn')}>
    {course?.points.at(-1)?.orbit&&<span>Orbit · {program.circuit?.lap??1}</span>}
    <span>{issued?<Play fill="currentColor"/>:<Target/>}{course?pretty(Math.max(0,until(course)-t),1)+' s':ignition>0?clock(ignition):'−'+pretty(-ignition,1)+' s'}</span>
    <span>{course?rangeLabel(remaining):pretty(remaining,remaining<10?3:1)+' m/s'}</span>
    <span className={offset>.32?'caution':''}>{pretty(offset,1)}°</span>
    <Key label="Cancel maneuver" onClick={cancel}><X/></Key>
   </div>}
   {local&&tick&&!hit&&<ScannerTools chart={()=>ui.current?.radar.chart()} tick={tick} path={spec.path}/>}
   {surfaceMap&&tick&&!hit&&!panel&&<CoastPanel tick={tick} overview={()=>ui.current?.plot.look('overview')}/>}
   {planning&&tick&&!hit&&<Guard key={spec.path?'path':'burn'} failed={()=>{resetPlan();signal('fault')}}>{local&&spec.path?<Editor path={spec.path} tick={tick} focus={waypoint} select={selectPoint}
     chart={()=>ui.current?.radar.chart()} update={editPlan} forecast={course?route:forecast} current={!!course||fresh&&!!forecast?.maneuver?.course&&canStart(tick,forecast.maneuver.course)}
     live={active} checking={checkingNow} matched={fresh&&forecast?.revision===revision.current} engaged={!!course} execute={()=>commit(true)} reset={resetPlan}
     close={()=>switchView('flight',false,stops.cockpit)}/>:
     <>{map&&!surfaceMap&&<OrbitalEditor look={which=>ui.current?.plot.look(which)} value={spec} change={editPlan} tick={tick} preview={forecast} fresh={fresh}
       commit={commit} reset={resetPlan} close={()=>switchView('flight')}/>}</>}</Guard>}
   {yard&&<Workshop value={draft} edit={edit} launch={()=>reset(draft)}><HullEditor value={draft.hull} change={hull=>edit({...draft,hull})}/></Workshop>}
   {study&&<EntryLab present={f=>ui.current?.entry(f)} exportFile={s=>output(s,'entry-study')} fly={()=>reset(nextSetup(setup,'entry'))}/>}
   {departError&&hit&&<div role="alert" className="notice">{departError}</div>}
   {hit&&tick&&flight&&<Result t={tick} departing={departing} depart={canDepart(tick)?depart:undefined}
     takeoff={linedUp?()=>takeoffRoll('EngineSwitch',true):undefined} restart={()=>reset()} restore={saved?restore:undefined}/>}
   {notice&&<div className="notice" role="status" data-kind={notice}>
     {notice==='saved'?<SaveIcon/>:notice==='complete'||notice==='goal'?<Check/>:notice==='window'?<Flame/>:<TriangleAlert/>}{notices[notice]}</div>}

  </div>
  {error?<div className="fault" role="alert">{error}
    <button onClick={()=>popup('world')}>World</button>
    <button aria-label="Reload" onClick={()=>location.reload()}><RotateCcw/></button></div>:
    interrupted?<GraphicsInterrupted world={()=>popup('world')}/>:
    !ready?<div className="loading" aria-label="Loading"><Orbit/>
      {!jumping&&<button className="return-world" onClick={()=>popup('world')}>World</button>}
    </div>:null}
  {panel==='world'&&<WorldPanel setup={setup} waiting={jumping} current={tick?.setup.globe?shipLocation(tick.craft.state):undefined}
    problem={jumpError} jump={jump} close={()=>pane(null)}/>}
 </main>
}
const appRoot=createRoot(document.getElementById('root')!)
appRoot.render(<Guard fallback={<main className="sandbox"><div className="fault" role="alert">The sandbox stopped because of a fault
 <button aria-label="Reload" onClick={()=>location.reload()}><RotateCcw/></button></div></main>}><Sandbox/></Guard>)
if(import.meta.hot)import.meta.hot.dispose(()=>appRoot.unmount())

