// node --test apps/web/tests/frontage.test.mjs
// Inspect the real manufactured parts, not a second visual model.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

const loader = registerHooks({
  resolve(specifier, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (specifier.startsWith('@babylonjs/core/') && !specifier.endsWith('.js')) specifier += '.js'
      if (/^\.\.?\//.test(specifier) && !/[.](ts|json)$/.test(specifier)) specifier += '.ts'
    }
    return next(specifier, context)
  },
  load(url, context, next) {
    if (url.endsWith('/sandbox/port/layout.json'))
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export default ' + readFileSync(new URL(url), 'utf8'),
      }
    return next(url, context)
  },
})
const { Yard } = await import('../src/sandbox/port/fabrication.ts')
const { Works } = await import('../src/sandbox/port/kit.ts')
const { selectedStand } = await import('../src/sandbox/berths/operations.ts')
const { field } = await import('../src/sandbox/berths/reserve.ts')
const { Inlay, area, octagon } = await import('../src/sandbox/frontage/inlay.ts')
const { outlines } = await import('../src/sandbox/frontage/sign.ts')
const { gallery, bed } = await import('../src/sandbox/frontage/section.ts')
const { fieldEdge } = await import('../src/sandbox/frontage/rim.ts')
const { markings } = await import('../src/sandbox/frontage/landing.ts')
const { footprint, socket, table } = await import('../src/sandbox/frontage/transfer.ts')
const { centres } = await import('../src/sandbox/frontage/guides.ts')
const { flightTerrace, survey: plans } = await import('../src/sandbox/frontage/index.ts')
loader.deregister()

const close = (a, b, tolerance = 0.00001) =>
  assert.ok(Math.abs(a - b) <= tolerance, `${a} outside ${b} ±${tolerance}`)
test('letters are coplanar cuts with intact counters and no duplicated ink', () => {
  const shape = octagon(0, 0, 18, 12, 4)
  for (const id of ['R1', 'R2', 'R3', 'A', 'B', 'C', 'LIFT']) {
    const shop = new Inlay(shape, 0)
    let ink = 0
    for (const profile of outlines(id).paths) {
      ink += 64 * Math.abs(area(profile))
      shop.cut(
        profile.map(([x, y]) => [x * 8, y * 8]),
        0xfffeec,
      )
    }
    const total = shop.cells.reduce((s, c) => s + area(c.points), 0)
    const coverage = shop.cells.filter((c) => c.color).reduce((s, c) => s + area(c.points), 0)
    close(total, area(shape))
    close(coverage, ink)
  }
})
test('paint stops at the bevel and cannot seal a recessed light', () => {
  const shape = octagon(0, 0, 16, 12, 3)
  const shop = new Inlay(shape, 0)
  for (const t of [-1, 1]) shop.stroke([-20, -15 * t], [20, 15 * t], 0.74, 0xffffff)
  const lamp = octagon(0.33, 0.23, 1.13, 0.36, 0.1)
  shop.cut(lamp, null)
  assert.throws(() => shop.stroke([-1, 0], [1, 0], 1, 1), /after all surface paint/)
  close(
    shop.cells.reduce((s, c) => s + area(c.points), 0),
    area(shape) - area(lamp),
  )
  for (const cell of shop.cells)
    for (const [x, z] of cell.points) assert.ok(Math.abs(x) + Math.abs(z) <= 25.0001)
})
function sectionHeights(mesh, x, z) {
  const { pos, idx } = mesh.g
  const hits = []
  for (let j = 0; j < idx.length; j += 3) {
    const [a, b, c] = idx.slice(j, j + 3).map((i) => pos.slice(3 * i, 3 * i + 3))
    const e = b[0] - a[0],
      f = b[2] - a[2],
      h = c[0] - a[0],
      k = c[2] - a[2]
    const det = e * k - h * f
    if (Math.abs(det) < 1e-12) continue
    const u = ((x - a[0]) * k - (z - a[2]) * h) / det
    const v = ((z - a[2]) * e - (x - a[0]) * f) / det
    if (u < 0 || v < 0 || u + v > 1) continue
    hits.push(a[1] + u * (b[1] - a[1]) + v * (c[1] - a[1]))
  }
  return hits
}

