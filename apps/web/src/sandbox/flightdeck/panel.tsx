import { telemetry } from '../avionics/telemetry'
import { damageReport } from '../avionics/damage'
import { useLayoutEffect, useRef, type PointerEvent } from 'react'
import { ChevronDown, ChevronUp, SlidersHorizontal, X } from 'lucide-react'
import type { LandingPart } from '../undercarriage'
import { canDepart, pretty, type Tick } from '../simulation/schema'
import type { Switches } from './regulation'
import { contacts, selectors, flightEnvelope, indications, type Contact, type Override } from './selectors'
import { runwayStart } from '../simulation/rollout'

export type PartMenu={part:LandingPart|'hull',x:number,y:number}
type Props={
  t:Tick
  open?:PartMenu|true
  setOpen:(menu?:PartMenu|true)=>void
  change:(patch:Partial<Switches>)=>void
  vertical:(value:-1|0|1)=>void
  latched:boolean
  toggle:()=>void
  stopped:boolean
  override?:Override
  flip:(key:Contact)=>void
}
const partName={gear:'Landing gear',lift:'Ventral jets',lights:'Landing lights',hull:'Airframe'}
const keys:Switches['mode'][]=['off','auto','on']
const modes={auto:'Auto',on:'On',off:'Off'}
const keyboard=(key:string)=>key?<kbd>{key}</kbd>:null

