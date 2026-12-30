import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'

// Load the same terminal builders as the browser, without a renderer.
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
const { intercityPlan, intercity, intercityNetwork } =
  await import('../src/sandbox/metropolis/intercity/index.ts')
const { guideway, deckHalf, railHeight, gauge } =
  await import('../src/sandbox/metropolis/intercity/survey.ts')
const { service } = await import('../src/sandbox/metropolis/intercity/service.ts')
const { shuttleDuty } = await import('../src/sandbox/metropolis/intercity/feeder.ts')
const { deck, deckSections } = await import('../src/sandbox/metropolis/intercity/structure.ts')
const { bearings, radius } = await import('../src/sandbox/metropolis/intercity/bearings.ts')
const { pitch } = await import('../src/sandbox/dispatch/platforms.ts')
const { reserves } = await import('../src/sandbox/metropolis/intercity/reserves.ts')
const { surveyConcourse } = await import('../src/sandbox/metropolis/concourse/survey.ts')
const { decodeSite } = await import('../src/sandbox/simulation/sites.ts')
const { regionalTransit, surveyTransit, transitContact } =
  await import('../src/sandbox/metropolis/index.ts')
const { driveHeight, street, local, boarding, nose, taxiStalls, parking, roadCenter, shuttleBay } =
  await import('../src/sandbox/metropolis/concourse/access.ts')
const { initSync, landscape, site_plan, ground_seat } = await import('../src/pkg/gravity.js')
const { siteFor, worldFor } = await import('../src/sandbox/simulation/worlds.ts')
const { designSeed } = await import('../src/sandbox/simulation/home.ts')
const { goTo } = await import('../src/sandbox/simulation/body.ts')
const { unpack, seating, unseat } = await import('../src/sandbox/simulation/survey.ts')
const { elevation } = await import('../src/sandbox/simulation/relief.ts')
const rail = JSON.parse(readFileSync(new URL('../src/sandbox/urban/rail.json', import.meta.url)))
hooks.deregister()
initSync({ module: readFileSync(new URL('../src/pkg/gravity_bg.wasm', import.meta.url)) })

const sample = {
  seed: 441,
  points: [
    [-950, 0],
    [0, 0],
    [870, 0],
  ],
  stops: [0, 1, 2],
}
const valley = {
  seed: 441,
  points: [
    [-4840, -2360],
    [-4400, -1680],
    [-3990, -765],
    [-3730, 130],
    [-3300, 850],
    [-2850, 1650],
    [-2470, 2870],
    [-2600, 4400],
    [-2770, 5950],
    [-2810, 7200],
    [-3220, 8640],
  ],
  stops: [0, 2, 4, 7, 10],
}
const flat = () => 0
const coast = () => true
const close = (a, b, delta = 1e-6) =>
  assert.ok(Math.abs(a - b) <= delta, a + ' != ' + b + ' (tol ' + delta + ')')
const level = guideway(sample, flat)
const slope = (x, z) => 0.015 * x + 0.019 * z + 18 * Math.sin(x * 0.0023) + 7 * Math.cos(z * 0.0017)
const graded = guideway(valley, slope)
test('platforms are flat, at the surveyed point, and aligned over the whole station', () => {
  const { stations, clearance } = intercityPlan([sample], flat)
  assert.deepEqual(
    stations.map(({ x, z }) => [x, z]),
    sample.points,
  )
  close(stations[1].y, railHeight)
  close(stations[1].y + 1.166, 12.6)
  close(clearance(70, 0), -deckHalf)
  close(clearance(12, 6.66), 0.235)
  assert.ok(clearance(17, 442) > 100)
  for (const g of [level, graded]) {
    for (const s of g.stations) {
      for (let j = -84; j <= 84; j++) {
        if (s.distance + j < 0 || s.distance + j > g.length) continue
        const p = g.at(s.distance + j)
        close(p.x, s.x + j * Math.cos(s.turn))
        close(p.z, s.z + j * Math.sin(s.turn))
        close(p.grade, 0)
        close(p.y, s.y)
      }
    }
  }
  assert.throws(() =>
    guideway(
      {
        seed: 1,
        points: [
          [5, 0],
          [5, 0],
        ],
      },
      flat,
    ),
  )
  assert.throws(() =>
    guideway(
      {
        seed: 1,
        points: [
          [5, 0],
          [160, 0],
        ],
      },
      flat,
    ),
  )
  assert.throws(() =>
    guideway(
      {
        seed: 1,
        points: [
          [5, 0],
          [220, 0],
          [5, 0],
        ],
      },
      flat,
    ),
  )
})

