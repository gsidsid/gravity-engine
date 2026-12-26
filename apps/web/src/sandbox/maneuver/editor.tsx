import { rejectionText } from '../avionics/rejection'
import {
  useRef,
  useState, useEffect,
  type CSSProperties,
  type PointerEvent as Drag,
  type KeyboardEvent,
} from 'react'
import {
  ArrowDownToLine,
  ArrowUpDown,
  CirclePause,
  ChevronLeft,
  ChevronRight,
  ChevronUp, Target, ArrowRight, Undo2, CircleStop,
  LocateFixed,
  Flame,
  Orbit,
  RotateCcw,
  Navigation2,
  Plus,
  Trash2,
  X,
} from 'lucide-react'
import { Key } from '../view/instruments'
import { add, clamp, mag, scale, sub, unit } from '../simulation/frames'
import {
  pretty,
  rangeLabel,
  type Forecast,
  type Tick,
  type NodeSpec,
  type Triple,
} from '../simulation/schema'
import { orbitPoint } from '../avionics/orbit'
import { compile, poseTolerance, type Path } from './path'
import { Field } from './field'
import { anglesFor, shipAxes } from './attitude'
import { relativeFrame } from '../simulation/neighborhood'
import { angleText } from './controls'
import { height, movePoint, type Chart } from './chart'
import {approach,contact,passSpeed,steer} from './sighting'
import { leg, maxPoints, maximumSeconds, maxSpeed, type Waypoint } from './spline'
import './editor.css'

export const pathNode = (path: Path): NodeSpec => ({
  scope: 'local',
  path,
  dv: [0, 0, 0],
  delay: 0,
  throttle: 1,
})

type Props = {
  path: Path
  tick: Tick
  focus: number
  select: (index: number) => void
  chart: () => Chart | undefined
  update: (value: NodeSpec) => void
  forecast?: Forecast
  current: boolean
  engaged: boolean
  live: boolean
  checking: boolean
  matched: boolean
  execute: () => void
  reset: () => void
  close: () => void
}
type Grab = {
  id: number
  initial: Waypoint
  index: number
  chart: Chart
  x: number
  y: number
  base?: Waypoint[]
  lift: boolean
}

