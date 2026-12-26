import { Bell, BellOff, Fuel, TriangleAlert } from 'lucide-react'
import { airAt, PODS, pretty, rangeLabel, type Tick } from '../simulation/schema'
import { clearance, fuelFraction, type Warnings } from './alerts'
import './status.css'

export function FlightReadout({ tick, local, alerts, silence }: {
  tick: Tick, local: boolean, alerts: Warnings, silence: () => void
}) {
  const pct = 100 * fuelFraction(tick)
  const kg = tick.craft.state.fuel_kg
  const muted = alerts.every(w => w.acknowledged)
  const urgent = alerts.some(w => w.urgent)
  const action = muted ? 'Rearm alarms' : 'Silence alarms'
  const fuelTitle = pretty(kg, 1) + ' / ' + PODS[tick.setup.pod].fuel + ' kg · Δv ' +
    pretty(tick.craft.delta_v_m_s) + ' m/s'
  return <>
    <div className="flight-readout" role="group" aria-label="Propellant and altitude" title={fuelTitle}>
      {local && airAt(tick) && <span className="fuel-height">AGL <b>{rangeLabel(clearance(tick))}</b></span>}
      <span className="fuel-main" data-reserve={pct<=15} aria-label="Fuel">
        <Fuel size={13}/><b>{pretty(kg,kg < 100 ? 1 : 0)} kg</b>
        <i><span style={{width:pct+'%'}}/></i>{pretty(pct)}%
      </span>
      <span data-reserve={tick.pose.rcs_kg<=10}>RCS <b>{pretty(tick.pose.rcs_kg,1)} kg</b></span>
      {local && !airAt(tick) && <span>Δv <b>{pretty(tick.craft.delta_v_m_s)} m/s</b></span>}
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
