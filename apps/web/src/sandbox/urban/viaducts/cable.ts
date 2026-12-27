import { worksMesh } from '../../port/upload'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { PortTheme } from '../../berths/reserve'
import type { Eye, Facilities } from '../../metropolis/intercity'
import { Works } from '../../port/kit'
import { place, type Streets } from '../batches'
import type { Capital } from '../chart'
import { section } from './sections'
import { transferKit } from './transfers'
import { fitSpan } from './gussets'
import { halfDepth, cap, stage } from './lifts'
import { line, type Line, approach, head, pile, halfWidth, centre, lane } from './cableway'
import { rock, station, strand } from './cableKit'
import { carbody, saloonGlass, leaf, leafGlass, closed, travel } from './saloon'
import { windscreens } from './railshop'

function terminal(q: Line, axes: Float32Array, index: number, reverse: boolean) {
  const x = reverse ? q.bx : q.x,
    y = reverse ? q.by : q.y,
    z = reverse ? q.bz : q.z
  const s = reverse ? -q.s : q.s,
    c = reverse ? -q.c : q.c
  const i = index * 4 + (reverse ? 2 : 0)
  const jaws = Float32Array.of(axes[i], axes[i + 1], -s, -c)
  const first = new Float32Array(16)
  const second = fitSpan([x, y, z, x + approach * s, y, z + approach * c, halfWidth, 1], 0, jaws, first)
  return { x, y, z, c, s, first, second }
}

// Two counterweighted cars on one reversible haul. The velocity ramps
// blend into and out of cruise with zero acceleration at both joins.
export function timetable(q: Line) {
  const seed = Math.abs(Math.imul(Math.round(q.x * 10), 73939) ^ Math.imul(Math.round(q.z * 10), 41389))
  const run = q.run - 2 * centre
  const velocity =
    Math.min(14 + (seed % 19) * 0.25, Math.sqrt(run * 0.78)) / Math.sqrt(1 + (q.rise / q.length) ** 2)
  const ramp = velocity / 0.78
  const stop = 10 + (seed % 8)
  const trip = run / velocity + ramp,
    half = trip + stop
  const phase = half * 2 * ((seed % 7877) / 7877)
  const start = (t: number) => velocity * 0.5 * (t - (Math.sin((t * Math.PI) / ramp) * ramp) / Math.PI)
  const cycle = (seconds: number) => (((seconds + phase) % (2 * half)) + 2 * half) % (2 * half)
  const position = (seconds: number) => {
    const at = cycle(seconds)
    const t = Math.max(0, (at >= half ? at - half : at) - stop)
    const travel = t < ramp ? start(t) : trip - t < ramp ? run - start(trip - t) : velocity * (t - ramp * 0.5)
    return centre + (at >= half ? run - travel : travel)
  }
  // Interlocked: wait for a complete stop, slide for 1.65 s and
  // prove both leaves closed for 1 s before traction can resume.
  function open(seconds: number) {
    const t = cycle(seconds) % half
    const u = Math.max(0, Math.min(1, (Math.min(t, stop - t) - 1) / 1.65))
    return u * u * u * (10 + u * (6 * u - 15))
  }
  return Object.assign(position, { open })
}

function* vehicles(
  root: TransformNode,
  garage: TransformNode,
  kit: Facilities,
  build: (g: Works) => void,
  name: string,
  size: number,
) {
  const g = new Works()
  build(g)
  const mesh = yield* worksMesh(g, kit.material, garage, 'Urban • cable car ' + name)
  mesh.metadata = { gravityMobile: true, skipRadiance: true, city: true }
  mesh.alwaysSelectAsActiveMesh = true
  mesh.doNotSyncBoundingInfo = true
  mesh.isVisible = false
  mesh.parent = root
  const matrix = new Float32Array(size * 16)
  mesh.thinInstanceSetBuffer('matrix', matrix, 16, false)
  let count = 0
  return {
    carry(x: number, y: number, z: number, c: number, s: number) {
      place(matrix, 16 * count++, x, y, z, c, s)
    },
    commit() {
      mesh.thinInstanceCount = count
      mesh.isVisible = count > 0
      if (count) mesh.thinInstanceBufferUpdated('matrix')
      count = 0
    },
    dispose() {
      mesh.dispose(false, false)
    },
  }
}

