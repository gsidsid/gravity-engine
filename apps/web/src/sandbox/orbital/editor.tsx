import {useRef,useState,type CSSProperties} from 'react'
import {ArrowRight,Axis3d,Check,ChevronDown,ChevronUp,Compass,Crosshair,Focus,Minus,Orbit,Plus,Send,Trash2,TriangleAlert,X} from 'lucide-react'
import {clock,pretty,type Flight,type Tick,type NodeSpec,type Forecast,type State,type Maneuver,type Triple} from '../simulation/schema'
import {mag} from '../simulation/frames'
import {axisColors} from '../view/gizmo'
import type {OrbitalView} from '../view/orbit'
import {changeComponent,labels,limits,negative,positive,precision} from './controls'
import {ahead,delayByAngle,latest,landmarks,plane,planeTurn,retime,tilt} from './elements'
import {VectorMark} from './grips'
import {coastFor,insertion} from './ascent'
import './orbital.css'

type Burn={value:NodeSpec,change:(v:NodeSpec)=>void}
type Props=Burn&{
 tick:Tick,preview?:Forecast,fresh:boolean,commit:(automatic:boolean)=>void,
 reset:()=>void,close:()=>void,look?:(which:OrbitalView)=>void
}

const signed=(x:number,d=3)=>(x>0?'+':'')+Number(x.toFixed(d))
const bearing=(x?:number)=>x===undefined?'—':((Math.round(x*1000)/1000)%360).toFixed(3)+'°'
const heights=(x:number|null)=>x===null?'Escape':pretty(x/1000,x<1e6?1:0)
const reasons:Record<NonNullable<Maneuver['reason']>,string>={
 atmosphere:'Burn crosses atmosphere',impact:'Impact before cutoff',duration:'Burn exceeds 300 s',
 fuel:'Insufficient propellant',late:'Ignition time passed',drive:'Engine unavailable',
 failure:'Hull failure',precision:'Outside tolerance',bounds:'Beyond survey limit'
}

// A focused readout belongs to the pilot. Worker updates advance the clock
// underneath it without eating a sign, decimal point or selected digits.
function NumberField({label,value,onEdit,min,max,step=1,digits=3,sign=false,invalid}:{
 label:string,value:number,onEdit:(x:number)=>void,min:number,max:number,step?:number,
 digits?:number,sign?:boolean,invalid?:(bad:boolean)=>void
}){
 const [entry,set]=useState<string>()
 const start=useRef(value)
 const raw=entry?.trim().replace('−','-').replace(',','.')
 const parse=(s:string)=>/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(s)&&Number(s)>=min&&Number(s)<=max
 const bad=raw!==undefined&&!parse(raw)
 function update(text:string){
   set(text)
   const clean=text.trim().replace('−','-').replace(',','.')
   invalid?.(!parse(clean))
   if(parse(clean))onEdit(Number(clean))
 }
 return <input aria-label={label} type="text" inputMode="decimal" autoComplete="off"
  title={label+' · '+min+' to '+max} data-numeric="" spellCheck={false} aria-invalid={bad}
  value={entry??(sign?signed(value,digits):value.toFixed(digits))}
  onFocus={e=>{start.current=value;e.currentTarget.select()}}
  onClick={e=>{if(entry===undefined)e.currentTarget.select()}}
  onBlur={()=>{set(undefined);invalid?.(false)}}
  onChange={e=>update(e.target.value)}
  onKeyDown={e=>{
    e.stopPropagation()
    if(e.key==='Enter'){e.preventDefault();e.currentTarget.blur()}
    else if(e.key==='Escape'){
      e.preventDefault()
      if(entry!==undefined)onEdit(start.current)
      e.currentTarget.blur()
    }else if(e.key==='ArrowUp'||e.key==='ArrowDown'){
      e.preventDefault()
      const by=(e.key==='ArrowUp'?step:-step)*precision(e)
      update(String(Number(Math.max(min,Math.min(max,value+by)).toFixed(digits))))
    }
  }}/>
}

