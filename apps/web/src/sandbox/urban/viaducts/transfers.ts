import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import type { Prototype, Streets } from '../batches'
import { divide, fitSpan } from './gussets'
import { halfDepth, cap, foot, stage, hoist, landing } from './lifts'
import { section, gallery, crossing, web } from './sections'
import { cliffTies } from './cliff'

type Arm = { first: Float32Array; second?: Float32Array }
type Lift = {
  x: number
  z: number
  c: number
  s: number
  y: number
  top: number
  lower: Arm
  upper: Arm
  long: boolean
  wall?: { x: number; z: number; c: number; s: number }
}

const width = 4.55

// Both galleries leave the terrace horizontally, meeting the front of
// the landing vestibule. There is no ramp through the elevator shaft.
export function liftPlan(row: readonly number[], i: number, axes: Float32Array): Lift {
  const low = row[1] < row[4] ? 0 : 3,
    high = 3 - low
  const run = Math.hypot(row[0] - row[3], row[2] - row[5])
  const s = (row[high] - row[low]) / run,
    c = (row[high + 2] - row[low + 2]) / run
  // Steep cliff lifts leave the lower street within its earthwork.
  // Match the approach lengths used by province/junctions.rs.
  const cliff = row[high + 1] - row[low + 1] > 280
  const reach = cliff ? Math.min(10, run * 0.5) : run * 0.5
  const x = row[low] + s * reach,
    z = row[low + 2] + c * reach
  const k = i * 4 + (high ? 2 : 0)
  const surveyed = axes[k] || axes[k + 1]
  const arm = (index: number, sign: number) => {
    const y = row[index + 1]
    const q = [row[index], y, row[index + 2], x + sign * s * halfDepth, y, z + sign * c * halfDepth, width, 1]
    const start = i * 4 + (index ? 2 : 0)
    const axis = Float32Array.of(axes[start], axes[start + 1], s * sign, c * sign)
    const first = new Float32Array(16)
    return { first, second: fitSpan(q, 0, axis, first) }
  }
  return {
    x,
    z,
    c,
    s,
    y: row[low + 1],
    top: row[high + 1],
    lower: arm(low, -1),
    upper: arm(high, 1),
    wall: cliff
      ? { x: row[high], z: row[high + 2], c: surveyed ? axes[k + 1] : -c, s: surveyed ? axes[k] : -s }
      : undefined,
    long: run > 46,
  }
}

// Far shells keep both gallery openings level and the same clear width.
function distant(g: Works, s: ReturnType<typeof section>) {
  const w = s.w,
    h = s.crown
  for (const side of [-1, 1]) {
    const x = w * side
    g.g.face(
      [
        [x, 0, -50],
        [x, 0, 50],
        [x, h, 50],
        [x, h, -50],
      ],
      s.pane,
      [side, 0, 0],
    )
  }
  g.g.face(
    [
      [-w, h, -50],
      [w, h, -50],
      [w, h, 50],
      [-w, h, 50],
    ],
    s.skin,
    [0, 1, 0],
  )
  g.g.face(
    [
      [-w, 0, -50],
      [w, 0, -50],
      [w, 0, 50],
      [-w, 0, 50],
    ],
    web,
    [0, -1, 0],
  )
}
type ArmKit = { solid: Prototype; a: Prototype; b: Prototype }
type Kit = { ground: Prototype; machine: Prototype; shaft: Prototype; arms: ArmKit }
export function transferKit(streets: Streets, theme: PortTheme) {
  const spec = section(width, 1, theme)
  return function kit(lod: number, long: boolean) {
    const key = 'public lift ' + lod
    const part = (name: string, make: (g: Works) => void) => streets.part(key + ' ' + name, make)
    const deck = (g: Works) => {
      if (!lod) distant(g, spec)
      else if (long) crossing(g, spec, lod === 2)
      else gallery(g, spec, lod === 2)
    }
    const name = long && lod ? 'span' : 'threshold'
    return {
      ground: part('pit', (g) => g.heatedFloor(() => landing(g, spec, false, lod))),
      machine: part('plant', (g) => g.heatedFloor(() => landing(g, spec, true, lod))),
      shaft: part('travel', (g) => hoist(g, spec, lod)),
      arms: {
        solid: part(name, (g) => g.heatedFloor(() => deck(g))),
        a: part(name + ' left', (g) =>
          g.heatedFloor(() => {
            deck(g)
            divide(g, width, false)
          }),
        ),
        b: part(name + ' right', (g) =>
          g.heatedFloor(() => {
            deck(g)
            divide(g, width, true)
          }),
        ),
      },
    }
  }
}

export function transfers(streets: Streets, theme: PortTheme) {
  const kits: Kit[] = []
  const ties = cliffTies(streets, theme)
  const kit = transferKit(streets, theme)
  const base = kit(0, false)
  function issue(bank: Lift, distance: number, depth: number, fallback: Kit): Kit {
    const index = depth * 2 + Number(bank.long)
    const set = (kits[index] ??= kit(depth, bank.long))
    let ready = true
    for (const p of [set.ground, set.machine, set.shaft]) if (!streets.request(p, distance)) ready = false
    if (bank.lower.second || bank.upper.second) {
      if (!streets.request(set.arms.a, distance)) ready = false
      if (!streets.request(set.arms.b, distance)) ready = false
    }
    if ((!bank.lower.second || !bank.upper.second) && !streets.request(set.arms.solid, distance)) ready = false
    return ready ? set : fallback
  }
  function add(arm: Arm, profile: ArmKit) {
    if (!arm.second) streets.add(profile.solid, arm.first)
    else {
      streets.add(profile.a, arm.first)
      streets.add(profile.b, arm.second)
    }
  }
  return (bank: Lift, d2: number, eyeY = (bank.y + bank.top) / 2) => {
    const { x, y, z, c, s, top } = bank
    // A bank can be 480 m tall. Survey each landing against the observer
    // and only commission the nearest few stages of cables and sockets.
    const radial = Math.max(0, d2 - (eyeY - (y + top) * 0.5) ** 2)
    const range = radial + Math.max(0, y - eyeY, eyeY - top) ** 2
    const set = range > 720 ** 2 ? base : issue(bank, Math.sqrt(range), 1, base)
    const fine = range < 117 ** 2 && set !== base ? issue(bank, Math.sqrt(range), 2, set) : set
    const lower = radial + (eyeY - y) ** 2 < 117 ** 2 ? fine : set
    const upper = radial + (eyeY - top) ** 2 < 117 ** 2 ? fine : set
    add(bank.lower, lower.arms)
    add(bank.upper, upper.arms)
    if (bank.wall) ties(bank, bank.wall, Math.sqrt(range))
    streets.stand(lower.ground, x, y, z, -c, -s)
    streets.stand(upper.machine, x, top, z, c, s)
    const height = top + foot - y - cap
    const count = set === base ? 1 : Math.max(1, Math.round(height / stage))
    for (let j = 0; j < count; j++) {
      const at = y + cap + (j * height) / count
      const near = radial < 48 ** 2 && Math.abs(at + height / (2 * count) - eyeY) < 21
      streets.stand(near ? fine.shaft : set.shaft, x, at, z, c, s, 1, height / (stage * count), 1)
    }
  }
}
