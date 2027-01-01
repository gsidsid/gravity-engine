import { equipment } from '../avionics/vehicle.ts'
import { telemetry } from '../avionics/telemetry.ts'
import type { Tick } from '../simulation/schema.ts'
import { liftReserve } from '../simulation/installation.ts'
import type { Switches } from './regulation.ts'

// The same command, label and indication drive the canopy, HUD and menu.
// A selected switch can still be waiting for the flight envelope or a lock.
export type Contact = Exclude<keyof Switches, 'mode'>
export type Override = 'program' | 'approach' | undefined
export const contacts = ['level','hold','rcs','brake','down','lights'] as const satisfies Contact[]
export const selectors:Record<Contact, {label:string,legend:string,tip:string,key:string}> = {
  level: { label:'Level attitude', legend:'Level', tip:'Keep the wings level. Powered lift engines can steady the ship even with RCS empty.', key:'U' },
  hold: { label:'Altitude hold', legend:'Alt hold', tip:'Hold altitude with lift from the main tank when flight mode is active.', key:'O' },
  rcs: { label:'RCS jets', legend:'RCS jets', tip:'Maneuvering jets use one RCS reserve for rotation and trim.', key:'N' },
  brake: { label:'Velocity brake', legend:'Brake', tip:'Apply wheel brakes on the runway. In flight, reduce drift with lift vectoring and RCS trim.', key:'B' },
  down: { label:'Landing gear', legend:'Gear', tip:'Extend or retract all four landing trucks.', key:'G' },
  lights: { label:'Landing lights', legend:'Lights', tip:'Illuminate the touchdown area.', key:'L' },
}
export const switchForKey = (code:string) => contacts.find(id => code === 'Key'+selectors[id].key)

export function flightEnvelope(t: Tick) {
  const fit = equipment(t.setup.vehicle).airControl
  if (t.craft.altitude_m > 120000) return 'Flight mode is available below 120 km.'
  if (t.systems?.switches.mode === 'off') return 'Switch flight mode on with J to use level and altitude hold.'
  if (t.systems?.switches.mode === 'auto' && fit)
    return 'Auto engages below ' + fit.engageBelowM / 1000 + ' km and ' + fit.engageBelowMps + ' m/s airspeed.'
  return 'Flight mode enables level and altitude hold.'
}

type Indication = {
  selected: boolean
  lamp: 'on' | 'off' | 'wait'
  status: string
  disabled: boolean
}

export function indications(t: Tick, override?: Override) {
  const state = t.systems
  if (!state) return
  const s = state.switches
  const {gear,trimKg,fuelKg} = telemetry(t)
  const final = override === 'approach'
  const blocked = !s.rcs || trimKg <= 0 || t.hardware?.rcs_fraction === 0
  const lamp = (selected:boolean, status = selected ? 'On' : 'Off', pending=false, disabled=false):Indication =>
    ({selected, status, lamp:pending ? 'wait' : selected ? 'on' : 'off', disabled})
  const mode = (id:'level'|'hold') => {
    if (final) return lamp(s[id], 'Auto', true)
    if (!s[id]) return lamp(false)
    if (override || !state.active || t.air?.landed || t.air?.rollout || t.air?.ditching) return lamp(true, 'Armed', true)
    if (id === 'level' && t.actuators?.balance && t.actuators.ventral > 0 && fuelKg > 0)
      return lamp(true, 'Lift')
    if (id === 'hold') {
      const reserve=equipment(t.setup.vehicle).airControl?liftReserve(t.hardware):t.hardware?.thrust_fraction
      if (fuelKg <= 0 || reserve === 0) return lamp(true, 'No lift', true)
      if (state.limited) return lamp(true, 'Limit', true)
      if (state.vertical) return lamp(true, state.vertical > 0 ? 'Climb' : 'Descend', true)
    }
    return lamp(true, 'Active')
  }
  const extending = s.down || final
  const moving = gear && gear.extension !== Number(extending)
  const extension = !gear ? 'N/A' : gear.locked ? 'Locked' :
    moving ? (extending ? '↓ ' : '↑ ') + Math.round(100 * gear.extension) + '%' :
    gear.extension === 1 ? 'Down' : 'Up'
  return {
    level: mode('level'),
    hold: mode('hold'),
    rcs: lamp(s.rcs, trimKg <= 0 ? 'Empty' : !s.rcs ? 'Off' : blocked ? 'Fault' :
      (trimKg < .05 ? '<0.1' : trimKg.toFixed(1)) + ' kg', s.rcs && blocked),
    brake: final ? lamp(s.brake, 'Auto', true) : !s.brake ? lamp(false) :
      t.air?.rollout ? lamp(true, 'Wheels') :
      override || t.air?.landed ? lamp(true, 'Armed', true) : blocked ? lamp(true, state.lift > 0 && fuelKg > 0 ? 'Lift' : 'No RCS', true) : lamp(true),
    down: lamp(s.down, extension, !!moving || final && !s.down, !gear || gear.locked),
    lights: lamp(s.lights),
  } satisfies Record<Contact, Indication>
}
