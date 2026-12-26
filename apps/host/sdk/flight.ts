/** Optional orbital feature. Nothing in Channel knows these types or these names. */
import { create, fromBinary, toBinary } from '@bufbuild/protobuf'
import {
  OwnShipSchema,
  MeasurementSchema,
  ServiceLinkSchema,
  EngineeringSchema,
  ShipDamageSchema,
  WreckSchema,
  WreckHullSchema,
  DebrisSchema,
  ActionSchema,
  ManualSchema,
  ScheduleSchema,
  type Action,
  type OwnShip,
  type Measurement,
  type ServiceLink,
  type Engineering,
  type ShipDamage,
  type Wreck,
  type WreckHull,
  type Debris,
} from './generated/operations_pb.js'
import { CommandSchema, SampleSchema, type Command, type Window } from './generated/session_pb.js'
import type { Cut } from './observation.js'
import type { Vec3 } from './generated/flight.v1_pb.js'

export type Axis = [number, number, number]
export interface Burn {
  id: string
  startUs: bigint
  durationUs: bigint
  axis: Axis
  throttlePpm: number
  reserveMg: bigint
}
export interface Plan {
  id: string
  legs: Burn[]
}
export type Projection = {
  ship: OwnShip
  sensors: Map<bigint, Measurement>
  service: Map<bigint, ServiceLink>
  systems?: Engineering
  window?: Window
  /** Lasting damage of the own ship. */
  damage?: ShipDamage
  /** Damage of the others, by the handle of their contact. */
  damages: Map<bigint, ShipDamage>
  /** Solid pieces of broken ships. Draw one only once its hull is there too. */
  wrecks: Map<bigint, Wreck>
  hulls: Map<bigint, WreckHull>
  /** What just fell apart, by seed. Each stays for about a second. */
  debris: Map<bigint, Debris>
}
export function project(cut: Cut): Projection {
  const sensors = new Map<bigint, Measurement>()
  const service = new Map<bigint, ServiceLink>()
  const damages = new Map<bigint, ShipDamage>()
  const wrecks = new Map<bigint, Wreck>()
  const hulls = new Map<bigint, WreckHull>()
  const debris = new Map<bigint, Debris>()
  let ship: OwnShip | undefined, systems: Engineering | undefined, damage: ShipDamage | undefined
  for (const { key, value } of cut.frame.changed) {
    if (!value) continue
    if (key === 'systems' && value.feature === 'engineering.v1')
      systems = fromBinary(EngineeringSchema, value.data)
    const handle = () => BigInt(key.slice(key.indexOf('.') + 1))
    if (value.feature === 'damage.v1') {
      const worn = fromBinary(ShipDamageSchema, value.data)
      if (key === 'damage') damage = worn
      else if (key.startsWith('damage.')) damages.set(handle(), worn)
    }
    if (value.feature === 'wreck.v1') {
      if (key.startsWith('wreck.')) wrecks.set(handle(), fromBinary(WreckSchema, value.data))
      if (key.startsWith('hull.')) hulls.set(handle(), fromBinary(WreckHullSchema, value.data))
    }
    if (value.feature === 'debris.v1' && key.startsWith('debris.'))
      debris.set(handle(), fromBinary(DebrisSchema, value.data))
    if (value.feature !== 'flight.v1') continue
    if (key === 'ship') ship = fromBinary(OwnShipSchema, value.data)
    if (key.startsWith('contact.')) {
      const signal = fromBinary(MeasurementSchema, value.data)
      sensors.set(signal.handle, signal)
    }
    if (key.startsWith('service.')) {
      const peer = fromBinary(ServiceLinkSchema, value.data)
      service.set(peer.subject, peer)
    }
  }
  if (!ship || ship.observedUs !== cut.frame.atUs) throw Error('owned vehicle unavailable')
  const window = cut.frame.windows.find((w) => w.slot?.entity === ship?.subject && w.slot?.channel === 1)
  return { ship, systems, sensors, service, window, damage, damages, wrecks, hulls, debris }
}
function base(ship: OwnShip | ServiceLink, atUs: bigint, id: string, lease: string, op: Command['op']) {
  return create(CommandSchema, {
    id,
    slot: { entity: ship.subject, channel: 1 },
    ownerEpoch: ship.ownerEpoch,
    config: ship.config,
    lease,
    expiresUs: atUs + 10_000_000n,
    op,
  })
}
export function claim(cut: Cut, id: string) {
  return base(project(cut).ship, cut.frame.atUs, id, '', { case: 'claim', value: true })
}
export function release(cut: Cut, id: string) {
  const { ship, window } = project(cut)
  if (!window) throw Error('no flight lease')
  return base(ship, cut.frame.atUs, id, window.lease, { case: 'release', value: true })
}
export function command(cut: Cut, id: string, operation: Action['operation'], target?: bigint) {
  const { ship, service, window } = project(cut)
  const peer = target === undefined ? undefined : service.get(target)
  if (target !== undefined && !peer) throw Error('no delegated link')
  if (!peer && !window) throw Error('no flight lease')
  const invoke = create(ActionSchema, { operation })
  const value = {
    feature: 'flight.v1',
    data: toBinary(ActionSchema, invoke),
    $typeName: 'gravity.session.v1.Payload' as const,
  }
  return base(peer ?? ship, cut.frame.atUs, id, peer ? '' : window!.lease, { case: 'invoke', value })
}
function vector([x, y, z]: Axis) {
  return { x, y, z }
}
function tuple(v?: Vec3): Axis {
  if (v?.x === undefined || v.y === undefined || v.z === undefined)
    throw Error('missing inertial component')
  return [v.x, v.y, v.z]
}
export function schedule(cut: Cut, id: string, plan: Plan) {
  const { ship } = project(cut)
  const value = create(ScheduleSchema, {
    plan: plan.id,
    burns: plan.legs.map((b) => ({
      burnId: b.id,
      startUs: b.startUs,
      durationUs: b.durationUs,
      engineGroupId: ship.engine,
      frameId: ship.frame,
      thrustAxis: vector(b.axis),
      throttlePpm: b.throttlePpm,
      reserveMg: b.reserveMg,
    })),
  })
  return command(cut, id, { case: 'arm', value })
}
/** One fresh, explicit input. Do not replay a previous nonzero sample on rejoin. */
export function manual(cut: Cut, sequence: bigint, throttlePpm: number, axis?: Axis) {
  const { window: w } = project(cut)
  if (!w || w.untilUs <= cut.frame.atUs || sequence <= w.appliedSeq)
    throw Error('fresh control window required')
  if (throttlePpm && (!axis || !w.armed)) throw Error('arm with neutral input first')
  const msg = create(ManualSchema, { throttlePpm, inertialAxis: throttlePpm ? vector(axis!) : undefined })
  return create(SampleSchema, {
    slot: w.slot,
    lease: w.lease,
    window: w.window,
    inputSeq: sequence,
    value: { feature: 'flight.v1', data: toBinary(ManualSchema, msg) },
  })
}
function draft(plan: Plan) {
  return {
    id: plan.id,
    legs: plan.legs.map((b) => {
      if (b.reserveMg < 0n || b.reserveMg > 1_000_000_000_000_000n) throw Error('reserve out of range')
      return {
        id: b.id,
        start_us: String(b.startUs),
        duration_us: String(b.durationUs),
        reserve_mg: Number(b.reserveMg),
        power: { axis: b.axis, throttle_ppm: b.throttlePpm },
      }
    }),
  }
}
export type Stage = {
  atUs: bigint
  edit?:
    | { op: 'schedule'; plan: Plan }
    | { op: 'cancel'; plan: string }
    | { op: 'feed'; enabled: boolean }
    | { op: 'neutral' }
    | { op: 'manual'; value: { axis: Axis; throttle_ppm: number }; until_us: string }
}
export type Budget = {
  work?: number
  stages?: number
  horizon_us?: number
  cache_bytes?: number
  output_bytes?: number
}
/** What a target may do that its signal does not show. These are your own
 * assumptions. Without them a forecast reports its extrapolation as unknown. */
