import {useRef,type CSSProperties,type ReactNode,type PointerEvent} from 'react'
import {Box,Check,Crosshair,Fuel,Flame,ClockAlert,Orbit,Play,RotateCcw,Dices,Rocket,Telescope,TriangleAlert,Trash2,X,Shield,Timer,RadioTower,Target,Wind,Waves,Mountain,Trees,Landmark,Snowflake,Sprout,FlameKindling,Factory,Shell,Navigation2,ArrowDownUp,ArrowUpFromLine,Spline} from 'lucide-react'
import {MISSIONS,PODS,pretty,rangeLabel,clock,type Mission,type Setup,type Tick,type Forecast,type NodeSpec,type Triple} from '../simulation/schema'
import {worldFor} from '../simulation/worlds'
import {mag,clamp} from '../simulation/frames'
import {reference} from '../simulation/neighborhood'
import {axisColors,type Handles} from './gizmo'
import {parts} from './hardware'
import {OrbitGrips} from '../orbital/grips'
import {OrbitalEditor} from '../orbital/editor'

export function Key({label,onClick,children,active=false,disabled=false,className=''}:{
 label:string,onClick:()=>void,children:ReactNode,active?:boolean,disabled?:boolean,className?:string
}){
 return <button className={'key '+className+(active?' on':'')} type="button" title={label} aria-label={label} disabled={disabled} onClick={onClick}>{children}</button>
}
export function Slider({label,value,min,max,step=1,change,disabled=false}:{label:string,value:number,min:number,max:number,step?:number,change:(n:number)=>void,disabled?:boolean}){
 return <input aria-label={label} className="slider" type="range" min={min} max={max} value={value} step={step} disabled={disabled}
 style={{'--v':100*(value-min)/(max-min)+'%'} as CSSProperties} onChange={e=>change(e.currentTarget.valueAsNumber)}/>
}

export function Components(){
 return <div className="damage" aria-live="polite">
   {parts.map(k=><div data-part={k} key={k} hidden role="status" aria-label={k}>
    <span/><div className="heatline"><i/></div><div className="lifeline"><i/></div>
   </div>)}
 </div>
}

export function Flights({mission,load,close}:{mission:Mission,load:(id:Mission,seed?:number)=>void,close:()=>void}){
 const icons={station:RadioTower,raise:Orbit,rescue:TriangleAlert,escape:Navigation2,entry:Flame,landing:ArrowUpFromLine,alpine:Mountain,dune:Wind,ice:Snowflake,ocean:Waves,meadow:Sprout,forest:Trees,marsh:Trees,badlands:FlameKindling,spaceport:Landmark,snowport:Shell,dustport:Factory}
 const all=Object.keys(MISSIONS) as Mission[]
 const strips:Mission[][]=[]
 // Wider photos give the industrial horizons room, while new flight
 // presets rebalance the rows without pushing the bottom one off screen.
 function group(keys:Mission[],limit:number){
   const rows=Math.ceil(keys.length/limit)
   for(let i=0;i<rows;i++)strips.push(keys.slice(Math.floor(i*keys.length/rows),Math.floor((i+1)*keys.length/rows)))
 }
 group(all.filter(k=>!worldFor({mission:k})),6)
 group(all.filter(k=>worldFor({mission:k})?.port),3)
 group(all.filter(k=>worldFor({mission:k})?.port===false),4)
 return <div className="picker" onClick={close} role="dialog" aria-label="Choose a flight">
  <div className="flights">{strips.map(row=><div className="flight-strip" key={row[0]}>{row.map(k=>{
    const Icon=icons[k],m=MISSIONS[k]
    return <div className="flight-tile" key={k}>
      <button className={'choice'+(k===mission?' on':'')} aria-label={m.title} onClick={()=>load(k)}>
      <img src={'/sandbox/flights/'+k+'.jpg'} alt=""/><span><Icon/></span>
      {mission===k&&<RotateCcw size={15}/>}</button>
      {worldFor({mission:k})&&<Key className="reroll" label={`Generate new ${m.title}`} onClick={()=>load(k,crypto.getRandomValues(new Uint32Array(1))[0])}><Dices/></Key>}
    </div>
  })}</div>)}</div>
 </div>
}
export function Workshop({value,edit,launch,children}:{value:Setup,edit:(v:Setup)=>void,launch:()=>void,children?:ReactNode}){
 const icons={freight:Box,tanker:Fuel,survey:Telescope}
 const chosen=PODS[value.pod],shield=value.shield??0,wet=chosen.dry+value.fuel+shield
 return <section className="yard scrolls" aria-label="Shipyard">
  <div className="modules">{(Object.keys(PODS) as Setup['pod'][]).map(k=>{
   const Icon=icons[k]
   return <Key label={PODS[k].label} active={value.pod===k} key={k} onClick={()=>edit({...value,pod:k,fuel:PODS[k].fuel})}>
    <Icon/></Key>
  })}</div>
  {children}
  <div className="stock"><Fuel/><Slider label="Propellant load" min={500} max={chosen.fuel} step={50} value={value.fuel} change={fuel=>edit({...value,fuel})}/><b>{pretty(value.fuel)} kg</b></div>
  <div className="stock"><Shield/><Slider label="Shield mass" min={0} max={500} step={10} value={shield} change={shield=>edit({...value,shield})}/><b>{shield} kg</b></div>
  <div className="launch"><span>{pretty(wet/1000,2)} t&nbsp; · &nbsp;Δv {pretty(460*9.80665*Math.log(wet/(chosen.dry+shield)))} m/s</span>
   <Key label="Launch vehicle" onClick={launch}><Rocket/></Key></div>
 </section>
}

