import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fall } from './curve.ts'
import { cell, quads, decode, surveyLevel } from './tile.ts'
import { patchHeight, project, transitions, writeHeights } from './morph.ts'

const side = quads + 1
const tile = (
  level,
  x,
  z,
  terrain = (u, v) => 180 + 32 * Math.sin((Math.PI * u) / 16) * Math.cos((Math.PI * v) / 16),
) => {
  const step = cell * 2 ** level
  const heights = Float32Array.from({ length: side * side }, (_, k) =>
    terrain((x * quads + (k % side)) * step, (z * quads + Math.floor(k / side)) * step),
  )
  return { level, x, z, heights }
}
const split = (t, f) =>
  [0, 1, 2, 3].map((k) => tile(t.level - 1, t.x * 2 + (k & 1), t.z * 2 + (k >> 1), f))
const close = (a, b, eps = 0.0004) => assert.ok(Math.abs(a - b) <= eps, `${a} differs from ${b}`)

test('on-demand contact samples match every CPU knot across skipped reads, reversals and chart changes', () => {
  const root = tile(1, 0, 0), kids = split(root)
  const reference = transitions(), live = transitions(undefined, () => true)
  let moving = 0, reversed = 0
  for (const track of [reference, live]) track.choose([root])
  for (let frame = 0; frame < 124; frame++) {
    const target = frame < 6 || frame >= 11 && frame < 22 ? kids : [root]
    for (const track of [reference, live]) {
      track.advance((frame % 3 ? 1 : 2) / 60, 119, 123)
      track.choose(target)
    }
    assert.equal(live.moving, reference.moving)
    for (const [t, p] of live.shown) {
      const expected = reference.shown.get(t).heights
      if (!p.spring) { assert.deepEqual(p.heights, expected); continue }
      moving++
      if (p.spring.velocity) reversed++
      for (const k of [0,97,1023,expected.length - 1]) assert.equal(p.spring.at(k), expected[k])
      if (frame % 7 === 0) assert.deepEqual(p.spring.read(), expected)
    }
    if (frame === 5 || frame === 14) {
      const next = transitions(), control = transitions()
      for (const track of [next,control]) track.choose(kids)
      next.inherit(live.shown)
      control.inherit(reference.shown)
      for (const t of kids) assert.deepEqual(next.shown.get(t).heights, control.shown.get(t).heights)
    }
  }
  assert.ok(moving && reversed && !live.moving)
})

test('projected vertices follow the exact previously rasterized diagonal, including curvature', () => {
  const source = tile(
    5,
    -1,
    0,
    (x, z) => 100 + 30 * Math.sin(0.0031 * x) + 21 * Math.cos(0.002 * z + 0.001 * x),
  )
  const x0 = 347,
    z0 = 267
  for (const t of [tile(4, -2, 0), tile(4, -1, 1), tile(0, -32, 0), tile(0, -1, 31)]) {
    const h = project(t, source, source.heights)
    const drop = (x, z) => fall(Math.hypot(x - x0, z - z0))
    const step = cell * 2 ** source.level
    const raw = (i, j) =>
      source.heights[j * side + i] - drop((source.x * quads + i) * step, (source.z * quads + j) * step)
    for (let j = 0; j <= quads; j++)
      for (let i = 0; i <= quads; i++) {
        const x = (t.x * quads + i) * cell * 2 ** t.level,
          z = (t.z * quads + j) * cell * 2 ** t.level
        const u = x / step - source.x * quads,
          v = z / step - source.z * quads
        const a = Math.min(quads - 1, Math.floor(u)),
          b = Math.min(quads - 1, Math.floor(v))
        const f = u - a,
          g = v - b
        const y =
          f + g <= 1
            ? (1 - f - g) * raw(a, b) + f * raw(a + 1, b) + g * raw(a, b + 1)
            : (f + g - 1) * raw(a + 1, b + 1) + (1 - g) * raw(a + 1, b) + (1 - f) * raw(a, b + 1)
        close(h[j * side + i] - drop(x, z), y)
      }
  }
})

