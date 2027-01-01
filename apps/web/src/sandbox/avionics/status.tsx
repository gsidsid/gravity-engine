import { Fuel } from 'lucide-react'
import { pretty, rangeLabel } from '../simulation/schema'
import { warningLabel, type Warnings } from './alerts'
import type { FlightData } from './telemetry'
import './status.css'

export type ReadoutProps = {
  data: FlightData
  local: boolean
  cockpit: boolean
  alerts: Warnings
  silence: () => void
}
export function FlightReadout({ data, local, cockpit, alerts, silence }: ReadoutProps) {
  const pct = 100 * data.fraction
  const kg = data.fuelKg
  const muted = alerts.every(w => w.acknowledged)
  const urgent = !!alerts[0]?.urgent
  const action = muted ? 'Rearm alarms' : 'Silence alarms'
  const fuelTitle = 'Main engine and ventral lift · ' + pretty(kg, 1) + ' / ' + data.capacityKg + ' kg · Δv ' +
    pretty(data.deltaV) + ' m/s'
  return <>
    <div className="flight-readout" role="group" aria-label="Propellant and altitude" title={fuelTitle}>
      {local && data.clearanceM !== undefined && <span className="fuel-height">AGL <b>{rangeLabel(data.clearanceM)}</b></span>}
      <span className="fuel-main" data-reserve={alerts.some(w => ['reserve','critical','dry'].includes(w.code))} aria-label="Fuel">
        <Fuel size={13}/><b>{pretty(kg,kg < 100 ? 1 : 0)} kg</b>
        <i><span style={{width:pct+'%'}}/></i>{pretty(pct)}%
      </span>
      <span title="RCS maneuvering jets · rotation and trim" data-reserve={alerts.some(w => w.code==='jets'||w.code==='trim')}>RCS <b>{pretty(data.trimKg,1)} kg</b></span>
      {local && data.clearanceM === undefined && <span>Δv <b>{pretty(data.deltaV)} m/s</b></span>}
    </div>
    {cockpit && !!alerts.length && <div className="master-caution">
      <div className="flight-alerts" data-urgent={urgent} data-muted={muted} data-clear={!!alerts[0].cleared}>
        <b aria-hidden="true">Master<br/>{urgent?'Warn':'Caut'}</b>
        <div role="status" aria-live={urgent ? 'assertive' : 'polite'} aria-atomic>
          {alerts.map(w => <span key={w.code} data-warning={w.code}>{warningLabel(w,!muted)}</span>)}
        </div>
        <button type="button" onClick={silence} title={action+' (Y) · '+alerts.map(w=>w.title).join(' · ')}
          aria-label={action} aria-keyshortcuts="Y" aria-pressed={muted}>
          <span>{muted?'Rearm':'Silence'}<br/>{muted?'Muted':'Y'}</span>
        </button>
      </div>
    </div>}
  </>
}
