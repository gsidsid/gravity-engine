import { useState, useEffect, useRef, useCallback, type CSSProperties } from 'react'
import { ChevronDown, Hand, Minus, Plus, Rotate3D, Scan, Layers2, X } from 'lucide-react'
import { Field } from './field'
import { Key } from '../view/instruments'
import type { Chart } from './chart'
import { maxRange, minRange, type Command, type Readout } from './lens'
import type { Path } from './path'
import { anglesFor, shipAxes, type Attitude } from './attitude'
import { relativeFrame } from '../simulation/neighborhood'
import { clamp, mag } from '../simulation/frames'
import { pretty, rangeLabel, type Tick } from '../simulation/schema'

type ScannerProps = { chart: () => Chart | undefined; tick: Tick; path?: Path }

const preset = [
  ['oblique', '3D', 'Orbit chart'],
  ['plan', 'Top', 'Top view, east and north'],
  ['front', 'E–U', 'Front view, east and height'],
  ['side', 'N–U', 'Side view, north and height'],
] as const
const planeName = { horizontal: 'E · N', front: 'E · U', side: 'N · U' }
const reference = { station: 'Meridian', surface: 'Ground', inertial: 'Inertial' }
const initial: Readout = {
  tracking: true,
  preset: 'oblique',
  plane: 'horizontal',
  range: 0,
  level: 0,
  low: -1,
  high: 1,
  pan: false,
  measured: false,
  grid: 0,
}

// Sync the camera's small readout even while the solver is paused. Sensor
// redraws do not cause React updates when the indicated values are stable.
function useReadout(chart: ScannerProps['chart']) {
  const [state, show] = useState(initial)
  const sample = useRef(chart)
  sample.current = chart
  const last = useRef('')
  const read = useCallback(() => {
    const s = sample.current()?.scope?.status()
    if (!s) return
    const key = [
      s.preset,
      s.plane,
      s.range.toFixed(2),
      s.level.toFixed(2),
      Math.round(s.low),
      Math.round(s.high),
      s.pan,
      s.measured,
    ].join(':')
    if (key !== last.current) {
      last.current = key
      show(s)
    }
  }, [])
  useEffect(() => {
    const id = window.setInterval(read, 80)
    read()
    return () => window.clearInterval(id)
  }, [read])
  function cmd(k: Command, n?: number) {
    sample.current()?.scope?.command(k, n)
    // Direct manipulations update the number and the scene together. The
    // timer only has to catch camera drags, wheel zoom and flight motion.
    read()
  }
  return { state, cmd }
}

export function angleText(a: Attitude) {
  const vertical = Math.cos((a.pitch * Math.PI) / 180) < 1e-6
  const bearing = Math.round(a.heading) % 360
  return {
    heading: vertical ? '—' : String(bearing).padStart(3, '0') + '°',
    pitch: pretty(+a.pitch.toFixed(1), 1) + '°',
    bank: pretty(+a.bank.toFixed(1), 1) + '°',
  }
}
export function ScannerTools({ chart, tick, path }: ScannerProps) {
  const { state, cmd } = useReadout(chart)
  const frame = relativeFrame(tick, path?.anchor)
  const pose = angleText(anglesFor(shipAxes(tick, frame.basis(tick))))
  const [open, expand] = useState(false)
  const style = {
    '--v': clamp((state.level - state.low) / Math.max(0.01, state.high - state.low)) * 100 + '%',
  } as CSSProperties
  return (
    <>
      <section className="scope-controls" aria-label="Local projection">
        <div className="scope-views">
          {preset.map(([k, text, title]) => (
            <button
              key={k}
              aria-label={title}
              aria-pressed={state.preset === k}
              type="button"
              title={title}
              onClick={() => cmd(k)}
            >
              {text}
            </button>
          ))}
        </div>
        <div className="scope-optics">
          <Key
            label={state.pan ? 'Resume orbit drag' : 'Pan chart'}
            active={state.pan}
            onClick={() => cmd('pan')}
          >
            {state.pan ? <Rotate3D /> : <Hand />}
          </Key>
          <Key label="Fit route" onClick={() => cmd('fit')}>
            <Scan />
          </Key>
          <Key
            label="Zoom chart out"
            disabled={state.range >= maxRange}
            onClick={() => cmd('zoom', 1.45)}
          >
            <Minus />
          </Key>
          <output aria-label="Scan radius" title="Alt + wheel or pinch to zoom · Scroll out to cockpit">
            {rangeLabel(state.range)}
          </output>
          <Key
            label="Zoom chart in"
            disabled={state.range <= minRange}
            onClick={() => cmd('zoom', 1 / 1.45)}
          >
            <Plus />
          </Key>
        </div>
        <button
          type="button"
          className="scope-level"
          aria-label="Adjust scan altitude"
          aria-expanded={open}
          onClick={() => expand(!open)}
        >
          <Layers2 />
          <span>Slice</span>
          <ChevronDown />
        </button>
        {open && (
          <div className="scope-slice" role="group" aria-label="Scan altitude">
            <div>
              <b>Reference plane</b>
              <Key label="Close altitude controls" onClick={() => expand(false)}>
                <X />
              </Key>
            </div>
            <div className="slice-value">
              <span>Height</span>
              <Field
                label="Exact reference height"
                value={state.level}
                min={state.low}
                max={state.high}
                save={(n) => cmd('level', n)}
                digits={1}
              />
              <em>m</em>
            </div>
            <input
              aria-label="Reference height"
              className="slider"
              type="range"
              min={state.low}
              max={state.high}
              value={state.level}
              aria-valuetext={pretty(state.level, 1) + ' metres'}
              step="any"
              style={style}
              onChange={(e) => cmd('level', e.target.valueAsNumber)}
            />
            <div className="slice-picks">
              <button type="button" onClick={() => cmd('ship')}>
                Ship
              </button>
              <button
                type="button"
                onClick={() => cmd('ground')}
                disabled={frame.kind === 'surface' && !state.measured}
              >
                {frame.kind === 'surface' ? 'Ground' : 'Zero'}
              </button>
              <button type="button" onClick={() => cmd('auto')}>
                Auto
              </button>
            </div>
            <p>Scan limit {rangeLabel(maxRange)} · Alt + wheel to zoom</p>
          </div>
        )}
      </section>
      <div className="scope-key">
        <b>{reference[frame.kind]} frame</b>
        <span>{state.pan ? 'Panning' : path ? 'Click to aim · drag on ' + planeName[state.plane] : 'Impulse'}</span>
        <span className="scope-gesture">
          {state.pan ? 'Click the hand to rotate' : 'Shift + drag to look around'}
        </span>
      </div>
      {path && (
        <div className="scope-ship" aria-label="Ship orientation">
          <b>Ship</b>{' '}
          <span>
            HDG <strong>{pose.heading}</strong>
          </span>
          <span>
            Pitch <strong>{pose.pitch}</strong>
          </span>
          <span>
            Bank <strong>{pose.bank}</strong>
          </span>
          <span>{pretty(mag(frame.velocity(tick)), 1)} m/s</span>
        </div>
      )}
    </>
  )
}