test('refine, reverse a retreat and finally merge without an instantaneous height change', (t) => {
  const root = tile(1, 0, 0),
    kids = split(root),
    tracker = transitions()
  const key = 9 + 10 * side,
    crest = kids[0].heights[key]
  const coarse = project(kids[0], root, root.heights)[key]
  const live = () => tracker.shown.get(kids[0])?.heights[key] ?? coarse
  const set = (tiles) => {
    const before = live()
    tracker.choose(tiles)
    close(live(), before)
  }
  let peak = 0
  function move(n, tiles) {
    for (let k = 0; k < n; k++) {
      const y = live()
      tracker.advance(1 / 60)
      tracker.choose(tiles)
      peak = Math.max(peak, Math.abs(live() - y))
      if (tracker.shown.has(kids[0]))
        for (let i = 0; i < side; i++) {
          const value = (q, k) => tracker.shown.get(kids[q]).heights[k]
          close(value(0, i * side + quads), value(1, i * side))
          close(value(0, side * quads + i), value(2, i))
        }
    }
  }
  tracker.choose([root])
  set(kids)
  close(live(), coarse)
  move(60, kids)
  close(live(), crest)
  set([root])
  move(6, [root])
  assert.equal(tracker.shown.size, 4)
  set(kids)
  move(60, kids)
  close(live(), crest)
  set([root])
  move(60, [root])
  assert.equal(tracker.shown.size, 1)
  close(live(), coarse)
  const instant = Math.abs(crest - coarse)
  assert.ok(instant > 31 && peak < instant * 0.13)
  t.diagnostic(
    `60 Hz crest, immediate ${instant.toFixed(3)} m, largest eased step ${peak.toFixed(3)} m`,
  )
})

test('a stronger neighbour holds each finer edge even if it arrives two levels later', () => {
  const f = (x, z) => 110 + 23 * Math.sin(z * 0.11) + 13 * Math.cos(0.04 * x + 0.051 * z)
  const left = tile(2, -1, 0, f),
    right = tile(2, 0, 0, f),
    east = split(right, f).flatMap((n) => split(n, f)),
    west = split(left, f)
  const track = transitions()
  track.choose([left, right])
  const edge = (tiles) => {
    for (const n of east.filter((t) => t.x === 0)) {
      const neighbour = tiles.find((t) => t.x === -1 && n.z >> t.level === t.z)
      const height = track.shown.get(neighbour).heights
      const projected = project({ ...n, x: -1 }, neighbour, height)
      for (let k = 0; k < side; k++)
        close(track.shown.get(n).heights[k * side], projected[k * side + quads])
    }
  }
  for (let frame = 0; frame < 105; frame++) {
    const side = frame < 10 || frame >= 38 ? [left] : west
    track.choose([...side, ...east])
    track.advance(1 / 60)
    edge(track.shown.has(left) ? [left] : west)
  }
})

test('newly clipped vertices and the skirting ring move with their triangles', () => {
  const n = side * side,
    data = new Uint8Array(12 + 36 * n)
  new DataView(data.buffer).setUint32(0, n, true)
  const t = tile(0, 0, 0, (x, z) => 10 + x + 2 * z)
  const source = decode(data, t, () => 0).position
  const positions = new Float32Array(source.length + 6)
  positions.set(source)
  positions.set([3, 1000, 4, 11, 1000, 14], source.length)
  writeHeights(t, positions, t.heights)
  assert.equal(positions[source.length + 1], 21)
  assert.equal(positions[source.length + 4], 49)
  for (let i = n * 3; i < source.length; i += 3)
    close(positions[i + 1] - source[i + 1], 10 + source[i] + 2 * source[i + 2])
})

test('Badlands-style blade ridges cannot leave a vertical wall between delayed patches', (t) => {
  // A sharp ridge crosses x = 0 halfway between two coarse samples. A
  // curtain many storeys high used to be exposed at a loaded neighbour.
  const ridge = (x, z) =>
    450 +
    177 * Math.exp(-(((z - 640 - 0.07 * x) / 85) ** 2)) +
    17 * Math.cos(x * 0.006 + z * 0.013) +
    13 * Math.sin(z * 0.029)
  const west = tile(5, -1, 0, ridge),
    east = tile(5, 0, 0, ridge)
  const left = split(west, ridge),
    right = split(east, ridge).flatMap((n) => split(n, ridge))
  const along = right.filter((n) => n.x === 0),
    track = transitions()
  const before = project({ ...along[0], x: -1 }, west, west.heights)
  const old = Math.abs(before[10 * side + quads] - along[0].heights[10 * side])
  assert.ok(old > 120)
  track.choose([west, east])
  let gap = 0,
    shoulder = 0
  for (let frame = 0; frame < 160; frame++) {
    // A delayed western group catches up while the eye banks, retreats,
    // then arrives again. Inspect every rendered boundary through the turn.
    const western = frame < 35 || (frame >= 48 && frame < 85) ? [west] : left
    const desired = [...western, ...right]
    track.choose(desired)
    track.advance(frame % 3 === 0 ? 1 / 15 : 1 / 60)
    const visible = track.shown.has(west) ? [west] : left
    for (const p of along) {
      const n = visible.find((t) => t.x === -1 && p.z >> (t.level - p.level) === t.z)
      const edge = project({ ...p, x: -1 }, n, track.shown.get(n).heights)
      const h = track.shown.get(p).heights
      if (frame === 34 && p === along[0]) shoulder = Math.abs(h[10 * side] - h[10 * side + 1])
      for (let z = 0; z <= quads; z++)
        gap = Math.max(gap, Math.abs(h[z * side] - edge[z * side + quads]))
    }
  }
  assert.equal(track.moving, 0)
  assert.ok(gap < 0.001, 'edge separated by ' + gap + ' m')
  assert.ok(shoulder < old * 0.18, 'the nearest row must not turn into a cliff')
  t.diagnostic(
    'first row ' +
      shoulder.toFixed(2) +
      ' m, exposed boundary, old ' +
      old.toFixed(2) +
      ' m, largest during movement ' +
      gap.toFixed(6) +
      ' m',
  )
})

