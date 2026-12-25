import {useEffect,useRef,useState} from 'react'
import {Download,Play,Pause,RotateCcw,Crosshair,ArrowUpRight} from 'lucide-react'
import {type Study,sample} from '../entry/model'
import type {EntryFrame} from './scene'
import {pretty,clock} from '../simulation/schema'
import {Key,Slider} from './instruments'

export function EntryLab({present,exportFile,fly}:{present:(v:EntryFrame)=>void,exportFile:(s:string)=>void,fly:()=>void}){
 const [shield,protect]=useState(80),[speed,descend]=useState(600)
 const [pending,run]=useState(true),[record,accept]=useState<Study>()
 const [time,seek]=useState(0),[playing,play]=useState(false),[error,fail]=useState('')
 const worker=useRef<Worker|null>(null)
 const [used,configuration]=useState([80,600])
 const ref=useRef(present)
 ref.current=present
 function execute(){
  play(false);run(true);fail('');configuration([shield,speed])
  worker.current?.postMessage({shield,speed})
 }
 useEffect(()=>{
  const w=worker.current=new Worker(new URL('../entry/compute.worker.ts',import.meta.url),{type:'module'})
  w.onmessage=({data})=>{
   run(false)
   if(data.error){fail(data.error);return}
   accept(data);seek(data.peak)
  }
  w.onerror=e=>{fail(e.message||'Study worker unavailable');run(false)}
  execute()
  return ()=>w.terminate()
 },[])
 const end=record?.frames.at(-1)?.time??160
 const f=record&&sample(record,time)
 useEffect(()=>{if(record)ref.current(sample(record,time))},[record,time])
 useEffect(()=>{
  if(!playing||!record)return
  let stamp=performance.now(),frame=0
  const tick=(now:number)=>{
   const dt=Math.min(.1,(now-stamp)/1000);stamp=now;seek(t=>Math.min(end,t+dt*4))
   frame=requestAnimationFrame(tick)
  }
  frame=requestAnimationFrame(tick)
  return ()=>cancelAnimationFrame(frame)
 },[playing,record,end])
 useEffect(()=>{if(time>=end)play(false)},[time,end])
 const jump=(t:number)=>{seek(t);play(false)}
 return <section className="study">
   <div className="study-read">

    <div><label>Ablator <b>{shield?shield+' kg':'Bare'}</b></label>
     <Slider label="Ablator mass" min={0} max={80} value={shield} change={protect} disabled={pending}/></div>
    <div><label>Descent <b>{speed} m/s</b></label>
     <Slider label="Descent speed" min={400} max={750} step={5} value={speed} change={descend} disabled={pending}/></div>
    <Key label="Run entry" disabled={pending} onClick={execute}><RotateCcw/></Key>
    {error&&<p className="danger">{error}</p>}
    <Key label="Fly entry" onClick={fly}><ArrowUpRight/></Key>
   </div>
   {record&&f&&<><div className="entry-data scrolls">
    <small>{used[0]} kg · {used[1]} m/s</small>
    <h3 className={f.failed?'danger':''}>{f.failed?'Feed lost':f.coating>0&&f.coating<used[0]?'Ablating':'Feed intact'}</h3>
    <div className="rows">
    <div>Altitude<b>{pretty(f.altitude/1000,1)} km</b></div>
    <div>Mach<b>{pretty(f.mach,2)}</b></div>
    <div>Pressure<b>{pretty(f.pressure/1000,1)} kPa</b></div>
    <div>Heating<b>{pretty(f.watts/1e6,2)} MW</b></div>
    <div>Skin<b>{pretty(f.skin)} K</b></div>
    <div>Core<b>{pretty(f.core)} K</b></div>
    <div>Coating<b>{pretty(f.coating,1)} kg</b></div>
    </div></div>
    <div className="record">
     <div className="events">
       {record.events.map((e,i)=><button key={i} onClick={()=>jump(e.time)}>{e.label} <b>{pretty(e.time,2)} s</b></button>)}
       <button onClick={()=>jump(record.peak)}><Crosshair/> Peak heat</button></div>
     <div className="trace">
       <svg viewBox="0 0 640 46" preserveAspectRatio="none" aria-hidden>
        <path d={record.frames.map((row,i)=>(i?'L':'M')+row.time/end*640+','+(45-43*row.heat)).join('')+' L640,46 L0,46Z'} stroke="#ffba70" fill="#ffae481a" />
        <line x1={time/end*640} y1="0" x2={time/end*640} y2="46" stroke="white"/>
       </svg>
       <Slider label="Entry timeline" min={0} max={end} step={.01} value={time} change={jump}/>
     </div>
     <div className="replay"><Key label={playing?'Pause replay':'Play replay'} onClick={()=>{if(time>=end)seek(0);play(!playing)}}>{playing?<Pause/>:<Play/>}</Key>
       <Key label="Restart replay" onClick={()=>jump(0)}><RotateCcw/></Key>
       <span>T+ {clock(time)} · 4×</span>
       <Key label="Export atmospheric report" onClick={()=>exportFile(record.raw)}><Download/></Key></div>
    </div></>}
 </section>
}
