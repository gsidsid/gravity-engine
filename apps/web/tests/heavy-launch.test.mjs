// node --test apps/web/tests/heavy-launch.test.mjs
// Exercise the same production prototypes, detail factories and motion
// tracks that the renderer uploads. No canvas, clock or worker is needed.
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { test } from 'node:test'
import { createHash } from 'node:crypto'
import bounds from '../src/sandbox/launchworks/clearance.json' with { type: 'json' }

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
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
const { field } = await import('../src/sandbox/berths/reserve.ts')
const { heavyLaunch } = await import('../src/sandbox/launchworks/index.ts')
hooks.deregister()

function plan(theme, seed) {
  const yard = new Yard(new Works())
  heavyLaunch(yard, theme, seed)
  return Array.from(yard.parts())
}
function place([x, y, z, turn = 0, sx = 1, sy = 1, sz = 1]) {
  const c = Math.cos((turn * Math.PI) / 2),
    s = Math.sin((turn * Math.PI) / 2)
  return (u, h, v) => [x + u * sx * c + v * sz * s, y + h * sy, z - u * sx * s + v * sz * c]
}

test('Range 04 keeps its own two launch assemblies', () => {
  assert.equal(field('alpine').carrier, null)
  assert.equal(plan('alpine', 7).length, 0)
})

// Clip a triangle against the union of safety prisms. Merely checking the
// ends of a long hose or crane arm would miss a gap in the middle.
const tolerance = 0.002
function planes([x, z, rx, rz, h]) {
  return [
    [0, x + rx, 1],
    [0, x - rx, -1],
    [2, z + rz, 1],
    [2, z - rz, -1],
    [1, h, 1],
  ]
}
function covered(poly, boxes, start = 0) {
  box: for (let i = start; i < boxes.length; i++) {
    const box = boxes[i]
    let contained = true
    for (const [axis, limit, sign] of box) {
      let inside = 0
      for (const pt of poly) if (sign * (pt[axis] - limit) <= tolerance) inside++
      if (!inside) continue box
      if (inside < poly.length) contained = false
    }
    if (contained) return true
    // Split at the faces of this box. Only the outside portions need
    // further proof. A nonconvex union can accept a shared-edge triangle.
    for (const [axis, limit, sign] of box) {
      const inner = [],
        outer = []
      let a = poly[poly.length - 1],
        u = sign * (a[axis] - limit) - tolerance
      for (const b of poly) {
        const v = sign * (b[axis] - limit) - tolerance
        if (u > 0 !== v > 0) {
          const t = u / (u - v)
          const mid = a.map((x, j) => x + (b[j] - x) * t)
          inner.push(mid)
          outer.push(mid)
        }
        ;(v > 0 ? outer : inner).push(b)
        a = b
        u = v
      }
      if (outer.length && !covered(outer, boxes, i + 1)) return false
      if (!inner.length) return true
      poly = inner
    }
    return true
  }
  return false
}
test('the survey check rejects an unsupported span', () => {
  const triangle = [
    [-6, 1, 1],
    [5, 1, 2],
    [6, 2, 0],
  ]
  const posts = [
    [-6, 0, 2, 3, 4],
    [5, 0, 2, 3, 4],
  ].map(planes)
  assert.equal(covered(triangle, posts), false)
  assert.equal(covered(triangle, [...posts, planes([0, 0, 4, 3, 3])]), true)
})

