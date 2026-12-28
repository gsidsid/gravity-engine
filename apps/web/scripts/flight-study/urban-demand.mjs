// node scripts/flight-study/urban-demand.mjs [artifacts/port-packages] [alpine|ice|badlands] [rounds] [timed.json zoom.json]
// No engine or renderer. Count each template once. Ignore altitude, walls
// and the view cone so the result covers every heading and camera height.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { planRoute } from './route-plan.mjs'
import { approachFor, siteFor, worldFor } from '../../src/sandbox/simulation/worlds.ts'
import { unpackRoads } from '../../src/sandbox/simulation/roadEncoding.ts'
import { packageKey } from '../../src/sandbox/simulation/roadPlan.ts'
import { initSync, lay_roads, lay_city, site_plan } from '../../src/pkg/gravity.js'
import { facesOf } from '../../src/sandbox/light/rooms.ts'
import { verticalPanes } from '../../src/sandbox/renderer/profile.ts'
import { address, building } from '../../src/sandbox/urban/chart.ts'
import { WallReserve } from '../../src/sandbox/urban/wallReserve.ts'
import { submission } from './urban-submission.mjs'
import { plazaPlan } from '../../src/sandbox/citykit/projectors/survey.ts'
import { retired } from '../../src/sandbox/citykit/projectors/plan.ts'

const source = new URL('../../src/sandbox/', import.meta.url).href
const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.startsWith(source)) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|js|json)$/.test(name))
        name += existsSync(new URL(name + '.ts', context.parentURL)) ? '.ts' : '/index.ts'
    }
    return next(name, context)
  },
  load(url, context, next) {
    if (url.startsWith(source) && url.endsWith('.json'))
      return { format: 'module', shortCircuit: true, source: 'export default ' + readFileSync(new URL(url), 'utf8') }
    return next(url, context)
  },
})
const { constructionPlan, isConstruction } = await import(source + 'citykit/buildsites/survey.ts')
const { showroomPlan, hallFor } = await import(source + 'citykit/showrooms/survey.ts')
const { roofStudy } = await import(source + 'urban/daylight/relief.ts')
const { commissionsForStreet } = await import(source + 'urban/commons/commission.ts')
const { warmLibrary, warmLimit } = await import(source + 'view/streetWarm.ts')
const { decodeStreetSky } = await import(source + 'view/streetSky.ts')
const { drawStock, stockBuffers } = await import(source + 'view/streetStock.ts')
const { prepareWorks } = await import(source + 'port/prepared.ts')
const { supplySky } = await import(source + 'vessel/buffers.ts')
const { finish } = await import(source + 'view/slices.ts')
hooks.deregister()

const [root = 'artifacts/port-packages', only, rounds = '1', ...captures] = process.argv.slice(2)
const missions = { alpine: 'spaceport', ice: 'snowport', badlands: 'dustport' }
assert(!only || Object.hasOwn(missions, only))
assert(!captures.length || only, 'Choose one matching climate for replay')
assert(Number.isSafeInteger(+rounds) && +rounds > 0)
const options = { site: 'city', steps: 120, rate: 30, speed: 160 }
initSync({ module: new WebAssembly.Module(readFileSync(new URL('../../src/pkg/gravity_bg.wasm', import.meta.url))) })