test('the lens, drain and forged crossbar have real depth, with no cover mesh', () => {
  const part = new Works()
  gallery(part, true)
  const floor = (x, d) => Math.max(...sectionHeights(part, x, -d))
  close(floor(0.7, bed.lamp), 0)
  assert.ok(floor(0.051, bed.lamp + 0.063) < -0.001)
  assert.ok(floor(0.09, bed.tie + 0.07) < -0.063)
  assert.ok(floor(0.1, bed.tie) < 0 && floor(0.1, bed.tie) > -0.035)
  assert.ok(floor(0.041, bed.gutter - 0.054) < -0.08)
})

function survey(seed = 29) {
  const works = new Works()
  const yard = new Yard(works)
  flightTerrace(yard, seed)
  return { works, parts: Array.from(yard.parts()) }
}
function levels(part) {
  const batches = [part.g]
  if (part.detail) {
    const close = new Works()
    part.detail.create(close)
    batches.push(close)
  }
  return batches
}
test('all component triangles have finite metric positions and consistent outward normals at both distances', () => {
  const { parts } = survey()
  for (const part of parts)
    for (const { g } of levels(part)) {
      const { pos, idx, norm } = g
      assert.ok(pos.length > 0 && idx.length > 0)
      assert.ok(pos.every(Number.isFinite) && norm.every(Number.isFinite), part.name)
      assert.equal(pos.length, norm.length)
      for (let j = 0; j < idx.length; j += 3) {
        const i = idx[j] * 3,
          k = idx[j + 1] * 3,
          l = idx[j + 2] * 3
        const a = pos[k] - pos[i],
          b = pos[k + 1] - pos[i + 1],
          c = pos[k + 2] - pos[i + 2]
        const u = pos[l] - pos[i],
          v = pos[l + 1] - pos[i + 1],
          w = pos[l + 2] - pos[i + 2]
        const x = b * w - c * v,
          y = c * u - a * w,
          z = a * v - b * u
        if (!(Math.hypot(x, y, z) > 1e-9 && x * norm[i] + y * norm[i + 1] + z * norm[i + 2] < 0))
          assert.fail(`${part.name} at triangle ${j / 3}`)
      }
    }
})

test('restoring a chart reproduces the placement, installed optics and both mesh levels', () => {
  function digest() {
    const { works, parts } = survey()
    const hash = createHash('sha256').update(JSON.stringify(works.lamps))
    for (const p of parts) {
      hash.update(p.name).update(JSON.stringify(p.poses))
      for (const { g, lamps } of levels(p)) {
        hash
          .update(JSON.stringify(lamps))
          .update(new Float64Array(g.pos))
          .update(new Uint32Array(g.idx))
      }
    }
    return hash.digest('hex')
  }
  assert.equal(digest(), digest())
})

test('charted flight surfaces lose exactly the area occupied by installed hardware', () => {
  for (const plan of plans()) {
    const { deck, sockets, lifts, outlets } = markings(plan, 77)
    const opening =
      sockets.length * 1.52 * 0.9 +
      lifts.length * area(footprint(table, [0, 0])) +
      outlets.length * area(footprint(socket, [0, 0]))
    close(
      area(fieldEdge(plan)),
      opening + deck.cells.reduce((sum, c) => sum + area(c.points), 0),
      0.00008,
    )
    assert.equal(sockets.length, plan.id === 2 ? 44 : 56)
    assert.equal(lifts.length, 2)
    assert.equal(outlets.length, 4)
    // A local point inside each actual opening must see no backing
    // surface. This also catches accidental reinstatement of decal layers.
    const g = new Works()
    deck.render(g, plan.id)
    for (const [x, z] of [...lifts, ...outlets, ...sockets.map((s) => [s.x, s.z])]) {
      assert.deepEqual(sectionHeights(g, x + 0.013, z + 0.021), [])
    }
    for (const x of plan.id === 2 ? [0] : centres) {
      close(Math.max(...sectionHeights(g, x + 0.041, -0.013)), 0)
      // Full 16-m clearance remains inside the drop-ship survey.
      if (plan.id !== 2) assert.ok(Math.abs(x) + 16 <= plan.radius)
    }
  }
})

