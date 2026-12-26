// node --test apps/web/scripts/trackside-checks.mjs
// Exercise real schedules, the dolly and Babylon camera projection without a browser.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera.js'
import { Matrix, Quaternion as Q, Vector3 as V } from '@babylonjs/core/Maths/math.vector.js'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
  load(url, context, next) {
    if (url.endsWith('/sandbox/port/layout.json')) {
      const data = JSON.parse(readFileSync(new URL(url), 'utf8'))
      return { format: 'module', shortCircuit: true, source: 'export default ' + JSON.stringify(data) }
    }
    return next(url, context)
  },
})
const load = (path) => import('../src/sandbox/' + path + '.ts')
const [
  { Works },
  { Yard },
  { transit },
  { buildRoad },
  { traffic, assignedRole },
  { trackside },
  { dolly, mapLens },
  { RADIUS },
  { local },
  { approachFor },
  { transferQuays, masts, screens },
  { quayStations },
] = await Promise.all(
  [
    'port/kit',
    'port/fabrication',
    'copper/transit',
    'port/arcticTransit',
    'port/traffic',
    'view/trackside',
    'view/dolly',
    'simulation/schema',
    'simulation/frames',
    'simulation/worlds',
    'port/layout',
    'port/logistics',
  ].map(load),
).finally(() => hooks.deregister())

const view = { alpha: 1.292, beta: 1.288, radius: 68, roll: -0.048, fov: 0.816 }
const bounds = { width: 1440, height: 900, left: 73, top: 51 }
const base = 180,
  foot = 13
function lensAt(alt, level = 2) {
  return dolly(
    level,
    view,
    mapLens(),
    local([RADIUS, 0, 0]),
    Q.Identity(),
    alt,
    alt - base + foot,
    V.Zero(),
    bounds.width / bounds.height,
  )
}

// Retain callback identity and capture phase so a teardown regression cannot
// pass by deleting a different listener with the same name.
function target() {
  const listeners = new Map()
  return {
    addEventListener(type, fn, capture = false) {
      assert.ok(!listeners.has(type))
      listeners.set(type, { fn, capture })
    },
    removeEventListener(type, fn, capture = false) {
      assert.deepEqual(listeners.get(type), { fn, capture })
      listeners.delete(type)
    },
    send(type, event) {
      listeners.get(type).fn(event)
    },
    assertEmpty() {
      assert.equal(listeners.size, 0)
    },
  }
}

function watch({ role, scene = {}, camera = {}, reduced = false }, check) {
  const host = { dataset: {}, classList: { contains: () => false } }
  const canvas = {
    ...target(),
    parentElement: host,
    measures: 0,
    getBoundingClientRect() {
      this.measures++
      return bounds
    },
  }
  const keys = target()
  const globals = {
    window: keys,
    matchMedia: () => ({ matches: reduced }),
    location: { search: role ? '?follow=' + role : '' },
  }
  const saved = new Map(
    Object.keys(globals).map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]),
  )
  try {
    for (const [name, value] of Object.entries(globals))
      Object.defineProperty(globalThis, name, { value, configurable: true })
    const cam = trackside(scene, camera, canvas)
    try {
      check(cam, host.dataset, keys, canvas)
    } finally {
      cam.dispose()
      assert.equal(host.dataset.follow, undefined)
      keys.assertEmpty()
      canvas.assertEmpty()
    }
  } finally {
    for (const [name, descriptor] of saved) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor)
      else delete globalThis[name]
    }
  }
}

const quaySolids = [
  ...transferQuays,
  ...masts,
  ...screens,
  ...quayStations()
    .filter(([kind]) => kind === 'lift')
    .map(([, x, y, z]) => [x, z, 1.9, 3.1, y + 6]),
]
const polarLights = [-1, 1].flatMap((side) =>
  Array.from({ length: 19 }, (_, i) => [85 * side, 158 * (i - 9), 1.4, 2.8, 25]),
)
const dispatchLights = [-1, 1].flatMap((side) =>
  Array.from({ length: 13 }, (_, i) => [77 * side, 45 * (i - 6), 0.72, 1.5, 13]),
)
// The camera swings aside only for a wall within its boom, plus the taper
// that anticipates a bend.
const besideWall = (walls, x, z, range) =>
  walls.some(([a, b, w, d]) => Math.abs(a - x) - w < range + 4 && Math.abs(b - z) - d < range + 30)

// The usual view from beside and above a truck, one metre from it.
const defaultEye = new V(
  Math.sin(1.064) * Math.cos(0.262),
  Math.sin(0.262),
  Math.cos(1.064) * Math.cos(0.262),
)