export function FlightSystems({t,open,setOpen,change,vertical,latched,toggle,stopped,override,flip}:Props){
  const section=useRef<HTMLDivElement>(null)
  const target=open&&open!==true?open:undefined
  const close=()=>setOpen()
  useLayoutEffect(()=>{
    const box=section.current
    if(!open||!box)return
    const position=()=>{
      if(!target)return
      const rect=box.getBoundingClientRect()
      const fit=(v:number,room:number)=>Math.max(9,Math.min(room-9,v))
      box.style.left=fit(target.x,innerWidth-rect.width)+'px'
      box.style.top=fit(target.y,innerHeight-rect.height)+'px'
    }
    position()
    const resize=new ResizeObserver(position)
    resize.observe(box)
    const dismiss=(e:Event)=>{
      if(!(e.target as Element).closest('.flight-switchboard,.flight-actions,.flight-bank'))close()
    }
    const focus=box.querySelector<HTMLElement>('[data-primary=true]')??box.querySelector<HTMLElement>('button')
    focus?.focus({preventScroll:true})
    document.addEventListener('pointerdown',dismiss,true)
    window.addEventListener('resize',position)
    return ()=>{
      resize.disconnect()
      window.removeEventListener('resize',position)
      document.removeEventListener('pointerdown',dismiss,true)
    }
  },[open])
  const state=t.systems, bank=indications(t,override)
  if(!state||!bank)return null
  const {gear,lift,clearanceM,trimKg}=telemetry(t)
  const s=state.switches,inAir=clearanceM!==undefined
  const active=state.active&&!stopped, envelope=flightEnvelope(t)
  const damaged=t.setup.vehicle==='kestrel'&&t.hardware?.parts?.some(p=>p.away||p.damage>=.005)
  const report=damaged&&open&&damageReport(t.hardware)
  const fault=damaged||state.limited||!t.craft.state.fuel_kg&&active||trimKg<=0||bank.brake.lamp==='wait'&&!override
  const water=t.air?.ditching, wheels=t.air?.rollout
  const failed=t.hardware?.failed||t.air?.crashed||t.air?.failed
  const prompt=failed?'FAILURE':water?.bed?'SHALLOWS':water?'AFLOAT':stopped?'PARKED':wheels?.off_strip?'GROUND':wheels?'RUNWAY':
    state.limited?'LIFT LIMIT':trimKg<=0?'RCS DEPLETED':!s.rcs?'RCS OFF':
    override?'AUTO':active?(s.hold?'ALT HOLD':'FLIGHT'):inAir?'MANUAL':'ORBIT'
  const primary=target?.part==='gear'?'down':target?.part==='lights'?'lights':target?.part==='lift'?'hold':undefined
  const row=(id:Contact,quick=false)=>{
    const {label,tip,key,legend}=selectors[id]
    const {selected,status,lamp,disabled}=bank[id]
    if(!quick&&id==='down'&&!gear)return null
    const title=label+' ('+key+') · '+status+'. '+(id==='down'&&gear?.locked?
      'Locked near the ground.':tip)+((id==='hold'||id==='level')&&!active?' '+envelope:'')+
      (id!=='lights'&&override?' Switching returns control to you.':'')
    return <button type="button" className={quick?'flight-key':'flight-contact'} key={id} title={title}
        data-primary={!quick&&primary===id} data-lamp={lamp} data-contact={id}
        aria-label={quick?'Toggle '+(id==='rcs'?label:label[0].toLowerCase()+label.slice(1)):label} aria-description={title}
        aria-keyshortcuts={key} aria-pressed={selected} disabled={disabled||stopped&&id!=='lights'&&!(id==='brake'&&runwayStart(t,1,false))}
        onClick={()=>flip(id)}>
        <i/>{quick?<span>{legend}</span>:<>{label}{keyboard(key)}</>}<b>{status}</b>
      </button>
  }
  const press=(e:PointerEvent<HTMLButtonElement>,direction:-1|1)=>{
    if(e.button!==0)return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    vertical(direction)
  }
  return <>
    <div className="flight-bank" role="group" aria-label="Quick flight controls">
      <div>{contacts.map(id=>row(id,true))}</div>
    </div>
    <div className="flight-actions">
    <button type="button" className="flight-systems-button" title={'Flight systems · '+prompt+' · '+envelope}  data-caution={fault} aria-label="Flight systems"
       aria-expanded={!!open} onClick={()=>setOpen(open?undefined:true)}>
       <SlidersHorizontal size={14}/>
       <span>{damaged?'DAMAGE':prompt}</span>
       {active&&<span className="strip-meter">{pretty(lift*100)}%</span>}
       {latched&&<span className="engine-latched">BURN</span>}
    </button>
    </div>
    {open&&<div className="flight-switchboard" role="group" aria-label="Flight controls" ref={section} data-part={target?.part}>
      <header><strong>{target?partName[target.part]:'Flight systems'}</strong>
        <button aria-label="Close flight systems" onClick={close}><X size={16}/></button></header>
      {report&&<section className="airframe-report" aria-label="Damage report">
        <div><strong>Main thrust {report.main}%</strong><strong>RCS jets {report.jets}/{report.total}</strong></div>
        {report.items.map(part=><div key={part.label} data-lost={part.lost}>
          <span>{part.label}</span><b>{part.value}</b></div>)}
      </section>}
      {primary&&row(primary)}
      <div className="flight-select" role="group" aria-label="Atmospheric flight mode">
        <span>Flight mode {keyboard('J')}</span>
        <div>{keys.map(m=><button key={m} type="button" disabled={stopped} aria-pressed={s.mode===m}
          aria-label={'Flight mode '+modes[m]} onClick={()=>change({mode:m})}>{modes[m]}</button>)}</div>
      </div>
      {contacts.filter(k=>k!==primary).map(id=>row(id))}
      <div className="flight-level">
       {([-1,1] as const).map(d=><button key={d} type="button" disabled={!active||stopped} aria-label={d>0?'Climb':'Descend'}
         onPointerDown={e=>press(e,d)} onLostPointerCapture={()=>vertical(0)}
         onPointerCancel={()=>vertical(0)} onPointerUp={()=>vertical(0)}
         onKeyDown={e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();if(!e.repeat)vertical(d)}}}
         onKeyUp={e=>{if(e.key===' '||e.key==='Enter')vertical(0)}} onBlur={()=>vertical(0)}>
          {d>0?<ChevronUp size={14}/>:<ChevronDown size={14}/>}{d>0?'Climb':'Descend'}{keyboard(d>0?'I':'K')}
       </button>)}
      </div>
      <button className="flight-contact" aria-label="Sustained main burn" aria-pressed={latched} onClick={toggle}
        disabled={stopped||!t.craft.state.fuel_kg||!t.hardware?.thrust_fraction}>
        <i/>Sustained burn{keyboard('Enter')}<b>{latched?'Cut':'Start'}</b>
      </button>
      <footer><span>RCS {pretty(trimKg,1)} kg</span><span>{inAir?'Lift '+pretty(lift*100)+'%':'Δv '+pretty(t.craft.delta_v_m_s??0)+' m/s'}</span></footer>
      <div className="flight-instruction">
        {failed?'Flight ended. Restart or restore a checkpoint.':
          wheels?.off_strip?'B toggles the wheel brakes. Let the gear settle before lifting off.':
          wheels?'B toggles wheel brakes. Steer with A and D. Pull back with S at speed.':
          stopped&&t.setup.vehicle==='kestrel'&&!canDepart(t)?'Lift off unavailable. Check fuel and damage.':
          water?.bed&&water.settled?'Resting on the bottom. Use Lift off to clear the shallows.':
          water?.bed?'Contact with the bottom. Let the ship come to rest.':
          water?.settled?'Use Lift off to leave the water on ventral thrust.':
          water?'Let the hull settle. Lift off uses the main tank.':
          stopped&&runwayStart(t,1,false)?'Release the brake with B and hold Space to roll. Pull back with S at speed.':
          stopped?'Landing lights are available on the ground. Lift off to use flight controls.':
          override?'A flight program has control. Changing any switch except lights returns control to you.':
          active?state.limited?'Insufficient lift. Reduce bank or speed.':s.hold?'Release climb or descent to hold altitude.':'Altitude free. Hold climb or descent for lift.':envelope}
      </div>
      <div className="flight-instruction">RCS jets share one reserve for rotation and trim. The main tank powers thrust and ventral lift.</div>
      <div className="flight-instruction">Drag the windshield to look around. {keyboard('F')} centers the view.</div>
    </div>}
  </>
}
