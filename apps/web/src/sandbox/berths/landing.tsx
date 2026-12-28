import {useEffect,useRef,useState} from 'react'
import {ChevronDown,Crosshair,Navigation2,PlaneLanding,X} from 'lucide-react'
import {ports} from '../simulation/home'
import {MISSIONS,type Setup,type Tick} from '../simulation/schema'
import {flyIn} from '../simulation/destinations'
import {worldFor} from '../simulation/worlds'
import {access,activeStands,apronDatum,deckOffset,dockTime,selectedStand,standApproach,type Stand} from './operations'
import {field} from './reserve'
import {finalApproach} from './final'
import './landing.css'

type Actions={
  setup:Setup, tick?:Tick,open:boolean,automatic:boolean, toggle:()=>void
  start:(s:Setup)=>void, land:()=>void, request?:(stand:string|null)=>void
}
function caption(s:Stand){
  if(s.capital)return 'Capital berth'
  if(s.type==='upper')return 'Passenger deck'
  return s.type==='terrace'?s.id==='R2'?'Heavy lift':('Terrace '+s.ordinal+' · '+(s.id.split('-')[1]??'B')):
     s.type==='bay'?'Elevator hangar':'Open pad'
}

// North remains up when the chart steps into the elevated terminal.
// Transform both the markings and the final lead-in from the hall frame.
function UpperChart({theme,deck,berth}:{theme:string,deck:Stand[],berth:Stand}){
  const [c,minusS]=deckOffset(theme,1,0)
  return <svg viewBox="-642 -529 1284 1058" role="img" aria-label={'Upper passenger platforms, '+berth.id+' selected'}>
    <g transform={`matrix(${c} ${minusS} ${-minusS} ${c} 0 0)`}>
      <path fill="currentColor" opacity=".14" d="M-336 -378H336V378H-336Z"/>
      <path fill="currentColor" opacity=".38" d="M-336 -378H336V0H43V149H-43V0H-336Z"/>
      {deck.filter(s=>s.type==='upper').map(s=>{
        const x=s.ordinal===1?-196:196
        return <g key={s.id} transform={'translate('+x+' 196)'} fill="none" strokeWidth="6"
            stroke={s===berth?'var(--ice)':'currentColor'} opacity={s===berth?1:.54}>
          <circle r={s.radius}/><circle r="57" opacity=".58" strokeWidth="3"/>
          <path d="M-36 17V-17M36 17V-17M-18 -20L0 -30L18 -20M-18 -12L0 9L18 -12"/>
          <path d="M-12 29H12"/>{s.ordinal===2&&<path d="M-12 40H12"/>}
          {s===berth&&<>
            <path d="M-59 -112H-112V-59M112 -59V-112H59M-112 59V112H-59M112 59V112H59"/>
            <path d="M0 414V121" strokeDasharray="14 12"/>
            {[150,187,224].map(y=><path key={y} d={`M-20 ${y+13}L0 ${y}L20 ${y+13}`}/>)}
          </>}
        </g>
      })}
    </g>
    {deck.filter(s=>s.type==='upper').map(s=>{
      const [x,z]=deckOffset(theme,s.ordinal===1?-196:196,31)
      return <text key={s.id} x={x} y={z+15} textAnchor="middle" fontSize="48"
        fill={s===berth?'var(--ice)':'currentColor'}>{s.id}</text>
    })}
  </svg>
}

