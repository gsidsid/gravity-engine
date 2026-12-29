import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { ArrowRight, ArrowUpFromLine, ChevronDown, Crosshair, Globe2, LocateFixed, MapPin,
  Orbit, Plane, Moon, Sun, Sunset, SlidersHorizontal, X } from 'lucide-react'
import { atPlace, coordinates, destinations, firstStand, island, placeShip, samePlace, standLabel, startingCity, type Destination } from '../simulation/destinations'
import {chartSun,localMinutes,noonLongitude,parseClock,timeText,usualMinutes} from '../simulation/sun'
import { heightRange, type Setup, type Start } from '../simulation/schema'
import { mostDays, type Place } from '../simulation/worlds'
import { latitude, loadChart, longitude, paintChart, projection } from './globeChart'
import './world-panel.css'
import { CameraReport } from './CameraReport'

type Props={
  setup:Setup
  jump:(s:Setup)=>void
  current?:Place
  close?:()=>void
  problem?:string
  waiting?:boolean
}
const modes = [['landed','Landed',ArrowUpFromLine],['air','Airborne',Plane],['orbit','Orbit',Orbit]] as const
function readout([lat,lon]:Place) {
  return (Math.abs(lat)/1e6).toFixed(4)+'° '+(lat<0?'S':'N')+'   '+(Math.abs(lon)/1e6).toFixed(4)+'° '+(lon<0?'W':'E')
}
function Chart({site,choose,current,noon,day}:{site:Destination,choose:(site:Destination)=>void,current?:Place,noon:number,day:number}){
  const canvas=useRef<HTMLCanvasElement>(null)
  const grab=useRef<{id:number,x:number,y:number,center:Place,moved:boolean}|undefined>(undefined)
  const [map,loaded]=useState<ImageData>()
  const [failed,fail]=useState(false)
  const [center,look]=useState<Place>(site.place)
  const [moving,drag]=useState(false)
  const [size,resize]=useState(0)
  useEffect(()=>{
    let live=true
    loadChart().then(image=>{if(live)loaded(image)},()=>{if(live)fail(true)})
    const observer=new ResizeObserver(entries=>resize(Math.round(entries[0].contentRect.width)))
    observer.observe(canvas.current!)
    return ()=>{live=false;observer.disconnect()}
  },[])
  useEffect(()=>{look(site.place)},[site.place[0],site.place[1]])
  useEffect(()=>{
    if(!map)return
    const frame=requestAnimationFrame(()=>{if(canvas.current)paintChart(canvas.current,center,map,moving,noon,day)})
    return ()=>cancelAnimationFrame(frame)
  },[center,moving,map,size,noon,day])
  const {project,point}=projection(center)
  const finish=(e:PointerEvent<HTMLCanvasElement>)=>{
    const g=grab.current
    if(!g||g.id!==e.pointerId)return
    if(e.type==='pointerup'&&!g.moved&&map){
      const r=e.currentTarget.getBoundingClientRect()
      const at=point(2*(e.clientX-r.left)/r.width-1,2*(e.clientY-r.top)/r.height-1)
      if(at)choose(atPlace(at))
    }
    grab.current=undefined
    drag(false)
  }
  const marker=(place:Place,label:string,style:string,action:()=>void)=>{
    const p=project(place)
    if(p.front<.035)return
    return <button key={label} type="button" title={label} aria-label={label} tabIndex={-1} className={'world-pin '+style}
      style={{left:50+p.x*50+'%',top:50+p.y*50+'%'}} onClick={action}><i/></button>
  }
  return <section className="world-chart" aria-label="Planet map">
    <div className="world-sphere">
      <canvas ref={canvas} aria-label="Drag to turn the globe or select a point" width="1" height="1"
        onPointerDown={e=>{
          if(e.button!==0||grab.current)return
          e.currentTarget.setPointerCapture(e.pointerId)
          grab.current={id:e.pointerId,x:e.clientX,y:e.clientY,center,moved:false}
        }}
        onPointerMove={e=>{
          const g=grab.current
          if(g?.id!==e.pointerId)return
          const x=e.clientX-g.x,y=e.clientY-g.y,k=145e6/e.currentTarget.clientWidth
          if(!g.moved&&Math.hypot(x,y)<4)return
          g.moved=true;drag(true)
          look([latitude(Math.round(g.center[0]+y*k)),longitude(Math.round(g.center[1]-x*k))])
        }}
        onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}/>
      {failed&&<span className="chart-unavailable">Chart unavailable</span>}
      {destinations.map(d=>!samePlace(d.place,site.place)&&marker(d.place,'Locate '+d.title,d.kind==='City'?'city':'point',()=>choose(d)))}
      {current&&!samePlace(current,site.place)&&marker(current,'Locate ship','ship',()=>choose(atPlace(current)))}
      {marker(site.place,'Center on '+site.title,'selected',()=>look(site.place))}
    </div>
    <div className="world-legend">
      <div><span>{site.kind==='City'?'Spaceport':site.kind}</span><h1>{site.title}</h1>
        <output>{readout(site.place)}</output></div>
      <button type="button" title="Recenter globe" aria-label="Recenter globe" onClick={()=>look(site.place)}><Crosshair/></button>
    </div>
  </section>
}

