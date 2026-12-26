import { type receiving, rise, stands } from '../berths/operations'
import type { PortTheme } from '../berths/reserve'
import type { Works } from '../port/kit'
import type { Motion, Pose, Yard } from '../port/fabrication'
import { technician } from '../port/crew'
import { canopy } from './cab'
import { tender, axle } from './tender'
import { can, pallet } from './freight'
import { flood } from './flood'
import { skid } from './skid'
import { servicePlan, type Part } from './plan'
import type { Imprint } from '../port/contact'
import { both, livery, type Paint } from './shop'

type Builder = (works: Works, paint: Paint, fine: boolean) => void

// Per-tyre contact and underbody occlusion use one static batch per
// supporting surface. Keep the cast shadow separate so it can follow
// the sun without lifting the boots off the deck in deep shade.
function contacts(
  marks: Imprint[],
  part: Part,
  x: number,
  h: number,
  z: number,
  yaw: number,
  u: number,
  v: number,
) {
  const c = Math.cos(yaw * Math.PI * 0.5),
    s = Math.sin(yaw * Math.PI * 0.5)
  const stamp = (a: number, b: number, w: number, d: number, depth: number) => {
    marks.push([x + c * a + s * b, h, z - s * a + c * b, yaw, w, d, depth])
  }
  if (part === 'marshal' || part === 'operator') {
    for (const t of both)
      stamp((part === 'marshal' ? 0.202 : 0.136) * t, 0.102 * t + 0.009, 0.186, 0.283, 0.73)
    stamp(0, 0, 0.59, 0.45, 0.49)
    return
  }
  stamp(0, 0, 1.36 * u, 1.36 * v, 0.644)
  if (part === 'pallet') for (const a of [-1.581, 0, 1.581]) stamp(a, 0, 0.254, 1.311, 0.773)
  for (const t of both) {
    if (part === 'tender') for (const a of axle) stamp(a, t * 1.048, 0.481, 0.381, 0.873)
    for (const q of both) {
      if (part === 'can') stamp(1.129 * t, 0.941 * q, 0.311, 0.221, 0.841)
      if (part === 'skid') stamp(1.798 * t, 0.667 * q - 0.064, 0.259, 0.259, 0.811)
      if (part === 'flood') stamp(0.677 * t, 0.526 * q, 0.236, 0.236, 0.811)
    }
  }
}

export function groundServices(
  yard: Yard,
  theme: PortTheme,
  _seed: number,
  state: ReturnType<typeof receiving>,
) {
  const paint = livery(theme)
  const terminal = theme === 'alpine' ? 'range' : theme === 'ice' ? 'frost' : 'copper'
  const crew =
    (task: number): Builder =>
    (works, _, fine) => {
      technician(works, terminal, task, fine)
      // The approach model uses the boot chassis without the tread lugs.
      if (!fine) for (let i = 1; i < works.g.pos.length; i += 3) works.g.pos[i] -= 0.0085
    }
  const builds: Record<Part, [Builder, number]> = {
    tender: [tender, 53],
    skid: [skid, 37],
    can: [can, 42],
    pallet: [pallet, 28],
    operator: [crew(1), 27],
    marshal: [crew(0), 27],
    flood: [flood, 32],
  }
  const bays = new Map(
    stands(theme)
      .filter((b) => b.type === 'bay')
      .map((b) => {
        const marks: Imprint[] = []
        const height = () => (b.capital?.hoist ?? rise) * state.at(b.ordinal - 1).lift
        yard.liftedImprints.push({ marks, height })
        return [b.id, { marks, height }]
      }),
  )
  const fixed = new Map<Part, Pose[]>(),
    motion = new Map<Part, Motion[]>()
  for (const [x, z, u, v, h, , id, part, yaw] of servicePlan(theme)) {
    const pose: Pose = [x, h, z, yaw]
    const bay = bays.get(id)
    contacts(bay?.marks ?? yard.imprints, part, x, h, z, yaw, u, v)
    if (bay) {
      const tracks = motion.get(part) ?? []
      tracks.push(() => {
        pose[1] = h + bay.height()
        return pose
      })
      motion.set(part, tracks)
    } else {
      const poses = fixed.get(part) ?? []
      poses.push(pose)
      fixed.set(part, poses)
    }
  }
  // Keep static fittings in the lighting grid. Each moving batch uses
  // the same immutable survey offsets at every replay time, including
  // its transparent cab windows and lamp attachments.
  for (const [part, poses] of fixed) {
    const [build, range] = builds[part]
    const key = 'Flight service • ' + part
    yard.order(key, (w) => build(w, paint, false), ...poses)
    yard.detail(key, (w) => build(w, paint, true), range)
    if (part === 'tender') yard.order(key + ' • glass', (w) => canopy(w, paint), ...poses)
  }
  for (const [part, tracks] of motion) {
    const [build, range] = builds[part]
    const key = 'Flight service • lift • ' + part
    yard.motion(key, (w) => build(w, paint, false), ...tracks)
    yard.detail(key, (w) => build(w, paint, true), range)
    if (part === 'tender') yard.motion(key + ' • glass', (w) => canopy(w, paint), ...tracks)
  }
}
