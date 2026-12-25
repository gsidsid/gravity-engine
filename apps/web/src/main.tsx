import { createRoot } from 'react-dom/client'
import { lazy, Suspense, useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import {
  ChevronDown,
  Orbit,
  Satellite,
  RotateCcw,
  Focus,
  Maximize,
  Minimize,
  Plus,
  Minus,
  Play,
  Pause,
  SkipBack,
  Layers,
  Download,
  SlidersHorizontal,
  Activity,
  RadioTower,
  Check,
  PanelLeft,
  ArrowUpRight,
  X,
  Globe2,
  Box,
  Move3D,
} from 'lucide-react'
import { display, LOADING, RECOVERING, type CameraMode, type Layers as LayersState } from './scene'
import { createSession } from './session'
import { clock, km, RADIUS, type Plan, type Observation } from './model'
import type { Actor } from './Relay'
import assets from './assets.json'
import preset from '../content/orbit.json'
import '@fontsource-variable/inter'
import '@fontsource/ibm-plex-mono/latin-400.css'
import './style.css'

const Relay = lazy(() => import('./Relay'))
const query = new URLSearchParams(location.search)
const initialActor = query.get('online')
// Opt in with ?graphics=webgpu. WebGL 2 is the tested default.
const webGPU = query.get('graphics') === 'webgpu'
const validActor = (value: string | null): value is Actor =>
  value === 'alpha' || value === 'beta' || value === 'observer'
const initialLayers = { path: true, labels: true, stars: true, reduced: false }
/** How long each wait may last, and what to say after it. */
const waits: Record<string, [ms: number, text: string]> = {
  [LOADING]: [20_000, 'The scene has not loaded'],
  [RECOVERING]: [10_000, 'Graphics did not come back'],
}
const speedOptions = [1, 10, 60, 120, 300, 600]
function range(progress: number) {
  return { '--progress': progress + '%' } as CSSProperties
}

function Profile({ points, progress }: { points: Float64Array; progress: number }) {
  const ys = []
  for (let i = 0; i < points.length; i += 3)
    ys.push(Math.hypot(points[i], points[i + 1], points[i + 2]))
  const min = Math.min(...ys),
    max = Math.max(...ys)
  const y = (value: number) =>
    max - min < 0.001 ? 28 : 48 - (40 * (value - min)) / Math.max(max - min, 1)
  const d = ys
    .map((v, i) => (i ? 'L' : 'M') + ((i * 240) / (ys.length - 1)).toFixed(2) + ' ' + y(v).toFixed(2))
    .join('')
  const current = ys[Math.round(progress * (ys.length - 1))]
  return (
    <svg className="profile" viewBox="0 0 240 56" aria-label="Altitude over one orbit" role="img">
      <defs>
        <linearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="currentColor" stopOpacity=".21" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[8, 28, 48].map((v) => (
        <path key={v} d={'M0 ' + v + ' h240'} stroke="#32383e" strokeDasharray="2 3" />
      ))}
      <path d={d + 'V55H0Z'} fill="url(#shade)" />
      <path d={d} stroke="currentColor" strokeWidth="1.5" fill="none" />
      <path d={'M' + progress * 240 + ' 0v55'} stroke="#a2adbb" strokeDasharray="2 2" />
      <circle
        cx={progress * 240}
        cy={y(current)}
        r="4.25"
        fill="currentColor"
        stroke="#171c22"
        strokeWidth="2"
      />
    </svg>
  )
}
function PlanEditor({ onChange }: { onChange: (p: Plan) => void }) {
  const [edit, setEdit] = useState(preset.plan)
  const [dirty, setDirty] = useState(false)
  function change(p: Partial<Plan>) {
    const plan = { ...edit, ...p }
    setEdit(plan)
    setDirty(true)
  }
  function reset() {
    setEdit(preset.plan)
    onChange(preset.plan)
    setDirty(false)
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        onChange(edit)
        setDirty(false)
      }}
    >
      <h2>
        <SlidersHorizontal />
        Orbit parameters
        <button type="button" onClick={reset} title="Reset parameters">
          <RotateCcw />
        </button>
      </h2>
      <label>
        Periapsis altitude{' '}
        <span className="field">
          <input
            aria-label="Periapsis altitude in km"
            type="number"
            required
            min="200"
            max="5000"
            value={edit.altitude_m / 1000 || ''}
            onChange={(e) => change({ altitude_m: Number(e.target.value) * 1000 })}
          />{' '}
          km
        </span>
      </label>
      <input
        aria-label="Adjust periapsis"
        type="range"
        min="200"
        max="5000"
        step="10"
        value={edit.altitude_m / 1000}
        style={range((edit.altitude_m / 1000 - 200) / 48)}
        onChange={(e) => change({ altitude_m: e.target.valueAsNumber * 1000 })}
      />
      <label>
        Eccentricity{' '}
        <span className="field">
          <input
            aria-label="Eccentricity"
            type="number"
            required
            min="0"
            max=".46"
            step=".001"
            value={edit.eccentricity}
            onChange={(e) => change({ eccentricity: Number(e.target.value) })}
          />
        </span>
      </label>
      <input
        aria-label="Adjust eccentricity"
        type="range"
        min="0"
        max=".46"
        step=".005"
        value={edit.eccentricity}
        style={range(edit.eccentricity / 0.0046)}
        onChange={(e) => change({ eccentricity: e.target.valueAsNumber })}
      />
      <button className="apply" type="submit" disabled={!dirty}>
        <Orbit /> Apply orbit
      </button>
    </form>
  )
}
function App() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const scene = useRef<Awaited<ReturnType<typeof display>> | null>(null)
  const runner = useRef<ReturnType<typeof createSession> | null>(null)
  const latest = useRef<Observation | null>(null)
  /** The last frame with a path. Later ones leave the path out. */
  const shaped = useRef<Observation | null>(null)
  const [sample, setSample] = useState<Observation>()
  const [path, setPath] = useState<Float64Array>()
  const [plan, setPlan] = useState(preset.plan)
  const [status, setStatus] = useState('Computing path')
  const [graphics, setGraphics] = useState(LOADING)
  const [overdue, setOverdue] = useState('')
  const [mode, setMode] = useState<CameraMode>('Orbit')
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(120)
  const [menu, setMenu] = useState('')
  const [online, setOnline] = useState<Actor | null>(validActor(initialActor) ? initialActor : null)
  const [full, setFull] = useState(false)
  const [layers, setLayers] = useState<LayersState>(initialLayers)
  /** What the buttons show, for a scene that arrives after they were pressed. */
  const chosen = useRef({ mode, layers })
  chosen.current = { mode, layers }
  const [panel, setPanel] = useState(window.innerWidth >= 800)
  const select = useCallback((next: CameraMode) => {
    scene.current?.reset(next)
    setMode(next)
  }, [])
  const pause = useCallback(() => {
    runner.current?.stop()
    setPlaying(false)
    if (latest.current) setSample(latest.current)
  }, [])
  useEffect(() => {
    setOverdue('')
    const wait = waits[graphics]
    if (!wait) return
    const timer = setTimeout(() => setOverdue(wait[1]), wait[0])
    return () => clearTimeout(timer)
  }, [graphics])
  const start = useCallback(() => {
    if (status) return
    runner.current?.play(speed)
    setPlaying(true)
  }, [speed, status])
  function seek(to: number) {
    pause()
    runner.current?.seek(to)
  }
  function configure(p: Plan) {
    pause()
    runner.current?.configure(p)
  }
  function toggle(name: string) {
    setMenu((current) => (current === name ? '' : name))
  }
  useEffect(() => {
    let disposed = false,
      lastUpdate = 0
    const c = canvas.current!
    const session = (runner.current = createSession(
      (frame, plan) => {
        latest.current = frame
        scene.current?.update(frame)
        if (frame.path_m.length) {
          shaped.current = frame
          setPath(frame.path_m)
          setPlan(plan)
        }
        const now = performance.now()
        if (frame.path_m.length || now - lastUpdate > 75 || !session.playing()) {
          setSample(frame)
          lastUpdate = now
        }
      },
      (message) => {
        if (message) setPlaying(false)
        setStatus(message)
      },
    ))
    session.configure(preset.plan, Number(preset.at_us))
    const labels = Array.from(c.parentElement!.querySelectorAll<HTMLElement>('.anchor'))
    display(c, labels, select, setGraphics, webGPU)
      .then((view) => {
        if (disposed) {
          view.dispose()
          return
        }
        scene.current = view
        // Playback may have started before the scene was there.
        if (shaped.current) view.update(shaped.current)
        if (latest.current && latest.current !== shaped.current) view.update(latest.current)
        view.setLayers(chosen.current.layers)
        view.reset(chosen.current.mode)
        setGraphics((s) => (s === LOADING ? '' : s))
      })
      .catch((error) => {
        console.error(error)
        setGraphics('WebGL unavailable · telemetry only')
      })
    const onFull = () => setFull(Boolean(document.fullscreenElement))
    const onHide = () => {
      if (document.hidden) pause()
    }
    document.addEventListener('visibilitychange', onHide)
    document.addEventListener('fullscreenchange', onFull)
    return () => {
      disposed = true
      session.dispose()
      scene.current?.dispose()
      document.removeEventListener('visibilitychange', onHide)
      document.removeEventListener('fullscreenchange', onFull)
    }
  }, [select, pause])
  useEffect(() => {
    scene.current?.setLayers(layers)
  }, [layers])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenu('')
        setOnline(null)
        return
      }
      if ((e.target as HTMLElement).closest('input,select,button,textarea,[contenteditable]')) return
      if (e.code === 'Space') {
        e.preventDefault()
        if (!e.repeat) playing ? pause() : start()
      }
      if (e.code === 'KeyF') scene.current?.reset()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [playing, start, pause])
  function exportBranch() {
    if (!sample || !path || status) return
    const result = {
      schema: 1,
      fixture: preset.id,
      plan,
      model: assets.model,
      observation: { ...sample, path_m: Array.from(path) },
    }
    const url = URL.createObjectURL(new Blob([JSON.stringify(result)], { type: 'application/json' }))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'gravity-' + sample.at_us + '.json'
    anchor.click()
    setTimeout(() => URL.revokeObjectURL(url), 500)
  }
  const period = Number(sample?.period_us || 1),
    at = Number(sample?.at_us || 0)
  const apogee = path
    ? Math.hypot(...path.slice((path.length - 3) / 2, (path.length - 3) / 2 + 3)) - RADIUS
    : 0
  function switchLayer(key: keyof LayersState) {
    setLayers({ ...layers, [key]: !layers[key] })
  }
  return (
    <main className={panel ? 'open' : ''}>
      <nav>
        <div className="wordmark">
          <img src="/gravity.svg" alt="" />
          Gravity Engine
        </div>
        <button
          className="panelButton"
          title="Toggle instruments"
          aria-pressed={panel}
          onClick={() => setPanel(!panel)}
        >
          <PanelLeft />
        </button>
        <span className="title">Orbital lab</span>
        <div className="grow" />
        <span className="badge">
          <i className={status ? 'dot pending' : 'dot'} />
          {status ? 'Worker pending' : 'Local worker'}
        </span>
        <button
          title="Open shared relay"
          onClick={() => setOnline(online ? null : 'alpha')}
          aria-pressed={!!online}
        >
          <RadioTower />
          <span>Shared relay</span>
        </button>
        <button title="Export observation" disabled={!sample || !!status} onClick={exportBranch}>
          <Download />
          <span>Export</span>
        </button>
        <button
          title="Toggle fullscreen"
          onClick={() =>
            document.fullscreenElement
              ? document.exitFullscreen()
              : document.documentElement.requestFullscreen()
          }
        >
          {full ? <Minimize /> : <Maximize />}
        </button>
      </nav>
      {panel && (
        <aside>
          <div className="subject">
            <div className="avatar">
              <Satellite />
            </div>
            <div>
              <h1>{assets.name}</h1>
              <small>Earth orbit</small>
            </div>
            <button title="Close instruments" className="mobile" onClick={() => setPanel(false)}>
              <X />
            </button>
          </div>
          <section className="telemetry">
            <h2>
              <Activity />
              Telemetry
            </h2>
            <label>Altitude</label>
            <div className="height">
              {sample ? km(sample.radius_m - RADIUS) : '—'}
              <span>km</span>
            </div>
            {path && <Profile points={path} progress={at / period} />}
            <label>
              Speed
              <output>
                {sample ? (Math.hypot(...sample.velocity_m_s) / 1000).toFixed(3) : '—'}{' '}
                <span>km/s</span>
              </output>
            </label>
            <label>
              Orbital period<output>{sample ? clock(period) : '—'}</output>
            </label>
            <label>
              Apoapsis
              <output>
                {km(apogee)} <span>km</span>
              </output>
            </label>
          </section>
          <PlanEditor onChange={configure} />
          <div className="asideFooter">
            Two-body model <span>·</span>{' '}
            <a href="/credits.txt" target="_blank" rel="noopener">
              Credits
            </a>
          </div>
        </aside>
      )}
      <article
        onPointerDown={(e) => {
          // Not the ref: a failed WebGPU start replaces the canvas.
          if (e.target instanceof HTMLCanvasElement) {
            setMenu('')
            // Leave a field, but keep the canvas focused: Babylon ends a drag when it loses focus.
            const active = document.activeElement as HTMLElement | null
            if (active !== e.target) active?.blur()
          }
        }}
      >
        <canvas ref={canvas} aria-label="3D orbital scene" tabIndex={0} />
        <div className="anchor vessel" hidden>
          <button onClick={() => select('Vehicle')}>
            {assets.name}
            <ArrowUpRight />
          </button>
        </div>
        <div className="anchor pe" hidden>
          <button onClick={() => seek(0)}>
            <b>Pe</b>
            <span>{km(plan.altitude_m)} km</span>
          </button>
        </div>
        <div className="anchor ap" hidden>
          <button onClick={() => seek(period / 2)}>
            <b>Ap</b>
            <span>{km(apogee)} km</span>
          </button>
        </div>
        <div className="switcher float">
          {(['Orbit', 'Vehicle'] as const).map((key) => (
            <button key={key} aria-pressed={mode === key} onClick={() => select(key)}>
              {key === 'Orbit' ? <Globe2 /> : <Box />}
              {key}
            </button>
          ))}
        </div>
        <div className="tools float">
          <button title="Zoom in" onClick={() => scene.current?.zoom(0.8)}>
            <Plus />
          </button>
          <button title="Zoom out" onClick={() => scene.current?.zoom(1.25)}>
            <Minus />
          </button>
          <button title="Reset camera (F)" onClick={() => scene.current?.reset()}>
            <Focus />
          </button>
          <button
            title="View layers"
            aria-expanded={menu === 'layers'}
            onClick={() => toggle('layers')}
          >
            <Layers />
          </button>
        </div>
        {menu === 'layers' && (
          <div className="layers float">
            {Object.entries({
              path: 'Orbit path',
              labels: 'Labels',
              stars: 'Star field',
              reduced: 'Reduced detail',
            }).map(([key, text]) => (
              <button
                key={key}
                aria-pressed={layers[key as keyof LayersState]}
                onClick={() => switchLayer(key as keyof LayersState)}
              >
                {text}
                {layers[key as keyof LayersState] && <Check />}
              </button>
            ))}
          </div>
        )}
        {online && (
          <Suspense fallback={null}>
            <Relay initial={online} close={() => setOnline(null)} />
          </Suspense>
        )}
        {(graphics || status) && (
          <div className="message float" role="status">
            {status || overdue || graphics}
            {status && status !== 'Computing path' && (
              <button onClick={() => configure(plan)}>Retry</button>
            )}
            {!status && overdue && <button onClick={() => location.reload()}>Reload</button>}
          </div>
        )}
        <div className="basis">
          <Move3D /> {mode === 'Orbit' ? 'Earth inertial' : 'Vehicle focus'}
        </div>
        <div className="hint">
          Drag to orbit <span>·</span> Scroll to zoom
        </div>
      </article>
      <footer>
        <div className="transport">
          <button title="Return to periapsis" onClick={() => seek(0)} disabled={!!status}>
            <SkipBack />
          </button>
          <button
            className="play"
            aria-label={playing ? 'Pause' : 'Play'}
            onClick={playing ? pause : start}
            disabled={!!status}
          >
            {playing ? <Pause /> : <Play />}
          </button>
          <div className="rate">
            <button
              title="Playback speed"
              aria-expanded={menu === 'speed'}
              onClick={() => toggle('speed')}
            >
              {speed}×<ChevronDown />
            </button>
            {menu === 'speed' && (
              <div className="speeds float">
                {speedOptions.map((s) => (
                  <button
                    key={s}
                    aria-pressed={speed === s}
                    onClick={() => {
                      setSpeed(s)
                      if (playing) runner.current?.play(s)
                      setMenu('')
                    }}
                  >
                    {s}×
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
        <div className="time">
          T+ <output>{clock(at)}</output>
        </div>
        <div className="scrub">
          <div className="ticks" />
          <input
            type="range"
            aria-label="Orbit time"
            min="0"
            max={period}
            value={at}
            disabled={!!status}
            style={range((at / period) * 100)}
            onChange={(e) => seek(e.target.valueAsNumber)}
          />
          <div className="ruler">
            {[0, 0.25, 0.5, 0.75, 1].map((f) => (
              <span key={f}>{clock(period * f)}</span>
            ))}
          </div>
        </div>
      </footer>
    </main>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