test('terrain and both shoulders stay clear across the full surveyed valley on the live WASM world', (t) => {
  const map = unpack(landscape(JSON.stringify(worldFor({ mission: 'spaceport' })), false, 0, 0))
  const ground = (x, z) => elevation(map, x, z) - 180
  const g = guideway(valley, ground)
  let min = Infinity,
    hi = 0,
    sag = 0,
    rate = 0
  for (let d = 0; d < g.length; d += 1.3) {
    const p = g.at(d),
      before = g.at(d - 0.02),
      after = g.at(d + 0.02)
    for (const z of [-deckHalf, 0, deckHalf]) {
      const h = p.y - ground(p.x - p.s * z, p.z + p.c * z)
      min = Math.min(min, h)
      hi = Math.max(hi, h)
    }
    sag = Math.max(sag, Math.abs(after.grade - before.grade) / 0.04)
    rate = Math.max(rate, Math.abs(p.grade))
  }
  t.diagnostic(JSON.stringify({ length: g.length, min, hi, sag, rate }))
  assert.ok(min > 10.1)
  assert.ok(rate < 0.043)
  assert.ok(sag < 0.0021)
})

// Exercise actual station drives in the existing world sweep. A schedule
// must survive seeking across midnight without rotating the body or
// opening its doors on the traffic side.
function checkShuttle(court, run, stop, plan) {
  const duty = shuttleDuty(court, run, stop)
  const { at, period, berth, span, start } = duty
  const { frame } = court
  const [east, south] = local(frame, berth, boarding)
  const distance = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])
  const heading = (p, q) => Math.cos(((p[3] - q[3]) * Math.PI) / 2)
  for (const offset of duty.offsets) {
    const t = duty.call.centre + offset
    const vehicle = at(t)
    const curb = vehicle.reverse ? -1 : 1
    close(vehicle.body[0], east)
    close(vehicle.body[2], south)
    close(vehicle.slide, 0.777)
    const platform = run.body[2](t)
    assert.ok(distance(platform, run.doors[0][2](t)) > 1.12)
    close(distance(duty.leaf(-curb, 1)(t), vehicle.body), 0)
    close(distance(duty.leaf(curb, 1)(t), vehicle.body), Math.hypot(0.777, 0.117))
    close(distance(vehicle.body, at(t - period).body), 0)
    assert.deepEqual(vehicle, at(t))
    const a = at(start + offset - 0.0001),
      b = at(start + offset)
    close(heading(a.body, b.body), 1)
    close(distance(a.body, b.body), 0)
    close(a.turn, b.turn)
    close(a.meters, b.meters)
  }
  const parked = taxiStalls(court.site.seed).map(({ x, z }) => local(frame, x, z))
  const downstream = at(start + span + 6)
  if (court.path.length) {
    const end = court.path.at(-1)
    assert.ok(Math.hypot(end.x - downstream.body[0], end.z - downstream.body[2]) > 18)
    close(downstream.slide, 0.777)
  } else {
    const [x, z] = local(frame, shuttleBay, roadCenter + parking)
    close(downstream.body[0], x)
    close(downstream.body[2], z)
    close(downstream.slide, 0)
  }
  close(heading(downstream.lights, at(start + span + 15).lights), -1)
  // A conservative pair of bounding discs includes both cars at full
  // steering lock. Check every 0.2 s including the steeper approaches.
  for (let t = start; t < start + span; t += 0.2) {
    const { body, plug } = at(t)
    const prev = at(t - 0.1).body,
      next = at(t + 0.1).body
    assert.ok(body.every(Number.isFinite))
    assert.ok(plan.clearance(body[0], body[2]) > 4)
    for (const [x, z] of parked) assert.ok(Math.hypot(body[0] - x, body[2] - z) > 6.7)
    const x = (body[0] - frame.x) * Math.cos(frame.turn) + (body[2] - frame.z) * Math.sin(frame.turn)
    const z = (body[2] - frame.z) * Math.cos(frame.turn) - (body[0] - frame.x) * Math.sin(frame.turn)
    if (Math.abs(x) < 17 && z > 0) {
      const yaw = (body[3] * Math.PI) / 2 + frame.turn
      const half = 1.35 * Math.abs(Math.sin(yaw)) + 2.66 * Math.abs(Math.cos(yaw))
      assert.ok(z - half > nose + 0.225)
    }
    if (plug > 0) close(distance(prev, next), 0)
    assert.ok(distance(prev, next) <= 2.81)
    const acceleration = Math.hypot(...[0, 1, 2].map((j) => 100 * (prev[j] + next[j] - 2 * body[j])))
    assert.ok(acceleration < 2.8)
  }
}