test('large frame times never skip from the displayed terrain straight to its replacement', () => {
  for (const hz of [10, 20, 30, 60, 120]) {
    const base = tile(1, 0, 0),
      fine = split(base),
      track = transitions()
    track.choose([base])
    track.choose(fine)
    const k = 9 + 10 * side,
      h = () => track.shown.get(fine[0]).heights[k]
    const full = Math.abs(h() - fine[0].heights[k])
    let peak = 0
    for (let frame = 0; frame < 2 * hz; frame++) {
      const y = h()
      track.advance(1 / hz)
      peak = Math.max(peak, Math.abs(h() - y))
    }
    assert.equal(track.moving, 0)
    assert.ok(peak < full * 0.35, 'largest ' + hz + ' Hz update ' + peak)
  }
})

test('an isolated slow turn shares the ridge change and pays the full interval back on the next draw', () => {
  const base = tile(1, 0, 0)
  const fine = split(base)
  const track = transitions()
  track.choose([base])
  track.choose(fine)
  const state = track.shown.get(fine[0])
  const age = () => state.age
  track.advance(1 / 60)
  const before = age()
  track.advance(0.25)
  close(age() - before, 1 / 30, 1e-9)
  track.advance(1 / 60)
  close(age() - before, 0.05 + 1 / 60, 1e-9)
  // Continuous 30 Hz work must keep up. No catch-up spike on reversal.
  for (let i = 0; i < 12; i++) track.advance(1 / 30)
  close(age(), 0.475, 1e-9)
  const shown = state.heights.slice()
  track.choose([base])
  assert.deepEqual(track.shown.get(fine[0]).heights, shown)
  for (let i = 0; i < 18; i++) track.advance(0.1)
  assert.equal(track.moving, 0)
})

test('time compression preserves the retirement distance without carrying it into a stop', () => {
  const base = tile(1, 0, 0)
  const fine = split(base)
  const track = transitions()
  track.choose([base])
  track.choose(fine)
  const state = track.shown.get(fine[0])
  track.advance(.0125)
  track.advance(.0125, undefined, undefined, 107 / 3000)
  close(state.age, .0125 + 107 / 3000, 1e-9)
  track.advance(.0125)
  close(state.age, .025 + 107 / 3000, 1e-9)
  track.advance(0, undefined, undefined, 107 / 1500)
  close(state.age, .075 + 107 / 3000, 1e-9)
})

test('the landing patch follows the moving terrain only in its outer ring', () => {
  const bounds = [-128, 256, 128, 512]
  for (const current of [120, 165, 194, 153]) {
    const outside = () => current
    close(patchHeight(180, outside, -128, 400, bounds), current)
    close(patchHeight(180, outside, 0, 512, bounds), current)
    close(patchHeight(180, outside, 0, 256 + 256 * 0.045, bounds), (current + 180) / 2)
    close(patchHeight(180, outside, 90, 294, bounds), 180)
    close(patchHeight(180, outside, 0, 384, bounds), 180)
  }
})

