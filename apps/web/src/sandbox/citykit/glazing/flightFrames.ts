import type { Airframe, Plate, Surface } from '../../view/airframe'
import { add, cross, dot, mul, sub, unit, type Coating, type V } from '../../vessel/geometry'
import { flightPaint as paint } from '../../vessel/paint'

// The reducer groups by material as well as position. Keep ordinary optical
// lenses at 3 and these laminated panes distinct even on the reduced models.
const laminated = (id: number): Coating => [paint.canopy[0], paint.canopy[1], id]
export const flightGlass = {
  tender: laminated(3.1),
  ferry: laminated(3.2),
  lighter: laminated(3.3),
  saloon: laminated(3.4),
  lookout: laminated(3.5),
}

type Joint = [u: number, v: number]
const offset = (p: V, n: V, h: number) => add(p, mul(n, h))

/** Retaining channel. The feet pass into the dark inner skin. Only its
 * outer land is brushed metal, with a short bevel and black neoprene lips. */
function channel(g: Airframe, s: Surface, path: Joint[], crown: number, width: number, trim: Coating) {
  const samples = path.map(([x, v]) => ({ p: s.at(x, v), n: s.out(x, v) }))
  const end = samples.length - 1
  const rail = samples.map(({ p, n }, i) => {
    const d = unit(sub(samples[Math.min(i + 1, end)].p, samples[Math.max(0, i - 1)].p))
    const w = unit(cross(d, n))
    const point = (k: number, h: number) => offset(offset(p, n, h), w, k)
    // A tight fold at the lifter's nose leaves less room on the inside
    // rail. Bound the miter by both adjacent chord lengths.
    let reach = width
    if (i && i < end) {
      const a = sub(p, samples[i - 1].p), b = sub(samples[i + 1].p, p)
      const turn = Math.hypot(...sub(unit(a), unit(b)))
      reach = Math.min(width, .55 * Math.min(Math.hypot(...a), Math.hypot(...b)) / Math.max(.001, turn))
    }
    const cut = reach * .34
    return {
      face: [
        point(-reach, -.023), point(-reach, crown - cut), point(cut - reach, crown),
        point(reach - cut, crown), point(reach, crown - cut), point(reach, -.023),
      ],
      n, d, w,
    }
  })
  for (let i = 1; i <= end; i++) {
    const a = rail[i - 1], b = rail[i]
    for (let k = 0; k < 5; k++) {
      const axis = unit(add(mul(add(a.w, b.w), Math.sign(k - 2)), mul(add(a.n, b.n), k === 0 || k === 4 ? 0 : 1)))
      const stock = k === 2 ? trim : k === 0 || k === 4 ? paint.rubber : paint.carbon
      const p = a.face[k], q = b.face[k], r = b.face[k + 1], t = a.face[k + 1]
      // Twisted channels cannot share one quad normal. Choose the diagonal
      // giving the better outward support on the weaker triangle.
      const normal = (x: V, y: V, z: V) => unit(cross(sub(y, x), sub(z, x)))
      const one = normal(p, q, r), two = normal(p, r, t)
      if (dot(one, two) > .985) {
        g.face([p, q, r, t], stock, axis)
      } else if (
        Math.max(dot(one, axis), dot(two, axis)) <=
        Math.max(dot(normal(q, r, t), axis), dot(normal(q, t, p), axis))
      ) {
        g.face([p, q, r], stock, axis)
        g.face([p, r, t], stock, axis)
      } else {
        g.face([q, r, t], stock, axis)
        g.face([q, t, p], stock, axis)
      }
    }
  }
  g.face(rail[0].face, paint.graphite, mul(rail[0].d, -1))
  g.face(rail[end].face, paint.graphite, rail[end].d)
}

/** Stations and angles are those used to cut the glass. The raked posts
 * support a separate crown strip. The transverse bars sit below the posts. */
export function canopyBars(
  g: Airframe, s: Surface, glass: readonly number[], around: readonly number[],
  shift: (i: number, j: number) => number,
) {
  if (!g.fine) return
  const last = glass.length - 1
  const raked = (i: number, j: number) => glass[i] + shift(i + 2, j)
  const across = (j: number, side: number, first: number) => {
    const joints: Joint[] = []
    for (let i = first; i < last; i++) {
      const x = raked(i, j), y = raked(i + 1, j)
      joints.push([x, around[j] * side], [(x + y) * .5, around[j] * side])
    }
    joints.push([raked(last, j), around[j] * side])
    return joints
  }
  // One centre strap only. Under the two wiper pivots it returns into
  // the vertical nose post without closing the forward sight line.
  channel(g, s, across(0, 1, 1), .046, .039, paint.tungsten)
  for (const side of [-1, 1]) {
    for (const j of [1, 2]) channel(g, s, across(j, side, 0), .032, .032, paint.graphite)
    for (let i = 1; i <= last; i++) {
      const path: Joint[] = []
      for (let j = 0; j < 3; j++) {
        const x = raked(i, j), y = raked(i, j + 1)
        for (let k = 0; k < 4; k++) {
          const t = k / 4
          path.push([x + (y - x) * t, side * (around[j] + (around[j + 1] - around[j]) * t)])
        }
      }
      path.push([raked(i, 3), side * around[3]])
      if (side === 1) {
        const full = path.slice(1).reverse().map(([x, v]): Joint => [x, -v]).concat(path)
        channel(g, s, full, i === last ? .067 : .056, .042, i === last ? paint.tungsten : paint.graphite)
      }
      // Flush quarter-turn heads secure each replaceable vertical strip.
      for (const k of [2, 6, 10]) {
        const [x, v] = path[k], p = s.at(x, v), n = s.out(x, v)
        g.pipe(paint.steel, offset(p, n, .021), offset(p, n, i === last ? .071 : .06), .014, 6)
      }
    }
  }
}