function Chart({theme,berth,deck}:{theme:string,berth:Stand,deck:Stand[]}){
  const yard=field(theme)
  const format=(a:number,positive:string,negative:string)=>(Math.abs(a)/1000).toFixed(2)+' '+(a<0?negative:positive)
  return <div className="approach-chart">
    {berth.type==='upper'?<UpperChart theme={theme} berth={berth} deck={deck}/>:
    <svg viewBox={yard.capital?"-4900 -3970 9800 7290":"-3540 -3090 7080 6180"} role="img" aria-label={'Site plan for '+caption(berth)+' '+berth.id}>
      {yard.capital&&<rect x={yard.capital.x-yard.capital.wing} y={yard.capital.z-yard.capital.end}
        width={2*yard.capital.wing} height={2*yard.capital.end} fill="currentColor" opacity=".22"/>}
      <path d="M -3260 0 H3260 M 0 -2850 V2850" stroke="currentColor" strokeWidth="13" opacity=".49" strokeDasharray="64 40"/>
      <g fill="currentColor" opacity=".32">
        {yard.piers.map(([x,z,u,v],i)=><rect key={i} x={x-u} y={z-v} width={2*u} height={2*v}/>)}
        {yard.carrier&&<circle cx={yard.carrier[0]} cy={yard.carrier[1]} r={yard.carrier[2]}/>}
      </g>
      {deck.map(s=>s.type==='upper'?<circle key={s.id} cx={s.x} cy={s.z} r={s.radius} fill="none" stroke="var(--ice)" strokeWidth="31"/>:
        <rect key={s.id} fill={s.id===berth.id||s.id===berth.id.split('-')[0]?'var(--ice)':'currentColor'}
        width={2*(s.capital?.u??s.radius)} height={2*(s.capital?.v??s.radius)} rx={s.type==='pad'?s.radius:12} x={s.x-(s.capital?.u??s.radius)} y={s.z-(s.capital?.v??s.radius)}/>)}
      <g transform={'translate('+berth.x+' '+berth.z+')'} stroke="var(--ice)" strokeWidth="29" fill="none">
        <circle r="202"/><path d="M 0 -365 V -182 M -365 0 H -182 M 0 182 V 365 M 182 0 H365"/>
      </g>
    </svg>}
    <span>N ↑</span><span>{format(berth.x,'E','W')} · {format(berth.z,'S','N')} km</span>
  </div>
}

function Directory({setup,toggle,start,tick,request}:Actions){
  const w=worldFor(setup)!
  const deck=activeStands(w)
  const upper=deck.filter(s=>s.type==='upper')
  const [choice,select]=useState(setup.stand??deck[0].id)
  const wanted=selectedStand({...setup,stand:choice})
  const berth=wanted&&(wanted.type!=='upper'||upper.includes(wanted))?wanted:deck[0]
  const id=berth.id
  const option=flyIn(setup,id)
  const position=tick?.air?.environment?.offset_m
  const current=tick&&worldFor(tick.setup)
  const canRequest=request&&position&&current?.port&&current.theme===w.theme&&current.seed===w.seed&&
    !tick?.air?.landed&&!tick?.air?.failed&&!tick?.air?.crashed&&!tick?.hardware?.failed
  const gates=deck.filter(s=>s.type==='bay'||s.type==='terrace')
  const door=gates[0]?.type==='bay'
  const button=(key:string,label=key)=><button key={key} type="button" aria-label={'Select '+key} aria-pressed={id===key} onClick={()=>select(key)}>{label}</button>
  const panel=useRef<HTMLDialogElement>(null)
  useEffect(()=>{
    const dialog=panel.current!
    dialog.showModal()
    return ()=>dialog.close()
  },[])
  return <dialog ref={panel} aria-labelledby="approach-heading" className="approach-board" onCancel={e=>{e.preventDefault();toggle()}}
      onClick={e=>{if(e.target===e.currentTarget)toggle()}}>
    <section>
      <header><PlaneLanding size={22}/><div><span>Arrivals</span><h2 id="approach-heading">{(w.globe&&ports.find(p=>p.layout===w.theme)?.name)||MISSIONS[setup.mission].title}</h2></div>
        <button onClick={toggle} aria-label="Close arrivals"><X size={18}/></button>
      </header>
      <div className="approach-layout">
        <Chart theme={w.theme} berth={berth} deck={deck}/>
        <div className="approach-choices">
          <h3>{door?'Elevator hangars':'Open terraces'}</h3>
          <div className={'arrivals '+(door?'sheltered':'terraces')}>
            {gates.map(b=>door?button(b.id,b.capital?b.id+' · Capital berth':b.id):b.id==='R2'?button(b.id,'R2 · Heavy lift'):
              <div key={b.id}>{button(b.id+'-A',b.id+' A')}{button(b.id,b.id+' B')}{button(b.id+'-C',b.id+' C')}</div>)}
          </div>
          <h3>Landing pads</h3>
          <div className="arrivals pads">{deck.filter(b=>b.type==='pad').map(b=>button(b.id))}</div>
          {upper.length>0&&<>
            <h3 className="passenger-level">Upper deck <span>{apronDatum+upper[0].deck} m ASL</span></h3>
            <div className="arrivals upper">{upper.map(b=>
              <button key={b.id} type="button" aria-label={'Select '+b.id} aria-pressed={id===b.id}
                onClick={()=>select(b.id)}><i aria-hidden="true" data-bars={b.ordinal}/>{b.id}</button>
            )}</div>
          </>}
        </div>
      </div>
      <div className="approach-description">
        <div><b>{caption(berth)}{berth.type!=='terrace'?' '+id:''}</b><span> · {standApproach(option)?.height} m above deck</span></div>
        <p>{berth.type==='upper'?
          `Approach from the ${deckOffset(w.theme,0,1)[0]<0?'west':'east'}. Centre on the bird inside the ${2*berth.radius} m ring. Look for ${berth.ordinal===1?'one white bar':'two white bars'} aft.`:
          berth.capital?('Open to small craft · '+(2*berth.capital.u)+' × '+(2*berth.capital.v)+' m aperture · '+(berth.capital.roof+berth.capital.depth)+' m deep'):berth.type==='bay'?'The roof opens on approach. A soft landing starts the lift.':berth.type==='terrace'?
          (id==='R2'?'Use the wide centre mark on the heavy lift platform.':'Each marked position serves one craft. Stay inside your lane.'):'Land between the guide lights on the open apron.'}</p>
      </div>
      {canRequest&&<div className="routing">
        <div><b>Current flight</b><span>{(Math.hypot(berth.x-position[0],berth.z-position[1],(tick?.craft.altitude_m??0)-apronDatum-berth.deck)/1000).toFixed(2)} km to {id}</span></div>
        <button className="launch-route" onClick={()=>request(setup.stand===id?null:id)}>
          {setup.stand===id?'Release '+id:'Request vectors to '+id} <Navigation2 size={15}/>
        </button>
      </div>}
      <footer><button className="reset-route" onClick={()=>start(flyIn(setup))}>Reset to fly-in</button>
        <button className={canRequest?'reset-route':'launch-route'} onClick={()=>start(option)}>Restart above {id} <Navigation2 size={15}/></button>
      </footer>
    </section>
  </dialog>
}