for (const [theme, seed] of [
  ['ice', 50],
  ['badlands', 39],
]) {
  const chart = field(theme)
  const [x, z, r, h] = chart.carrier
  const boxes = bounds[theme].map(planes)
  const parts = plan(theme, seed)
  test(theme + ' launch faces, fixed lights and close fittings fit surveyed solids', (t) => {
    for (const [u, v, a, b, y] of bounds[theme]) {
      assert.ok(
        a > 0 && b > 0 && y > 0 && Math.abs(x - u) + a <= r && Math.abs(z - v) + b <= r && y <= h,
      )
      for (const [p, q] of [...chart.bays, ...chart.pads]) {
        assert.ok(Math.abs(p - u) > a + 108 || Math.abs(q - v) > b + 103)
      }
    }
    let distant = 0,
      close = 0,
      unique = 0,
      lights = 0
    const check = (name, model, poses) => {
      const solids = name.endsWith(' apron') ? [planes([x, z, r, r, 0.23])] : boxes
      const { idx, pos, norm } = model.g
      assert.ok(pos.length > 0 && pos.length % 3 === 0 && idx.length > 0 && idx.length % 3 === 0)
      assert.equal(pos.length, norm.length)
      for (let i = 0; i < norm.length; i += 3) {
        const length = Math.hypot(norm[i], norm[i + 1], norm[i + 2])
        if (!(Math.abs(length - 1) < 0.00001)) assert.fail(name + ' normal ' + i / 3)
      }
      // Mirroring wings and turning indexed hose rings must retain the
      // engine's clockwise front faces. Test this once in prototype space.
      for (let i = 0; i < idx.length; i += 3) {
        const a = idx[i] * 3,
          b = idx[i + 1] * 3,
          c = idx[i + 2] * 3
        const x = pos[b] - pos[a],
          y = pos[b + 1] - pos[a + 1],
          z = pos[b + 2] - pos[a + 2]
        const u = pos[c] - pos[a],
          v = pos[c + 1] - pos[a + 1],
          w = pos[c + 2] - pos[a + 2]
        const dot =
          (y * w - z * v) * norm[a] + (z * u - x * w) * norm[a + 1] + (x * v - y * u) * norm[a + 2]
        if (!(dot < 0)) assert.fail(name + ' has a degenerate or back-facing triangle ' + i / 3)
      }
      for (const pose of poses) {
        const world = place(pose)
        const points = []
        for (let i = 0; i < pos.length; i += 3) {
          const p = world(pos[i], pos[i + 1], pos[i + 2])
          if (!p.every(Number.isFinite) || p[1] < -tolerance) assert.fail(name + ' invalid vertex ' + p)
          points.push(p)
        }
        for (let i = 0; i < idx.length; i += 3) {
          const f = [points[idx[i]], points[idx[i + 1]], points[idx[i + 2]]]
          if (!covered(f, solids)) assert.fail(name + ' crosses survey ' + JSON.stringify(f))
        }
        for (const lamp of model.lamps) {
          const p = world(...lamp.at)
          if (!covered([p], solids) || lamp.size <= 0) assert.fail(name + ' invalid lamp ' + p)
        }
      }
      return (poses.length * idx.length) / 3
    }
    for (const { name, g, poses, detail } of parts) {
      const triangles = check(name, g, poses)
      unique += g.g.pos.length / 3
      distant += triangles
      lights += g.lamps.length * poses.length
      if (detail) {
        const high = new Works()
        detail.create(high)
        close += check(name + ' close', high, poses)
      } else close += triangles
    }
    t.diagnostic(JSON.stringify({ batches: parts.length, distant, close, unique, lights }))
    assert.ok(distant < 29000 && close < 82000 && unique < 43000)
    assert.ok(parts.length <= 15 && lights > 20 && close > distant)
    assert.ok(parts.some(({ name }) => name.includes('thrust bells')))
  })
  test(theme + ' machinery moves continuously inside the chart and seeks exactly', () => {
    let count = 0
    for (const { name, g, poses, tracks } of parts) {
      if (!tracks) continue
      for (const [i, path] of tracks.entries()) {
        let prev = poses[i]
        let excursion = 0
        const lo = [Infinity, Infinity, Infinity],
          hi = [-Infinity, -Infinity, -Infinity]
        const { pos } = g.g
        for (let k = 0; k < pos.length; k++) {
          const a = k % 3
          lo[a] = Math.min(lo[a], pos[k])
          hi[a] = Math.max(hi[a], pos[k])
        }
        for (let j = 0; j <= (theme === 'ice' ? 480 : 1344); j++) {
          const pose = path(j * 0.25)
          const delta = pose.map((u, k) => Math.abs(u - (prev[k] ?? 0)))
          assert.ok(
            delta.every((u) => Number.isFinite(u) && u < 7.6),
            name + ' continuity',
          )
          excursion = Math.max(excursion, ...pose.map((u, k) => Math.abs(u - (poses[i][k] ?? 0))))
          const world = place(pose)
          for (const u of [lo[0], hi[0]])
            for (const v of [lo[2], hi[2]]) {
              const p = world(u, hi[1], v)
              assert.ok(covered([p], boxes) && world(u, lo[1], v)[1] >= 0, name + ' at ' + j * 0.25)
            }
          prev = pose
        }
        assert.ok(excursion > 5, name + ' must move')
        assert.deepEqual(path(0), poses[i])
        const seen = path(42.875)
        path(9000)
        assert.deepEqual(path(42.875), seen)
        count++
      }
    }
    assert.ok(count >= 2)
  })
  if (theme === 'badlands')
    test('the hoist stays reeved and lifts clear before the bridge moves', () => {
      const path = (label) => parts.find(({ name }) => name.endsWith(label)).tracks[0]
      const trolley = path('bridge trolley'),
        hook = path('crane hook'),
        cable = path('reeving')
      const visited = new Set()
      for (let j = 0; j <= 1344; j++) {
        const t = j * 0.25
        const wheel = trolley(t),
          load = hook(t),
          rope = cable(t)
        for (const k of [0, 2]) {
          assert.equal(load[k], wheel[k])
          assert.equal(rope[k], wheel[k])
        }
        assert.ok(Math.abs(rope[1] - rope[5] - load[1]) < 1e-6)
        const berth = load[2] - z
        if (rope[5] > 39.001) assert.ok(berth === 33 || berth === 122)
        if (rope[5] > 267.99) visited.add(berth)
      }
      assert.deepEqual(visited, new Set([33, 122]))
    })
  test(theme + ' construction repeats by seed and changes with a different manifest', () => {
    function digest(list) {
      const hash = createHash('sha256')
      for (const { name, g } of list) {
        hash.update(name)
        hash.update(Buffer.from(new Float64Array(g.g.pos).buffer))
      }
      return hash.digest('hex')
    }
    assert.equal(digest(parts), digest(plan(theme, seed)))
    assert.notEqual(digest(parts), digest(plan(theme, seed + 173)))
  })
}