/** Rain channel above and insulated return below the passenger ribbon.
 * Stop at each pressure door. The outlet is a separate open end. */
export function saloonReturns(
  g: Airframe, s: Surface, us: readonly number[], vs: readonly number[], door: number,
  shift: (i: number, j: number) => number,
) {
  if (!g.fine) return
  for (const [first, last] of [[2, door], [door + 1, 9], [10, 12]]) {
    if (first >= last) continue
    for (const side of [-1, 1]) {
      for (const j of [3, 4]) {
        const path: Joint[] = []
        for (let i = first; i <= last; i++) {
          const end = i === first ? .065 : i === last ? -.065 : 0
          path.push([us[i] + shift(i, j) + end, side * vs[j]])
        }
        channel(g, s, path, j === 3 ? .096 : .07, .044, j === 3 ? paint.steel : paint.graphite)
      }
    }
  }
}

// The pane and its pressure seal share an exact perimeter. A general hull
// tile can have just one chord lengthwise, making its centre dive through
// an independently tessellated backing. Keep the optical surface within
// a few millimetres of the tool and put rolled edges on the clamp only.
export function pressurePane(
  g: Airframe, s: Surface, us: readonly number[], vs: readonly number[],
  i: number, j: number, rake: (i: number, j: number) => number, coat: Coating,
): Plate | undefined {
  const bus = coat === flightGlass.saloon
  const top = bus ? .028 : .022
  if (!g.fine) return { coat, lift: top }

  const along = (k: number, v: number) => us[k] + rake(k, j) * (1 - v) + rake(k, j + 1) * v
  const x = (u: number, v: number) => along(i, v) * (1 - u) + along(i + 1, v) * u
  const angle = (v: number) => vs[j] * (1 - v) + vs[j + 1] * v
  const width = Math.max(.18, along(i + 1, .5) - along(i, .5))
  const height = Math.max(.18, Math.hypot(...sub(
    s.at(x(.5, 1), angle(1)), s.at(x(.5, 0), angle(0)),
  )))
  const nx = bus ? 3 : 5, ny = bus ? 4 : 6
  const border: Joint[] = []
  for (let a = 0; a < nx; a++) border.push([a, 0])
  for (let b = 0; b < ny; b++) border.push([nx, b])
  for (let a = nx; a > 0; a--) border.push([a, ny])
  for (let b = ny; b > 0; b--) border.push([0, b])

  // All pressure seals terminate inside their own bay. The narrowest panes
  // above the pilots' feet can have less than a third of a metre of rise.
  const gapX = Math.min(.18 * width, bus ? .073 : .053)
  const gapY = Math.min(.18 * height, bus ? .069 : .052)
  for (const side of [-1, 1]) {
    const sample = (a: number, b: number, lip: number, rise: number) => {
      let u = a / nx, v = b / ny
      const clip = (a === 0 || a === nx) && (b === 0 || b === ny)
        ? Math.min(.042 * Math.min(width, height), (bus ? .027 : .012) + lip * .21) : 0
      u += (1 - 2 * u) * (gapX - lip + clip) / width
      v += (1 - 2 * v) * (gapY - lip + clip) / height
      const at = x(u, v), arc = side * angle(v), n = s.out(at, arc)
      return { p: offset(s.at(at, arc), n, rise), n }
    }
    const mesh: { id: number; p: V; n: V }[][] = []
    for (let a = 0; a <= nx; a++) {
      const row = []
      for (let b = 0; b <= ny; b++) {
        const {p, n} = sample(a, b, 0, top)
        row.push({p, n, id:g.vertex(p, n, coat, -2 - a / nx, b / ny)})
      }
      mesh.push(row)
    }
    type Point = typeof mesh[number][number]
    const triangle = (a: Point, b: Point, c: Point) => {
      const axis = cross(sub(b.p, a.p), sub(c.p, a.p))
      if (dot(axis, a.n) > 0) g.idx.push(a.id, c.id, b.id)
      else g.idx.push(a.id, b.id, c.id)
    }
    for (let a = 0; a < nx; a++) for (let b = 0; b < ny; b++) {
      const r = mesh[a], t = mesh[a + 1]
      // Use the shorter diagonal across a raked or compound cell.
      if (Math.hypot(...sub(t[b].p, r[b+1].p)) < Math.hypot(...sub(r[b].p, t[b+1].p))) {
        triangle(r[b], t[b], r[b+1])
        triangle(t[b], t[b+1], r[b+1])
      } else {
        triangle(r[b], t[b], t[b+1])
        triangle(r[b], t[b+1], r[b+1])
      }
    }
    const inner = border.map(([a, b]) => mesh[a][b])
    const edge = border.map(([a, b]) => sample(a, b, .012, top + .007))
    const clamp = border.map(([a, b]) => sample(a, b, .028, top - .002))
    const foot = border.map(([a, b]) => sample(a, b, .028, -.031))
    for (let a = 0; a < border.length; a++) {
      const b = (a + 1) % border.length
      const normal = add(inner[a].n, inner[b].n)
      const away = add(sub(clamp[a].p, inner[a].p), sub(clamp[b].p, inner[b].p))
      g.face([inner[a].p, inner[b].p, edge[b].p, edge[a].p], paint.rubber, normal)
      g.face([edge[a].p, edge[b].p, clamp[b].p, clamp[a].p], bus ? paint.tungsten : paint.graphite, normal)
      g.face([clamp[a].p, clamp[b].p, foot[b].p, foot[a].p], paint.carbon, away)
    }
  }
  return undefined
}