function inventory(theme) {
  const packed = readFileSync(join(root, 'street-sky-' + theme + '.bin'))
  const hashes = JSON.parse(readFileSync(join(root, 'elevations.json'), 'utf8')).skies
  assert.equal(createHash('sha256').update(packed).digest('base64'), hashes[theme])
  const raw = gunzipSync(packed)
  const book = decodeStreetSky(theme, raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length))
  assert(book)
  let warm = 0
  const rows = []
  for (const design of warmLibrary(theme)) {
    const family = design.family ?? null
    const sky = family === null ? undefined : book.get(design)
    let ms = 0, part
    for (let i = 0; i < +rounds; ++i) {
      const start = performance.now(), works = drawStock(design)
      if (sky) supplySky(works.g, sky)
      part = finish(prepareWorks(works, false, true))
      ms += (performance.now() - start) / +rounds
    }
    const bytes = stockBuffers(part).reduce((sum, a) => sum + a.byteLength, 0)
    warm += bytes
    const row = { family, bytes, ms, warm: warm <= warmLimit, lamps: part.lamps.length }
    if (family !== null) {
      assert.equal(design.variant, 0)
      assert.equal(design.level, 1)
      const { position, normal, uv, color, indices, light, plate } = part.data
      assert(!light && !plate && !part.relief)
      const { faces, edges, rises } = facesOf(position, uv)
      let rigid = true
      for (let i = 1; i < uv.length; i += 2)
        if (uv[i] < -1.87 && uv[i] > -3.45) rigid = false
      const compact = rigid && edges && rises && verticalPanes(uv, faces, edges, rises)
      row.base = position.byteLength + normal.byteLength + uv.byteLength + color.byteLength +
        indices.byteLength + (part.panel?.byteLength ?? 0)
      row.panes = (edges?.byteLength ?? 0) + (compact ? 0 : (rises?.byteLength ?? 0))
      row.sidecar = !!sky
    }
    rows.push(row)
  }
  return rows
}