const sites = [
  ['Copper', transit, 0, 0, 6, dispatchLights],
  ['Frost', buildRoad, -2800, -2750, 7, polarLights],
  ['Range', traffic, -1800, 160, 6, quaySolids],
]
for (const [site, routes, x, z, count, walls] of sites) {
  test(site + ' keeps a single truck in focus through seeks, rebases and ship climb', (t) => {
    const fleet = { routes: routes(new Yard(new Works())), base }
    const roles = new Set(fleet.routes.map(assignedRole))
    assert.ok(!roles.has(undefined))
    assert.equal(roles.size, count)
    let error = 0,
      free = 0
    const samples = [
      [0, x, z, 930],
      [71, -2799, -60, 380],
      [587.7, 7842, -4124, 3901],
      [25, 1587, 319, 8200],
      [0, x, z, 930],
    ]
    for (const role of roles)
      watch({ role }, (cam, dataset, keys) => {
        const distance = (f) => {
          const [u, h, v] = f(0)
          return Math.hypot(u - x, v - z, h + 1.61 + base - 930 - foot)
        }
        const subject = fleet.routes
          .filter((f) => assignedRole(f) === role)
          .sort((a, b) => distance(a) - distance(b))[0]
        for (const [time, east, south, alt] of samples) {
          const lens = lensAt(alt),
            [u, h, v, turn = 0] = subject(time)
          const focus = new V(u - east, h + 1.61 + base - alt - foot, v - south)
          const center = lens.center.clone(),
            eye = lens.view.eye.clone()
          assert.ok(cam.apply(lens, view, fleet, [east, south], alt + foot, time, 0.016, 2, true))
          assert.equal(dataset.follow, role)
          assert.ok(Math.abs(lens.range - ({ carrier: 20, tug: 12.8 }[role] ?? 15.7)) < 1e-8)
          assert.ok(
            V.Distance(lens.center, center.add(eye.subtract(lens.view.eye).scale(1 / RADIUS))) < 1e-12,
          )
          assert.equal(lens.height, (lens.center.length() - 1) * RADIUS)
          assert.ok(lens.height < 7500 && lens.range < 11500, 'view must keep the port enabled')
          const projected = lens.view.eye.add(lens.view.nose.scale(lens.range))
          error = Math.max(error, V.Distance(focus, projected))
          assert.ok(error < 1e-8, role)
          // Invert the yard's quarter-turn pose. Turning the truck must not
          // change the view relative to its body without another pilot input.
          const back = lens.view.eye.subtract(focus)
          const relative = V.TransformNormal(back, Matrix.RotationY((-turn * Math.PI) / 2))
          const drift = V.Distance(relative, defaultEye.scale(lens.range))
          if (drift > 1e-5) assert.ok(besideWall(walls, u, v, lens.range), 'camera drift on ' + role)
          else free++
        }
        let consumed = false
        keys.send('keydown', {
          code: 'Escape',
          stopImmediatePropagation() {
            consumed = true
          },
        })
        assert.ok(consumed)
        assert.equal(dataset.follow, undefined)
        assert.equal(cam.apply(lensAt(930), view, fleet, [x, z], 930 + foot, 0, 0.016, 2, true), false)
      })
    assert.ok(free >= (roles.size * samples.length) / 2, 'the usual view must stay the usual view')
    t.diagnostic(roles.size * samples.length + ' locks, maximum focus error ' + error + ' m')
  })
}

test('normal motion eases back to the pilot target, leaving the next frame untouched', () => {
  const fleet = { routes: transit(new Yard(new Works())), base }
  watch({ role: 'carrier' }, (cam, dataset) => {
    const frame = (lens) => cam.apply(lens, view, fleet, [0, 0], 930 + foot, 0, 1 / 60, 2, true)
    const focus = (lens) => lens.view.eye.add(lens.view.nose.scale(lens.range))
    const pilot = focus(lensAt(930))
    const locked = lensAt(930)
    assert.ok(frame(locked))
    let previous = V.Distance(focus(locked), pilot)
    cam.abandon()
    let moving = 0
    for (let i = 0; i < 60; i++) {
      const lens = lensAt(930)
      if (!frame(lens)) {
        assert.deepEqual(lens, lensAt(930))
        assert.equal(dataset.follow, undefined)
        break
      }
      const distance = V.Distance(focus(lens), pilot)
      assert.ok(distance < previous && distance > 0)
      assert.ok(Math.abs(lens.view.nose.length() - 1) < 1e-10)
      assert.ok(Math.abs(V.Dot(lens.view.nose, lens.view.roof)) < 1e-10)
      previous = distance
      moving++
    }
    assert.ok(moving > 1 && moving < 60)
  })
})

