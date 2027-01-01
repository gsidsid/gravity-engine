import {useState} from 'react'
import {ChevronDown,ChevronUp,Globe2,Orbit} from 'lucide-react'
import {pretty,rangeLabel,type Tick} from '../simulation/schema'
import {coastFor,insertion,type Coast} from './ascent'
import './orbital.css'

const time=(s:number)=>pretty(s,s<10?1:0)+' s'
const speed=(v:number)=>pretty(v,Math.abs(v)<10?1:0)+' m/s'

// Altitude, not a second map projection. Keep a hop legible even at globe
// scale when both ends of the coast project into the same pixel.
function Profile({coast}:{coast:Coast}){
 const {heights,times,apex,impact,datum}=coast
 const ceiling=Math.max(.001,...heights,(apex?.altitude??datum)-datum)
 const span=Math.max(.001,times[times.length-1])
 const x=(t:number)=>4+252*t/span
 const y=(height:number)=>62-56*height/ceiling
 const points=heights.map((v,i)=>x(times[i]).toFixed(2)+','+y(v).toFixed(2)).join(' ')
 return <svg className="coast-graph" viewBox="0 0 260 68" role="img" aria-label="Predicted height above local ground over time">
   <path d="M4 6H256M4 34H256" stroke="#a9d8ed34" strokeDasharray="2 4"/>
   <path d="M4 62H256" stroke="#a9d8ed66"/>
   <polygon points={'4,62 '+points+' 256,62'} fill="#8bd9ff15"/>
   <polyline points={points} fill="none" stroke="currentColor" strokeWidth="1.7"/>
   <circle cx={4} cy={y(heights[0])} r="3" fill="currentColor"/>
   {apex&&<circle cx={x(apex.seconds)} cy={y(apex.altitude-datum)} r="3" fill="#ffcf82"/>}
   {impact&&<circle cx={256} cy={62} r="3" fill="#ff9680"/>}
 </svg>
}

export function CoastPanel({tick,overview}:{tick:Tick,overview:()=>void}){
 const [minimal,fold]=useState(false)
 const coast=coastFor(tick)
 if(!coast)return null
 const {apex,impact,heights,escape}=coast
 const burn=insertion(tick,coast)
 const falling=!!burn&&Math.abs(burn.radial)>.5
 const first=falling?'Level and accelerate':burn&&burn.along<0?'Retrograde boost':'Prograde boost'
 return <section aria-label="Ascent guidance" className="coast-guide scrolls" data-minimal={minimal}>
   <header>
     <Orbit/><h2>Ballistic coast</h2>
     <button aria-label="Orbital overview" title="View the whole globe" onClick={overview}><Globe2/></button>
     <button aria-label={minimal?'Show ascent guidance':'Hide ascent guidance'} aria-expanded={!minimal} onClick={()=>fold(!minimal)}>
       {minimal?<ChevronDown/>:<ChevronUp/>}
     </button>
   </header>
   {!minimal&&<>
     <Profile coast={coast}/>
     <div className="coast-axis"><span>Now · {rangeLabel(heights[0])} AGL</span>
       <span data-impact={!!impact}>{impact?'Impact +'+time(impact.seconds):escape?'Escape':'No impact shown'}</span>
     </div>
     <div className="coast-row"><span>Apoapsis</span><b>{apex?rangeLabel(apex.altitude)+' · +'+time(apex.seconds):escape?'Unbound':coast.rising?'Beyond 12 h':'Descending'}</b></div>
     <p>Inertial path at constant ground elevation, without thrust or air resistance.</p>
     {burn&&<>
       <h3>Orbit at {rangeLabel(burn.target)}</h3>
       <div className="coast-row"><span>{first}</span><b>{speed(burn.first)}</b></div>
       {falling&&<p>{speed(Math.abs(burn.along))} {burn.along<0?'retrograde':'prograde'} · {speed(burn.radial)} outward</p>}
       {burn.raise&&<div className="coast-row"><span>Circularize at target</span><b>{speed(burn.second)}</b></div>}
       <div className="coast-row coast-total"><span>Ideal Δv</span><b>{speed(burn.total)}</b></div>
       <div className="coast-row" data-short={burn.total>burn.available}><span>Available Δv</span><b>{speed(burn.available)}</b></div>
       {burn.total>burn.available?<p>Short by {speed(burn.total-burn.available)} before losses.</p>:
         !Number.isFinite(burn.duration)?<p>Main engine unavailable.</p>:
         <p>Full thrust · {time(burn.duration)}. {burn.tooShort?'This burn outlasts the hop. Climb under power to raise apoapsis.':
           burn.raise?'Raise apoapsis above 125 km, then accelerate horizontally.':
           burn.lead>0?'Start near T−'+time(burn.duration/2)+' to apoapsis.':'Too late to center this burn on apoapsis.'}</p>}
       <p>Ideal impulses only. Allow extra Δv for drag and gravity losses.</p>
     </>}
   </>}
 </section>
}
