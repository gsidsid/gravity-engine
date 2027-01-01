import { airAt, massWithoutFuel, type Air, type Tick } from '../simulation/schema.ts'
import { liftReserve } from '../simulation/installation.ts'
import { equipment } from './vehicle.ts'
import { clearance, fuelFraction } from './telemetry.ts'
import { body, clamp, dot, surfaceVelocity, unit } from '../simulation/frames.ts'
import { runwayFlight } from '../simulation/rollout.ts'
import { damageWarning } from './damage.ts'

// Severity changes have their own identity. Silencing a low fuel chime
// cannot silence a subsequent critical fuel or pull-up warning.
const messages = {
  terrain: 'Pull up',
  damage: 'Airframe damage',
  dry: 'Fuel exhausted',
  critical: 'Fuel critical',
  trim: 'RCS depleted',
  gear: 'Gear up',
  lift: 'Lift limit',
  reserve: 'Fuel low',
  jets: 'RCS low',
  low: 'Low altitude',
  seaGear: 'Water · retract gear',
  seaLock: 'Climb · gear locked',
  seaSpeed: 'Water · slow to 40 m/s',
  seaWings: 'Water · level wings',
  seaSlip: 'Water · align with track',
  seaSink: 'Water · ease descent',
  seaPitch: 'Water · pitch +6°',
  sea: 'Water · gear stowed',
  shoalBrake: 'Shallows · slow to hover',
  shoalGear: 'Shallows · lower gear',
  shoal: 'Shallows · descend slowly',
} as const
export type WarningCode = keyof typeof messages
export type Warning = {
  code: WarningCode
  title: string
  urgent: boolean
  acknowledged: boolean
  quiet: boolean
  /** The condition has cleared but the panel still holds the message. */
  cleared?: boolean
  /** All lost assemblies and controls, including those behind the top line. */
  lossMask?: number
  confirmMs?: number
}
export type Warnings = readonly Warning[]
export const sounding = (list: Warnings) => list.find(w => !w.acknowledged && !w.quiet)
export const warningLabel = (w: Warning, mixed: boolean) =>
  (w.cleared ? 'Clear · ' : mixed && w.acknowledged ? 'Muted · ' : '') + w.title

// The top line and the tone identify the same hazard. Acknowledged
// emergencies still precede information such as an ordinary landing cue.
const priority = (w: Warning) => w.cleared ? 5 : w.quiet ? 4 :
  (w.acknowledged ? 2 : 0) + (w.urgent ? 0 : 1)

const identity=(w:Warning)=>w.code==='damage' ? w.lossMask ?? w.title : w.code
const family=(code:WarningCode)=>code.startsWith('sea')||code.startsWith('shoal')?'sea':
  code==='dry'||code==='critical'||code==='reserve'?'fuel':
  code==='jets'||code==='trim'?'rcs':code
const silenceMs=60_000
const holdMs=4_500, clearMs=750, confirmMs=230
type Indication={start:number,lit?:number,clear?:number,reading:Warning}

/** Keep each warning latched long enough to operate the switch. The
 * sensor thresholds stay instantaneous so a visual hold can never feed
 * back into pull-up prediction. Use real milliseconds, even at 100x. */
function panelLamps(){
  const lamps=new Map<WarningCode,Indication>()
  let previous:Warnings=[],display:Warnings=[],due=Infinity
  function read(input:Warnings,now:number){
    if(previous===input&&now<due)return display
    previous=input
    due=Infinity
    const shown:Warning[]=[]
    for(const reading of input){
      let lamp=lamps.get(reading.code)
      if(!lamp||identity(lamp.reading)!==identity(reading)){
        lamp={start:now,reading}
        lamps.set(reading.code,lamp)
      }
      lamp.reading=reading
      lamp.clear=undefined
      if(lamp.lit===undefined){
        // Time-critical warnings are immediate. Reject a single sensor
        // excursion before lighting the ordinary caution lamps.
        const ready=lamp.start+(reading.confirmMs??(reading.urgent?0:confirmMs))
        if(now<ready){due=Math.min(due,ready);continue}
        lamp.lit=now
      }
      shown.push(reading)
    }
    for(const [code,lamp] of lamps){
      if(input.some(w=>w.code===code))continue
      // Hand the lamp directly to a confirmed successor. A pending
      // change (for example RCS low → depleted) can still bounce back.
      const replaced=shown.some(w=>family(w.code)===family(code))
      if(lamp.lit===undefined||replaced){lamps.delete(code);continue}
      lamp.clear??=now
      const remove=Math.max(lamp.lit+holdMs,lamp.clear+clearMs)
      if(now>=remove){lamps.delete(code);continue}
      due=Math.min(due,remove)
      // Keep the original indication across a brief dropout. If the
      // hazard has passed, mark the held message as cleared and silent.
      if(now<lamp.clear+clearMs){
        due=Math.min(due,lamp.clear+clearMs)
        shown.push(lamp.reading)
      }else shown.push({...lamp.reading,cleared:true,quiet:true,urgent:false})
    }
    if(shown.length!==display.length||shown.some((w,i)=>w!==display[i]))display=shown
    return display
  }
  return {read,reset(){lamps.clear();previous=[];display=[];due=Infinity}}
}