function study(theme) {
  const bytes = gunzipSync(readFileSync(join(root, theme, 'districts.bin')))
  // districts.bin contains the capital. Its freight districts come from
  // the matching roads and site recipe, as in the live simulation worker.
  const mission = missions[theme], key = packageKey(worldFor({ mission, ...siteFor(mission) }))
  const roads = unpackRoads(gunzipSync(readFileSync(join(root, theme, 'roads.bin'))))
  const manifest = JSON.parse(readFileSync(join(root, theme, 'manifest.json'), 'utf8'))
  assert.equal(createHash('sha256').update(roads).digest('base64'), manifest.raw)
  lay_roads(key, roads)
  lay_city(key, bytes)
  const site = JSON.parse(site_plan(key))
  const city = site.capital
  assert(city?.wards?.length && site.districts?.length)
  const { east, south } = approachFor(missions[theme])
  // The route's x/z and yaw depend only on the yard and ward surveys.
  // Heights are deliberately not queried, and never remove an address.
  const route = planRoute(options, {
    sounding: { base: {}, site }, soundingAt: () => 0, readers: { address },
  }, null, () => null)
  const rows = inventory(theme)
  const fixed = rows.filter(r => r.family === null), walls = rows.filter(r => r.family !== null)
  const families = new Set(walls.map(r => r.family))
  assert.equal(families.size, walls.length)
  const probes = [
    { id: 'launch', points: [{ east, south }] },
    { id: 'routeStart', points: route.points.slice(0, 1) },
    { id: 'route', points: route.points },
  ].map(p => ({ ...p, gaps: new Map(),
    reserve: p.points.length === 1 ? new WallReserve(p.points[0].east, p.points[0].south) : undefined }))
  const select = commissionsForStreet(), sites = constructionPlan(city)
  const halls = showroomPlan(city), plazas = plazaPlan(city).at
  const replay = captures.length && submission(captures, missions[theme], (f,k,u,v,h,level) => {
    const landmark = f >= 9 && f <= 15 || f >= 46 && f <= 51 || isConstruction(f,k) || hallFor(f,k)
    const roof = landmark ? undefined : roofStudy(f,k,u,v,h)
    return finish(prepareWorks(drawStock({theme, family:f, variant:k, level, roof}), false, true))
  })
  let known = 0, seen = 0
  const front = [], lot = []
  const row = new Float32Array(5)
  for (const w of city.wards) {
    assert.equal(w[8], known)
    const plaza = plazas.get(w)
    const collect = replay && replay.ward(w)
    // Only wards inside 1,640 m can select near() in capital.ts. Cheap
    // broad rejection around the start includes the entire flight line.
    const possible = probes.filter(({points}) =>
      Math.hypot(w[0]-points[0].east, w[1]-points[0].south) <= 1640 + 1600 + route.length + 10)
    for (let i = w[8]; i < w[8] + w[9]; ++i) {
      known++
      if (plaza && retired(plaza, i)) continue
      const a = address(city, i, front)
      const k = halls.orders.get(i) ?? (sites.has(i) ? 1 : select(w, a))
      if (collect) collect(building(w, a, lot), k, a[5] >= 9 && a[5] <= 15 && !hallFor(a[5],k))
      if (k !== 0 || !families.has(a[5])) continue
      ++seen
      if (!possible.length) continue
      const [x,z,u,v,,h,c,s,f] = building(w, a, lot)
      const size = Math.min(954, 396 + 2.4*h)
      // Match the actual Float32 address book (including rotated parcels).
      const X = Math.fround(x), Z = Math.fround(z), C = Math.fround(c), S = Math.fround(s)
      const scale = Math.hypot(C, S)
      assert(scale > 0 && Number.isFinite(scale))
      row[0] = X; row[2] = Z; row[3] = C; row[4] = S
      for (const { reserve } of possible) {
        const ward = reserve?.ward(w[0], w[1])
        if (ward !== undefined) reserve.record(ward, f, row, 0, u, v, h)
      }
      for (const {points, gaps} of possible) for (const p of points) {
        const dx = p.east-X, dz = p.south-Z
        const a = Math.max(0, Math.abs(dx*C-dz*S)-u), b = Math.max(0, Math.abs(dx*S+dz*C)-v)
        // Both gates must pass. The max of the two lower bounds is a
        // conservative bound on travel before either could be demanded.
        const gap = Math.max((Math.hypot(a,b)-size)/scale, Math.hypot(p.east-w[0],p.south-w[1])-1640)
        if (gap < (gaps.get(f) ?? Infinity)) gaps.set(f, gap)
      }
    }
  }
  assert.equal(known, city.houses.length + (city.frontage?.length ?? 0))
  assert(seen > 0)
  function cost(set) {
    const total = key => set.reduce((s, row) => s + (row[key] ?? 0), 0)
    const tail = set.filter(r => !r.warm)
    return { count: set.length, transferBytes: total('bytes'), installBytes: total('base'),
      possiblePaneBytes: total('panes'), serialMs: +total('ms').toFixed(1),
      tailSerialMs: +tail.reduce((s,r) => s + r.ms, 0).toFixed(1) }
  }
  const observations = probes.flatMap(({ id, points, gaps }) =>
    [0, 96, 400, 820, 1600].map(pad => {
      const reach = pad + (points.length > 1 ? options.speed / (2*options.rate) : 0)
      const keep = walls.filter(r => gaps.get(r.family) <= reach)
      const off = walls.filter(r => !keep.includes(r))
      return { id, pad, installed: cost(keep), deferred: cost(off),
        families: keep.map(r => r.family), savedFraction: cost(off).installBytes / cost(walls).installBytes }
    }))
  // Check the release selector against the independent 360° estimate.
  // Family 16 is always installed as a material representative.
  const admission = probes.filter(p => p.reserve).map(({ id, reserve }) => {
    const ideal = observations.find(p => p.id === id && p.pad === 820)
    const keep = walls.filter(({ family }) => !reserve.later({ theme, family, variant: 0, level: 1 }))
    const held = walls.filter(r => !keep.includes(r))
    assert.deepEqual(keep.map(r => r.family), walls.map(r => r.family)
      .filter(f => f === 16 || ideal.families.includes(f)))
    return { id, retained: cost(keep), deferred: cost(held), families: keep.map(r => r.family) }
  })
  return { theme, mission: missions[theme], launch: [east, south], options, admission,
    submission: replay ? replay.report() : undefined,
    route: { x: route.x, z: route.z, yaw: route.yaw, length: route.length, evidence: route.evidence },
    addresses: known, fixedWallAddresses: seen, unchangedCommandApronBasins: cost(fixed),
    walls: cost(walls), warmWalls: cost(walls.filter(r => r.warm)), observations, rows }
}

console.log(JSON.stringify({
  method: 'Conservative all-altitude 360° coverage, metres of radial travel beyond ship path. Maximum address exposure, no occlusion. Guard the whole 640 m segment with half-step expansion. Route uses the flight-study yard selection, applied independently by climate.',
  limits: 'Serialized measured CPU per template, no frame or startup timing. Admission delays only installation. All CPU preparation and worker transfers still occur. Tail is outside a full 96 MiB warm queue. Install counts primary vertex/index bytes per copy for terminal material. Pane bytes are separately lazy.',
  rounds: +rounds, studies: (only ? [only] : Object.keys(missions)).map(study),
}, null, 2))