const bounds=[5000,3000,3000]
export const emptyNode=(t=0,local=false,flight?:Tick):NodeSpec=>{
 const kind=flight?reference(flight):'inertial'
 const delay=!local?180:kind==='surface'?(flight!.craft.altitude_m<500?2.7:8):kind==='station'?28:20
 return {scope:local?'local':'orbit',dv:[0,0,0],delay,at:t+delay,throttle:local&&kind==='station'?.12:1}
}
function changeAxis(v:NodeSpec,i:number,value:number):NodeSpec{
 const dv=[...v.dv] as Triple
 const n=1000
 dv[i]=Math.round(n*clamp(value,-bounds[i],bounds[i]))/n
 return {...v,dv}
}
type NodeProps={value:NodeSpec,change:(v:NodeSpec)=>void}
export function NodeHandles({value,change,screen,epoch,near}:{screen:()=>Handles|undefined,epoch:()=>number,near:boolean}&NodeProps){
 const drag=useRef<{id:number,i:number,x:number,y:number,dx:number,dy:number,start:NodeSpec,travel:number}|undefined>(undefined)
 const local=value.scope==='local'
 if(!local)return <div id="node" hidden><OrbitGrips value={value} change={change} screen={screen} epoch={epoch}/></div>
 const axisNames=['East','Up','North']
 function grab(e:PointerEvent<HTMLButtonElement>,axis:number){
   e.preventDefault();e.stopPropagation();e.currentTarget.setPointerCapture(e.pointerId)
   const a=screen()?.axis(Math.abs(axis)-1)??{x:1,y:0}
   drag.current={id:e.pointerId,i:axis,x:e.clientX,y:e.clientY,dx:a.x,dy:a.y,start:value,travel:0}
 }
 function move(e:PointerEvent<HTMLButtonElement>){
   const d=drag.current
   if(!d||d.id!==e.pointerId)return
   const x=e.clientX-d.x,y=e.clientY-d.y
   d.travel=Math.max(d.travel,Math.hypot(x,y))
   if(d.travel<2)return
   if(d.i===0){
     const t=screen()?.delayAt(e.clientX,e.clientY,true)
     if(t!==undefined)change({...d.start,delay:t,at:epoch()+t})
   }else{
     const n=x*d.dx+y*d.dy,idx=Math.abs(d.i)-1
     const gain=near?.0055+Math.abs(n)*.000113:.075+Math.abs(n)*.00166
     const delta=n*gain*(e.shiftKey?.1:1)
     change(changeAxis(d.start,idx,d.start.dv[idx]+delta))
   }
 }
 function nudge(i:number,k:number,fine=false){
   change(changeAxis(value,i,value.dv[i]+Math.sign(k)*(near?.05:1)*(fine?.1:1)))
 }
 function drop(e:PointerEvent<HTMLButtonElement>){
   const d=drag.current
   if(!d||d.id!==e.pointerId)return
   if(d.travel<2&&d.i!==0)nudge(Math.abs(d.i)-1,d.i,e.shiftKey)
   drag.current=undefined
 }
 return <div id="node" hidden>
  {[-1,1,-2,2,-3,3].map(k=>{
    const i=Math.abs(k)-1
    const name=axisNames[i]+(k<0?' negative':' positive')
    return <div className="arm" key={k} data-arm={k} style={{'--axis':axisColors[i]} as CSSProperties}>
    <button aria-label={name} onPointerDown={e=>grab(e,k)} onPointerMove={move} onPointerUp={drop} onPointerCancel={()=>drag.current=undefined}
     onClick={e=>{if(e.detail===0)nudge(i,k,e.shiftKey)}}>
     <svg width="26" height="26" viewBox="-13 -13 26 26" aria-hidden>
      {i===0?<circle r="9"/>:i===1?<path d="M0 -11 11 0 0 11 -11 0Z"/>:<path d="M0 -11 10 8 -10 8Z"/>}
      <path d={k>0?'M-4 0H4M0 -4V4':'M-4 0H4'}/>
     </svg>
     {Math.sign(value.dv[i])===Math.sign(k)&&<b>{value.dv[i]}</b>}
    </button></div>
  })}
  <button className="origin" aria-label="Move Maneuver along path" onPointerDown={e=>grab(e,0)}
    onPointerMove={move} onPointerUp={drop} onPointerCancel={()=>drag.current=undefined}><Crosshair/></button>
 </div>
}
export function Planner({value,change,tick,preview,fresh,commit,reset,close,path:drawPath,look}:{look?:(which:import('./orbit').OrbitalView)=>void,path:()=>void,tick:Tick,preview?:Forecast,fresh:boolean,commit:(automatic:boolean)=>void,reset:()=>void,close:()=>void}&NodeProps){
 if(value.scope!=='local')return <OrbitalEditor {...{value,change,tick,preview,fresh,commit,reset,close,look}}/>
 const m=preview?.maneuver,total=mag(value.dv)
 const time=(value.at??0)-tick.craft.state.time_s,late=time<=0
 const reason=late?'late':m?.reason,disabled=!fresh||!!reason||!m?.enough||!total
 const path=preview?.track
 const warn=reason&&({atmosphere:'Atmosphere',impact:'Contact',duration:'Time limit',fuel:'Propellant',late:'Window passed',drive:'Drive',failure:'Hull',precision:'Miss',bounds:'Survey limit'})[reason]
 return <section aria-label="Maneuver" className="sequence maneuver" data-ready={fresh} data-reason={reason??''}>
   <Key label="Freeform path" onClick={drawPath}><Spline/></Key>
   <Key label="Clear Maneuver" onClick={reset}><Trash2/></Key>
   <span className="amount">Δv {pretty(total,3)} <i>m/s</i></span>
   <span className={late?'bad':''}>{late?<ClockAlert/>:<Timer/>}{time<0?'+':'−'}{Math.abs(time)>=60?clock(Math.abs(time)):pretty(Math.abs(time),1)+' s'}</span>
   <span className="burn-window"><Flame/><Slider label="Maneuver thrust" min={1} max={100} value={Math.round(value.throttle*100)} change={v=>change({...value,throttle:v/100})}/>
    {m?pretty(m.duration,m.duration<1?3:1)+' s':'…'}</span>
   {reason?<strong className="bad" aria-label={warn}>{warn}</strong>:
    path?.closest?<span><Target/>{rangeLabel(mag(path.closest.p))}</span>:
    preview&&!path?<span className={preview.craft.periapsis_m<120000?'caution':''}><ArrowDownUp/>{pretty(preview.craft.periapsis_m/1000)} / {preview.craft.apoapsis_m===null?'∞':pretty(preview.craft.apoapsis_m/1000)} km</span>:null}
   <div className="commit">
   <Key label="Load on navball" disabled={disabled} onClick={()=>commit(false)}><Crosshair/></Key>
   <Key label="Execute Maneuver" disabled={disabled} onClick={()=>commit(true)}><Play fill="currentColor"/></Key>
   <Key label="Close plot" onClick={close}><X/></Key></div>
 </section>
}
export function Result({t,restart,restore}:{t:Tick,restart:()=>void,restore?:()=>void}){
 const safe=t.air?.landed
 return <section role="status" aria-label={safe?'Touchdown':t.air?.failed?'Hull failure':'Impact'} className={'outcome'+(safe?' safe':'')}>
   {safe?<Check/>:<TriangleAlert/>}
   <span>{t.air?.failed?pretty(t.air.thermal.skin_k)+' K':pretty(t.air?.environment?.speed_m_s??t.air?.airspeed_m_s??t.craft.speed_m_s,2)+' m/s'}</span>
   <Key label="Restart flight" onClick={restart}><RotateCcw/></Key>
   {restore&&<Key label="Restore checkpoint" onClick={restore}><Play/></Key>}
 </section>
}
