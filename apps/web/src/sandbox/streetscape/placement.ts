import { seatPitch, hipHeight } from '../districts/furniture'
import type { Fronts, Outlet } from '../districts'
import type { Lot } from '../districts/survey'
import type { District } from '../simulation/sites'
import type { V } from '../vessel/geometry'

// These seats, counters and hatches are physical parts of the surveyed
// frontage. Keep the last two metres of the boarding lane clear.
export const seat = [-4.663, hipHeight, 1.016] as const
export const ticket = [4.5195, 1.8395, -0.796] as const
export const platformHeight = 0.171

export type Spot = {
  position: V
  turn: number
  phase: number
}

export function mount(lot: Lot, x = 0, y = 0, z = 0, turn = 0): Spot {
  const s = Math.sin(lot.turn),
    c = Math.cos(lot.turn)
  return {
    position: [lot.block[0] + c * x + s * z, lot.base + y, lot.block[1] - s * x + c * z],
    turn: lot.turn + turn,
    phase: lot.tint,
  }
}

const approach = (d: District) => {
  const [x, z] = d.stop ?? d.hub ?? [d.x, d.z]
  const distance = (l: Lot) => (l.block[0] - x) ** 2 + (l.block[1] - z) ** 2
  return (a: Lot, b: Lot) =>
    distance(a) - distance(b) || a.block[0] - b.block[0] || a.block[1] - b.block[1]
}

// A campaign occupies one terminal in a populous quarter. Small crew
// lodges get their normal wayfinding and benches without any advertising.
// Only the busiest ticket machines on this chart get a projection head.
export function venues(plan: District[], fronts: Fronts) {
  const campaign: Spot[] = [],
    waiting: Spot[] = [],
    seated: Spot[] = []
  const freight: Spot[] = [],
    lobby: Spot[] = []
  let centre: { spot: Spot; site: District; traffic: number } | undefined
  const groups = plan.map(() => ({ platform: [] as Lot[], service: [] as Lot[], lobby: [] as Lot[] }))
  for (const type of ['platform', 'service', 'lobby'] as const)
    for (const lot of fronts[type]) groups[lot.tile][type].push(lot)
  for (let i = 0; i < plan.length; ++i) {
    const d = plan[i]
    if (d.outpost || !d.openGround) continue
    const group = groups[i],
      sort = approach(d)
    if (d.kind === 'habitat') {
      const stops = group.platform.sort(sort)
      if (!stops.length) continue
      const terminal = mount(stops[0])
      const commercial = d.hub && (d.pad ?? 0) >= 24 && stops.length >= 4 && d.blocks.length >= 6
      // Street activity centres on the nearest stop and nearby dwellings.
      // Preserve unoccupied floor, spare kiosks and accessible end seats.
      if (commercial) {
        campaign.push(terminal)
        waiting.push(terminal)
        const traffic = d.blocks.reduce(
          (sum, [, , u, v, h], j) => sum + ((d.uses?.[j] ?? d.kind) === 'habitat' ? u * v * h : 0),
          0,
        )
        if (
          !centre ||
          traffic > centre.traffic ||
          (traffic === centre.traffic && d.seed < centre.site.seed)
        )
          centre = { spot: terminal, site: d, traffic }
      }
      seated.push(terminal)
      if (stops.length >= 5) waiting.push(mount(stops[1]))
      if (stops.length >= 7) seated.push(mount(stops[2]))
      const residence = group.lobby.sort(sort)[0]
      if (residence) lobby.push(mount(residence))
    } else if (d.kind === 'cargo' || d.kind === 'yards') {
      // The forecourt only has a driver when a tender is actually present.
      const dispatch = group.service.filter((l) => l.parked).sort(sort)[0]
      if (dispatch) freight.push(mount(dispatch))
    }
  }
  return { campaign, centre, waiting, seated, freight, lobby }
}

// Large circulation fans visibly discharge. Ordinary heat exchangers
// release vapour in sparse groups. Preserve actual centres and discharge
// radii so an LOD transition never moves an emitter to a different roof.
export function exhausts(outlets: readonly Outlet[]) {
  return outlets.filter((o) => o.kind === 'power' || o.seed % 19 === 0)
}

export type Attendant = Spot & { role: number; x: number; z: number }

// The seated passenger occupies a whole chair, the standing passenger
// waits to one side of the fare machines and the porter faces the latch.
export function rosterFor(schedule: ReturnType<typeof venues>) {
  const actors: Attendant[] = []
  const readers = schedule.seated.map((stop): Attendant => ({
    ...stop,
    role: 1,
    x: seat[0] + seatPitch * (stop.phase > 0.67 ? 1 : -1),
    z: seat[2] - 0.062,
  }))
  const queue = schedule.waiting.map((stop): Attendant => ({
    ...stop,
    role: 2,
    x: 4.924,
    z: -1.93,
  }))
  const porter = schedule.freight.map((stop): Attendant => ({
    ...stop,
    role: 3,
    x: 2.657,
    z: -1.961,
  }))
  const mail = schedule.lobby.map((stop): Attendant => ({
    ...stop,
    role: 4,
    x: 4.289,
    z: 0.031,
  }))
  queue.push(...mail)
  actors.push(...readers, ...queue, ...porter)
  return { readers, queue, porter, actors }
}
