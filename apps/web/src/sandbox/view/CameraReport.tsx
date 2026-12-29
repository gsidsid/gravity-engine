import { useState } from 'react'
import { Activity } from 'lucide-react'
import { flightCadence } from '../renderer/cadence'
import './camera-report.css'

declare const __GRAVITY_REVISION__: string

const source = typeof __GRAVITY_REVISION__ === 'string' ? __GRAVITY_REVISION__ : 'Unversioned'
const build = import.meta.env?.DEV ? 'Dev' : 'Build'
const ms = (v: number) => v.toFixed(1) + ' ms'
const share = (duration: number, span: number) => {
  const percent = 100 * duration / span
  if (duration > 0 && percent < .1) return '<0.1%'
  if (duration < span && percent > 99.9) return '>99.9%'
  return percent.toFixed(1) + '%'
}

export function CameraReport() {
  // Only sort and format samples on request. Pausing to read this dialog
  // must not become part of the next flight interval.
  const [report, setReport] = useState<ReturnType<typeof flightCadence.snapshot>>()
  return <details className="camera-report"
    onToggle={e => { if (e.currentTarget.open) setReport(flightCadence.snapshot()) }}
    onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false }}
    onKeyDown={e => {
      if (e.key === 'Escape' && e.currentTarget.open) {
        e.stopPropagation()
        e.preventDefault()
        e.currentTarget.open = false
      }
    }}>
    <summary title="Flight performance" aria-label={`Flight performance · ${build} ${source}`}>
      <Activity aria-hidden/><span>{build} </span>{source}
    </summary>
    <section aria-label="Recent flight performance" tabIndex={-1}>
      <h2>Flight performance</h2>
      {report ? <>
        <p>{report.intervals} frame intervals over {(report.span / 1000).toFixed(1)} seconds of flight</p>
        <dl>
          <dt>Time on budget</dt><dd>{share(report.timelyMs, report.span)}</dd>
          <dt>On budget and ready</dt><dd>{share(report.readyMs, report.span)}</dd>
          <dt>Draw rate</dt><dd>{report.rate.toFixed(1)} fps</dd>
          <dt>Median frame interval</dt><dd>{ms(report.median)}</dd>
          <dt>95th percentile</dt><dd>{ms(report.p95)}</dd>
          <dt>Longest interval</dt><dd>{ms(report.worst)}</dd>
          <dt>Intervals ≥ 100 ms</dt><dd>{report.slow}</dd>
          <dt>Median time in draw loop</dt><dd>{ms(report.loop)}</dd>
          <dt>Internal resolution</dt><dd>{report.internal}</dd>
          <dt>Output resolution</dt><dd>{report.output}</dd>
          <dt>Scenery still building</dt><dd>{report.pending} / {report.intervals}</dd>
          {report.sampled > 0 && <>
            <dt>Terrain coverage missing</dt><dd>{report.missing} / {report.sampled}</dd>
            <dt>Near detail pending</dt><dd>{report.coarse} / {report.sampled}</dd>
          </>}
        </dl>
        <p>{report.renderer}</p>
        <small>Budget shares measure flight time with submissions within 33.3 ms. Ready also requires no scenery wait and, where active, terrain coverage and near detail.</small>
        <small>GPU submissions can outnumber displayed frames. These checks cannot detect visual artifacts. Resolution is from the last draw.</small>
      </> : <p>During flight, open World with F2 to see recent frame times, resolution and terrain coverage.</p>}
    </section>
  </details>
}