export function WorldPanel({setup,jump,current,close,problem,waiting}:Props){
  const dialog=useRef<HTMLDialogElement>(null)
  const initial=setup.globe&&setup.place?atPlace(setup.startPlace??setup.place):current?atPlace(current):startingCity
  const [site,select]=useState(initial)
  const [start,mode]=useState<Start>(setup.start??(setup.globe&&setup.place?'air':close?'orbit':'air'))
  const [stand,assign]=useState(setup.stand??firstStand(initial))
  const [air,alt]=useState(String(setup.start==='air'?setup.height:initial===island?133:450))
  const [orbit,radius]=useState(String(setup.start==='orbit'?setup.height!/1000:200))
  const [heading,turn]=useState(String(setup.heading??(initial===island?278:90)))
  const [day,date]=useState(String(setup.day??0))
  const [clock,setClock]=useState(timeText(setup.noon===undefined?usualMinutes:localMinutes(initial.place,setup.noon)))
  const [weather,setWeather]=useState(setup.weather)
  const minutes=parseClock(clock)
  const noon=noonLongitude(site.place,minutes??usualMinutes)
  const season=Number.isInteger(+day)&&+day>=0&&+day<=mostDays?+day:0
  const elevation=Math.round(Math.asin(chartSun(site.place,noon,season)[1])*180/Math.PI)
  const Light=elevation< -6?Moon:elevation<=6?Sunset:Sun
  const intensity=weather===undefined?'Natural':weather===0?'Clear':weather<25?'Calm':weather<50?'Light':weather<75?'Moderate':weather<90?'Severe':'Extreme'
  const [lat,north]=useState(String(initial.place[0]/1e6))
  const [lon,east]=useState(String(initial.place[1]/1e6))
  const [advanced,expand]=useState(initial.id==='custom')
  const [message,warn]=useState(problem)
  useEffect(()=>warn(problem),[problem])
  const sea=site.kind==='Ocean'
  const space=start==='orbit'
  useEffect(()=>{
    const node=dialog.current!
    node.showModal()
    node.querySelector('select')?.focus({preventScroll:true})
    return ()=>node.close()
  },[])
  function choose(d:Destination){
    select(d);assign(firstStand(d))
    north(String(d.place[0]/1e6));east(String(d.place[1]/1e6))
    if(d.kind==='Ocean'&&start==='landed')mode('air')
    if(d===island){turn('278');alt('133')}
    else if(site===island){turn('90');alt('450')}
    if(d.id==='custom'||(d.stands&&(!heading||+heading<0||+heading>=360)))expand(true)
    warn(undefined)
  }
  function locate(a:string,b:string){
    north(a);east(b);warn(undefined)
    const place=coordinates(a,b)
    if(!place)return
    const d=atPlace(place)
    select(d);assign(firstStand(d))
    if(d.kind==='Ocean'&&start==='landed')mode('air')
  }
  const valid=coordinates(lat,lon)
  const levels=heightRange[start],units=space?1000:1
  const height=space?Number(orbit)*1000:start==='air'?Number(air):0
  const target=valid&&minutes!==undefined&&(space||heading!=='')&&day!==''?placeShip({place:valid,start,height,day:Number(day),minutes,weather,
    stand:space?undefined:stand,heading:space?undefined:Number(heading)},setup):undefined
  const issue=minutes===undefined?'Choose a local time.':!valid?'Latitude must be between −90 and 90 and longitude between −180 and 180.':
    !space&&(!(Number(heading)>=0&&Number(heading)<360)||!heading)?'Enter a heading from 0° to less than 360°.':
    !day||!Number.isInteger(+day)||+day<0||+day>mostDays?'Enter a whole day from 0 to '+mostDays+'.':
    height<levels[0]||height>levels[1]?'Enter a height from '+levels[0]/units+' to '+levels[1]/units+(space?' km.':' m.'):
    !target?'Choose a valid stand and start.':message
  return <dialog ref={dialog} className="world-panel" aria-label="World" onCancel={e=>{e.preventDefault();if(!waiting)close?.()}}>
    <div className="world-layout" inert={waiting}>
      <header><Globe2/><b>Gravity</b><i/>World
        <CameraReport/>
        {close&&<button type="button" aria-label="Return to flight" onClick={close}><span>Esc</span><X/></button>}
      </header>
      <Chart site={site} choose={choose} current={current} noon={noon} day={season}/>
      <form onChange={()=>warn(undefined)} onSubmit={e=>{e.preventDefault();if(target&&!waiting)jump(target)}} noValidate>
        <div className="world-destination">
          <label htmlFor="world-site">Destination</label>
          {current&&<button type="button" onClick={()=>choose(atPlace(current))}><LocateFixed/>Use ship position</button>}
        </div>
        <div className="world-select">
          <MapPin/><select id="world-site" value={site.id} onChange={e=>choose(destinations.find(d=>d.id===e.target.value)??site)}>
            {site.id==='custom'&&<option value="custom">Custom location</option>}
            {(['City','Ocean','Terrain'] as const).map(kind=><optgroup label={kind==='City'?'Cities and spaceports':kind} key={kind}>
              {destinations.filter(d=>d.kind===kind).map(d=><option key={d.id} value={d.id}>{d.title}</option>)}
            </optgroup>)}
          </select><ChevronDown/>
        </div>
        <fieldset><legend>Start</legend>
          <div className="world-start">{modes.map(([value,name,Icon])=>
            <button key={value} type="button" disabled={value==='landed'&&sea} aria-pressed={start===value}
              onClick={()=>{mode(value);warn(undefined);if(value==='air'&&site.stands&&(!heading||+heading<0||+heading>=360))expand(true)}}><Icon/>{name}</button>)}</div>
        </fieldset>
        <div className="world-row">
          {site.stands&&!space&&<label>Stand
            <div className="world-select"><select aria-label="Stand" value={stand} onChange={e=>assign(e.target.value)}>
              {site.stands.map(s=><option value={s.id} key={s.id}>{standLabel(s)}</option>)}
            </select><ChevronDown/></div>
          </label>}
          {start!=='landed'&&<label>{space?'Orbit altitude':'Height'}
            <div className="world-number"><input aria-label={space?'Orbit altitude':'Height'} required type="number" min={levels[0]/units} max={levels[1]/units}
              step="any" value={space?orbit:air} onChange={e=>(space?radius:alt)(e.target.value)}/><span>{space?'km':'m'}</span></div>
          </label>}
          {!space&&(!site.stands||start==='landed')&&<Heading value={heading} change={turn}/>}
        </div>
        <p>{space?'Circular orbit above this location, heading east. Starts paused.':start==='landed'?
          site.stands?'Gear down. Use Lift off to depart.':'Gear down on nearby level ground. Wet or unsafe sites are rejected.':
          site===island?'Height above the waves. Heading 278° faces the island.':'Height to ship centre above the ground or deck. Starts paused.'}</p>
        <div className="world-conditions">
          <div className="world-time">
            <label htmlFor="world-clock">Local time</label>
            <div className="world-number"><input id="world-clock" type="time" required step="60" value={clock} onChange={e=>setClock(e.target.value)}/></div>
            <span><Light/>Sun {elevation>0?'+':''}{elevation}°</span>
          </div>
          <div className="world-weather">
            <div><label htmlFor="world-weather">Weather</label>
              <button type="button" aria-pressed={weather===undefined} onClick={()=>{setWeather(undefined);warn(undefined)}}>Natural</button>
            </div>
            <input id="world-weather" type="range" min={0} max={100} step={1} value={weather??50}
              data-natural={weather===undefined} aria-valuetext={weather===undefined?'Natural conditions':intensity+' '+weather+'%'}
              onPointerDown={e=>{if(weather===undefined)setWeather(+e.currentTarget.value)}}
              onChange={e=>setWeather(+e.target.value)}/>
            <div className="weather-readout"><span>Calm</span><output>{weather!==undefined&&intensity+' · '+weather+'%'}</output><span>Extreme</span></div>
          </div>
        </div>
        <button className="world-more" type="button" aria-expanded={advanced} onClick={()=>expand(!advanced)}>
          <SlidersHorizontal/>Coordinates and season<ChevronDown/></button>
        {advanced&&<div className="world-extra">
          <div className="world-row">{(['Latitude','Longitude'] as const).map((name,i)=><label key={name}>{name}
            <div className="world-number"><input aria-label={name} inputMode="decimal" value={i?lon:lat}
              onChange={e=>i?locate(lat,e.target.value):locate(e.target.value,lon)}/><span>°</span></div></label>)}</div>
          <div className="world-row">
            <label>Day of season<div className="world-number"><input aria-label="Day" type="number" value={day} min="0" max={mostDays} step="1" onChange={e=>date(e.target.value)}/></div></label>
            {!!site.stands&&start==='air'&&<Heading value={heading} change={turn}/>}
          </div>
          <p>Day 0 is northern midsummer. One year lasts about 156 days.</p>
        </div>}
        {issue&&<div className="world-error" role="alert">{issue}</div>}
        <button className="world-jump" type="submit" disabled={!target}>{close?'Jump to location':'Start flight'}<ArrowRight/></button>
      </form>
    </div>
    {waiting&&<div className="world-progress" role="status">Checking location…</div>}
  </dialog>
}
function Heading({value,change}:{value:string,change:(h:string)=>void}){
  return <label>Heading<div className="world-number"><input aria-label="Heading" type="number" min="0" max="359.999999" step="any"
    value={value} onChange={e=>change(e.target.value)}/><span>°</span></div></label>
}