// Paired entry/recovery thresholds give every pilot display the same
// hysteresis. An installation can supply a different envelope.
export type AlertPolicy = Readonly<{
  fuel: readonly [number, number]
  critical: readonly [number, number]
  trimKg: readonly [number, number]
  lowM: readonly [number, number]
  gearM: readonly [number, number]
  terrainS: readonly [number, number]
}>
export const standardAlerts: AlertPolicy = {
  fuel: [.15, .17], critical: [.05, .065], trimKg: [10, 12],
  lowM: [30, 38], gearM: [40, 48], terrainS: [3, 4.5],
}

// Aligned, slow and slightly nose-high is the lower-risk entry. Use
// water-relative sink and surface track. A side wind is not sideslip.
function waterApproach(t: Tick, a: Air, closing: number): WarningCode {
  if(a.environment?.pool_m!==undefined){
    if(a.horizontal_m_s>3)return 'shoalBrake'
    if(!t.systems?.switches.down)return 'shoalGear'
    return 'shoal'
  }
  if (t.systems?.gear === 1 && clearance(t) <= (equipment(t.setup.vehicle).gear?.lockHeightM ?? 0))
    return 'seaLock'
  if (t.systems?.switches.down || t.systems?.gear !== 0) return 'seaGear'
  if (a.horizontal_m_s > 45) return 'seaSpeed'
  if (closing > 5) return 'seaSink'
  const { nose, right, roof } = body(t.pose), up = unit(a.state.position_m)
  if (Math.abs(dot(right, up)) > .12 || dot(roof, up) < .94) return 'seaWings'
  const v = surfaceVelocity(a.state)
  if (Math.abs(dot(right, v)) > 3 || dot(nose, v) < -2) return 'seaSlip'
  if (a.horizontal_m_s > 8 && (dot(nose, up) < .02 || dot(nose, up) > .2)) return 'seaPitch'
  return 'sea'
}