/** Long valley crossings use individual swept bounds. Culling a 1.6 km
 * railway from its midpoint alone would hide both stations on approach. */
export function* cableways(
  root: TransformNode,
  city: Capital,
  axes: Float32Array,
  theme: PortTheme,
  hardware: Facilities,
  streets: Streets,
) {
  const spec = section(halfWidth, 1, theme)
  type Terminal = ReturnType<typeof terminal>
  type Route = { q: Line; a: Terminal; b: Terminal; clock: ReturnType<typeof timetable>; radius: number }
  const lines: Route[] = [],
    active: Route[] = []
  for (let i = 0; i < city.walks.length; i++) {
    const row = city.walks[i]
    if (row[7] !== 4) continue
    const q = line(row)
    const radius = Math.hypot(q.run * 0.5 + 6, Math.abs(q.rise) * 0.5 + 215)
    lines.push({
      q,
      a: terminal(q, axes, i, false),
      b: terminal(q, axes, i, true),
      clock: timetable(q),
      radius,
    })
  }
  if (!lines.length) return { draw() {}, update() {}, dispose() {} }
  const lift = transferKit(streets, theme)
  function make(lod: number) {
    const key = 'valley ' + lod
    return {
      ...lift(lod, false),
      pane: lod ? streets.part('valley windscreen', windscreens) : undefined,
      pier: streets.part(key + ' pier', (g) => rock(g, spec, lod)),
      head: streets.part(key + ' upper', (g) => station(g, spec, lod)),
      cable: streets.part(key + ' track', (g) => strand(g, spec, lod)),
    }
  }
  type Kit = ReturnType<typeof make>
  const stock: Kit[] = [make(0)]
  function issue(lod: number, d: number, end: Terminal, base: Kit) {
    const kit = (stock[lod] ??= make(lod))
    let ready = true
    for (const p of [kit.pier, kit.head, kit.ground, kit.shaft]) if (!streets.request(p, d)) ready = false
    if (kit.pane && !streets.request(kit.pane, d)) ready = false
    if (end.second) {
      if (!streets.request(kit.arms.a, d)) ready = false
      if (!streets.request(kit.arms.b, d)) ready = false
    } else if (!streets.request(kit.arms.solid, d)) ready = false
    return ready ? kit : base
  }
  function tower(end: Terminal, height: number, eye: Eye) {
    const { x, y, z, c, s, first, second } = end
    const u = x + s * (approach + halfDepth),
      v = z + c * (approach + halfDepth)
    const radial = (eye.x - u) ** 2 + (eye.z - v) ** 2
    const d = Math.sqrt(radial + Math.max(0, y - pile - eye.y, eye.y - y - height) ** 2)
    const mid = d < 1200 ? issue(1, d, end, stock[0]) : stock[0]
    const kit = d < 140 && mid !== stock[0] ? issue(2, d, end, mid) : mid
    if (second) {
      streets.add(kit.arms.a, first)
      streets.add(kit.arms.b, second)
    } else streets.add(kit.arms.solid, first)
    // Seat the top of the piles 75 mm into the vestibule bottom.
    streets.stand(kit.pier, u, y - 2.5, v, c, s, 1, pile - 2.5, 1)
    streets.stand(kit.ground, u, y, v, -c, -s)
    streets.stand(kit.head, x + s * centre, y + height, z + c * centre, c, s)
    if (kit.pane) streets.stand(kit.pane, x + s * centre, y + height, z + c * centre, c, s)
    const stretch = height - 7.44 - cap
    const count = mid === stock[0] ? 1 : Math.max(1, Math.round(stretch / stage))
    for (let j = 0; j < count; j++) {
      const at = y + cap + (j * stretch) / count
      const fine = radial < 48 ** 2 && Math.abs(at + stretch / (2 * count) - eye.y) < 21
      streets.stand(fine ? kit.shaft : mid.shaft, u, at, v, c, s, 1, stretch / (stage * count), 1)
    }
  }
  const chord = new Float32Array(16)
  function tracks(q: Line, d: number) {
    const { x, z, c, s, length, rope } = q
    let route = stock[0].cable
    const levels = d < 154 ? 2 : d < 1250 ? 1 : 0
    for (let j = 1; j <= levels; j++) {
      const cable = (stock[j] ??= make(j)).cable
      if (streets.request(cable, d)) route = cable
    }
    const n = Math.max(8, Math.ceil(Math.sqrt(q.sag / (d > 2400 ? 0.47 : 0.03))))
    let a = head,
      u = rope(head)
    for (let j = 1; j <= n; j++) {
      const b = head + (length * j) / n,
        v = rope(b),
        t = (a + b) * 0.5
      place(chord, 0, x + s * t, (u + v) * 0.5, z + c * t, c, s, 1, 1, (b - a) / 100)
      chord[9] = (v - u) / 100
      streets.add(route, chord)
      a = b
      u = v
    }
  }
  const garage = new TransformNode('Urban • cable assembly', root.getScene())
  garage.parent = root
  garage.setEnabled(false)
  type Vehicle = ReturnType<typeof vehicles> extends Generator<unknown, infer T, unknown> ? T : never
  const cars: Vehicle[] = []
  const pool = (name: string, build: (g: Works) => void, count = 2) =>
    vehicles(root, garage, hardware, build, name, lines.length * count)
  for (let j = 0; j < 3; j++) cars.push(yield* pool(String(j), (g) => carbody(g, spec, j)))
  const windows = yield* pool('windows', saloonGlass)
  const leaves = yield* pool('doors', (g) => leaf(g, spec), 4)
  const panes = yield* pool('panes', leafGlass, 4)
  const fleet = [...cars, windows, leaves, panes]
  garage.dispose(false, false)
  return {
    draw(eye: Eye) {
      active.length = 0
      for (const route of lines) {
        const { q, a, b, radius } = route
        const { x, y, z, bx, by, bz, c, s, run, height } = q
        const mx = (x + bx) * 0.5,
          my = (y + by) * 0.5 - 110,
          mz = (z + bz) * 0.5
        if (
          (mx - eye.x) ** 2 + (mz - eye.z) ** 2 + (my - eye.y) ** 2 > (20000 + radius) ** 2 ||
          !streets.visible(mx, my, mz, radius)
        )
          continue
        tower(a, height, eye)
        tower(b, height, eye)
        const t = Math.min(run, Math.max(0, (eye.x - x) * s + (eye.z - z) * c))
        const d = Math.hypot(eye.x - x - t * s, eye.z - z - t * c, eye.y - q.rope(t))
        if (d < 6500) tracks(q, d)
        if (d < 2530) active.push(route)
      }
    },
    update(time: number, eye: Eye) {
      for (const { q, clock } of active) {
        const a = clock(time)
        for (let sign = -1; sign <= 1; sign += 2) {
          const t = sign > 0 ? a : q.run - a
          const x = q.x + t * q.s + sign * lane * q.c,
            y = q.rope(t),
            z = q.z + t * q.c - sign * lane * q.s
          const d2 = (eye.x - x) ** 2 + (eye.y - y) ** 2 + (eye.z - z) ** 2
          if (d2 >= 2100 ** 2) continue
          // The reverse carriage faces the opposite direction so that
          // both sets of doors open exclusively onto the island.
          const c = sign * q.c,
            s = sign * q.s
          cars[d2 < 72 ** 2 ? 2 : d2 < 404 ** 2 ? 1 : 0].carry(x, y, z, c, s)
          if (d2 >= 404 ** 2) continue
          windows.carry(x, y, z, c, s)
          const offset = closed + travel * clock.open(time)
          for (let k = -1; k <= 1; k += 2) {
            const u = x + k * offset * s,
              v = z + k * offset * c
            leaves.carry(u, y, v, c, s)
            panes.carry(u, y, v, c, s)
          }
        }
      }
      for (const mesh of fleet) mesh.commit()
    },
    dispose() {
      for (const mesh of fleet) mesh.dispose()
    },
  }
}