function AngleEntry({flight,point,set,close}:{flight:Flight,point:State,set:(dv:Triple)=>void,close:()=>void}){
 const [degrees,write]=useState(1)
 const [bad,flag]=useState(false)
 const dv=planeTurn(point,degrees)
 const possible=dv&&dv.every((v,i)=>Math.abs(v)<=limits[i])&&mag(dv)<=flight.delta_v_m_s
 return <div className="turn-form">
   <div>
     <span>Plane turn</span>
     <NumberField label="Signed plane turn in degrees" value={degrees} min={-180} max={180} onEdit={write} sign step={.5} invalid={flag}/>
     <em>°</em>
     <button aria-label="Set plane change vector" disabled={bad||!possible}
       onClick={()=>{if(possible){set(dv!);close()}}}><Check/> Set</button>
   </div>
   <p>{bad?'Enter an angle from −180° to 180°.':!possible?'Turn exceeds burn limits.':'Sets all three components for an ideal turn. Check the predicted tilt after the finite burn.'}</p>
 </div>
}

function Solution({actual,tick,preview,pending}:{
 actual:Flight,tick:State,preview?:Flight,pending:boolean
}){
 const from=plane(actual.state),to=preview&&plane(preview.state)
 const angle=preview&&tilt(actual.state,preview.state,tick)
 const node=to?.longitude
 function row(label:string,before:string,after?:string,unit=''){
   return <div key={label}>
      <dt>{label}<i>{unit}</i></dt>
      <dd>{before}</dd>
      <dd>{after??'—'}</dd>
   </div>
 }
 return <aside aria-label="Orbit comparison" className="orbital-effects" data-pending={pending}>
   <header>Orbit <b>Current</b><b>After burn</b></header>
   <dl>
     {row('Apoapsis',heights(actual.apoapsis_m),preview&&heights(preview.apoapsis_m),'km')}
     {row('Periapsis',heights(actual.periapsis_m),preview&&heights(preview.periapsis_m),'km')}
     {row('Inclination',bearing(from?.inclination),bearing(to?.inclination))}
     {row('Period',actual.period_s?clock(actual.period_s):'—',preview?.period_s?clock(preview.period_s):'—')}
   </dl>
   <footer>
    <svg viewBox="-31 -31 62 62" aria-hidden="true" fill="none">
      <circle r="24" stroke="currentColor" strokeOpacity=".4"/>
      <circle r="26" stroke="currentColor" strokeWidth="3" strokeDasharray=".7 6.107" strokeOpacity=".8"/>
      <path d="M0 -20V20M-20 0H20" stroke="currentColor" strokeOpacity=".24"/>
      {node!==undefined&&<g transform={'rotate('+(-node)+')'} stroke="currentColor">
        <path d="M0 -24L4 -14H-4Z" fill="currentColor"/>
        <path d="M0 -18V0M0 0V24" strokeDasharray="17 3 2 3 2 3 2 3 2 3"/>
      </g>}
      <circle r="3" fill="currentColor"/>
    </svg>
    <div title="Signed angle between the original and predicted orbital planes">
      <span>Plane change</span><b>{angle===undefined?'—':signed(angle)+'°'}</b>
    </div>
    <div title="Right ascension of the ascending node, measured in the equatorial plane from +X">
      <span>Asc. node</span><b>{bearing(node)}</b>
    </div>
   </footer>
 </aside>
}

