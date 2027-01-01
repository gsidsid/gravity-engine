import { Bell, BellOff, Fuel, TriangleAlert } from 'lucide-react'
import { pretty, rangeLabel } from '../simulation/schema'
import type { Warnings } from './alerts'
import type { FlightData } from './telemetry'
import './status.css'

export type ReadoutProps = {
  data: FlightData
  local: boolean
  alerts: Warnings
  silence: () => void
}
export function FlightReadout({ data, local, alerts, silence }: ReadoutProps) {
  const pct = 100 * data.fraction
  const kg = data.fuelKg
  const muted = alerts.every(w => w.acknowledged)
  const urgent = alerts.some(w => w.urgent)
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
    {!!alerts.length && <div className="flight-alerts" data-urgent={urgent} data-muted={muted}>
      <div role="status" aria-live={urgent ? 'assertive' : 'polite'} aria-atomic>
        <TriangleAlert size={15}/>
        {alerts.map(w => <span key={w.code} data-warning={w.code}>{w.title}</span>)}
      </div>
      <button type="button" onClick={silence} title={action+' (Y)'} aria-label={action} aria-keyshortcuts="Y">
        {muted ? <BellOff size={14}/> : <Bell size={14}/>}
        <span>{muted?'Silenced':'Silence'}</span>
      </button>
    </div>}
  </>
}