for (const globe of [false, true]) {
  const file = globe ? 'globe-contact.json' : 'contact.json'
  const contact = JSON.parse(
    readFileSync(new URL('../src/sandbox/metropolis/intercity/' + file, import.meta.url)),
  )
  for (const mission of ['spaceport', 'dustport', 'snowport']) {
    const world = worldFor(globe ? { mission, ...siteFor(mission) } : { mission })
    const id = globe ? [world.theme, world.seed, ...world.place].join('/') : world.theme
    test(id + ' has a trunk, road-connected port stops and surveyed pickup courts', (t) => {
      assert.ok(contact[id], 'Missing contact bake in ' + file)
      checkRegion(t, world, mission, contact[id])
    })
  }
}

function checkRegion(t, world, mission, { seed, boxes, lots }) {
  // Match the worker and contact compiler. Interpolated station elevations
  // and road exits depend on this planet's curvature.
  goTo(world)
  t.after(() => goTo())
  const recipe = JSON.stringify(world)
  const site = decodeSite(site_plan(recipe))
  const { east, south, vertices } = unpack(landscape(recipe, false, 0, 0))
  const { step, half, rows } = seating
  const seat = { step, ...unseat(ground_seat(recipe, step / 8, half, 0, rows, 0, 0)) }
  assert.equal(seat.heights.length, rows * rows)
  const data = {
    ...world,
    seed: designSeed(world),
    axis: east,
    south,
    vertices,
    districts: site.districts,
    roads: site.roads,
    seat,
  }
  assert.equal(seed, data.seed)
  // Check the contacts actually emitted by WASM. Injecting fixture rows
  // here could hide a stale build or a lookup on the wrong planet.
  for (const [current, expected] of [
    [site.stationBoxes, boxes],
    [site.stationLots, lots],
  ]) {
    assert.equal(current?.length, expected.length)
    for (const [i, row] of current.entries()) row.forEach((v, k) => close(v, expected[i][k], 1e-8))
  }
  // Feeding the worker's own output back into the chart must leave
  // both rail reservations and the entrance connections intact.
  const { network: plan, stations, access } = surveyTransit(data, site)
  const reserved = rail[world.globe ? 'globe/' + world.theme : world.theme]
  assert.equal(plan.guides.length, 2)
  // The same design seed can serve two different mountain ranges. Verify
  // every stop against the reservation the worker used to lay the roads.
  for (const [i, guide] of plan.guides.entries()) {
    assert.equal(guide.stations.length, reserved[i].stops.length)
    for (const [j, { x, z }] of guide.stations.entries()) {
      const [east, south] = reserved[i].stops[j]
      close(east, x, 0.05001)
      close(south, z, 0.05001)
    }
  }
  assert.equal(stations.length, mission === 'snowport' ? 7 : 6)
  assert.equal(access.courts.length, stations.length)
  assert.ok(access.paths.length >= 2)
  assert.equal(access.lots.length, lots.length)
  for (const [i, lot] of access.lots.entries()) {
    assert.equal(lot.length, 14)
    lot.forEach((v, k) => close(v, lots[i][k], 0.000051))
  }
  // A service road or footing can move without changing any storefront.
  // Check the live landscape against every baked solid at the chart's
  // actual precision, including narrow rotation coefficients.
  const live = transitContact(data, site).boxes
  assert.equal(live.length, boxes.length)
  for (const [i, box] of live.entries()) {
    assert.equal(box.length, 8)
    box.forEach((v, k) => close(v, boxes[i][k], Math.abs(v) < 1 ? 5.1e-9 : 0.000051))
  }
  const runs = plan.guides.flatMap((g, i) => [service(g, -1, i === 0), service(g, 1)])
  for (const [i, s] of stations.entries()) {
    const court = access.courts.find((c) => c.site === s)
    assert.ok(court && court.lots.length)
    const { line, stop } = plan.stations[i]
    checkShuttle(court, runs[line * 2 + (s.seed & 1)], stop, plan)
    if (plan.stations[i].line === 0) assert.ok(court.path.length, 'near-port stop has no road exit')
    assert.ok(
      boxes.some(
        ([x, z, , , y, h]) =>
          Math.abs(x - s.x) < 0.001 && Math.abs(z - s.z) < 0.001 && y < s.base && y + h >= s.base,
      ),
    )
  }
  for (const path of access.paths) {
    for (const [i, p] of path.entries()) {
      assert.ok(plan.airClear(p.x, p.z, p.y))
      assert.ok(plan.streetClear(p.x, p.z, street, true))
      if (i) assert.ok(Math.abs(p.y - path[i - 1].y) <= 0.10601 * (p.d - path[i - 1].d))
    }
    const p = path.at(-1)
    for (const k of [-street, 0, street]) {
      const deck = plan.roadDeck(p.x - k * p.s, p.z + k * p.c)
      assert.ok(Number.isFinite(deck))
      close(driveHeight(p, k), deck + 0.019, 0.0121)
    }
  }
  assert.ok(
    plan.guides.some((g) => g.length >= 5000 && g.length <= 13000),
    mission + ' trunk',
  )
  let count = 0,
    clearance = Infinity,
    span = 0
  for (const [i, g] of plan.guides.entries()) {
    for (const s of g.stations) {
      assert.equal(s.line, i)
      assert.ok(plan.clear(s.x, s.z, 108))
      for (const design of ['arcade', 'exchange']) {
        const report = surveyConcourse(s, design, plan.ground)
        assert.ok(report.fit)
        clearance = Math.min(clearance, report.clearance)
      }
      close(plan.clearance(s.x, s.z), -deckHalf, 1e-4)
    }
    for (const p of g.nodes) {
      assert.ok(plan.landside(p.x, p.z, deckHalf + 4))
      assert.ok(p.y - plan.ground(p.x, p.z) > 10)
      assert.ok(Math.abs(p.grade) <= 0.043)
    }
    const piers = bearings(g, plan.ground, plan.clear)
    for (const [j, b] of piers.entries()) {
      if (j) span = Math.max(span, b.distance - piers[j - 1].distance)
      for (const foot of b.feet) {
        assert.ok(plan.clear(foot.x, foot.z, radius))
        assert.ok(!plan.supports(foot.x, foot.z, 0.1))
        count++
      }
    }
  }
  t.diagnostic(
    JSON.stringify({
      mission,
      lengths: plan.guides.map((g) => g.length),
      stops: plan.stations.length,
      courts: access.courts.length,
      driveways: access.paths.length,
      feet: count,
      clearance,
      span,
    }),
  )
  assert.ok(clearance > 0.39)
  assert.ok(span < 119)
}

