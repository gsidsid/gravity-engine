import {
  add,
  bell,
  beside,
  child,
  clamp,
  cos,
  cross,
  dot,
  draw,
  mix,
  pow,
  sin,
  size,
  turn,
  unit,
  type Key,
  type P,
} from './exact.ts'
import type { Genome } from './genome.ts'
import { plates } from './bark.ts'
import { feet } from './feet.ts'
import { edgeOf, leafletOf } from './leaf.ts'
import { grow, type Axis, type Head, type Leaf } from './grow.ts'
import { organs, spread, type natives } from './natives.ts'
import type { Grown, Order } from './pack.ts'
import { sheet, shows } from './quads.ts'
import { vines } from './vines.ts'

// Any grown plant as few quads. Each stem is a tube with as many sides as its
// size deserves, each leaf, flower and cushion of spines one or a few cards.
// `bracts.wgsl.ts` cuts leaflets, lobes and petals out of the cards from formulas,
// with the key of that very leaf. When the room given is too small, some
// leaves go and the rest grow wider, so the plant keeps its cover.

type Native = (typeof natives)[number]
type Part = { cost: number; key: Key; draw: (wider: number) => void }

/** Share of the longest leaflet at a share of the leaf's length, as in `grow`. */
const along = (l: Leaf, t: number, curl: number, side: P): { way: P; face: P } => {
  const w = -curl * t,
    way = unit(turn(l.along, side, w))
  return { way, face: unit(cross(side, way)) }
}

/** How deep the foot of a stem stands in the ground, in radii. */
export const sunk = 1.6
/** Length of the needles on a branch drawn as one card: a little longer than
 * grown ones, so that they still close up from further off. */
export const needle = (leaf_m: number, long: number) =>
  Math.max(leaf_m * 1.3, Math.min(leaf_m * 2.6, long * 0.036))