test('both levels and all chart-facing edges respect the chamfer, rise and swing clearance', () => {
  const { parts } = survey()
  const envelope = field('alpine').terraces
  let triangles = 0
  for (const part of parts) {
    triangles += (part.poses.length * part.g.g.idx.length) / 3
    for (const { g } of levels(part))
      for (const [x, y, z, turn = 0, sx = 1] of part.poses) {
        const [a, b, u, v, c, h] = envelope.find(
          ([a, b, u, v]) => Math.abs(x - a) <= u && Math.abs(z - b) <= v,
        )
        const cos = Math.cos(turn * Math.PI * 0.5),
          sin = Math.sin(turn * Math.PI * 0.5)
        for (let i = 0; i < g.pos.length; i += 3) {
          const e = Math.abs(x - a + sx * cos * g.pos[i] + sin * g.pos[i + 2])
          const d = Math.abs(z - b - sx * sin * g.pos[i] + cos * g.pos[i + 2])
          if (
            e > u + 1e-6 ||
            d > v + 1e-6 ||
            e + d > u + v - c + 1e-6 ||
            y + g.pos[i + 1] > h + 0.028
          ) {
            assert.fail(part.name + ' overrun at ' + [e, d, y + g.pos[i + 1]])
          }
        }
      }
  }
  assert.ok(triangles <= 60000, 'deployed terrace triangle budget is ' + triangles)
})

test('all approach and stop lights have a unique socket and point the pilot to a landing axis', () => {
  const { works, parts } = survey()
  const hardware = new Set()
  for (const part of parts.filter((p) => p.name.includes('inset'))) {
    for (const [x, h, z] of part.poses) hardware.add([x, h, z].join())
  }
  assert.equal(hardware.size, works.lamps.length)
  for (const {
    at: [x, y, z],
    mode,
  } of works.lamps) {
    assert.ok(hardware.delete([x, y - 0.018, z].join()))
    assert.ok(mode === 0 || mode === 2 || (mode >= 3 && mode < 3.34))
  }
  for (const plan of plans()) {
    const { sockets } = markings(plan, 1)
    // Different surfacing dates must not move the approaches.
    assert.deepEqual(sockets, markings(plan, 2).sockets)
    const lanes = plan.id === 2 ? [0] : centres
    for (const x of lanes)
      for (const sign of [-1, 1]) {
        const line = sockets.filter(
          (s) => Math.abs(s.x - x - sign * (plan.id === 2 ? 21 : 13.75)) < 0.001,
        )
        assert.equal(line.length, plan.id === 2 ? 6 : 4)
        for (let i = 1; i < line.length; i++) {
          assert.ok(line[i].z > line[i - 1].z && line[i].mode > line[i - 1].mode)
        }
      }
  }
})

test('every pilot choice centres on its own surface, including the two outer aircraft', () => {
  const mission = 'spaceport'
  for (const p of plans()) {
    const id = 'R' + p.id
    for (const [i, offset] of centres.entries()) {
      const stand = id + ['-A', '', '-C'][i]
      const selected = selectedStand({ mission, stand })
      if (p.id === 2 && offset) {
        assert.equal(selected, undefined)
        continue
      }
      assert.equal(selected.x, p.x + offset)
      assert.equal(selected.z, p.z)
      assert.equal(selected.deck, p.rise)
      assert.equal(selected.radius, offset ? 16 : p.radius)
    }
  }
})
test('a folded or nonfinite stencil cannot damage an already machined surface', () => {
  const d = new Inlay(octagon(0, 0, 6, 6, 1), 0)
  const before = d.cells
  assert.throws(
    () =>
      d.cut(
        [
          [0, 0],
          [2, 0],
          [0.5, 0.5],
          [0, 2],
        ],
        1234,
      ),
    /convex/,
  )
  assert.throws(
    () =>
      d.cut(
        [
          [0, 0],
          [Infinity, 0],
          [0, 2],
        ],
        1234,
      ),
    /finite/,
  )
  assert.equal(d.cells, before)
})
