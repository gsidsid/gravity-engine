import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import type { Streets } from '../batches'
import type { Capital } from '../chart'
import type { Eye } from '../../metropolis/intercity'
import { halfSector, type Sector } from '../horizon'
import { copyPlacement, Placements } from '../placements'
import { viaductBearing, viaductBody, viaductProxy } from '../viaducts'
import { divide, fitSpan, seat } from './gussets'
import { liftPlan, transfers } from './transfers'

/** One stock kit per width, use and detail level. When the two
 * abutments are not parallel, load a pair of matching cut profiles.
 * Do not display either half until both and their shoes are ready. */
export function crossings(streets: Streets, walks: Capital['walks'], theme: PortTheme) {
  const full = new Float32Array(walks.length * 16)
  const tail: (Float32Array | undefined)[] = []
  const joint = new Float32Array(16)
  const firstSlots = new Uint32Array(walks.length), secondSlots = new Uint32Array(walks.length)
  const lift: (ReturnType<typeof liftPlan> | undefined)[] = []
  const drawLift = transfers(streets, theme)
  function profile(width: number, kind: number, split: boolean, lod: number) {
    const name = 'bridge ' + width + '/' + kind + '/' + lod
    const inside = lod === 2
    const paint = (g: Works) =>
      lod ? viaductBody(g, width, kind, theme, inside) : viaductProxy(g, width, kind, theme)
    const part = (end: boolean) =>
      streets.part(name + (end ? ' B' : ' A'), (g) => {
        paint(g)
        divide(g, width, end)
      })
    const a = split ? part(false) : streets.part(name, paint)
    const b = split ? part(true) : undefined
    if (!lod) {
      new Placements(a, full, firstSlots)
      if (b) new Placements(b, (out, k, i) => copyPlacement(out, k, tail[i]!, 0), secondSlots)
    }
    const pier = lod
      ? streets.part(name + ' joint', (g) => viaductBearing(g, width, kind, theme, inside))
      : undefined
    return { a, b, pier }
  }
  type Kit = ReturnType<typeof profile>[]
  const recipes = new Map<number, Kit>(),
    addresses: Kit[] = []
  function plan(i: number, outward: Float32Array) {
    const row = walks[i],
      width = row[6],
      kind = row[7]
    if (kind === 3) {
      const bank = (lift[i] = liftPlan(row, i, outward))
      const j = 16 * i
      full[j + 12] = bank.x
      full[j + 13] = (bank.y + bank.top) * 0.5
      full[j + 14] = bank.z
      return
    }
    const split = (tail[i] = fitSpan(row, i, outward, full))
    const key = (width * 100 + kind) * 2 + Number(!!split)
    let recipe = recipes.get(key)
    if (!recipe) {
      recipe = [profile(width, kind, !!split, 0)]
      recipes.set(key, recipe)
    }
    addresses[i] = recipe
  }
  function close(i: number, d2: number) {
    const row = walks[i], other = tail[i], j = i * 16
    const lod = d2 < 202 ** 2 ? 2 : 1, d = Math.sqrt(d2)
    const next = (addresses[i][lod] ??= profile(row[6], row[7], !!other, lod))
    const first = streets.request(next.a, d)
    const second = !next.b || streets.request(next.b, d)
    const jointReady = streets.request(next.pier!, d)
    if (!first || !second || !jointReady) return false
    streets.add(next.a, full, j)
    if (other) streets.add(next.b!, other)
    seat(joint, full, j, 1)
    streets.add(next.pier!, joint)
    seat(joint, other ?? full, other ? 0 : j, -1)
    streets.add(next.pier!, joint)
    return true
  }
  function proxy(i: number, active: boolean, interior = false) {
    const { a, b } = addresses[i][0]
    a.placements!.set(i, active && (interior || streets.accepts(a, full, i * 16)))
    if (b) b.placements!.set(i, active && (interior || streets.accepts(b, tail[i]!)))
  }
  function distance(i: number, eye: Eye, extent: number) {
    const j = i * 16, x = full[j + 12], y = full[j + 13], z = full[j + 14]
    const d2 = (x - eye.x) ** 2 + (z - eye.z) ** 2 + (y - eye.y) ** 2
    return d2 <= 20000 ** 2 && (d2 <= 320 ** 2 || streets.visible(x, y, z, extent)) ? d2 : Infinity
  }
  // Leave both cut profiles resident while the entire sector lies in
  // the constant-detail annulus and inside the actual clipping planes.
  // Lifts can change by height alone and always get their own survey.
  function interior(zone: Sector, eye: Eye) {
    if (!zone.whole || zone.nearest <= 965) return false
    const { x, z, high, low } = zone
    const dx = Math.abs(eye.x - x) + halfSector, dz = Math.abs(eye.z - z) + halfSector
    const dy = Math.max(Math.abs(eye.y - high), Math.abs(eye.y - low))
    return dx * dx + dy * dy + dz * dz <= 20000 ** 2 &&
      streets.contains(x, (high + low) * .5, z, halfSector + 164, (high - low) * .5 + 1, zone.nearest, true)
  }
  const active = new Map<Sector, { visit: number, stable: boolean }>()
  let visit = 0
  function draw(eye: Eye, zones: readonly Sector[]) {
    visit++
    for (const zone of zones) {
      if (zone.nearest > 20000) continue
      for (const i of zone.lifts) {
        const row = walks[i], d2 = distance(i, eye, Math.abs(row[1] - row[4]) > 280 ? 256 : 164)
        if (d2 !== Infinity) drawLift(lift[i]!, d2, eye.y)
      }
      if (!zone.bridges.length) continue
      let state = active.get(zone)
      if (!state) active.set(zone, state = { visit, stable: false })
      state.visit = visit
      const stable = interior(zone, eye)
      if (stable && state.stable) continue
      state.stable = stable
      for (const i of zone.bridges) {
        if (stable) proxy(i, true, true)
        else {
          const d2 = distance(i, eye, 164)
          proxy(i, d2 !== Infinity && (d2 >= 965 ** 2 || !close(i, d2)))
        }
      }
    }
    for (const [zone, state] of active) if (state.visit !== visit) {
      for (const i of zone.bridges) proxy(i, false)
      active.delete(zone)
    }
  }
  return { full, plan, draw }
}