test('site charts reserve actual rotated blocks and road headroom while allowing footpaths to the curb', () => {
  const axis = Float64Array.from({ length: 41 }, (_, i) => 1000 * (i - 20))
  const vertices = new Float32Array(4 * axis.length ** 2).fill(150)
  const data = {
    axis,
    vertices,
    seed: 7,
    theme: 'alpine',
    port: true,
    districts: [],
    roads: [],
    seat: { step: 16, heights: Float32Array.from([8, 9, 10, 20, 21, 22, 32, 33, 34]) },
  }
  const road = { a: [7200, 8020], b: [7200, 8120], half: 12, endHalf: 12, deck: [155, 160] }
  const block = [8000, 8000, 60, 8, 150, 12, Math.SQRT1_2, Math.SQRT1_2, 1, 0, 2, 0]
  const site = { version: 1, central: [], districts: [], roads: [road], urban: [block] }
  const r = reserves(data, site, (x, z, d) => Math.hypot(x - 8120, z - 8180) < d + 5)
  assert.ok(!r.landside(8028, 7972, 1))
  assert.ok(r.landside(8028, 8028, 1))
  assert.ok(!r.landside(8121, 8181, 3))
  assert.ok(r.landside(7200, 8070, 2) && !r.clear(7200, 8070, 2))
  close(r.formation(7200, 8070), 158.6)
  close(r.ground(7200, 8070), 150)
  close(r.ground(0, 0), 21)
  close(r.ground(8, 8), 27.5)
  const unsafe = intercityNetwork(data, site, () => true)
  assert.equal(unsafe.guides.length, 0)
  assert.equal(unsafe.stations.length, 0)
  assert.equal(unsafe.clearance(0, 0), Infinity)
})