export function Arrivals(p:Actions){
  const {setup,tick,open,toggle,automatic,land}=p
  const world=worldFor(setup)
  const stand=selectedStand(setup)
  const dest=stand?.type==='upper'&&(!world||!activeStands(world).includes(stand))?undefined:stand
  const [handling,setHandling]=useState('')
  useEffect(()=>{
    if(!tick?.air?.landed){setHandling('');return}
    const timer=window.setInterval(()=>{
      const state=access(tick,dockTime(tick))
      if(!state?.inside){clearInterval(timer);return}
      setHandling(state.phase)
      if(state.phase==='Secured')clearInterval(timer)
    },250)
    return ()=>clearInterval(timer)
  },[tick])
  if(!world?.port||setup.globe&&!tick?.air?.environment)return null
  const state=tick&&access(tick)
  const near=dest?.type!=='upper'&&state&&(state.distance<305||state.bay.capital&&state.open>0)
  const available=tick&&finalApproach(tick,.05)
  const label=dest?.id??(near?state.bay.id:'Arrivals')
  const clearance=dest?.type==='upper'&&tick?Math.round(tick.craft.altitude_m-apronDatum-dest.deck-(tick.air?.support_m??0)):undefined
  return <>
    <div className="arrival-controls">
      <button aria-label="Port arrivals" aria-expanded={open} onClick={toggle}><PlaneLanding size={16}/>{label}<ChevronDown size={12}/></button>
      {clearance!==undefined&&<span>{Math.abs(clearance)} m {clearance<0?'below':'above'} deck</span>}
      {(automatic||available)&&<button className="approach-control" aria-pressed={automatic} onClick={land}>
        <Crosshair size={14}/>{automatic?'Disengage':'Auto-land'}
      </button>}
      {near&&<span data-phase={handling||state.phase}>{handling||state.phase}</span>}
    </div>
    {open&&<Directory {...p}/>}
  </>
}