test('a displaced canvas and off-centre live camera pick the moving target only in exterior view', () => {
  const engine = new NullEngine({ renderWidth: 1920, renderHeight: 1200 })
  const scene = new Scene(engine)
  try {
    scene.useRightHandedSystem = true
    const routes = transit(new Yard(new Works()))
    const fleet = { routes, base },
      time = 71
    const truck = routes.find((f) => assignedRole(f) === 'carrier')
    const [east, h, south] = truck(time),
      alt = base + 4
    const point = new V(0, h + 1.61 + base - alt - foot, 0)
    const camera = new ArcRotateCamera('probe', 2.3, 1.26, 42, point.clone(), scene)
    camera.minZ = 0.16
    camera.maxZ = 52000
    camera.fov = 0.69
    camera.targetScreenOffset.set(4, 2)
    scene.updateTransformMatrix(true)
    const viewport = camera.viewport.toGlobal(bounds.width, bounds.height)
    const p = V.Project(point, Matrix.Identity(), scene.getTransformMatrix(), viewport)
    assert.ok(p.z > 0 && p.z < 1 && Math.abs(p.x - bounds.width / 2) > 60)
    const hit = { clientX: bounds.left + p.x, clientY: bounds.top + p.y, button: 0 }
    watch({ scene, camera, reduced: true }, (cam, dataset, keys, canvas) => {
      function frame(level = 2, height = alt, enabled = true) {
        return cam.apply(
          lensAt(height, level),
          view,
          fleet,
          [east, south],
          height + foot,
          time,
          0.016,
          level,
          enabled,
        )
      }
      for (const params of [[1.86], [2.12], [2, 8200], [2, alt, false]]) {
        assert.equal(frame(...params), false)
        canvas.send('dblclick', hit)
        assert.equal(frame(), false)
      }
      canvas.send('dblclick', { ...hit, button: 2 })
      assert.equal(
        cam.apply(lensAt(alt), view, fleet, undefined, alt + foot, time, 0.016, 2, true),
        false,
      )
      canvas.send('dblclick', hit)
      assert.equal(canvas.measures, 0, 'excluded picks must skip projection entirely')
      assert.equal(frame(), false)
      function select() {
        canvas.send('dblclick', hit)
        const lens = lensAt(alt)
        assert.ok(cam.apply(lens, view, fleet, [east, south], alt + foot, time, 0.016, 2, true))
        assert.equal(dataset.follow, 'carrier')
        assert.ok(V.Distance(point, lens.view.eye.add(lens.view.nose.scale(lens.range))) < 1e-8)
      }
      select()
      assert.equal(canvas.measures, 1)
      canvas.send('dblclick', hit)
      assert.equal(frame(), false)
      for (const code of ['KeyW', 'Space', 'ShiftLeft', 'KeyQ']) {
        select()
        keys.send('keydown', { code, altKey: true })
        assert.ok(frame())
        keys.send('keydown', { code })
        assert.equal(dataset.follow, undefined)
        assert.equal(frame(), false)
      }
      select()
      assert.equal(
        cam.apply(
          lensAt(alt),
          view,
          { routes: [...routes], base },
          [east, south],
          alt + foot,
          time,
          0.016,
          2,
          true,
        ),
        false,
        'fleet replacement must release the old route',
      )
      assert.equal(dataset.follow, undefined)
    })
  } finally {
    scene.dispose()
    engine.dispose()
  }
})

// Independent finite-segment slab test against the authored shells. Checking
// the eye alone would miss a narrow post between it and the selected tractor.
function clearRay(a, b, obstacles) {
  for (const [x, z, w, d, top] of obstacles) {
    if (Math.min(a.y, b.y) > top + 0.18 || Math.abs(a.x - x) > w + 21 || Math.abs(a.z - z) > d + 21)
      continue
    let lo = 0,
      hi = 1
    for (const [start, end, center, radius] of [
      [a.x, b.x, x, w + 0.18],
      [a.y, b.y, top / 2, top / 2 + 0.18],
      [a.z, b.z, z, d + 0.18],
    ]) {
      const delta = end - start
      if (Math.abs(delta) < 1e-10) {
        if (Math.abs(start - center) > radius) hi = -1
        continue
      }
      const p = (center - radius - start) / delta,
        q = (center + radius - start) / delta
      lo = Math.max(lo, Math.min(p, q))
      hi = Math.min(hi, Math.max(p, q))
    }
    if (lo <= hi) assert.fail('sightline entered wall at ' + [x, z] + ' between ' + a + ' and ' + b)
  }
}