test('common rail profile is closed, has valid normal winding and keeps every join within 15 mm', (t) => {
  const spine = deckSections(graded)
  let j = 1,
    worst = 0
  for (const p of graded.nodes) {
    while (spine[j].d < p.d) j++
    const a = spine[j - 1],
      b = spine[j],
      k = (p.d - a.d) / (b.d - a.d)
    const error = ['x', 'y', 'z'].map((key) => p[key] - (a[key] + k * (b[key] - a[key])))
    worst = Math.max(worst, Math.hypot(...error))
  }
  assert.ok(worst <= 0.015)
  const { idx, pos, norm } = deck(graded).g
  const edges = new Map()
  const corner = (i) => pos[i * 3] + ':' + pos[i * 3 + 1] + ':' + pos[i * 3 + 2]
  let rolled = 0
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3,
      b = idx[i + 1] * 3,
      c = idx[i + 2] * 3
    const u = pos[b] - pos[a],
      v = pos[b + 1] - pos[a + 1],
      w = pos[b + 2] - pos[a + 2]
    const p = pos[c] - pos[a],
      q = pos[c + 1] - pos[a + 1],
      r = pos[c + 2] - pos[a + 2]
    const dot =
      (v * r - w * q) * norm[a] + (w * p - u * r) * norm[a + 1] + (u * q - v * p) * norm[a + 2]
    if (!(dot < -1e-10)) rolled++
    for (let k = 0; k < 3; k++) {
      const x = corner(idx[i + k]),
        y = corner(idx[i + ((k + 1) % 3)])
      const key = x < y ? x + ' ' + y : y + ' ' + x
      if (edges.has(key)) edges.delete(key)
      else edges.set(key, 1)
    }
  }
  t.diagnostic(JSON.stringify({ triangles: idx.length / 3, worst, rolled, openEdges: edges.size }))
  assert.equal(rolled, 0)
  assert.equal(edges.size, 0)
})

test('station supports leave a centre passage, move around crossing roads and straddle parallel ones', () => {
  const center = level.stations[1].distance
  const plain = bearings(level, flat, coast)
  const under = plain.filter((x) => Math.abs(x.distance - center) < 83)
  assert.deepEqual(
    under.map((x) => Math.round(x.distance - center)),
    [-38, 38],
  )
  const crossing = plain.find((x) => !x.station).at.x
  const clear = (x, z, r) =>
    Math.abs(x - crossing) > 6 + r && (x < 200 || x > 480 || Math.abs(z) > 9 + r)
  const placed = bearings(level, flat, clear)
  assert.ok(placed.some((b) => b.feet.length === 2))
  for (const b of placed)
    for (const p of b.feet) {
      assert.ok(clear(p.x, p.z, radius))
      assert.ok(b.at.y - p.level > 7)
    }
  assert.equal(placed.length, plain.length)
  for (const b of bearings(graded, slope, coast))
    for (const p of b.feet) {
      assert.ok(p.level > slope(p.x, p.z))
      assert.ok(p.bottom < slope(p.x, p.z))
    }
})

