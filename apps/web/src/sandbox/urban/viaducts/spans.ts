import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import type { Streets } from '../batches'
import type { Capital } from '../chart'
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
  function draw(i: number, d2: number, eyeY?: number) {
    const bank = lift[i]
    if (bank) return drawLift(bank, d2, eyeY)
    const recipe = addresses[i],
      j = i * 16,
      other = tail[i]
    let selected = recipe[0]
    if (d2 < 965 ** 2) {
      const row = walks[i],
        lod = d2 < 202 ** 2 ? 2 : 1,
        d = Math.sqrt(d2)
      const next = (recipe[lod] ??= profile(row[6], row[7], !!other, lod))
      const first = streets.request(next.a, d)
      const second = !next.b || streets.request(next.b, d)
      const jointReady = streets.request(next.pier!, d)
      if (first && second && jointReady) selected = next
    }
    streets.add(selected.a, full, j)
    if (other) streets.add(selected.b!, other)
    if (selected.pier) {
      seat(joint, full, j, 1)
      streets.add(selected.pier, joint)
      seat(joint, other ?? full, other ? 0 : j, -1)
      streets.add(selected.pier, joint)
    }
  }
  return { full, plan, draw }
}
