import { createRoot } from 'react-dom/client'
import { Component,useEffect,useRef,useState,type PointerEvent,type ReactNode } from 'react'
import { Aperture,ArrowDown,ArrowUp,Box,ChevronDown,ChevronLeft,ChevronRight,Download,Ellipsis,Flame,Focus,History,Maximize,Minimize,Orbit,Pause,Play,RotateCcw,Save as SaveIcon,Volume2,VolumeX,Target,Compass,X,Check,Scan,Plane,TriangleAlert,LocateFixed } from 'lucide-react'
import '@fontsource-variable/inter'
import '@fontsource/ibm-plex-mono/latin-400.css'
import './sandbox.css'
import {HullEditor} from './sandbox/shipyard'
import {display,type Camera,type Display} from './sandbox/view/scene'
import {cabin} from './sandbox/view/sound'
import {simulator} from './sandbox/simulation/client'
import {instrument} from './sandbox/view/navball'
import {EntryLab} from './sandbox/view/entryLab'
import {launchParameters,flightAddress,nextSetup,onApproach} from './sandbox/simulation/launch'
import {airAt,clock,pretty,rangeLabel,saveFrame,validSave,type Setup,type Tick,type View,type Forecast,type Triple,type NodeSpec} from './sandbox/simulation/schema'
import {clamp,mag,rendezvous,surfaceVelocity,zero} from './sandbox/simulation/frames'
import {elapsed,stopped} from './sandbox/simulation/burn'
import {advanceProgram,guide,loadProgram,nextPulse,pointingError,rates,stepRate,type Program} from './sandbox/simulation/guidance'
import {Editor,pathNode} from './sandbox/maneuver/editor'
import {canStart,residual,suggestion,until} from './sandbox/maneuver/path'
import {stops,type Band} from './sandbox/view/navigation'
import {reference,relativeFrame} from './sandbox/simulation/neighborhood'
import {Key,Flights,Workshop,Planner,NodeHandles,Components,Result,emptyNode} from './sandbox/view/instruments'

const SAVE='gravity.sandbox.kestrel.v1'
const {setup:initial,band:firstView}=launchParameters(window.location.search)
const axes=['KeyE','KeyQ','KeyA','KeyD','KeyS','KeyW']
// Each of these comes with a sound or needs an answer, so it is also in words.
const notices={missed:'Window missed',saved:'Checkpoint saved',complete:'Maneuver complete',goal:'Goal reached',window:'Burn window',atmosphere:'Atmosphere',fault:'Could not do that'}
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