test('dwell, sliding plugs and wheel positions remain coherent through stops, bends and rewinds', (t) => {
  let maxGap = 0,
    top = 0,
    accel = 0
  for (const side of [-1, 1]) {
    const train = service(graded, side, true)
    assert.equal(train.body.length, 5)
    assert.equal(train.calls.length, 2 * (graded.stations.length - 1))
    for (const index of [0, graded.stations.length - 1]) {
      const stop = train.calls[index]
      for (const offset of [-0.35, 0.35]) {
        const time = stop.centre + offset
        const forward = (index === 0) === offset > 0
        assert.deepEqual(train.head(time), train.body[forward ? 0 : 4](time))
        assert.deepEqual(train.tail(time), train.body[forward ? 4 : 0](time))
      }
    }
    for (const call of train.calls) {
      const s = graded.stations[call.stop],
        m = call.centre
      const p = train.body[2](m)
      close(p[0], s.x - side * gauge * Math.sin(s.turn))
      close(p[1], s.y)
      close(p[2], s.z + side * gauge * Math.cos(s.turn))
      for (let j = 0; j < train.body.length; j++) {
        const pos = train.body[j](m)
        const at = train.body[j](m + 2)
        for (let k = 0; k < 3; k++) close(pos[k], at[k])
        for (const group of train.doors) {
          const moving = group[j](m)
          close(
            (moving[2] - pos[2]) * Math.cos(s.turn) - (moving[0] - pos[0]) * Math.sin(s.turn),
            side * 0.176,
          )
          const shut = group[j](m + 0.5 * call.dwell - 0.65)
          for (let k = 0; k < 3; k++) close(pos[k], shut[k])
        }
      }
    }
    for (let m = -0.37; m < train.period; m += 0.31) {
      const pos = train.body.map((fn) => fn(m))
      for (let j = 1; j < pos.length; j++) {
        const a = pos[j - 1],
          b = pos[j]
        maxGap = Math.max(maxGap, Math.abs(Math.hypot(a[0] - b[0], a[2] - b[2], a[1] - b[1]) - pitch))
      }
      const v = train.body[2]
      const p = v(m),
        a = v(m - 0.1),
        b = v(m + 0.1),
        later = v(m + train.period)
      for (let j = 0; j < 3; j++) close(p[j], later[j])
      top = Math.max(top, Math.hypot(...[0, 1, 2].map((j) => (b[j] - a[j]) * 5)))
      accel = Math.max(accel, Math.hypot(...[0, 1, 2].map((j) => (b[j] + a[j] - 2 * p[j]) * 100)))
      assert.deepEqual(p, v(m))
    }
  }
  t.diagnostic(JSON.stringify({ maxGap, top, accel }))
  assert.ok(top <= 53.08 && top > 38)
  assert.ok(accel < 2.4)
  assert.ok(maxGap < 0.009)
})