export function flightMonitor(policy = standardAlerts,clock=()=>performance.now()) {
  let active: Warnings = []
  const lamps=panelLamps()
  const mutedUntil=new Map<string|number,number>()
  let indication:Warnings=[],lastPanel:Warnings=[],nextExpiry=Infinity
  const muted=(w:Warning,now:number)=>(mutedUntil.get(identity(w))??-Infinity)>now
  function refresh(list:Warnings,now:number){
    let changed=false
    for(const w of list)if(w.acknowledged!==muted(w,now)){changed=true;break}
    return changed?list.map(w=>({...w,acknowledged:muted(w,now)})):list
  }
  function panel(){
    const now=clock()
    const rows=lamps.read(active,now)
    if(rows!==lastPanel||now>=nextExpiry){
      for(const [id,until] of mutedUntil)if(until<=now)mutedUntil.delete(id)
      nextExpiry=Math.min(...mutedUntil.values())
      lastPanel=rows
      // Mutes can expire with no sensor update, including on pause.
      // Keep the latch in sensor order across acknowledgement changes.
      const visible=refresh(rows,now)
      indication=visible.length<2?visible:[...visible].sort((a,b)=>priority(a)-priority(b))
    }
    return indication
  }
  let last: { time: number, ground: number, rise: number } | undefined
  function sample(t: Tick): Warnings {
    const air = airAt(t)
    const next: Warning[] = []
    const limit = (code: WarningCode, pair: readonly [number, number]) =>
      pair[Number(active.some(w => w.code === code))]
    const fit = equipment(t.setup.vehicle)
    const add = (code: WarningCode, urgent = false, quiet = false,confirmMs?:number) => {
      const acknowledged = !!active.find(w => w.code === code)?.acknowledged
      next.push({ code, title: messages[code], urgent, acknowledged, quiet,confirmMs })
    }
    const ratio = fuelFraction(t)
    const h = clearance(t), env = air?.environment
    const gear = t.systems?.gear ?? 1
    const runway = runwayFlight(t,h)
    const sea = env?.water && !env.obstruction && t.setup.vehicle==='kestrel'
    let advice: WarningCode | undefined
    if (air && !air.landed && !air.crashed && !air.failed) {
      const ground = air.ground_m ?? 0, time = t.craft.state.time_s
      const dt = time - (last?.time ?? time)
      // Radar altitude closes on rising slopes even in level flight.
      // Exclude suspension travel. Water already reports its heave rate.
      let rise = dt === 0 ? last?.rise ?? 0 : 0
      if (last && dt > 0 && dt < 1)
        rise = last.rise + (1 - Math.exp(-dt / .22)) * (clamp((ground - last.ground) / dt, -250, 250) - last.rise)
      last = { time, ground, rise }
      const closing = Math.max(0, (env?.water ? env.wave_speed_m_s : rise) - air.vertical_m_s)
      const speed = Math.hypot(air.horizontal_m_s, closing)
      const cannotLand = speed > fit.contact.maxSpeedMps || !!env?.obstruction || (air.tilt_deg ?? 0) > fit.contact.maxTiltDeg
      const timeToGo = h / Math.max(.01, closing)
      const lateGear = fit.gear && gear < 1 &&
        (!t.systems?.switches.down || timeToGo < (1 - gear) * fit.gear.travelS + .4)
      const mass = massWithoutFuel(t.setup, t.hardware, air) + t.craft.state.fuel_kg
      const rated = fit.airControl ? fit.engines.liftN : fit.engines.mainN
      const installed = fit.airControl ? liftReserve(t.hardware) : t.hardware?.thrust_fraction ?? 1
      const powered = t.craft.state.fuel_kg > 0 ? installed : 0
      const braking = Math.max(1, rated * powered / mass - 9.81)
      const stop = closing * (.8 + closing / (2 * braking))
      const urgent = (cannotLand || lateGear) && (
        closing > .3 && (timeToGo < limit('terrain', policy.terrainS) || h < stop) ||
        h < 1.5 && (speed > fit.contact.maxSpeedMps || closing > .1))
      const afloat = sea && !!air.ditching && !air.ditching.capsized
      const rising = sea && air.vertical_m_s > 1 && closing === 0
      if (sea && !afloat && !rising && h < policy.gearM[Number(active.some(w => family(w.code)==='sea'))])
        advice = waterApproach(t, air, closing)
      if (urgent && !runway && !afloat && !rising && advice !== 'sea') {
        // A single elevated sample can produce a brief false approach.
        // Skip confirmation when impact is close or braking is marginal.
        add('terrain',true,false,timeToGo<1.25||h<Math.max(3,stop*1.2)?0:90)
      }
    } else last = undefined

    if (ratio <= 0) add('dry', true)
    else if (ratio <= limit('critical', policy.critical)) add('critical', true)
    const damage = t.setup.vehicle==='kestrel' && damageWarning(t.hardware)
    if (damage) {
      const acknowledged = active.some(w=>w.code==='damage' && w.lossMask===damage.lossMask && w.acknowledged)
      next.push({code:'damage',...damage,acknowledged,quiet:false})
    }
    if (t.pose.rcs_kg <= 0) add('trim')
    if (advice) add(advice, false, advice === 'sea'||advice==='shoal'&&air!.vertical_m_s>=-3)
    if (air && !sea && h < limit('gear', policy.gearM) && fit.gear && gear < 1 && !t.systems?.switches.down)
      add('gear')
    if (air && t.systems?.limited) add('lift')
    if (ratio > 0 && !next.some(w => w.code === 'critical') && ratio <= limit('reserve', policy.fuel))
      add('reserve')
    if (t.pose.rcs_kg > 0 && t.pose.rcs_kg <= limit('jets', policy.trimKg)) add('jets')
    if (air && !runway && !sea && h < limit('low', policy.lowM) && !next.some(w => w.code === 'terrain' || w.code === 'gear')) {
      // Keep the indication on a deliberate approach, without sounding
      // an altitude chime throughout a stable flare.
      add('low', false, gear === 1 && air.vertical_m_s >= -3 && air.horizontal_m_s < fit.contact.maxSpeedMps)
    }
    const same = next.length === active.length && next.every((v, i) =>
      v.code === active[i].code && v.quiet === active[i].quiet && v.title === active[i].title &&
      v.confirmMs===active[i].confirmMs && v.lossMask===active[i].lossMask)
    if (!same) active = next
    const now=clock()
    active=refresh(active,now)
    lamps.read(active,now)
    return active
  }
  return {
    sample,
    panel,
    current: () => active,
    silence(list:Warnings=active) {
      const now=clock()
      const acknowledge=list.some(w=>!muted(w,now))
      for(const w of list){
        const id=identity(w)
        // A later caution on the same panel has its own minute.
        if(!acknowledge)mutedUntil.delete(id)
        else if(!muted(w,now))mutedUntil.set(id,now+silenceMs)
      }
      nextExpiry=now
      active=refresh(active,now)
      return active
    },
    reset() {
      last=undefined;active=[];lamps.reset();mutedUntil.clear()
      indication=[];lastPanel=[];nextExpiry=Infinity
    },
  }
}