test('a replacement survey inherits an interrupted transition, including a coarser edge', () => {
  const mountain = (x, z) => 1200 + 31 * Math.sin(0.007 * x + 0.012 * z) + 18 * Math.cos(0.038 * z)
  const left = tile(2, -1, 0, mountain), right = tile(2, 0, 0, mountain)
  const prior = transitions(), next = transitions()
  const west = split(left, mountain), east = split(right, mountain)
  prior.choose([left, right])
  prior.choose([...west, right])
  prior.advance(0.03)
  const source = west.map(n => prior.shown.get(n).heights.slice())
  const rest = east.flatMap(n => split(n, mountain))
  next.choose([...west, ...rest])
  assert.ok(next.fits(prior.shown, -50, 418))
  next.inherit(prior.shown)
  for (const [k, n] of west.entries()) assert.deepEqual(next.shown.get(n).heights, source[k])
  for (const n of rest) {
    const from = project(n, right, prior.shown.get(right).heights)
    const h = next.shown.get(n).heights
    for (let k = 0; k < h.length; k++) close(h[k], from[k])
  }
  prior.dispose()
  for (let frame = 0; frame < 60; frame++) {
    next.advance(1/30, 0, 418)
    for (const n of rest.filter(t => t.x === 0)) {
      const w = west.find(t => t.x === -1 && t.z === (n.z >> 1))
      const near = project({ ...n, x: -1 }, w, next.shown.get(w).heights)
      for (let j = 0; j < side; j++) close(next.shown.get(n).heights[j * side], near[j * side + quads])
    }
  }
  assert.equal(next.moving, 0)
})

test('no downgrade in the landing footprint and no missing knots on a distant retreat', () => {
  const coarse = tile(3, -1, -1, () => 463)
  const prior = transitions(), next = transitions()
  const ridge = (x, z) => 183 + x * 0.005 - z * 0.002
  const children = split(coarse, ridge).flatMap(t => split(t, ridge))
  prior.choose(children)
  next.choose([coarse])
  assert.equal(next.fits(prior.shown, -150, -150), false)
  assert.equal(next.fits(prior.shown, 125, 75), false)
  assert.equal(next.fits(prior.shown, 1024, 2000), true)
  next.inherit(prior.shown)
  assert.deepEqual(next.shown.get(coarse).heights, tile(3, -1, -1, ridge).heights)
  for (let i = 0; i < 60; i++) next.advance(1 / 30)
  assert.equal(next.moving, 0)
  assert.equal(next.shown.get(coarse).heights, coarse.heights)
})

test('a port projects all four roots at their own coordinates and never reads past a contact tile', () => {
  const level = surveyLevel(true), track = transitions(level)
  const relief = (x, z) => 200 + x * 0.0006 + z * 0.0004
  const roots = [-1, 0].flatMap((x) => [-1, 0].map((z) => tile(level, x, z, relief)))
  track.choose(roots)
  const children = roots.map((root) => split(root, () => 15))
  track.choose(children.flat())
  for (const [i, family] of children.entries())
    for (const child of family)
      assert.deepEqual(
        track.shown.get(child).heights,
        project(child, roots[i], roots[i].heights),
      )
  track.dispose()

  const left = tile(0, -1, 193, relief)
  const right = tile(level, 0, 0, relief)
  const gap = transitions(level)
  gap.choose([left, right])
  const h = gap.shown.get(left).heights
  assert.ok(h.every(Number.isFinite))
  for (let j = 0; j <= quads; j++) {
    const z = (left.z * quads + j) * cell
    const frac = z / (cell << level) % 1
    close(h[j * side + quads], relief(0, z) - fall(cell << level) * frac * (1 - frac))
  }
  gap.dispose()
})

test('a real sibling replaces a fixed survey at the same spacing, including after a recenter', () => {
  const ridge = (x,z) => 440 + 23 * Math.sin((x + z) / 64)
  const temporary = (x,z) => 330 + 37 * Math.cos((x - z) / 130)
  const rough = split(tile(3,-1,0), temporary).map(t => ({ ...t, provisional: true }))
  const exact = split(tile(3,-1,0), ridge)
  const current = transitions(), fresh = transitions()
  current.choose(rough)
  const source = current.shown.get(rough[0]).heights.slice()
  current.choose([exact[0], ...rough.slice(1)])
  assert.deepEqual(current.shown.get(exact[0]).heights, source)
  const check = (chart, left, right) => {
    const h = chart.shown.get(left).heights, g = chart.shown.get(right).heights
    for (let i = 0; i < side; i++) close(h[i * side + quads], g[i * side])
  }
  for (let i = 0; i < 6; i++) {
    current.advance(1 / 45)
    check(current, exact[0], rough[1])
    check(current, rough[2], rough[3])
  }
  fresh.choose(exact)
  fresh.inherit(current.shown)
  for (let k = 0; k < exact.length; k++)
    assert.deepEqual(fresh.shown.get(exact[k]).heights, current.shown.get(k ? rough[k] : exact[0]).heights)
  current.dispose()
  for (let i = 0; i < 60; i++) {
    fresh.advance(1 / 30)
    check(fresh, exact[0], exact[1])
    check(fresh, exact[2], exact[3])
  }
  for (const t of exact) assert.deepEqual(fresh.shown.get(t).heights, t.heights)
})
