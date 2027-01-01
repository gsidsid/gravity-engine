import {type CSSProperties,type ReactNode} from 'react'
import {Box,Check,Fuel,Play,RotateCcw,Rocket,Telescope,TriangleAlert,Shield,ArrowUpFromLine,PlaneTakeoff} from 'lucide-react'
import {PODS,pretty,type Setup,type Tick,type NodeSpec} from '../simulation/schema'
import {mainExhaust} from '../avionics/propellant'
import {reference} from '../simulation/neighborhood'
import {parts} from './hardware'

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
  <div className="launch"><span>{pretty(wet/1000,2)} t&nbsp; · &nbsp;Δv {pretty(mainExhaust(value)*Math.log(wet/(chosen.dry+shield)))} m/s</span>
   <Key label="Launch vehicle" onClick={launch}><Rocket/></Key></div>
 </section>
}

export const emptyNode=(t=0,local=false,flight?:Tick):NodeSpec=>{
 const kind=flight?reference(flight):'inertial'
 const delay=!local?180:kind==='surface'?(flight!.craft.altitude_m<500?2.7:8):kind==='station'?28:20
 return {scope:local?'local':'orbit',dv:[0,0,0],delay,at:t+delay,throttle:local&&kind==='station'?.12:1}
}
export function Result({t,restart,restore,depart,departing,takeoff}:{t:Tick,departing?:boolean,restart:()=>void,restore?:()=>void,depart?:()=>void,takeoff?:()=>void}){
 const safe=t.air?.landed&&!t.hardware?.failed
 const failure=t.hardware?.failure
 const grounded=t.air?.ditching?.bed
 const cause=failure?{cockpit:'Cockpit breached',tank:'Fuel tank ruptured',hull:'Hull failure',engine:'All engines lost'}[failure]:
   t.air?.ditching?.capsized?(grounded?'Struck bottom':'Capsized'):t.air?.failed?'Thermal failure':undefined
 const afloat=safe&&t.air?.ditching?.settled&&!grounded
 const impact=t.air?.crashed||t.craft.impact
 const outcome=afloat?'Splashdown':safe?'Touchdown':impact&&failure?'Impact · '+cause:cause??'Impact'
 return <section role="status" aria-label={outcome} className={'outcome'+(safe?' safe':'')}>
   {safe?<Check/>:<TriangleAlert/>}
   <span>{afloat?'Splashdown':safe&&grounded?'Shallow water landing':cause??(pretty(t.air?.environment?.speed_m_s??t.air?.airspeed_m_s??t.craft.speed_m_s,2)+' m/s')}</span>
   {takeoff&&<button type="button" className="depart" disabled={departing} onClick={takeoff}
     title="Release the brake and hold full power. Pull back with S to rotate. Enter cuts power."><PlaneTakeoff size={17}/>Takeoff roll</button>}
   {depart&&<button type="button" className="depart" disabled={departing} onClick={depart}><ArrowUpFromLine size={17}/>{departing&&!takeoff?'Preparing lift':'Lift off'}</button>}
   <Key label="Restart flight" onClick={restart}><RotateCcw/></Key>
   {restore&&<Key label="Restore checkpoint" onClick={restore}><Play/></Key>}
 </section>
}