test('the renderer selects local mechanical detail, keeps both tracks on replay and releases its own draws', async (t) => {
  const { NullEngine } = await import('@babylonjs/core/Engines/nullEngine.js')
  const { Scene } = await import('@babylonjs/core/scene.js')
  const { TransformNode } = await import('@babylonjs/core/Meshes/transformNode.js')
  const { FreeCamera } = await import('@babylonjs/core/Cameras/freeCamera.js')
  const { Vector3 } = await import('@babylonjs/core/Maths/math.vector.js')
  const { StandardMaterial } = await import('@babylonjs/core/Materials/standardMaterial.js')
  const engine = new NullEngine()
  const scene = new Scene(engine)
  const root = new TransformNode('test', scene)
  const material = new StandardMaterial('station metal', scene)
  const camera = new FreeCamera('trackside', new Vector3(0, 13, -9), scene)
  camera.setTarget(new Vector3(34, 13, -4))
  const start = scene.meshes.length
  const line = intercity(scene, root, [sample], flat, coast, {
    material,
    apron: material,
    street: material,
  })
  try {
    assert.equal(line.runs.length, 2)
    assert.equal(line.stations.length, 3)
    line.update(0, camera.position)
    const draw = (name) => scene.meshes.find((m) => m.name.includes(name))
    const clamp = draw('rail anchors')
    assert.ok(clamp.isVisible && clamp.thinInstanceCount > 60)
    const limit = clamp.thinInstanceCount
    const active = scene.meshes.filter((m) => m.isVisible && m.name.startsWith('Intercity'))
    t.diagnostic(
      JSON.stringify(
        active.map((m) => [m.name.split(' • ')[1], m.thinInstanceCount, m.getTotalIndices() / 3]),
      ),
    )
    assert.ok(active.length < 26)
    camera.position.set(0, 1432, -1370)
    line.update(240.2, camera.position)
    assert.equal(clamp.isVisible, false)
    camera.position.set(0, 13, -9)
    line.update(0, camera.position)
    assert.equal(clamp.isVisible, true)
    assert.equal(clamp.thinInstanceCount, limit)
  } finally {
    line.dispose()
    assert.equal(scene.meshes.length, start)
    assert.ok(scene.materials.includes(material))
    assert.equal(root.isDisposed(), false)
    scene.dispose()
    engine.dispose()
  }
})

test('regional host mounts both lines, switches entire stations together and releases the shared scene', async () => {
  const { NullEngine } = await import('@babylonjs/core/Engines/nullEngine.js')
  const { Scene } = await import('@babylonjs/core/scene.js')
  const { TransformNode } = await import('@babylonjs/core/Meshes/transformNode.js')
  const { FreeCamera } = await import('@babylonjs/core/Cameras/freeCamera.js')
  const { Vector3 } = await import('@babylonjs/core/Maths/math.vector.js')
  const { StandardMaterial } = await import('@babylonjs/core/Materials/standardMaterial.js')
  const engine = new NullEngine()
  const scene = new Scene(engine)
  try {
    const root = new TransformNode('ASL origin', scene)
    const material = new StandardMaterial('shared metal', scene)
    const camera = new FreeCamera('platform walk', new Vector3(0, 240, 0), scene)
    const axis = Float64Array.from({ length: 41 }, (_, i) => 1000 * (i - 20))
    const vertices = new Float32Array(4 * axis.length ** 2).fill(150)
    const roads = [
      // Place the street beside the current alpine platform at (-2040, -4120).
      { a: [-2630, -4460], b: [-2630, -3900], half: 10, endHalf: 10, deck: [150, 150], offset: 0 },
    ]
    const site = { version: 2, base: 150, central: [], districts: [], roads }
    const data = { theme: 'alpine', seed: 7, port: true, axis, vertices, roads, districts: [] }
    const pieces = regionalTransit(scene, root, data, site, {
      material,
      apron: material,
      street: material,
    })
    let step = pieces.next()
    while (!step.done) step = pieces.next()
    const region = step.value
    assert.equal(region.root.isEnabled(), false)
    assert.equal(region.network.guides.length, 2)
    assert.ok(region.access.paths.length)
    assert.ok(scene.meshes.every((m) => m.getTotalVertices() > 0))
    const visible = (text) =>
      scene.meshes.filter((m) => m.name.includes(text) && m.isVisible && m.isEnabled())
    const { x, z, base } = region.stations[0]
    for (const [time, d] of [
      [0, 0],
      [40, 700],
      [0, 0],
    ]) {
      // Approach from the south. Heading north brings the second station
      // within its own close-detail radius on the new alignment.
      camera.position.set(x, base + 16, z + d)
      camera.getViewMatrix(true)
      region.update(time, camera.position)
      assert.equal(visible('Concourse • near').length > 0, d === 0)
      assert.equal(visible('Concourse • near • roads').length > 0, d === 0)
      assert.ok(visible('Concourse • far').length)
      assert.equal(visible('Intercity • dual rail').length, 2)
    }
    region.dispose()
    assert.equal(scene.meshes.length, 0)
    assert.equal(scene.geometries.length, 0)
    assert.ok(scene.materials.includes(material) && !root.isDisposed())
  } finally {
    scene.dispose()
    engine.dispose()
  }
})
