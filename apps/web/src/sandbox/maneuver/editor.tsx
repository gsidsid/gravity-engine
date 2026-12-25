import { useRef, type CSSProperties, type PointerEvent as Drag, type KeyboardEvent } from 'react'
import {
  ArrowDownToLine,
  ArrowUpDown,
  CirclePause,
  Clock3,
  Flame,
  Move3D,
  Play,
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
import { compile, type Path } from './path'
import { height, movePoint, type Chart } from './chart'
import { leg, maxPoints, maxSpeed, type Waypoint } from './spline'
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
  engaged,
  execute,
  reset,
  close,
}: Props) {
  const { points } = path
  const cursor = useRef<Grab | undefined>(undefined)
  const index = clamp(focus, 0, points.length - 1),
    point = points[index]
  const last = points.length - 1
  const prediction = forecast?.maneuver
  const course = (engaged && prediction?.course) || compile(tick, path)
  const shown = current && prediction?.course ? prediction : undefined
  const reason = shown?.reason
  const disabled = !shown?.enough || !!reason || engaged
  const report = shown?.evaluation
  const gate = report?.gate
  const warning =
    reason &&
    {
      impact: 'Contact',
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
  function speed(v: number) {
    if (Number.isFinite(v))
      replace(index, { ...point, speed: clamp(v, 0, maxSpeed), land: point.land && v === 0 })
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
      next.splice(i, 0, { p: mid.p, speed: Math.min(maxSpeed, mag(mid.v)) })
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
  }
  function land() {
    const q = chart()
    if (!q) return
    const p: Triple = [...points[last].p]
    if (!points[last].land) p[1] = height(q, p)
    replace(last, { p, speed: 0, land: !points[last].land })
    select(last)
  }
  function grab(e: Drag<HTMLButtonElement>, i: number, lift = false) {
    const q = chart()
    if (!q || e.button !== 0) return
    e.preventDefault()
    select(i)
    e.currentTarget.setPointerCapture(e.pointerId)
    cursor.current = {
      id: e.pointerId,
      initial: points[i],
      index: i,
      x: e.clientX,
      y: e.clientY,
      chart: q,
      lift,
    }
  }
  function move(e: Drag<HTMLButtonElement>) {
    const g = cursor.current
    if (!g || g.id !== e.pointerId) return
    replace(g.index, movePoint(g.initial, g.lift, e.clientX - g.x, e.clientY - g.y, g.chart))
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
        onPointerMove={move}
        onPointerCancel={drop}
        onLostPointerCapture={drop}
        onKeyDown={(e) => key(e, i, lift)}
        onClick={() => select(i)}
      >
        {lift && <ArrowUpDown />}
      </button>
    )
  }
  const shownEnd = course.nodes.at(-1)!.time - tick.craft.state.time_s
  const station = path.anchor.kind === 'station'
  return (
    <>
      <div id="maneuver-path" data-count={points.length} data-selected={index}>
        {points.map((tip, i) => (
          <div
            key={i}
            data-position={tip.p.join(',')}
            data-speed={tip.speed}
            data-touchdown={!!tip.land}
          >
            {grip(i)}
            {i === index && grip(i, true)}
            {points.length < maxPoints && (
              <button
                type="button"
                className="insert-grip"
                data-grip={'insert-' + i}
                aria-label={'Insert before waypoint ' + (i + 1)}
                onClick={() => insert(i)}
              >
                <Plus />
              </button>
            )}
          </div>
        ))}
      </div>
      <section
        className="sequence maneuver path-sequence"
        data-ready={!!shown}
        data-reason={reason ?? ''}
        aria-label="Maneuver"
      >
        <Key label="Single impulse" onClick={reset} className="change-tool">
          <Move3D />
        </Key>
        <div className="commit">
          <Key
            label="Append waypoint"
            disabled={points.length >= maxPoints}
            onClick={() => insert(points.length)}
          >
            <Plus />
          </Key>
          <Key label="Remove waypoint" onClick={() => remove(index)}>
            <Trash2 />
          </Key>
        </div>
        <span className="point-speed">
          <input
            aria-label="Waypoint speed"
            type="range"
            className="slider"
            style={{ '--v': Math.sqrt(point.speed / maxSpeed) * 100 + '%' } as CSSProperties}
            min={0}
            max={Math.sqrt(maxSpeed)}
            step={0.005}
            value={Math.sqrt(point.speed)}
            onChange={(e) => speed(Math.round(Number(e.target.value) ** 2 * 100) / 100)}
            aria-valuetext={pretty(point.speed, 2) + ' m/s'}
          />
          <input
            aria-label="Exact speed"
            type="number"
            min="0"
            max={maxSpeed}
            step=".01"
            key={index + ':' + point.speed.toFixed(2)}
            defaultValue={+point.speed.toFixed(2)}
            onBlur={(e) => {
              const typed = e.currentTarget.valueAsNumber
              const current = +point.speed.toFixed(2)
              const next = Number.isFinite(typed) ? +clamp(typed, 0, maxSpeed).toFixed(2) : current
              e.currentTarget.value = String(next)
              if (next !== current) speed(next)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur()
              if (e.key === 'Escape') {
                e.currentTarget.value = String(+point.speed.toFixed(2))
                e.currentTarget.blur()
              }
              if (!/^(Key[QEWASDZX]|Space)$/.test(e.code)) e.stopPropagation()
            }}
          />
          <em>m/s</em>
          <Key
            label={station ? 'Match station velocity' : 'Stop relative to frame'}
            active={point.speed === 0}
            onClick={() => speed(0)}
          >
            <CirclePause />
          </Key>
          {path.anchor.kind === 'surface' && (
            <Key label="Touch down" onClick={land} active={!!points[last].land}>
              <ArrowDownToLine />
            </Key>
          )}
        </span>
        <span className="path-arrival">
          <Clock3 />
          {pretty(Math.max(0, shownEnd), 1)} s
        </span>
        <span className="path-cost" role="status">
          {warning ? (
            <strong className="bad">
              {warning}
              {reason === 'precision' && report
                ? gate
                  ? ' ' +
                    String(gate.index).padStart(2, '0') +
                    '  ' +
                    (gate.speedError > 0.18
                      ? pretty(gate.speedError, 1) + ' m/s'
                      : rangeLabel(gate.error))
                  : ' ' + rangeLabel(report.error)
                : ''}
            </strong>
          ) : report ? (
            <>
              <Flame />
              {pretty(report.fuel, 1)} kg
            </>
          ) : (
            <i aria-label="Calculating flight" />
          )}
        </span>
        <div className="commit">
          <Key label="Execute Maneuver" disabled={disabled} onClick={execute}>
            <Play fill="currentColor" />
          </Key>
          <Key label="Close plot" onClick={close}>
            <X />
          </Key>
        </div>
      </section>
    </>
  )
}