function App(){
 const canvas=useRef<HTMLCanvasElement>(null),ball=useRef<HTMLCanvasElement>(null)
 const ui=useRef<Display|null>(null)
 const worker=useRef<ReturnType<typeof simulator>|null>(null)
 const trials=useRef<ReturnType<typeof simulator>|null>(null)
 const sound=useRef<ReturnType<typeof cabin>|null>(null)
 const latest=useRef<Tick|undefined>(undefined)
 const held=useRef(new Set<string>()),stick=useRef<Triple>(zero)
 const activated=useRef(false),loaded=useRef(false),restarting=useRef(false)
 const lastEvent=useRef(0),revision=useRef(0),due=useRef(0)
 const [tick,setTick]=useState<Tick>()
 const [forecast,predict]=useState<Forecast>()
 const [route,setRoute]=useState<Forecast>()
 const [localDraft,previewLocal]=useState<NodeSpec>()
 const drafts=useRef<{orbit?:NodeSpec,local?:NodeSpec}>({})
 const [waypoint,selectPoint]=useState(0)
 const [spec,editNode]=useState<NodeSpec>(()=>emptyNode())
 const [fresh,confirm]=useState(false)
 const [paused,pause]=useState(onApproach(initial)),[rate,speed]=useState(1)
 const [throttle,adjust]=useState(onApproach(initial)?100:65),[manual,fire]=useState(false)
 const [assist,sas]=useState(true),[steering,point]=useState(false)
 const [program,arm]=useState<Program>()
 const [view,setView]=useState<View>('flight'),[local,expand]=useState(false)
 const [cam,setCam]=useState<Camera>('track')
 const [panel,pane]=useState<'missions'|'options'|null>(null)
 const [setup,configure]=useState(initial),[draft,edit]=useState(initial)
 const [saved,save]=useState(readSave)
 const [hide,cinema]=useState(false),[isFull,full]=useState(false),[audio,mute]=useState(true)
 const [error,fail]=useState(''),[ready,show]=useState(false)
 const [notice,signal]=useState<keyof typeof notices|null>(null)
 const mission=setup.mission,land=mission==='landing'
 const craft=tick?.craft,fuel=craft?.state.fuel_kg??setup.fuel,air=airAt(tick)
 const hit=stopped(tick)
 const flight=view==='flight',map=view==='map',yard=view==='hangar',study=view==='entry'
 const planning=map||local
 const active=ready&&!paused&&!hit&&(flight||map)&&panel!=='missions'&&!error
 const t=craft?.state.time_s??0
 const target=tick?guide(tick,program):undefined
 const course=program?.node.course
 const remaining=course&&tick?residual(tick,course).error:program?mag(program.left):0
 const offset=tick?pointingError(tick,target):0
 const range=tick&&rendezvous(tick)
 const ignition=program?program.node.at-t:0
 const power=active&&(manual||program?.automatic&&program.started)?(craft?.thrust_n??0)/200000:0
 const actualRate=tick?stepRate(tick,rate,manual,steering,program):rate
 const velocity=air&&craft?mag(surfaceVelocity(craft.state)):craft?.speed_m_s??0
 const clearance=craft?Math.max(0,craft.altitude_m-(air?.ground_m??0)):0
 const status=hit?'Ended':!active?'Paused':power?'Thrusting':'Coasting'
 const controls={active,localDraft,rate,assist,steering,program,manual,view,local,planning,throttle:throttle/100,cam,spec}
 const control=useRef(controls)
 control.current=controls
 const epoch=()=>latest.current?elapsed(latest.current):0
 function unlock(){
  if(activated.current)return
  activated.current=true;mute(sound.current?.enable()??false)
 }
 function stop(){
  fire(false);control.current.manual=false;held.current.delete('Space')
 }
 function release(){
  stop();held.current.clear();point(false);stick.current=zero
 }
 function disarm(){
   arm(undefined);control.current.program=undefined;point(false);control.current.steering=false;stop()
 }
 function clearLocal(){
   if(!control.current.localDraft&&control.current.program?.node.scope!=='local'&&!control.current.spec.path)return
   delete drafts.current.local
   previewLocal(undefined);control.current.localDraft=undefined;setRoute(undefined)
   if(control.current.spec.scope==='local'){
     const replacement=emptyNode(epoch(),true,latest.current)
     control.current.spec=replacement;editNode(replacement);predict(undefined)
   }
   invalidate()
 }
 function cancel(){
   const plan=control.current.program
   if(plan?.node.scope==='orbit')delete drafts.current.orbit
   clearLocal();disarm()
 }
 function takeControl(){
   const c=control.current
   // Never let a pending local command survive a stick, throttle or jet
   // input, no matter which lens the pilot is looking through.
   if(c.program?.automatic||c.program?.node.scope==='local')cancel()
   else clearLocal()
   point(false);c.steering=false
 }
 function invalidate(){
   revision.current++;confirm(false);due.current=0
 }
 function wipe(s:Setup){
   release();cancel();drafts.current={};setRoute(undefined);pane(null);predict(undefined);editNode(emptyNode());invalidate()
   ui.current?.navigate(stops.ship,true)
   setView('flight');expand(false);setCam('track');sas(true)
   fail('');signal(null);cinema(false)
   const reload=setup.mission!==s.mission||setup.seed!==s.seed
   if(reload){loaded.current=false;show(false)}
   configure(s);edit(s);speed(1)
   adjust(onApproach(s)?100:65);restarting.current=true
   history.replaceState(history.state,'',flightAddress(location.href,s))
   ui.current?.focus()
 }
 function reset(s:Setup=setup){
   wipe(s);pause(onApproach(s))
   worker.current?.send({kind:'reset',setup:s})
 }
 function restore(){
  if(!saved)return
  const {pod,fuel,mission,shield}=saved
  wipe({pod,fuel,mission,shield,seed:saved.seed,hull:saved.hull});pause(true)
  worker.current?.send({kind:'restore',save:saved})
 }
 function remember(){
  if(!latest.current||hit)return
  const data=saveFrame(latest.current);save(data)
  try{localStorage.setItem(SAVE,JSON.stringify(data));signal('saved')}catch{signal('fault')}
  pane(null)
 }
 function download(){
   if(latest.current)output(JSON.stringify(saveFrame(latest.current),null,2),'kestrel-'+Math.floor(t))
 }
 function popup(id:'missions'|'options'){
   release();pane(panel===id?null:id)
 }
 function chooseSpec(s:NodeSpec){
   control.current.spec=s;editNode(s);invalidate()
   // A path starts at the newest state, so the panel must not draw it with an older one.
   if(s.path&&latest.current)setTick(latest.current)
   if(s.path)due.current=performance.now()+104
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
   c.view=next;c.local=detail;c.planning=plans
   setView(next);expand(detail)
   if(b==='cockpit'||detail){setCam('pilot');c.cam='pilot'}
   else if(c.cam==='pilot'){setCam('track');c.cam='track'}
   invalidate()
   if(!plans)return
   const n=c.program?.node
   const existing=n?.scope===scope?n:drafts.current[scope]
   const node=existing??(detail&&latest.current?pathNode(suggestion(latest.current)):emptyNode(epoch(),detail,latest.current))
   if(node.path)selectPoint(i=>Math.min(i,node.path!.points.length-1))
   chooseSpec(node)
   predict(p=>p?.maneuver?.scope===scope?p:undefined)
   if(!detail)worker.current?.send({kind:'pilot',axes:zero,assist:c.assist,dt:0,throttle:0,samples:true})
 }
 function switchView(next:View,detail=false,level?:number){
   pane(null);signal(null)
   if(next==='hangar'||next==='entry'){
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
   if(hide){cinema(false);return}
   if(panel){pane(null);return}
   if(planning||!flight){switchView('flight');return}
   if(program||manual||steering||localDraft){cancel();return}
   popup('options')
 }
 function commit(automatic:boolean){
   const n=forecast?.maneuver
   if(!fresh||!n?.enough||!latest.current||stopped(latest.current))return
   if(n.path?(!n.course||!automatic||!control.current.spec.path||!canStart(latest.current,n.course)):mag(n.dv)===0||n.at<=epoch())return
   disarm()
   const pending=loadProgram(n,automatic,latest.current)
   if(n.scope==='local'){
     setRoute(forecast)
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
 function engage(){
   if(hit||!fuel||!ready)return
   takeControl()
   // An early manual burn abandons the scheduled guidance, never delays a
   // pilot command until the computer thinks it should take effect.
   if(program&&program.node.at>epoch()+.01)cancel()
   if(!throttle)adjust(65)
   pause(false);fire(true);if(rate>10)speed(1)
 }
 function changeRate(dir:number){
   const i=clamp(rates.indexOf(actualRate)+dir,0,rates.length-1)
   speed(rates[i]);pause(false)
 }
 function togglePoint(){
   if(!target||hit)return
   if(program?.automatic){cancel();return}
   point(!steering);sas(true);pause(false)
 }
 function nextCamera(){
   const sequence:Camera[]=['track','pilot','chase']
   if(land)sequence.push('range')
   if(mission==='station')sequence.push('station')
   const next=sequence[(sequence.indexOf(cam)+1)%sequence.length]
   if(next==='pilot'||cam==='pilot')ui.current?.navigate(next==='pilot'?stops.cockpit:stops.ship)
   if(next!=='pilot')setCam(next)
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
   held.current.add(code)
   if(code==='Space')engage()
 }
 function up(code:string){
   held.current.delete(code)
   if(code==='Space')stop()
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
   let step=0,reported=0,dialTime=0,lastPower=-1,lastSample=-Infinity,opening=true
   const paint=instrument(ball.current!)
   sound.current=cabin()
   const freeze=()=>{pause(true);release();sound.current?.update(0)}
   const hidden=()=>{if(document.hidden)freeze()}
   const onFull=()=>full(!!document.fullscreenElement)
   document.addEventListener('visibilitychange',hidden)
   document.addEventListener('fullscreenchange',onFull)
   window.addEventListener('blur',freeze)
   try{
    trials.current=simulator(reply=>{
     if(reply.kind==='error'){confirm(false);if(control.current.planning)signal('fault');return}
     if(reply.kind==='forecast'&&reply.revision===revision.current){
        if(reply.maneuver?.scope==='local')setRoute(reply)
        predict(reply);confirm(control.current.planning)
     }
    })
    worker.current=simulator(reply=>{
     if(reply.kind==='error'){fail(reply.message);freeze();return}
     if(reply.kind!=='tick')return
     const c=control.current,s=reply.tick
     const prior=restarting.current?undefined:latest.current
     restarting.current=false
     latest.current=s;ui.current?.observe(s)
     if(!prior){lastSample=elapsed(s);invalidate();step=0}
     if(opening){
       opening=false
       if(firstView!=='ship'){
         ui.current?.navigate(stops[firstView],true)
         changeBand(firstView)
       }
     }
     if(s.complete&&!prior?.complete&&!stopped(s)){signal('goal');sound.current?.cue('success')}
     if(stopped(s)||s.craft.state.fuel_kg<=0){
       if(!stopped(prior)&&stopped(s))sound.current?.cue(s.air?.landed?'success':'warning')
       cancel()
       if(stopped(s)){
         freeze()
         if(c.planning){ui.current?.navigate(stops.ship);invalidate()}
       }
     }else if(c.program&&prior&&elapsed(s)>elapsed(prior)){
       const next=advanceProgram(c.program,prior,s)
       if(!next){
         cancel();speed(1);sound.current?.cue('success');signal('complete')
       }else if(next.missed){
         cancel();speed(1);signal('missed');sound.current?.cue('warning')
       }else if(next!==c.program){
         if(mag(next.left)>mag(c.program.left)+.000001&&mag(next.left)<.5)stop()
         c.program=next;arm(next)
       }
     }
     if(airAt(s)&&!airAt(prior)&&elapsed(s)>1){speed(1);signal('atmosphere');sound.current?.cue('warning')}
     const stamp=performance.now()
     if(!prior||stamp-reported>=43||!c.active||stopped(s)||elapsed(s)===0||
       s.craft.state.fuel_kg===0||!!prior.craft.thrust_n!==!!s.craft.thrust_n||c.program){
       setTick(s);reported=stamp
     }
    })
    ui.current=display(canvas.current!,fail,dt=>{
     if(!loaded.current&&!restarting.current&&canvas.current?.dataset.state==='ready'){loaded.current=true;show(true)}
     const c=control.current,live=latest.current,sim=worker.current,predictor=trials.current
     if(!sim||!live||restarting.current)return
     const active=c.active&&!stopped(live)
     const jets=active?live.pose.jets:zero,ambient=airAt(live)
     const delivered=active?live.craft.thrust_n/200000:0
     sound.current?.update(delivered,jets,active&&ambient?clamp(ambient.heat_w/16000000):0)
     const stamp=performance.now(),time=elapsed(live)
     const gauge=c.program?.node.course?delivered:c.throttle
     if(c.view==='flight'&&(stamp-dialTime>=34||lastPower!==gauge)){
       paint(live,gauge,ambient?'surface':'orbit',guide(live,c.program))
       lastPower=gauge;dialTime=stamp
     }
     if(predictor&&!predictor.busy()&&(c.view==='flight'||c.view==='map')&&!stopped(live)&&stamp>=due.current&&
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
     if(!active){step=0;return}
     const keys=held.current
     const raising=keys.has('ShiftLeft')||keys.has('ShiftRight'),lowering=keys.has('ControlLeft')||keys.has('ControlRight')
     if((raising||lowering)&&stamp-lastEvent.current>31){
      adjust(prev=>Math.round(clamp(prev+(raising?2:-2),0,100)));lastEvent.current=stamp
     }
     step=Math.min(.20,step+dt)
     if(sim.busy()||step<1/105)return
     const samples=c.view==='map'&&Math.abs(time-lastSample)>=.48
     const pulse=nextPulse(live,c,step,readAxes(keys,stick.current),samples)
     if(samples)lastSample=time
     if(pulse.missed){
       cancel();speed(1);signal('missed');sound.current?.cue('warning')
     }else if(pulse.window||pulse.ignition){
       if(c.rate>1)speed(1)
       if(pulse.window){signal('window');sound.current?.cue('lock')}
     }
     if(sim.send(pulse.request))step=0
    },()=>setCam(k=>k==='station'?'track':'station'),retime,changeBand)
    worker.current.send({kind:'reset',setup:initial})
   }catch(e){fail(String(e))}
   return ()=>{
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
  ui.current?.control({view,local,pathPlot,camera:cam,power,throttle:program?.node.course?power:throttle/100,assist,steering,align:!!target&&!program?.automatic,pod:current.pod,hull:current.hull,shield:current.shield??0,forecast:view==='map'?forecast:route,running:active,cue})
  if(!active&&latest.current&&!restarting.current)setTick(latest.current)
 },[view,local,cam,power,throttle,assist,steering,!!target,draft,setup,forecast,route,active,yard,program,localDraft,spec,waypoint])
 useEffect(()=>{due.current=0},[active,program?.node,assist])
 useEffect(()=>{
  if(!notice)return
  const id=setTimeout(()=>signal(null),2000)
  return ()=>clearTimeout(id)
 },[notice])
 useEffect(()=>{
  const handler=(e:KeyboardEvent)=>{
   if(e.metaKey||e.altKey||e.isComposing)return
   if(e.code==='Space'&&!(e.target instanceof HTMLButtonElement&&e.target.matches(':focus-visible')))e.preventDefault()
   if(e.repeat)return
   if(e.key==='Escape'){dismiss();return}
   if(e.ctrlKey&&!e.code.startsWith('Control'))return
   if(e.target instanceof HTMLInputElement&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End'].includes(e.code))return
   if(e.code==='Space'&&e.target instanceof HTMLButtonElement&&e.target.matches(':focus-visible')&&!held.current.has('Space'))return
   unlock()
   if(e.code==='KeyH'){cinema(!hide);return}
   if(e.code==='KeyF'){ui.current?.focus();return}
   if(panel==='missions')return
   if(e.code==='KeyM'||e.code==='Digit2'){switchView(map?'flight':'map');return}
   if(e.code==='KeyV'){switchView('flight',!local,local?stops.cockpit:stops.maneuver);return}
   if(e.code==='Digit1'){switchView('flight');return}
   if(e.code==='Digit3'){switchView('hangar');return}
   if(e.code==='Digit4'){switchView('entry');return}
   if(planning&&(e.code==='Backspace'||e.code==='Delete')){
     if(e.target instanceof HTMLInputElement)return
     e.preventDefault()
     if(local&&spec.path&&spec.path.points.length>1){
       const points=spec.path.points.filter((_,i)=>i!==waypoint)
       selectPoint(Math.min(waypoint,points.length-1))
       editPlan(pathNode({...spec.path,points}))
     }else editPlan(emptyNode(epoch(),local,latest.current))
     return
   }
   if((!flight&&!map)||hit)return
   if(planning&&e.code.startsWith('Shift')&&document.querySelector('#node button:active,#maneuver-path :is(:active,:focus-visible)'))return
   if([...axes,'Space','ShiftLeft','ShiftRight','ControlLeft','ControlRight'].includes(e.code)){
    down(e.code);return
   }
   switch(e.code){
    case 'KeyZ':takeControl();adjust(100);break
    case 'KeyX':cancel();adjust(0);break
    case 'KeyT':takeControl();sas(!assist);point(false);break
    case 'KeyC':if(!planning)nextCamera();break
    case 'KeyR':if(!planning)togglePoint();break
    case 'KeyP':stop();pause(!paused);break
    case 'Comma':changeRate(-1);break
    case 'Period':changeRate(1);break
    case 'Enter':if(!(e.target instanceof HTMLButtonElement)&&!planning){if(manual)stop();else engage()}break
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
   data-view={local?'local':view} data-maneuver={program?.node.scope==='local'?program.started?'active':'pending':localDraft?'draft':'none'} data-status={status} data-camera={cam} data-mission={mission} data-seed={setup.seed} data-pod={yard?draft.pod:setup.pod} data-clock={t.toFixed(5)} data-fuel={fuel.toFixed(6)}
   data-rcs={tick?.pose.rcs_kg.toFixed(5)} data-attitude={tick?.pose.attitude_xyzw.map(v=>v.toFixed(6)).join(',')}
   data-alignment={offset.toFixed(4)} data-temperature={air?.thermal.skin_k.toFixed(3)} data-throttle={throttle} data-burn={power} data-clearance={clearance.toFixed(3)} data-remaining={remaining.toFixed(6)}
   data-program={program?issued?'auto':'manual':'none'} data-path={course?'active':spec.path?'path':'impulse'} data-epoch={spec.at} data-rate={actualRate} data-dv={spec.dv.join(',')}
   onPointerDownCapture={e=>{unlock();if((e.target as Element).closest('button'))sound.current?.click()}}
   onClickCapture={e=>{if(e.detail>0)(e.target as HTMLElement).closest('button')?.blur()}}>
  <canvas id="space" ref={canvas} aria-label="Flight camera" tabIndex={-1}/>
  <div className="shade"/>
  <div className="hud">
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
    <button className="choose" aria-label="Choose scenario" onClick={()=>popup('missions')}>
      <svg viewBox="0 0 32 32" width="28" height="28" fill="none"><path stroke="currentColor" strokeWidth="1.5" d="m16 2 12 26-12-7-12 7z M16 10v11"/><path fill="currentColor" d="m16 24 2.8 2-2.8 5-2.8-5z"/></svg><ChevronDown/>
    </button>
    {(flight||map)&&<div className="time">
      <Key label={paused?'Resume flight':'Pause flight'} onClick={()=>{stop();pause(!paused)}} disabled={hit}>{paused?<Play fill="currentColor"/>:<Pause fill="currentColor"/>}</Key>
      <time>{clock(t)}</time>
      <Key label="Slow down" disabled={actualRate===rates[0]||hit} onClick={()=>changeRate(-1)}><ChevronLeft/></Key>
      <b data-fast={actualRate>1}>{actualRate}×</b>
      <Key label="Speed up" disabled={actualRate===rates.at(-1)||hit} onClick={()=>changeRate(1)}><ChevronRight/></Key>
    </div>}
   </div>
   <div className="instruments">
    {!flying&&<Key label="Flight" onClick={()=>switchView('flight')}><Plane/></Key>}
    {!map&&<Key label="Orbit" onClick={()=>switchView('map')}><Orbit/></Key>}
    {flying&&<Key label="Cockpit" active={cam==='pilot'} onClick={()=>ui.current?.navigate(cam==='pilot'?stops.ship:stops.cockpit)}><Scan/></Key>}
    {!planning&&!yard&&<Key label="Shipyard" onClick={()=>switchView('hangar')}><Box/></Key>}
    {!planning&&!study&&<Key label="Thermal lab" onClick={()=>switchView('entry')}><Flame/></Key>}
    <Key label="Instruments" active={panel==='options'} onClick={()=>popup('options')}><Ellipsis/></Key>
   </div>
   {panel==='options'&&<div className="utilities">
     {flying&&<Key label="Cycle camera" onClick={nextCamera}><Aperture/></Key>}
     <Key label="Recenter" onClick={()=>ui.current?.focus()}><Focus/></Key>
     <Key label={audio?'Mute sound':'Enable sound'} onClick={()=>mute(sound.current?.toggle()??false)}>{audio?<Volume2/>:<VolumeX/>}</Key>
     <Key label={isFull?'Exit full screen':'Full screen'} onClick={fullscreen}>{isFull?<Minimize/>:<Maximize/>}</Key>
     <Key label="Save checkpoint" disabled={hit} onClick={remember}><SaveIcon/></Key>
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
   <NodeHandles value={spec} change={editPlan} epoch={epoch} near={!!tick&&reference(tick)==='station'} screen={()=>local?ui.current?.radar:ui.current?.plot}/>
   <div className="sphere">
     <canvas id="globe" ref={ball} aria-label="Attitude indicator"/>
     <div className="speed">{pretty(velocity,air&&velocity<300?1:0)}<em>m/s</em></div>
     <div role="slider" aria-label="Throttle" aria-valuemin={0} aria-valuemax={100} aria-valuenow={throttle} tabIndex={0} className="throttle" onPointerDown={throttleAt} onPointerMove={throttleAt}
       onKeyDown={e=>{if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();takeControl();adjust(v=>clamp(v+(e.key==='ArrowUp'?1:-1),0,100))}}}/>
     <div role="application" aria-label="Attitude stick" className="stick" onPointerDown={steerAt} onPointerMove={steerAt}
      onPointerUp={()=>stick.current=zero} onLostPointerCapture={()=>stick.current=zero} onPointerCancel={()=>stick.current=zero} onContextMenu={e=>e.preventDefault()}/>
   </div>
   {flying&&<div className="controls">
     <span className="delta">Δv <b>{pretty(craft?.delta_v_m_s??0)}</b> <em>m/s</em></span>
     <div className="switches">
      <button className={'valve'+(power?' live':'')} aria-label="Main engine" aria-pressed={!!power}
       onPointerDown={e=>{e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);engage()}}
       onLostPointerCapture={stop} onPointerUp={stop} onPointerCancel={stop}
       onClick={e=>{if(!e.detail){if(manual)stop();else engage()}}} disabled={hit||!fuel||!tick?.hardware?.thrust_fraction}><Flame/></button>
      <Key className="assist" label="Stabilization" active={assist} onClick={()=>{takeControl();sas(!assist)}}><LocateFixed/></Key>
      {target&&!issued&&<Key className="align" label="Align with cue" active={steering} onClick={togglePoint}><Compass/></Key>}
     </div>
   </div>}
   {flying&&program&&<div className={'guidance '+(program.node.scope==='local'?'maneuver':'burn')}>
    <span>{issued?<Play fill="currentColor"/>:<Target/>}{course?pretty(Math.max(0,until(course)-t),1)+' s':ignition>0?clock(ignition):'−'+pretty(-ignition,1)+' s'}</span>
    <span>{course?rangeLabel(remaining):pretty(remaining,remaining<10?3:1)+' m/s'}</span>
    <span className={offset>.32?'caution':''}>{pretty(offset,1)}°</span>
    <Key label="Cancel maneuver" onClick={cancel}><X/></Key>
   </div>}
   {planning&&tick&&!hit&&<Guard key={spec.path?'path':'burn'} failed={()=>{editPlan(emptyNode(epoch(),local,latest.current));signal('fault')}}>{local&&spec.path?<Editor path={spec.path} tick={tick} focus={waypoint} select={selectPoint}
     chart={()=>ui.current?.radar.chart()} update={editPlan} forecast={course?route:forecast} current={!!course||fresh&&!!forecast?.maneuver?.course&&canStart(tick,forecast.maneuver.course)}
     engaged={!!course} execute={()=>commit(true)} reset={()=>editPlan(emptyNode(epoch(),true,latest.current))}
     close={()=>switchView('flight',false,stops.cockpit)}/>:
     <Planner value={spec} change={editPlan} tick={tick} preview={forecast} fresh={fresh}
       commit={commit} path={()=>{selectPoint(0);editPlan(pathNode(suggestion(latest.current!)))}} reset={()=>editPlan(emptyNode(epoch(),local,latest.current))} close={()=>switchView('flight')}/>}</Guard>}
   {yard&&<Workshop value={draft} edit={edit} launch={()=>reset(draft)}><HullEditor value={draft.hull} change={hull=>edit({...draft,hull})}/></Workshop>}
   {study&&<EntryLab present={f=>ui.current?.entry(f)} exportFile={s=>output(s,'entry-study')} fly={()=>reset(nextSetup(setup,'entry'))}/>}
   {hit&&tick&&flight&&<Result t={tick} restart={()=>reset()} restore={saved?restore:undefined}/>}
   {notice&&<div className="notice" role="status" data-kind={notice}>
     {notice==='saved'?<SaveIcon/>:notice==='complete'||notice==='goal'?<Check/>:notice==='window'?<Flame/>:<TriangleAlert/>}{notices[notice]}</div>}
   {panel==='missions'&&<Flights mission={mission} load={(m,seed)=>reset(nextSetup(setup,m,seed))} close={dismiss}/>}
  </div>
  {error?<div className="fault" role="alert">{error}<button onClick={()=>location.reload()}><RotateCcw/></button></div>:!ready?<div className="loading" aria-label="Loading"><Orbit/></div>:null}
 </main>
}
const appRoot=createRoot(document.getElementById('root')!)
appRoot.render(<Guard fallback={<main className="sandbox"><div className="fault" role="alert">The sandbox stopped because of a fault
 <button aria-label="Reload" onClick={()=>location.reload()}><RotateCcw/></button></div></main>}><App/></Guard>)
if(import.meta.hot)import.meta.hot.dispose(()=>appRoot.unmount())