export function Editor({
  path,
  tick,
  focus,
  select,
  chart,
  update,
  forecast,
  current,
  engaged,live,checking,matched,
  execute,
  reset,
  close,
}: Props) {
  const [details, toggle] = useState(false)
  const [selection, choose] = useState<{ leg: number; index: number }>()
  const { points } = path
  const cursor = useRef<Grab | undefined>(undefined)
  const index = clamp(focus, 0, points.length - 1),
    point = points[index]
  const last = points.length - 1
  const prediction = forecast?.maneuver
  const course = (engaged && prediction?.course) || compile(tick, path)
  const shown = (current || (matched&&live)) && prediction?.course ? prediction : undefined
  const reason = shown?.reason
  const disabled = !checking && (engaged || (current ? !shown?.enough || !!reason : !live))
  const report = shown?.evaluation
  const gate = report?.gate
  const warning =
    report?.rejection ? rejectionText(report.rejection) : reason && {
      impact: 'Terrain contact',
      duration: 'Horizon',
      fuel: 'Fuel',
      drive: 'Drive',
      failure: 'Hull',
      atmosphere: 'Entry',
      late: 'Passed',
      bounds: 'Range',
      precision: 'Miss',
    }[reason]
  function replace(i: number, value: Waypoint) {
    const next = points.slice()
    next[i] = value
    update(pathNode({ ...path, points: next }))
  }
  const node = course.nodes[index + 1]
  const seconds = node.time - course.nodes[index].time
  const arrival = report?.arrivals[index]
  const arrivalAngle = arrival?.pose
  const predicted = arrivalAngle ? angleText(arrivalAngle) : undefined
  const frame = relativeFrame(tick, path.anchor)
  const target=contact(tick)
  const orientation = point.pose ?? arrivalAngle ?? anglesFor(shipAxes(tick, frame.basis(tick)))
  const final = report?.arrivals[last]
  const maxAngle = gate?.angle ?? final?.angle ?? 0
  const error = report && (gate ?? report)
  const miss =
    error &&
    (maxAngle > poseTolerance
      ? pretty(maxAngle, 1) + '° off axis'
      : error.speedError > Math.max(0.18, error.error)
        ? pretty(error.speedError, 1) + ' m/s'
        : rangeLabel(error.error))
  function orbit() {
    if (point.orbit) return
    checkpoint()
    replace(index, orbitPoint(path.anchor.kind, course.nodes[index].p, point))
    chart()?.scope?.command('fit')
  }
  function orbitSetting(patch: Partial<NonNullable<Waypoint['orbit']>>) {
    if (!point.orbit) return
    checkpoint()
    replace(index, {...point, orbit: {...point.orbit, ...patch}})
    chart()?.scope?.command('fit')
  }
  function speed(v: number) {
    if (!Number.isFinite(v)) return
    const next = clamp(v, point.orbit ? 0.5 : 0, maxSpeed)
    if (point.land && next > 0) return transit(next)
    const fixed =
      point.velocity && mag(point.velocity) > 1e-8 ? scale(unit(point.velocity), next) : undefined
    replace(index, { ...point, velocity: fixed, speed: next, land: point.land && next === 0 })
  }
  function position(j: number, n: number) {
    const p: Triple = [...point.p]
    p[j] = n
    if (point.land && j !== 1) {
      const q = chart()
      if (q) p[1] = height(q, p)
    }
    replace(index, { ...point, p, land: !!point.land && j !== 1 })
  }
  function vector(j: number, n: number) {
    const velocity: Triple = [...node.v]
    const outside = velocity.reduce((sum, v, i) => sum + (i === j ? 0 : v * v), 0)
    const bound = Math.sqrt(Math.max(0, maxSpeed * maxSpeed - outside))
    velocity[j] = clamp(n, -bound, bound)
    replace(index, { ...point, orbit:undefined, velocity, speed: Math.min(maxSpeed, mag(velocity)), land: false })
  }
  function step(dir: number) {
    select(clamp(index + dir, 0, last))
  }
  function remove(i: number) {
    if (points.length === 1) {
      reset()
      return
    }
    const next = points.slice()
    next.splice(i, 1)
    select(Math.min(i, next.length - 1))
    update(pathNode({ ...path, points: next }))
  }
  function insert(i: number) {
    if (points.length >= maxPoints) return
    const next = points.slice()
    const a = course.nodes[i],
      b = course.nodes[i + 1]
    if (b) {
      const mid = leg(a, b, (a.time + b.time) * 0.5)
      const segment = points[i].seconds
      const split = segment && segment >= 0.7 ? segment * 0.5 : undefined
      if (split) next[i] = { ...next[i], seconds: split }
      const explicit = points[i].velocity && mag(mid.v) <= maxSpeed
      next.splice(i, 0, {
        p: mid.p,
        speed: Math.min(maxSpeed, mag(mid.v)),
        seconds: split,
        velocity: explicit ? mid.v : undefined,
      })
    } else {
      const delta = sub(a.p, course.nodes[i - 1].p)
      const q = chart()
      const distance = Math.max(12, Math.min((q?.span ?? 200) * 0.34, mag(delta) * 0.6))
      const axis =
        points[last].land || Math.hypot(delta[0], delta[2]) < 1 ? ([1, 0, 0] as Triple) : unit(delta)
      const p = add(a.p, scale(axis, distance))
      if (points[last].land) {
        next[last] = { p: a.p, speed: 0 }
        p[1] += Math.min(distance * 0.3, 20)
      }
      next.push({ p, speed: 0 })
    }
    select(i)
    update(pathNode({ ...path, points: next }))
    return next
  }
  function transit(speed: number, keep=false) {
    if (keep && !point.orbit && !point.land && !!point.speed === !!speed) return
    checkpoint()
    const p: Triple = [...point.p]
    // A landing point names the surface. Stops and passes name the
    // vehicle centre, so restore an airborne altitude when changing mode.
    const start = course.nodes[index]
    if (point.land) p[1] = Math.max(p[1] + 20, start.p[1])
    if (speed && point.land && Math.hypot(p[0]-start.p[0], p[2]-start.p[2]) < 1) {
      // A pass needs a direction even when the previous target was
      // vertically below us. Use the ship's horizontal heading.
      const [x,,z] = shipAxes(tick, frame.basis(tick)).nose
      const lead = Math.max(40, speed * 6)
      const axis = unit([x,0,z],[1,0,0])
      p[0] += axis[0] * lead
      p[2] += axis[2] * lead
    }
    replace(index, { p, speed, pose: point.pose })
  }
  function land() {
    const q = chart()
    if (!q) return
    select(last)
    if (points[last].land) return
    checkpoint()
    const p: Triple = [...points[last].p]
    p[1] = height(q, p)
    // Starter passes have a fixed transit time and signed derivative.
    // Neither constrains the new, zero-velocity landing.
    replace(last, { p, speed: 0, land: true, pose: points[last].pose })
  }
  const root=useRef<HTMLDivElement>(null)
  const onPick=useRef<(x:number,y:number)=>void>(()=>{})
  const old=useRef<Path[]>([])
  const [canUndo,remember]=useState(false)
  function checkpoint(){
    if(old.current.at(-1)===path)return
    old.current.push(path)
    if(old.current.length>30)old.current.shift()
    remember(true)
  }
  function undo(){
    const last=old.current.pop()
    remember(old.current.length>0)
    if(!last)return
    update(pathNode(last))
    select(Math.min(last.points.length-1,index))
    chart()?.scope?.command('fit')
  }
  function acquire(){
    const next=approach(tick)
    if(!next)return
    checkpoint()
    select(0)
    update(pathNode(next))
    chart()?.scope?.command('fit')
  }
  onPick.current=(x,y)=>{
    const q=chart()
    if(!q?.screen||engaged||checking)return
    if(!point.orbit&&!point.land&&target&&path.anchor.kind===target.kind){
      const mark=q.screen(target.mark)
      if(Math.hypot(mark.x-x,mark.y-y)<26){acquire();return}
    }
    checkpoint()
    q.scope?.command('zoom',1)
    const moved=steer(point,q,x,y)
    // A click sets the intended direction. Release a fixed insertion
    // time from the starter pass so speed and distance can agree.
    replace(index,{...moved,velocity:undefined,seconds:undefined})
  }
  useEffect(()=>{
    const div=root.current
    const listener=(e:Event)=>{const [x,y]=(e as CustomEvent).detail;onPick.current(x,y)}
    div?.addEventListener('aimpoint',listener)
    return ()=>div?.removeEventListener('aimpoint',listener)
  },[])
  function grab(e: Drag<HTMLButtonElement>, i: number, lift = false, bend=false) {
    const q = chart()
    if (!q || e.button !== 0) return
    e.preventDefault()
    checkpoint()
    q.scope?.command('zoom',1)
    select(i)
    // The editor retains capture when inserting. A short click and
    // a single continuous pull of the plus have identical starting geometry.
    const base=bend?insert(i):undefined
    if(bend&&!base)return
    const element=bend?root.current:e.currentTarget
    element?.setPointerCapture(e.pointerId)
    if(root.current)root.current.dataset.drag=lift?'height':bend?'bend':'point'
    cursor.current = {
      id: e.pointerId,
      initial: (base??points)[i], base,
      index: i,
      x: e.clientX,
      y: e.clientY,
      chart: q,
      lift,
    }
  }
  function move(e: Drag<HTMLElement>) {
    const g = cursor.current
    if (!g || g.id !== e.pointerId) return
    const fine = e.shiftKey ? 0.125 : 1
    const at=g.chart.screen?.(g.initial.p)
    const q=chart()??g.chart
    const dx=(e.clientX-g.x)*fine,dy=(e.clientY-g.y)*fine
    const next=at&&q.screen?steer(g.initial,q,at.x+dx,at.y+dy,g.lift):movePoint(g.initial,g.lift,dx,dy,g.chart)
    if(g.base){
      const route=g.base.slice()
      route[g.index]=next
      update(pathNode({...path,points:route}))
    }else replace(g.index,next)
  }
  function key(e: KeyboardEvent<HTMLButtonElement>, i: number, lift = false) {
    const q = chart()
    if (!q) return
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault()
      e.stopPropagation()
      remove(i)
      return
    }
    const dx = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft')
    const dy = Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp')
    if (!dx && !dy) return
    e.preventDefault()
    e.stopPropagation()
    select(i)
    const n = e.shiftKey ? 0.35 : 4
    replace(i, movePoint(points[i], lift, dx * n, dy * n, q))
  }
  const drop = () => {
    if(root.current)delete root.current.dataset.drag
    cursor.current = undefined
  }
  function grip(i: number, lift = false) {
    return (
      <button
        type="button"
        className={lift ? 'height-grip' : 'point-grip'}
        aria-label={lift ? 'Waypoint ' + (i + 1) + ' height' : 'Waypoint ' + (i + 1)}
        data-grip={(lift ? 'height-' : 'point-') + i}
        aria-pressed={index === i}
        onPointerDown={(e) => grab(e, i, lift)}
        title={lift?'Drag up or down to change height':'Drag to steer · Shift for fine adjustments'}
        onKeyDown={(e) => key(e, i, lift)}
        onClick={() => select(i)}
      >
        {lift && <ArrowUpDown />}
      </button>
    )
  }
  const shownEnd = ((current?final?.time:undefined) ?? course.nodes.at(-1)!.time) - tick.craft.state.time_s
  const axisNames = ['East', 'North', 'Up']
  const order = [0, 2, 1]
  const format = (value: number) =>
    pretty(Math.abs(value) < 0.005 ? 0 : value, Math.abs(value) < 100 ? 2 : 1)
  const windows = report?.firings.filter((f) => f.leg === index) ?? []
  const primary = windows.reduce((best, b, i) => (b.impulse > windows[best].impulse ? i : best), 0)
  const selected = selection?.leg === index && windows[selection.index] ? selection.index : primary
  const burn = windows[selected]
  const windowLabel = burn
    ? { drive: 'Drive', brake: 'Brake', trim: 'Trim', lift: 'Lift' }[burn.phase]
    : 'Trim'
  const epoch = course.nodes[0].time
  const elapsed = course.nodes[index].time
  const span = Math.max(0.01, seconds, (windows.at(-1)?.to ?? elapsed) - elapsed)
  const station = path.anchor.kind === 'station'
  return (
    <>
      <div id="maneuver-path" ref={root} onPointerMove={move} onPointerUp={drop} onPointerCancel={drop} onLostPointerCapture={drop} data-count={points.length} data-selected={index}>
        {points.map((tip, i) => (
          <div
            key={i}
            data-position={tip.p.join(',')}
            data-speed={tip.speed}
            data-velocity={course.nodes[i + 1].v.join(',')}
            data-seconds={course.nodes[i + 1].time - course.nodes[i].time}
            data-touchdown={!!tip.land}
          >
            {grip(i)}
            {i === index && grip(i, true)}
            {points.length < maxPoints && !tip.orbit && (
              <button
                type="button"
                className="insert-grip"
                data-grip={'insert-' + i}
                aria-label={'Insert before waypoint ' + (i + 1)}
                title="Pull to bend this leg"
                onPointerDown={e=>grab(e,i,false,true)}
                onClick={e=>{if(!e.detail){checkpoint();insert(i)}}}
              >
                <Plus />
              </button>
            )}
          </div>
        ))}
      </div>
      <section
        className="path-sequence"
        data-ready={!!shown}
        data-fresh={current}
        data-checking={checking}
        data-vehicle={tick.setup.vehicle}
        data-reason={reason ?? ''}
        data-detailed={details}
        aria-label="Maneuver"
      >
        <header>
          {canUndo&&!details&&<Key label="Undo chart edit" onClick={undo}><Undo2/></Key>}
          <Key label="Previous waypoint" disabled={index === 0} onClick={() => step(-1)}>
            <ChevronLeft />
          </Key>
          <button
            className="route-index"
            type="button"
            title="Fit selected waypoint and ship"
            aria-label="Centre on waypoint"
            onClick={() => chart()?.scope?.command('focus')}
          >
            <LocateFixed /> <b>WP {String(index + 1).padStart(2, '0')}</b>{' '}
            <span>/ {String(last + 1).padStart(2, '0')}</span>
          </button>
          <Key label="Next waypoint" disabled={index === last} onClick={() => step(1)}>
            <ChevronRight />
          </Key>
          <span className="space" />
          <Key
            label="Append waypoint"
            disabled={points.length >= maxPoints || !!points[last].orbit}
            onClick={() => {checkpoint();insert(points.length)}}
          >
            <Plus />
          </Key>
          <Key label="Remove waypoint" onClick={() => {checkpoint();remove(index)}}>
            <Trash2 />
          </Key>
          <Key
            label={details ? 'Collapse route details' : 'Expand route details'}
            active={details}
            className="route-details"
            onClick={() => toggle(!details)}
          >
            <ChevronUp />
          </Key>
        </header>
        {!details&&<div className="path-quick" role="group" aria-label="Arrival">
          <button type="button" aria-pressed={!point.speed&&!point.land} onClick={()=>transit(0,true)}>
            <CircleStop/>{station?'Match':'Stop'}
          </button>
          <button type="button" aria-pressed={point.speed>0 && !point.orbit} onClick={()=>transit(passSpeed(tick,path,index),true)}>
            <ArrowRight/>Pass
          </button>
          {path.anchor.kind==='surface'&&index===last&&<button type="button" title="Descend to the surface and automatically lower gear" aria-pressed={!!point.land} onClick={land}><ArrowDownToLine/>Land</button>}
          {path.anchor.kind!=='inertial' && index===last && (
            <button type="button" aria-label="Orbit target" aria-pressed={!!point.orbit}
              title={station?'Circle Meridian':'Circle this point at altitude'} onClick={orbit}>
              <Orbit/>Orbit
            </button>
          )}
          <label title="Arrival speed">
            <input type="range" aria-label="Arrival speed" className="slider" value={Math.cbrt(point.speed)} min={0} max={Math.cbrt(maxSpeed)} step=".002"
              style={{'--v':100*Math.cbrt(point.speed/maxSpeed)+'%'} as CSSProperties}
              onPointerDown={checkpoint} onChange={e=>speed(Math.round(e.target.valueAsNumber**3*10)/10)}/>
            <span>{pretty(point.speed,1)} m/s</span>
          </label>
        </div>}
        {point.orbit && <div className="orbit-course" role="group" aria-label="Powered orbit">
          <span>Radius</span>
          <Field label="Orbit radius" value={point.orbit.radius} min={25} max={10000} digits={0}
            save={radius=>orbitSetting({radius})}/><em>m</em>
          <button type="button" onClick={()=>orbitSetting({clockwise:!point.orbit!.clockwise})}
            aria-label="Reverse orbit direction">{point.orbit.clockwise?'CW':'CCW'}</button>
          <button type="button" aria-pressed={point.orbit.repeat} onClick={()=>orbitSetting({repeat:!point.orbit!.repeat})}
            title="Repeat while reserves allow">Repeat</button>
        </div>}
        {details&&<div className="path-data scrolls" key={index}>
          <div className="path-coordinates">
            <div>
              <span>Axis</span>
              <span>
                Position <em>m</em>
              </span>
              <span>
                Arrival <em>m/s</em>
              </span>
            </div>
            {order.map((j, k) => {
              const axis = axisNames[k],
                sign = j === 2 ? -1 : 1
              return (
                <div key={j}>
                  <b>{axis}</b>
                  <Field
                    label={axis + ' position'}
                    min={-500000}
                    max={500000}
                    value={point.p[j] * sign}
                    save={(n) => position(j, n * sign)}
                  />
                  <Field
                    label={axis + ' velocity'}
                    min={-maxSpeed}
                    max={maxSpeed}
                    value={node.v[j] * sign}
                    save={(n) => vector(j, n * sign)}
                  />
                </div>
              )
            })}
          </div>
          <div className="path-mode">
            <span>
              {point.orbit ? 'Orbit centre' : point.land
                ? 'Touchdown'
                : point.velocity
                  ? 'Fixed vector'
                  : point.speed
                    ? 'Along route'
                    : 'Stationary'}
            </span>
            <button
              type="button"
              aria-label="Use route tangent"
              disabled={!point.velocity}
              onClick={() => replace(index, { ...point, velocity: undefined })}
            >
              Tangent
            </button>
            <Key
              label={station ? 'Match station velocity' : 'Stop relative to frame'}
              active={point.speed === 0}
              onClick={() => transit(0)}
            >
              <CirclePause />
            </Key>
            {path.anchor.kind === 'surface' && (
              <Key label="Touch down" onClick={land} active={!!points[last].land}>
                <ArrowDownToLine />
              </Key>
            )}
          </div>
          <div className="point-speed">
            <span>Speed</span>
            <input
              aria-label="Waypoint speed"
              type="range"
              className="slider"
              style={{ '--v': Math.sqrt(point.speed / maxSpeed) * 100 + '%' } as CSSProperties}
              min={0}
              max={Math.sqrt(maxSpeed)}
              step={0.005}
              value={Math.sqrt(point.speed)}
              onChange={(e) => speed(Math.round(e.target.valueAsNumber ** 2 * 100) / 100)}
              aria-valuetext={pretty(point.speed, 2) + ' m/s'}
            />
            <Field label="Exact speed" min={0} max={maxSpeed} value={point.speed} save={speed} />
            <em>m/s</em>
          </div>
          {!point.orbit && <><div className="leg-time">
            <span>Leg time</span>
            <button
              type="button"
              aria-label="Automatic leg duration"
              aria-pressed={!point.seconds}
              onClick={() => replace(index, { ...point, seconds: undefined })}
            >
              Auto
            </button>
            <Field
              label="Leg duration"
              value={seconds}
              min={0.35}
              max={station?maximumSeconds:240}
              save={(n) => replace(index, { ...point, seconds: n })}
            />
            <em>s</em>
          </div>
          <div className="arrival-head">
            <b>Arrival pose</b>
            <button
              type="button"
              aria-pressed={!!point.pose}
              aria-label="Constrain arrival attitude"
              onClick={() => replace(index, { ...point, pose: point.pose ? undefined : orientation })}
            >
              {point.pose ? 'Locked' : 'Predicted'}
            </button>
          </div>
          <div className="arrival-angle">
            {(['heading', 'pitch', 'bank'] as const).map((name, i) => {
              const label = ['Heading', 'Pitch', 'Bank'][i]
              return (
                <div key={name}>
                  <span>{label}</span>
                  {point.pose ? (
                    <Field
                      label={'Arrival ' + name}
                      min={[0, -90, -180][i]}
                      max={[360, 90, 180][i]}
                      digits={1}
                      value={point.pose[name]}
                      save={(n) => replace(index, { ...point, pose: { ...orientation, [name]: n } })}
                    />
                  ) : (
                    <strong>{predicted?.[name] ?? '—'}</strong>
                  )}
                  {point.pose && <small>{predicted?.[name] ?? '—'}</small>}
                </div>
              )
            })}
          </div>
          {predicted?.heading === '—' && (
            <div className="arrival-note">Vertical · bank relative to north</div>
          )}
          </>}
          <div
            className="arrival-measured"
            title="Forecast velocity at this waypoint, east, north and up"
          >
            <span>
              Trial <em>m/s</em>
            </span>
            {order.map((j, k) => (
              <b key={j} data-axis={axisNames[k][0]}>
                {arrival ? format(arrival.velocity[j] * (j === 2 ? -1 : 1)) : '—'}
              </b>
            ))}
          </div>
          <div className="arrival-head">
            <b>{burn ? windowLabel : 'Main engine'}</b>
            <span>{burn ? pretty(burn.peak / 1000, 1) + ' kN' : report ? 'Coast' : '—'}</span>
            {windows.length > 1 && (
              <div className="burn-picker">
                <Key
                  label="Previous engine window"
                  disabled={selected === 0}
                  onClick={() => choose({ leg: index, index: selected - 1 })}
                >
                  <ChevronLeft />
                </Key>
                <b>
                  {selected + 1}/{windows.length}
                </b>
                <Key
                  label="Next engine window"
                  disabled={selected === windows.length - 1}
                  onClick={() => choose({ leg: index, index: selected + 1 })}
                >
                  <ChevronRight />
                </Key>
              </div>
            )}
          </div>
          {burn && (
            <div className="engine-trace" aria-hidden="true">
              {windows.map((f, i) => (
                <i
                  key={i}
                  data-phase={f.phase}
                  data-selected={i === selected}
                  style={{
                    left: (100 * (f.from - elapsed)) / span + '%',
                    width: (100 * (f.to - f.from)) / span + '%',
                  }}
                />
              ))}
            </div>
          )}
          {burn && (
            <div className="point-burn">
              <span>
                T+{pretty(burn.from - epoch, 1)} → {pretty(burn.to - epoch, 1)} s
              </span>
              <span>{pretty(burn.fuel, 1)} kg</span>
            </div>
          )}
          {burn && (
            <div
              className="arrival-measured"
              title="Integrated thrust in the chart, east, north and up"
            >
              <span>
                Δv <em>m/s</em>
              </span>
              {order.map((j, k) => (
                <b key={j} data-axis={axisNames[k][0]}>
                  {format(burn.delta[j] * (j === 2 ? -1 : 1))}
                </b>
              ))}
            </div>
          )}
        </div>}
        <footer>
          <div className="path-report" role="status" data-alert={!!reason}>
            {checking?<strong>Checking departure…</strong>:warning ? (
              <strong>
                {warning}
                {reason === 'precision' && !report?.rejection ? ' ' + (gate ? 'WP ' + gate.index + ' · ' : '') + miss : ''}
              </strong>
            ) : report ? (
              <span>
                <Flame />
                {!current?'≈':''}{pretty(report.fuel, 1)} kg
                {forecast && <small className="fuel-after">{pretty(forecast.craft.state.fuel_kg)} left</small>}
              </span>
            ) : (
              <span>{engaged ? 'In flight' : 'Solving…'}</span>
            )}
            {report?.landed && !reason && <span className="landing-ok">Touchdown</span>}
            <span>{points[last].orbit?'1 lap':'ETA'} {pretty(Math.max(0, shownEnd), 1)} s</span>
          </div>
          <div className="route-actions">
            <Key label="Reset route" onClick={()=>{checkpoint();reset()}}>
              <RotateCcw />
            </Key>
            <button
              type="button"
              className="route-start"
              aria-label={checking?"Cancel departure check":"Execute Maneuver"}
              disabled={disabled}
              onClick={execute}
            >
              <Navigation2 />
              {checking?'Cancel':engaged ? 'Engaged' : 'Execute'}
            </button>
            <Key label="Close plot" onClick={close}>
              <X />
            </Key>
          </div>
        </footer>
      </section>
      {target&&!details&&<button type="button" className="scope-contact" aria-label={'Plot approach to '+target.name}
        title={target.kind==='station'?'Plot a stand-off and match velocity':'Plot an approach to the receiving deck'} onClick={acquire}>
        <Target/>
        <span><strong>{target.name}</strong> {rangeLabel(target.range)}</span>
        <span>{Math.abs(target.closing)<.05?'Steady':target.closing<0?'Opening':'Closing'} {pretty(Math.abs(target.closing),1)} m/s</span>
        <ArrowRight/>
      </button>}
    </>
  )
}

export { ScannerTools } from './controls'
