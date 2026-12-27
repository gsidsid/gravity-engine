import {type CSSProperties,type ReactNode} from 'react'
import {Box,Check,Fuel,Flame,Orbit,Play,RotateCcw,Dices,Rocket,Telescope,TriangleAlert,Shield,RadioTower,Wind,Waves,Mountain,Trees,Landmark,Snowflake,Sprout,FlameKindling,Factory,Shell,Navigation2,ArrowUpFromLine,Disc3} from 'lucide-react'
import {MISSIONS,PODS,pretty,type Mission,type Setup,type Tick,type NodeSpec} from '../simulation/schema'
import {mainExhaust} from '../avionics/propellant'
import {worldFor} from '../simulation/worlds'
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

export function Flights({mission,load,close}:{mission:Mission,load:(id:Mission,seed?:number)=>void,close:()=>void}){
 const icons={station:RadioTower,raise:Orbit,rescue:TriangleAlert,escape:Navigation2,rings:Disc3,entry:Flame,landing:ArrowUpFromLine,alpine:Mountain,dune:Wind,ice:Snowflake,ocean:Waves,meadow:Sprout,forest:Trees,marsh:Trees,badlands:FlameKindling,spaceport:Landmark,snowport:Shell,dustport:Factory}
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
  <div className="launch"><span>{pretty(wet/1000,2)} t&nbsp; · &nbsp;Δv {pretty(mainExhaust(value)*Math.log(wet/(chosen.dry+shield)))} m/s</span>
   <Key label="Launch vehicle" onClick={launch}><Rocket/></Key></div>
 </section>
}

export const emptyNode=(t=0,local=false,flight?:Tick):NodeSpec=>{
 const kind=flight?reference(flight):'inertial'
 const delay=!local?180:kind==='surface'?(flight!.craft.altitude_m<500?2.7:8):kind==='station'?28:20
 return {scope:local?'local':'orbit',dv:[0,0,0],delay,at:t+delay,throttle:local&&kind==='station'?.12:1}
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