export function dress(o: Order, s: Native, g: Genome, key: Key): Omit<Grown, 'ms'> {
  const boughs = s.form === 'boughs' || s.founder === 'shrub'
  g.orders = s.genome.orders
  g.reach = s.genome.reach * o.fullness
  if (boughs) {
    g.leaves = 0
    g.bloom = 0
  }
  const H = o.height,
    levels = Math.floor(g.orders + 0.5)
  const plant = grow(
    g,
    key,
    {
      toLight: [0.12, 0.97, 0.2],
      light: 0.92,
      wind: [0.5, 0, 0.2],
      gravity: o.gravity ?? 9.81,
      age: clamp(H / g.height_m - 0.3),
      vigour: 0.8,
    },
    H,
    // Further off the last twigs are left out, or drawn as the spray of theirs.
    o.fine ? 9 : boughs ? 1 : Math.max(1, levels - 1),
    // There is room for few of the leaves of a clump, so fewer are grown.
    o.fine || boughs || g.stems <= 6 ? 1 : 0.4,
  )
  const out = sheet(o.quads, H, o.slot),
    { put } = out
  const juicy = g.swell > 0.5,
    fine = o.fine
  const wide = Math.max(1e-4, plant.radius)

  // A club and the stalk that carries it go together: the tallest have room.
  const clubs = new Map(plant.axes.filter((x) => x.part === 'cob' && x.stem).map((x) => [x.stem!, x]))
  const carried = [...clubs].sort((a, b) => b[1].points[0][1] - a[1].points[0][1])

  // Stems, the thickest first
  const stems = plant.axes
    .filter((x) => x.radii.length > 1 && x.part !== 'tassel' && !clubs.has(x) && x.part !== 'cob')
    .map((x) => ({
      x,
      long: size(add(x.points[x.points.length - 1], x.points[0], -1)),
      r: Math.max(...x.radii),
    }))
    .filter((x) => x.long > 1e-5 && !(boughs && x.x.order > (fine ? 1 : 0)))
    .sort((a, b) => b.long * b.r - a.long * a.r)
  const thickest = stems[0]?.r ?? 1
  // The stems of a mat hide below its leaves.
  const mat = g.mat > 0.15 && g.leaves > 0.12
  const share = o.quads * (juicy ? 0.8 : mat ? 0.06 : boughs ? 0.5 : g.leaves > 0.12 ? 0.42 : 0.85)
  const wish = ({ x, r }: (typeof stems)[number], ease: number) => {
    const most = (juicy ? 18 : 10) * (fine ? 1 : 0.5)
    const sides = Math.max(
      3,
      Math.round(Math.max(juicy ? 5 : 3, most * Math.sqrt(r / thickest)) * ease),
    )
    const n = x.points.length - 1
    return {
      sides,
      steps: Math.max(1, Math.min(n, Math.round(n * (juicy ? 1 : fine ? 0.5 : 0.25) * ease + 0.3))),
    }
  }
  let ease = 1
  const total = () => stems.reduce((sum, x) => sum + wish(x, ease).sides * wish(x, ease).steps, 0)
  while (ease > 0.12 && total() > share) ease *= 0.8
  const green = juicy || g.wood < 0.3 || g.joint > 0.5
  for (const [stalk, club] of carried.slice(0, Math.ceil(o.quads / (fine ? 80 : 30)))) {
    tube(stalk, 1, 3, fine ? 3 : 2)
    tube(club, 1, fine ? 6 : 4, fine ? 5 : 3)
  }
  for (const x of stems) {
    const { sides, steps } = wish(x, ease)
    if (out.quads() + sides * steps > share) break
    tube(x.x, x.long, sides, steps)
  }
  function tube(x: Axis, long: number, sides: number, steps: number) {
    const n = x.points.length - 1
    const cob = x.part === 'cob'
    const show = cob ? shows.seed : green || x.part === 'stalk' ? shows.flesh : shows.bark
    const flat = x.face ? 1 - g.flatten : 1
    const wood = show === shows.bark ? plates(g, x.radii[0], long) : undefined
    const ribs = wood ? wood[0] : juicy && !x.part ? Math.round(g.ribs) : 0
    // One number along: plates of bark, cushions of spines, or nodes.
    const marks = wood
      ? wood[1]
      : ribs || (juicy && !x.part)
        ? long / Math.max(1e-4, g.areole * Math.max(...x.radii))
        : g.joint > 0.3 && x.order === 0
          ? n
          : 0
    let a = x.face ?? beside(unit(add(x.points[1], x.points[0], -1)))
    let last: { p: P; n: P }[] | undefined
    // A trunk of wood stands on roots.
    const rooted = wood && s.tree && s.form === 'boughs' && x.order === 0 && g.stems < 2 && steps > 1
    for (let m = rooted ? 1 : 0; m <= steps; m++) {
      // Rings crowd towards the round top of a swollen stem.
      const at = cob ? clamp(0.5 - 0.5 * cos((m / steps) * 3.14159265)) : juicy && steps > 2 ? 1 - pow(1 - m / steps, 1.5) : m / steps
      const i = m === steps ? n : Math.round(at * n)
      const way = unit(add(x.points[Math.min(n, i + 1)], x.points[Math.max(0, i - 1)], -1))
      a = unit(add(a, way, -dot(a, way)))
      const b = cross(way, a)
      const round = cob ? Math.sqrt(Math.max(0.03, 1 - pow(Math.abs(2 * at - 1), 6))) : 1
      const flare =
        !juicy && x.order === 0 && !x.part && i < 3 && g.stems < 2 ? 1 + 0.5 * (1 - i / 3) : 1
      const slope = juicy
        ? clamp(
            (x.radii[Math.max(0, i - 1)] - x.radii[Math.min(n, i + 1)]) /
              Math.max(1e-6, (long * (Math.min(n, i + 1) - Math.max(0, i - 1))) / n),
            -1,
            3,
          )
        : 0
      const now: { p: P; n: P }[] = []
      // The foot goes into the ground, which may slope, and parts into roots.
      const first = m === 0 && x.order === 0 && !x.part
      const j = Math.min(n - 1, Math.floor(at * n))
      const middle = first
        ? add(x.points[0], way, -sunk * x.radii[0])
        : cob
          ? add(x.points[j], add(x.points[j + 1], x.points[j], -1), at * n - j)
          : x.points[i]
      for (let k = 0; k <= sides; k++) {
        const t = ((k % sides) * 6.283185307179586) / sides,
          c = cos(t),
          s_ = sin(t)
        const e: P = [
          a[0] * c * flat + b[0] * s_,
          a[1] * c * flat + b[1] * s_,
          a[2] * c * flat + b[2] * s_,
        ]
        const f: P = [
          (a[0] * c) / flat + b[0] * s_,
          (a[1] * c) / flat + b[1] * s_,
          (a[2] * c) / flat + b[2] * s_,
        ]
        // A tube of few sides is thinner than the round stem it stands for.
        now.push({
          p: add(
            middle,
            e,
            Math.max(x.radii[i], juicy ? 0 : 0.0006 * H) *
              flare *
              round *
              (1 + 0.6 / (sides * sides)) *
              (first && wood ? 1.1 + 0.3 * bell(x.key, 40 + (k % sides)) : 1),
          ),
          n: unit(add(f, way, slope)),
        })
      }
      if (last)
        for (let k = 0; k < sides && out.left() > 0; k++) {
          const t0 = (m - 1) / steps,
            t1 = m / steps,
            own = Math.floor(draw(x.key, 80) * 65535),
            tone = x.order || !juicy ? 0.8 : 0.9
          put(last[k].p, last[k].n, show, tone, k / sides, t0, own, ribs, marks / 32)
          put(last[k + 1].p, last[k + 1].n, show, tone, (k + 1) / sides, t0, own, ribs, marks / 32)
          put(now[k + 1].p, now[k + 1].n, show, tone, (k + 1) / sides, t1, own, ribs, marks / 32)
          put(now[k].p, now[k].n, show, tone, k / sides, t1, own, ribs, marks / 32)
        }
      else if (rooted)
        feet(out, {
          key: x.key,
          genome: g,
          at: x.points[0],
          radius: x.radii[0],
          ring: now,
          own: Math.floor(draw(x.key, 80) * 65535),
          tone: 0.8,
          fine,
          tall: H,
          around: ribs,
          rows: marks / long,
        })
      last = now
    }
  }

  if (boughs && s.tree) vines(out, { key, genome: g, height: H, axes: plant.axes, room: 0.16 * o.quads, fine })

  const parts: Part[] = []
  /** Deep inside the crown it is darker. */
  const depth = (p: P) =>
    0.66 + 0.34 * clamp(size([p[0], p[1] - 0.35 * H, p[2]]) / Math.max(wide, 0.5 * H))
  const aged = (age: number) => 32 * (age > 0.96 ? 3 : Math.min(2, Math.round(age * age * 3)))

  if (boughs) for (const x of plant.axes) twigs(x)
  function twigs(x: Axis) {
    const broad = s.leaf !== organs.needles
    const long = size(add(x.points[x.points.length - 1], x.points[0], -1))
    if (long < 1e-4) return
    const card = (roll: number, width: number, rows: number, organ: number, n: number, from = 0) =>
      parts.push({
        cost: rows,
        key: x.key,
        draw: (w) => spray(x, roll, width * w, rows, organ, n, from),
      })
    if (x.order >= 2)
      card(
        (broad ? 1.1 : 0.42) * bell(x.key, 70),
        broad ? 0.95 : 0.78,
        long > 0.16 * H * g.reach ? 2 : 1,
        g.leaf_m,
        0,
      )
    if (x.order === 1) {
      if (fine) card(0.4 * bell(x.key, 71), 0.3, 2, g.leaf_m, 0)
      else {
        const organ = needle(g.leaf_m, long)
        if (broad) twiggy(x, long)
        else {
          card(0.35 * bell(x.key, 72), 0.72, 3, organ, 1)
          card(1.35 + 0.3 * bell(x.key, 73), 0.42, 2, organ, 2)
        }
      }
    }
    if (x.order === 0)
      for (let i = 0; i < 2; i++)
        card(i * 1.57, 0.5, 2, g.leaf_m * (fine ? 1 : 2.4), 5 + i, Math.max(0, x.points.length - 4))
  }
  /** A branch as its leafy end and the twigs beside it. One card for all of it
   * would be as flat and as even as the frond of a fern. */
  function twiggy(x: Axis, long: number) {
    const n = x.points.length - 1,
      twigs = 4,
      organ = Math.max(g.leaf_m * 1.5, 0.045 * long)
    const add_ = (line: Axis, cost: number, width: number, roll: number) =>
      parts.push({ cost, key: line.key, draw: (w) => spray(line, roll, width * w, cost, organ, 1, 0) })
    add_(x, 2, 0.42, 0.6 * bell(x.key, 72))
    for (let i = 0; i < twigs; i++) {
      const key = child(x.key, 700 + i)
      const t = (i + 0.35 + 0.6 * draw(key, 0)) / (twigs + 0.4),
        j = Math.min(n - 1, Math.floor(t * n))
      const step = add(x.points[j + 1], x.points[j], -1),
        way = unit(step),
        level = unit(cross(way, Math.abs(way[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0]))
      // They leave to both sides in turn, and somewhat up or down.
      const out_ = turn(level, way, (i % 2 ? 3.14159 : 0) + 0.95 * bell(key, 1))
      const angle = 0.75 + 0.2 * bell(key, 2)
      const long_ = long * (0.62 - 0.36 * t) * (0.75 + 0.5 * draw(key, 3))
      const from = add(x.points[j], step, t * n - j)
      const ahead = unit(add([way[0] * cos(angle), way[1] * cos(angle), way[2] * cos(angle)], out_, sin(angle)))
      const middle = add(from, ahead, 0.5 * long_)
      const end = add(add(from, ahead, long_), [0, 1, 0], long_ * (0.12 * bell(key, 4) - 0.45 * g.weep))
      add_({ ...x, key, order: 2, points: [from, middle, end] }, 1, 0.85, 1.2 * bell(key, 5))
    }
  }
  /** A card along a twig, bent where the twig bends. */
  function spray(
    x: Axis,
    roll: number,
    width: number,
    rows: number,
    organ: number,
    n: number,
    from: number,
  ) {
    const points = from ? x.points.slice(from) : x.points,
      end = points.length - 1
    const whole = add(points[end], points[0], -1),
      long = size(whole),
      way = unit(whole)
    const across = turn(unit(cross(way, Math.abs(way[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0])), way, roll)
    let normal = cross(across, way)
    if (normal[1] < 0) normal = [-normal[0], -normal[1], -normal[2]]
    const own = Math.floor(draw(x.key, 80 + n) * 65535),
      p = points[end]
    const tone =
      0.62 + 0.36 * clamp(Math.sqrt(p[0] * p[0] + p[2] * p[2]) / (H * g.reach)) + 0.1 * bell(x.key, 90)
    const at = (t: number): P => {
      const j = Math.min(end - 1, Math.floor(t * end))
      return add(points[j], add(points[j + 1], points[j], -1), t * end - j)
    }
    ribbon(rows, shows.spray, own, long / organ, width, (t) => ({
      p: at(t),
      across,
      half: 0.5 * width * long,
      n: normal,
      tone: tone * (0.84 + 0.28 * t),
    }))
  }
  type Row = {
    p: P
    across: P
    half: number
    n: P
    tone: number
    /** Where its edges lie across the leaf, 0 to 1 where nothing is said. */ from?: number
    to?: number
  }
  function ribbon(
    rows: number,
    show: number,
    own: number,
    count: number,
    width: number,
    at: (t: number) => Row,
  ) {
    let a = at(0)
    for (let i = 0; i < rows && out.left() > 0; i++) {
      const b = at((i + 1) / rows),
        t0 = i / rows,
        t1 = (i + 1) / rows
      put(add(a.p, a.across, -a.half), a.n, show, a.tone, a.from ?? 0, t0, own, count, width)
      put(add(a.p, a.across, a.half), a.n, show, a.tone, a.to ?? 1, t0, own, count, width)
      put(add(b.p, b.across, b.half), b.n, show, b.tone, b.to ?? 1, t1, own, count, width)
      put(add(b.p, b.across, -b.half), b.n, show, b.tone, b.from ?? 0, t1, own, count, width)
      a = b
    }
  }

  // Leaves
  const divided = g.leaflets >= 2
  // A heavy blade on a long stalk hangs from its end.
  const nods = !divided && g.stalk > 0.5
  // Many more narrow leaves than there is room for: one card then shows a tuft
  // of them, drawn as the leaflets of a frond.
  const blades =
    boughs || divided || juicy || s.leaf === organs.fan
      ? 0
      : plant.leaves.reduce((n, l) => n + Number(l.kind === 'leaf'), 0)
  const left = 0.7 * (o.quads - out.quads()),
    tufted = blades > 3 * left && g.leaf_m < 0.13 * H,
    tuft = Math.min(mat ? 5 : 3, Math.max(1.2, Math.sqrt((blades * g.slim) / (0.45 * left))))
  for (const l of boughs ? [] : plant.leaves) {
    if (l.kind === 'petal' || l.kind === 'disc') continue
    // The seeds of a loose head are in the pictures of its branches.
    if (l.kind === 'seed' && g.plume > 0.25) continue
    if (l.kind === 'seed') {
      parts.push({
        cost: 1,
        key: l.key,
        draw: (w) =>
          ribbon(1, shows.seed, 0, 1, 0, (t) => ({
            p: add(l.at, l.along, l.length * t),
            across: cross(l.along, l.face),
            half: l.length * 0.22 * Math.min(1.4, w),
            n: l.face,
            tone: 0.9,
          })),
      })
      continue
    }
    if (l.kind !== 'leaf') continue
    const large = l.length / H
    const bends = !mat && Math.abs(g.curl) > 0.25 && large > (fine ? 0.05 : 0.12)
    if (tufted) {
      // As many cards as fit, all alike, so none has to grow wider.
      if (draw(l.key, 98) < left / blades) parts.push({ cost: 1, key: l.key, draw: () => bunch(l) })
    } else if (s.leaf === organs.fan)
      parts.push({ cost: 1 + (g.stalk > 0.15 ? 1 : 0), key: l.key, draw: (w) => fan(l, w) })
    else {
      // Where only few of the leaves have room, more of them count for more than
      // a fine bend in each.
      const scarce = blades > left
      const bent = !fine
        ? g.slim > 0.22 && !divided ? 4 : 2
        : divided ? 5 : scarce ? 2 : large > 0.12 ? Math.round(4 + 5 * Math.min(1, l.length / 1.6)) : 3
      const rows = l.open !== undefined ? 2 : bends ? bent : fine && !mat ? 2 : 1
      const folds = !divided && !scarce && fine && g.fold > 0.2 && large > 0.2
      parts.push({
        cost: rows * (folds ? 2 : 1) + ((divided && g.stalk > 0.3) || nods ? 1 : 0),
        key: l.key,
        // A blade of grass must stay one, however few there are.
        draw: (w) => long(l, rows, folds, g.slim < 0.06 ? Math.min(1.7, w) : w),
      })
    }
  }
  const code = (l: Leaf) => Math.floor(draw(l.key, 80) * 65535)
  function bunch(l: Leaf) {
    const long = l.length * tuft
    const count = Math.min(24, Math.max(3, (0.3 * tuft) / g.slim))
    ribbon(1, shows.frond + aged(l.age), code(l), count, 0.95, (t) => ({
      p: add(l.at, l.along, long * t),
      across: unit(cross(l.along, l.face)),
      half: 0.475 * long,
      n: l.face,
      tone: depth(l.at) * (0.92 + 0.16 * draw(l.key, 81)),
    }))
  }
  /** A thin stalk between a stem and a leaf. */
  function stalk(l: Leaf, to: P) {
    const way = add(to, l.at, -1)
    const n = l.face,
      across = unit(cross(way, n))
    ribbon(1, shows.strap + aged(l.age), 0, 0, 0, (t) => ({
      p: add(l.at, way, t),
      across,
      half: Math.max(0.0007 * H, l.length * 0.011),
      n,
      tone: 0.95,
    }))
  }
  function long(l: Leaf, rows: number, folds: boolean, wider: number) {
    const open = l.open ?? 1
    if (nods) {
      const top = add(l.at, l.along, g.stalk * l.length),
        out_ = unit([l.along[0] + 0.02, 0, l.along[2]]),
        drop = 0.25 + 0.5 * draw(l.key, 82) + 0.5 * l.age
      stalk(l, top)
      l = { ...l, at: top, along: unit([out_[0], -drop, out_[2]]), face: unit([drop * out_[0], 1, drop * out_[2]]) }
    }
    const side = unit(cross(l.along, l.face)),
      curl = (g.curl + 0.17 * bell(l.key, 10) + 0.4 * l.age) * (divided ? 1.5 : 1.4)
    let foot = l.at
    if (divided && g.stalk > 0.16) {
      foot = add(l.at, l.along, (g.stalk - 0.16) * l.length)
      if (g.stalk > 0.3) stalk(l, foot)
    }
    // Points along the midrib, a little finer than the quads.
    const line: P[] = [foot],
      ways = [along(l, 0, curl, side)]
    for (let i = 1; i <= rows; i++) {
      const mid = along(l, (i - 0.5) / rows, open < 1 ? -4 * (1 - open) : curl, side)
      line.push(add(line[i - 1], mid.way, (l.length * 0.96) / rows))
      ways.push(along(l, i / rows, open < 1 ? -4 * (1 - open) : curl, side))
    }
    const tone = depth(l.at) * (0.92 + 0.16 * draw(l.key, 81)),
      own = code(l)
    const half =
      (divided ? 1.11 * leafletOf(g) : g.slim * (1 + 0.11 * bell(l.key, 1)) * (g.roll > 0.12 ? 1 - 0.6 * g.roll : 1)) *
      l.length *
      (divided ? Math.min(1.25, wider) : wider)
    // Leaflets on both sides. A twice divided leaf has fewer and wider ones.
    const count = divided ? Math.max(3, g.leaflets / 2) * (l.open ? 0.6 : 1) : 0
    // Across a broad blade counts its true width, so veins run straight through
    // the seams between two cards of different widths.
    const broad = !divided && g.slim > 0.105
    const row = (t: number, sideways: number): Row => {
      const i = Math.round(t * rows),
        { way, face } = ways[i]
      // A simple leaf is cut to its outline by its own edges.
      const w = divided ? 1 : outline(g, t)
      const across = sideways ? unit(add(side, face, 0.8 * g.fold)) : side
      const n = sideways ? unit(add(face, side, -0.8 * g.fold * sideways)) : face
      void way
      return {
        p: sideways
          ? add(
              line[i],
              sideways > 0 ? across : unit(add(side, face, -0.8 * g.fold)),
              0.5 * half * w * sideways,
            )
          : line[i],
        across: sideways > 0 ? across : sideways < 0 ? unit(add(side, face, -0.8 * g.fold)) : side,
        half: half * w * (sideways ? 0.5 : 1),
        n,
        tone,
        ...(broad && {
          from: sideways > 0 ? 0 : sideways < 0 ? 1 - w : 0.5 - 0.5 * w,
          to: sideways > 0 ? w : sideways < 0 ? 1 : 0.5 + 0.5 * w,
        }),
      }
    }
    const show = (divided ? shows.frond : shows.strap) + aged(l.age)
    for (const q of folds ? [-1, 1] : [0])
      // `bracts.wgsl.ts` asks which half of a folded blade a card is.
      ribbon(rows, show, own, q ? 1.5 + 0.5 * q : count, (2 * half) / l.length, (t) => row(t, q))
  }
  /** A leaf with spreading veins or leaflets: one square, its veins meet in it. */
  function fan(l: Leaf, wider: number) {
    const shield = g.shield > 0.12
    const long = l.length * g.stalk
    const foot = add(l.at, l.along, long)
    if (g.stalk > 0.15) stalk(l, foot)
    const face = shield ? unit(add([0, 1, 0], l.along, 0.35)) : l.face
    const ahead = shield ? unit(add(l.along, face, -dot(l.along, face))) : l.along
    const side = unit(cross(ahead, face)),
      r = l.length * Math.min(1.8, wider)
    // Where the veins meet, as a share of the card from its lower edge.
    const base = shield ? 0.5 : 0.34,
      deep = shield ? 1.1 : 1.52
    const tone = depth(l.at) * (0.92 + 0.16 * draw(l.key, 81))
    const count =
      g.fan > 0.5 && divided
        ? Math.max(3, Math.round(g.leaflets))
        : Math.max(1, Math.floor(g.lobes) | 1)
    ribbon(1, shows.fan + aged(l.age), code(l), count, 1, (t) => ({
      p: add(add(foot, ahead, (t - base) * deep * r), face, -0.18 * r * g.curl * (t > 0.5 ? 1 : 0.2)),
      across: side,
      half: 0.5 * deep * r,
      n: unit(add(face, ahead, 0.3 * g.curl * (t - 0.5))),
      tone,
    }))
  }

  // Flowers: one card each, turned to where the flower looks
  const heads = boughs ? [] : (plant.heads ?? [])
  // Many petals around no middle make a ball, which three cards show.
  const ball = g.petals > 18 && g.disc < 0.25
  const bloom: Part[] = heads.map((h) => ({
    cost: ball ? 3 : 1,
    key: h.key,
    draw: (w) => {
      flower(h, w)
      if (!ball) return
      const a = beside(h.up)
      flower({ ...h, up: a }, w)
      flower({ ...h, up: cross(h.up, a) }, w)
    },
  }))
  function flower(h: Head, wider: number) {
    const a = beside(h.up),
      b = cross(h.up, a),
      r = h.size * 1.15 * Math.min(2.5, wider)
    ribbon(
      1,
      shows.flower,
      Math.floor(draw(h.key, 80) * 65535),
      h.petals,
      0.3 * g.disc + 0.12,
      (t) => ({
        p: add(add(h.at, h.up, 0.12 * r), b, (t * 2 - 1) * r),
        across: a,
        half: r,
        n: h.up,
        tone: 1,
      }),
    )
  }
  const place = (list: Part[], room: number) => {
    const all = list.reduce((sum, p) => sum + p.cost, 0)
    if (!all || room <= 0) return
    const keep = Math.min(1, room / all),
      wider = Math.min(2.6, 1 / Math.sqrt(keep))
    for (const p of list) if (keep >= 1 || draw(p.key, 99) < keep) p.draw(wider)
  }
  place(bloom, Math.min(o.quads * 0.25, out.left()))
  // A loose seed head is a few cards around the end of its stem, which nods.
  const plumes = new Map<Axis, Axis[]>()
  for (const x of plant.axes)
    if (x.part === 'tassel' && x.stem) plumes.set(x.stem, [...(plumes.get(x.stem) ?? []), x])
  // The tallest stems carry them when there is no room for all.
  const crowned = [...plumes].sort((a, b) => b[1][0].points[0][1] - a[1][0].points[0][1])
  for (const [stem, list] of crowned.slice(0, Math.ceil((0.16 * o.quads) / (fine ? 4 : 2))))
    plume(stem, list, 2, fine ? 2 : 1)
  function plume(stem: Axis, list: Axis[], cards: number, rows: number) {
    const foot = list[0].points[0],
      top = stem.points[stem.points.length - 1],
      way = unit(add(top, foot, -1)),
      long = 1.15 * size(add(top, foot, -1)),
      // Every head leans its own way, but most lean with the wind.
      lean = unit([0.6 + bell(stem.key, 31), 0, 0.3 + bell(stem.key, 32)]),
      nod = (0.2 + 0.35 * draw(stem.key, 33)) * long
    const at = (t: number) => add(add(add(foot, way, long * t), lean, nod * t * t), [0, 1, 0], -0.45 * nod * t * t)
    for (let i = 0; i < cards; i++) {
      const side = turn(beside(way), way, (Math.PI * (i + draw(stem.key, 34))) / cards)
      ribbon(rows, shows.seed, Math.floor(draw(stem.key, 35 + i) * 65535), 15 + 7 * draw(stem.key, 40 + i), 1, (t) => ({
        p: at(t),
        across: side,
        half: 0.24 * long,
        // One soft body, so its cards are lit alike.
        n: unit(add(way, lean, 0.5)),
        tone: 0.92 + 0.16 * draw(stem.key, 3),
      }))
    }
  }
  place(parts, out.left() * 0.98)
  if (juicy && g.spines > 0.1) spines(out.left() * 0.95)
  /** Cushions of spines that stand out from the outline. The skin between them
   * shows its own in the shader. */
  function spines(room: number) {
    const area = stems.reduce((sum, x) => sum + (x.x.part ? 0 : x.long * x.r), 0)
    for (const { x, long, r } of stems) {
      if (x.part) continue
      const n = x.points.length - 1,
        ribs = Math.max(4, Math.round(g.ribs) || Math.round(6.283 / g.areole)),
        rows = Math.max(2, Math.round(long / (g.areole * r)))
      const many = Math.min(ribs * rows, Math.floor((room * long * r) / area))
      const flat = x.face ? 1 - g.flatten : 1
      for (let i = 0; i < many && out.left() > 0; i++) {
        // Spread evenly over the cushions there are.
        const q = Math.floor(((i + draw(x.key, 5000 + i)) * ribs * rows) / many)
        const t = Math.min(0.995, (Math.floor(q / ribs) + 0.5) / rows),
          w = ((q % ribs) * 6.283185307179586) / ribs
        const j = Math.min(n - 1, Math.floor(t * n)),
          u = t * n - j,
          way = unit(add(x.points[j + 1], x.points[j], -1))
        const a0 = x.face ?? beside(way),
          a = unit(add(a0, way, -dot(a0, way))),
          b = cross(way, a)
        const e: P = [0, 1, 2].map((z) => a[z] * cos(w) * flat + b[z] * sin(w)) as P,
          normal = unit([0, 1, 2].map((z) => (a[z] * cos(w)) / flat + b[z] * sin(w)) as P)
        const c = add(
          add(x.points[j], add(x.points[j + 1], x.points[j], -1), u),
          e,
          mix(x.radii[j], x.radii[j + 1], u),
        )
        const l = r * g.thorn * (0.75 + 0.35 * t) * 1.1
        const side = turn(unit(cross(normal, way)), normal, 3.14159 * draw(x.key, 7000 + i))
        ribbon(
          1,
          shows.spines,
          Math.floor(draw(x.key, 6000 + i) * 65535),
          4 + 7 * g.spines,
          1,
          (v) => ({ p: add(c, normal, l * v), across: side, half: l, n: normal, tone: 0.95 }),
        )
      }
    }
  }
  return {
    id: o.id,
    slot: o.slot,
    quads: out.quads(),
    data: out.data,
    reach: Math.max(0.02, boughs ? mix(out.reach, spread[o.species] * o.fullness, 0.35) : out.reach),
  }
}
/** Half width of a simple leaf at a share of its length, 1 at the widest. */
function outline(g: Genome, t: number) {
  const [m, power] = edgeOf(g),
    low = t / m,
    high = (1 - t) / (1 - m)
  return Math.max(
    0.02,
    t < m
      ? pow(Math.max(0.08, 1 - (1 - low) * (1 - low)), 0.6)
      : pow(1 - (1 - high) * (1 - high), power),
  )
}