for (const [mission, routes, solids] of [
  ['spaceport', traffic, quaySolids],
  ['snowport', buildRoad, polarLights],
  ['dustport', transit, dispatchLights],
])
  test(mission + ' keeps every numbered follow link off the quay and lights', (t) => {
    const fleet = { routes: routes(new Yard(new Works())), base }
    const { east, south, height } = approachFor(mission)
    const chart = new V(east, height + foot, south)
    const point = (route, time) => {
      const [x, y, z] = route(time)
      return new V(x, y + 1.61, z)
    }
    const rank = (f) => V.DistanceSquared(chart, point(f, 0))
    let links = 0,
      shots = 0,
      rerouted = 0,
      open = 0
    for (const role of new Set(fleet.routes.map(assignedRole))) {
      const matches = fleet.routes
        .filter((f) => assignedRole(f) === role)
        .sort((a, b) => rank(a) - rank(b))
      assert.ok(matches.length > 1)
      for (const [n, route] of matches.entries())
        watch({ role: role + '.' + n }, (cam, dataset) => {
          let initial
          links++
          for (const time of [0, 1, 3, 7, 10, 191.5, 0]) {
            const lens = lensAt(base + height)
            assert.ok(
              cam.apply(lens, view, fleet, [east, south], base + height + foot, time, 0.016, 2, true),
            )
            assert.equal(dataset.follow, role)
            const eye = chart.add(lens.view.eye)
            const aim = point(route, time)
            assert.ok(V.Distance(eye.add(lens.view.nose.scale(lens.range)), aim) < 1e-8)
            clearRay(aim, eye, solids)
            const az = ((route(time)[3] ?? 0) * Math.PI) / 2 + 1.064
            const raw = new V(
              Math.sin(az) * Math.cos(0.262),
              Math.sin(0.262),
              Math.cos(az) * Math.cos(0.262),
            )
            const diverted = V.Distance(raw, lens.view.nose.negate()) > 1e-8
            if (diverted) rerouted++
            if (time === 0) {
              if (diverted)
                assert.ok(besideWall(solids, aim.x, aim.z, lens.range), 'keep open default composition')
              else if (n === 0) open++
              initial ??= eye
              assert.ok(V.Distance(eye, initial) < 1e-9, 'stable after backward seek')
            }
            shots++
          }
        })
    }
    assert.equal(links, fleet.routes.length)
    // Most of the first links, seen twice at the start, keep the usual view.
    assert.ok(open >= 8, 'open first links: ' + open)
    if (mission !== 'dustport') assert.ok(rerouted > 0)
    t.diagnostic(links + ' links, ' + shots + ' rays, ' + rerouted + ' shoulder corrections')
  })

test('manual orbit remains continuous through a wall-facing level view and recovers on open road', (t) => {
  const route = traffic(new Yard(new Works())).find((f) => {
    const [x, , z] = f(0)
    return assignedRole(f) === 'tanker' && Math.abs(x + 99.5) < 0.01 && z < -590 && z > -700
  })
  assert.ok(route)
  const fleet = { routes: [route], base }
  watch({ role: 'tanker' }, (cam) => {
    const pose = (time, v = view) => {
      const lens = lensAt(base)
      assert.ok(cam.apply(lens, v, fleet, [0, 0], base, time, 1 / 60, 2, true))
      const [x, y, z] = route(time)
      const at = new V(x, y + 1.61, z)
      const back = lens.view.eye.subtract(at)
      assert.ok(Math.abs(back.length() - 15.7) < 1e-8)
      assert.ok(V.Distance(back, lens.view.nose.scale(-lens.range)) < 1e-8)
      clearRay(at, lens.view.eye, transferQuays)
      return back.normalize()
    }
    const initial = pose(0)
    assert.ok(initial.y < 0.55, 'clear the wall without jumping to a top view')
    function movement(count, sample) {
      let previous = sample(0),
        largest = 0
      for (let step = 1; step <= count; step++) {
        const next = sample(step)
        largest = Math.max(largest, V.Distance(next, previous))
        previous = next
      }
      return largest
    }
    // Travel through both ends of a quay, then orbit the stationary truck
    // through the wall normal and the opposite unobstructed runway side.
    const auto = movement(50 * 60, (i) => pose(i / 60 - 20))
    const orbit = (i) =>
      pose(0, { ...view, alpha: view.alpha + (i * Math.PI) / 180, beta: view.beta + 0.262 })
    const manual = movement(360, orbit)
    assert.ok(auto < 0.04 && manual < 0.13, 'angular jump ' + [auto, manual])
    assert.ok(V.Distance(orbit(0), orbit(360)) < 1e-8)
    assert.ok(orbit(150).x > 0.95, 'free orbit toward runway')
    assert.ok(V.Distance(pose(0), initial) < 1e-10)
    t.diagnostic(
      'peak angular steps in degrees ' +
        [auto, manual].map((u) => ((Math.asin(u / 2) * 360) / Math.PI).toFixed(3)),
    )
  })
})