export function OrbitalEditor({value,change,tick,preview,fresh,commit,reset,close,look}:Props){
 const [invalid,flag]=useState(false),[turn,expand]=useState(false),[minimal,fold]=useState(false)
 const craft=tick.craft,now=craft.state.time_s
 const ignition=(value.at??now+value.delay)-now
 const m=preview?.maneuver?.scope==='orbit'?preview.maneuver:undefined
 const total=mag(value.dv),ready=fresh&&!!m
 const reason=ignition<=0?'late':ready?m.reason:undefined
 const time=m?.slew_s
 const short=ready&&!!total&&(time===null||time!==undefined&&time>ignition+1e-7)
 const noTurn=!tick.pose.rcs_kg?'No RCS propellant':tick.hardware?.rcs_fraction===0?'RCS unavailable':
   tick.systems?.switches.rcs===false?'Switch on RCS (N) to turn':'Cannot align within 30 s'
 const warning=invalid?'Enter a value within limits':reason?reasons[reason]:
   short?time===null?noTurn:'Allow '+pretty(time!,2)+' s to turn':''
 const disabled=invalid||!ready||!!reason||!m?.enough||!total
 const after=total>0&&m&&mag(m.dv)>0?preview?.craft:undefined
 const mark=m?.point??craft.state
 const apses=landmarks(craft)
 const coast=coastFor(tick)
 const burn=coast&&insertion(tick,coast)
 const degrees=ahead(craft,mark)
 const delay=(s:number)=>change(retime(value,now,s))
 const period=craft.period_s
 const burnSeconds=m&&total>0?m.duration:0
 const desired=(i:number,n:number)=>change(changeComponent(value,i,n))
 const angleForm=turn&&m?<AngleEntry flight={craft} point={m.point} set={dv=>change({...value,dv:dv.map(v=>Number(v.toFixed(3))) as Triple})}
   close={()=>expand(false)}/>:null
 return <>
   <section aria-label="Orbital burn" className="orbital-editor scrolls" data-minimal={minimal} data-ready={ready} data-reason={reason??(short?'slew':'')} data-slew={time??''}>
    <header>
      <Orbit/><h2>Orbital burn</h2>
      <button aria-label={minimal?'Show burn controls':'Hide burn controls'} aria-expanded={!minimal}
        title={minimal?'Show burn controls':'Hide burn controls'} onClick={()=>fold(!minimal)}>
        {minimal?<ChevronDown/>:<ChevronUp/>}
      </button>
      <button aria-label="Clear burn" title="Reset burn" onClick={()=>{expand(false);reset()}}><Trash2/></button>
      <button aria-label="Close plot" title="Return to ship" onClick={close}><X/></button>
    </header>
    {burn&&<div className="insertion">
      <span>{burn.raise?'Raise orbit':'Circularize'} · {pretty(burn.total)} m/s ideal</span>
      {burn.node?<button title="Preview a full-thrust burn centered on apoapsis" onClick={()=>change(burn.node!)}>Draft burn</button>:
       <span>{burn.total>burn.available?'Low Δv':burn.raise?'Aim for 125 km':!coast?.apex?'Descending':'Check timing'}</span>}
    </div>}
    <div className="burn-time">
     <div className="rail-label"><span>Ignition</span><time>{ignition<0?'T+':'T−'}{clock(Math.abs(ignition))}</time>
       {period&&degrees!==undefined&&<span>Arc ahead</span>}
     </div>
     <div className="timing-input">
      <button title="5 seconds earlier" aria-label="Earlier ignition" onClick={e=>delay(ignition-5*precision(e))}><Minus/></button>
      <NumberField label="Ignition delay in seconds" value={ignition} min={.01} max={latest} onEdit={delay} digits={2} invalid={flag}/>
      <em>s</em>
      <button title="5 seconds later" aria-label="Later ignition" onClick={e=>delay(ignition+5*precision(e))}><Plus/></button>
      {period&&degrees!==undefined&&<div className="phase-entry" title="Position ahead of the ship, measured along the current orbit">
        <NumberField label="Ignition angle ahead in degrees" value={degrees} min={0} max={360} digits={2} invalid={flag}
         onEdit={d=>{const t=delayByAngle(craft,d);if(t!==undefined)delay(t)}}/><em>°</em>
      </div>}
     </div>
     <div className="jump-buttons">
      {(['Pe','Ap'] as const).map(code=>{
        const event=apses.find(p=>p.code===code)
        const label=code==='Pe'?'Next periapsis':'Next apoapsis'
        return <button key={code} title={label} aria-label={label} disabled={!event||event.delay>latest} onClick={()=>delay(event!.delay)}>{code}</button>
      })}
      <button aria-label="One orbit later" disabled={!period||period+ignition>latest||ignition+(period??0)<0} onClick={()=>delay(ignition+period!)}>+1 orbit</button>
     </div>
    </div>
    <div className="rail-label vector-title">
     <span>Burn vector <i>m/s</i></span>
     <button aria-label="Plane change calculator" aria-expanded={turn} disabled={!m} onClick={()=>expand(!turn)}><Axis3d/> Tilt <ChevronDown/></button>
    </div>
    {angleForm}
    <div className="burn-axes">
     {labels.map((label,i)=>{
       const v=value.dv[i]
       return <div key={label} style={{'--axis':axisColors[i]} as CSSProperties}>
        <span title={negative[i]+' / '+positive[i]}><VectorMark index={i} sign={v<0?-1:1}/>{label}</span>
        <button aria-label={'Decrease '+label} title={negative[i]+' · −10 m/s'} onClick={e=>desired(i,v-10*precision(e))}><Minus/></button>
        <NumberField label={label+' in m/s'} value={v} min={-limits[i]} max={limits[i]} onEdit={n=>desired(i,n)} sign invalid={flag}/>
        <button aria-label={'Increase '+label} title={positive[i]+' · +10 m/s'} onClick={e=>desired(i,v+10*precision(e))}><Plus/></button>
       </div>
     })}
    </div>
    <div className="burn-power">
     <span>Thrust</span>
     <input type="range" aria-label="Burn throttle" min="1" max="100" value={Math.round(value.throttle*100)}
       style={{'--thrust':value.throttle*100+'%'} as CSSProperties} onKeyDown={e=>e.stopPropagation()}
       onChange={e=>change({...value,throttle:e.currentTarget.valueAsNumber/100})}/>
     <b>{Math.round(value.throttle*100)}%</b>
    </div>
    <div className="burn-budget">
      <div><span>Required Δv</span><b>{pretty(total,total<100?2:1)} <i>m/s</i></b></div>
      <div><span>Duration</span><b>{pretty(burnSeconds,burnSeconds<1?3:1)} <i>s</i></b></div>
    </div>
    <div className="burn-report" role="status" data-alert={!!warning}>
      {warning?<><TriangleAlert/>{warning}</>:!total?'Drag handles · Shift for fine control':
       <>{time!==undefined&&time!==null&&<span>Turn {pretty(time,2)} s</span>}
       <span>Δv left {pretty(craft.delta_v_m_s-total)} m/s</span></>}
    </div>
    <footer>
     <button aria-label="Load on navball" disabled={disabled} title="Point the ship and fire manually" onClick={()=>commit(false)}><Crosshair/> Navball</button>
     <button aria-label="Execute burn" disabled={disabled||short} title="Let the flight computer turn and execute this burn" onClick={()=>commit(true)}><Send/> Fly burn <ArrowRight/></button>
    </footer>
   </section>
   <Solution actual={craft} tick={mark} preview={after} pending={!ready}/>
   {look&&<nav className="map-view-controls" aria-label="Orbit camera">
    <button onClick={()=>look('ship')} aria-label="Center on Kestrel" title="Follow Kestrel"><Focus/>Kestrel</button>
    <button onClick={()=>look('overview')} aria-label="Orbital overview" title="View the whole globe"><Compass/>Overview</button>
    <button onClick={()=>look('pole')} aria-label="View from orbit pole" title="Look down the orbital normal"><Orbit/>Pole</button>
    <button onClick={()=>look('node')} aria-label="Look along ignition radius" title="Face the ignition point to see the plane change"><Focus/>Node</button>
   </nav>}
 </>
}
