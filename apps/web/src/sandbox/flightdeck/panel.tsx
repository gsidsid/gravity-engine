import { useLayoutEffect, useRef, type PointerEvent } from 'react'
import { ChevronDown, ChevronUp, SlidersHorizontal, X } from 'lucide-react'
import type { LandingPart } from '../undercarriage'
import { pretty, type Tick } from '../simulation/schema'
import type { Switches } from './regulation'

export type PartMenu={part:LandingPart|'hull',x:number,y:number}
type Contact=keyof Omit<Switches,'mode'>
type Props={
  t:Tick
  open?:PartMenu|true
  setOpen:(menu?:PartMenu|true)=>void
  change:(patch:Partial<Switches>)=>void
  vertical:(value:-1|0|1)=>void
  latched:boolean
  toggle:()=>void
  stopped:boolean
}
const partName={gear:'Landing gear',lift:'Ventral jets',lights:'Approach lights',hull:'Airframe'}
const labels:Record<Contact,[string,string,string]>={
  level:['Level attitude','Follow the local horizon',''],
  hold:['Altitude hold','Meter lift to hold altitude',''],
  brake:['Velocity brake','Reduce drift on release','B'],
  rcs:['Maneuvering jets','Allow attitude and trim jets','N'],
  down:['Landing gear','Extend all four landing trucks','G'],
  lights:['Approach lights','Illuminate the touchdown area','L'],
}
const contacts:Contact[]=['level','hold','brake','rcs','down','lights']
const keys:Switches['mode'][]=['off','auto','on']
const modes={auto:'Auto',on:'On',off:'Off'}
const keyboard=(key:string)=>key?<kbd>{key}</kbd>:null

export function FlightSystems({t,open,setOpen,change,vertical,latched,toggle,stopped}:Props){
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
      if(!(e.target as Element).closest('.flight-switchboard,.flight-actions'))close()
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
  const state=t.systems
  if(!state)return null
  const s=state.switches,inAir=t.craft.altitude_m<=120000,level=t.setup.vehicle==='kestrel'
  const altitude=t.craft.altitude_m-(t.air?.ground_m??0)-(t.air?.support_m??0)
  const locked=state.gear===1&&altitude<1.25
  const deploying=state.gear!==Number(s.down)
  const legs=deploying?pretty(state.gear*100)+'%':state.gear===1?'Down':'Up'
  const lift=t.actuators?.ventral??state.lift
  const active=state.active
  const fault=state.limited||!t.craft.state.fuel_kg&&active||s.brake&&(!s.rcs||t.pose.rcs_kg<=0)
  const prompt=state.limited?'LIFT LIMIT':!s.rcs?'JETS OFF':!t.pose.rcs_kg?'JETS DRY':
    active?(s.hold?'ALT HOLD':'FLIGHT'):inAir?'MANUAL':'ORBIT'
  const primary=target?.part==='gear'?'down':target?.part==='lights'?'lights':target?.part==='lift'?'hold':undefined
  const row=(id:Contact)=>{
    const [label,tip,key]=labels[id]
    const inactive=id==='down'&&!level
    if(inactive)return null
    const status=id==='down'?locked?'Locked':legs:id==='brake'&&s.brake&&!s.rcs?'Inhibit':
      (id==='hold'||id==='level')&&s[id]&&!active?'Armed':s[id]?'On':'Off'
    return <button type="button" className="flight-contact" key={id} title={tip}
        data-primary={primary===id} aria-label={label} aria-pressed={s[id]}
        disabled={id!=='lights'&&(stopped||id==='down'&&locked)}
        onClick={()=>change({[id]:!s[id]})}>
        <i/>{label}{keyboard(key)}<b>{status}</b>
      </button>
  }
  const press=(e:PointerEvent<HTMLButtonElement>,direction:-1|1)=>{
    if(e.button!==0)return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    vertical(direction)
  }
  return <>
    <div className="flight-actions" role="group" aria-label="Quick flight controls">
    {level&&inAir&&<>
      <button type="button" aria-label="Toggle landing gear" aria-pressed={s.down} aria-keyshortcuts="G"
        title={locked?'Gear locked near ground':'Landing gear (G)'} disabled={locked||stopped}
        data-moving={deploying} onClick={()=>change({down:!s.down})}>
        Gear <b>{deploying?(s.down?'↓':'↑'):''}{legs}</b>
      </button>
      <button type="button" className="quick-brake" aria-label="Toggle velocity brake" aria-pressed={s.brake}
        aria-keyshortcuts="B" title="Velocity brake (B)" onClick={()=>change({brake:!s.brake})}>
        Brake <b>{s.brake?'On':'Off'}</b>
      </button>
    </>}
    <button type="button" className="flight-systems-button" title="Flight systems"  data-caution={fault} aria-label="Flight systems"
       aria-expanded={!!open} onClick={()=>setOpen(open?undefined:true)}>
       <SlidersHorizontal size={14}/>
       <span>{prompt}</span>
       {active&&<span className="strip-meter">{pretty(lift*100)}%</span>}
       {latched&&<span className="engine-latched">BURN</span>}
    </button>
    </div>
    {open&&<div className="flight-switchboard" role="group" aria-label="Flight controls" ref={section} data-part={target?.part}>
      <header><strong>{target?partName[target.part]:'Flight systems'}</strong>
        <button aria-label="Close flight systems" onClick={close}><X size={16}/></button></header>
      {primary&&row(primary)}
      <div className="flight-select" role="group" aria-label="Atmospheric flight mode">
        <span>Flight mode {keyboard('J')}</span>
        <div>{keys.map(m=><button key={m} type="button" disabled={stopped} aria-pressed={s.mode===m}
          aria-label={'Flight mode '+modes[m]} onClick={()=>change({mode:m})}>{modes[m]}</button>)}</div>
      </div>
      {contacts.filter(k=>k!==primary).map(row)}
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
      <footer><span>Jets {pretty(t.pose.rcs_kg,1)} kg</span><span>{inAir?'Lift '+pretty(lift*100)+'%':'Δv '+pretty(t.craft.delta_v_m_s??0)+' m/s'}</span></footer>
      <div className="flight-instruction">{active?
        state.limited?'Insufficient lift. Reduce bank or speed.':s.hold?'Release climb or descent to hold altitude.':'Altitude free. Hold climb or descent for lift.':
        inAir?'Enable flight mode for powered lift.':'Flight mode arms below 120 km. Hold Space for a short burn.'}</div>
    </div>}
  </>
}