export type Unseen = {
  /** Largest error in the measured velocity. */
  velocity_m_s: number
  /** Largest acceleration from anything except the primary's gravity. */
  acceleration_m_s2: number
}
export function forecast(
  cut: Cut,
  job: bigint,
  stages: Stage[],
  target?: bigint,
  limits: Budget = {},
  unseen?: Unseen,
) {
  const { ship: s, sensors } = project(cut)
  const t = target === undefined ? undefined : sensors.get(target)
  if (target !== undefined && !t) throw Error('unknown observation handle')
  if (unseen && !t) throw Error('target limits need an observation handle')
  return {
    cut: s.predictionV1,
    request: {
      job: String(job),
      source: {
        scope: scope(cut),
        subject: String(s.subject),
        generation: String(cut.welcome.generation),
        owner_epoch: String(s.ownerEpoch),
        config: String(s.config),
        revision: String(s.trajectoryRevision),
        rules: cut.welcome.rules,
        content: cut.welcome.content,
        at_us: String(s.observedUs),
        valid_until_us: String(s.validUntilUs),
      },
      deadline_us: s.manualDeadlineUs?.toString(),
      limits,
      target: t
        ? {
            handle: String(t.handle),
            frame: t.frame,
            observed_us: String(t.observedUs),
            valid_until_us: String(t.validUntilUs),
            position_m: tuple(t.positionM),
            velocity_m_s: tuple(t.velocityMS),
            uncertainty_m: t.uncertaintyM,
            unseen,
          }
        : undefined,
      stages: stages.map((s) => ({
        at_us: String(s.atUs),
        edit: s.edit?.op === 'schedule' ? { op: 'schedule' as const, plan: draft(s.edit.plan) } : s.edit,
      })),
    },
  }
}
/** Another region has its own time, so a forecast from before the move is out of date. */
const scope = ({ session, moves }: Cut) => (moves ? `${session}.${moves}` : session)
export type Forecast = ReturnType<typeof forecast>
export type Origin = Forecast['request']['source']
export function current(source: Origin, cut: Cut) {
  const { ship: s } = project(cut)
  return (
    source.scope === scope(cut) &&
    source.generation === String(cut.welcome.generation) &&
    source.subject === String(s.subject) &&
    source.owner_epoch === String(s.ownerEpoch) &&
    source.config === String(s.config) &&
    source.revision === String(s.trajectoryRevision) &&
    source.rules === cut.welcome.rules &&
    source.content === cut.welcome.content &&
    BigInt(source.at_us) <= cut.frame.atUs &&
    BigInt(source.valid_until_us) >= cut.frame.atUs
  )
}
