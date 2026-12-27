// Run from the checkout root with Node 24 and the current game WASM:
// node apps/web/src/sandbox/metropolis/intercity/contacts.mjs [--check] [--globe|--legacy] [--jobs=3]
// Each job builds a complete city in its own instance. Use up to six on a
// build host with spare memory. Verification always evaluates fresh terrain.
// Optionally set HARBOR_ATLAS to a file prefix for the input terrain and
// city surveys. Rebuild WASM after baking to embed the new contact charts.
// After changing horizontal alignments, first run with --rights and
// rebuild WASM so the city reserves the new corridors before surveying.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { parentPort, Worker, workerData } from 'node:worker_threads'
import * as game from '../../../pkg/gravity.js'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (
      context.parentURL?.includes('/src/sandbox/') &&
      /^\.\.?\//.test(name) &&
      !/[.](js|json|ts)$/.test(name)
    )
      name += '.ts'
    return next(name, context)
  },
})
const { transitContact } = await import('./region.ts')
const { rightsOfWay } = await import('./alignments.ts')
const { guideway } = await import('./survey.ts')
const { siteFor, worldFor } = await import('../../simulation/worlds.ts')
const { designSeed } = await import('../../simulation/home.ts')
const { decodeSite } = await import('../../simulation/sites.ts')
const { goTo } = await import('../../simulation/body.ts')
const { seating } = await import('../../simulation/survey.ts')
hooks.deregister()
const missions = ['spaceport', 'dustport', 'snowport']
// Rust reserves the same curved line as the surface survey. Its path is
// horizontal, so the terrain under a new alignment is immaterial here.
// Four 6 m chords stay well inside a 30 m exclusion radius, including
// the terminal overruns. Always reserve the last partial interval.
const rights = {}
for (const globe of [false, true]) {
  for (const mission of missions) {
    const world = worldFor(globe ? { mission, ...siteFor(mission) } : { mission })
    const { theme } = world
    const seed = designSeed(world)
    const lines = rightsOfWay(theme, seed, globe)
    assert.ok(lines, mission + ' has no rail alignment for layout ' + seed)
    // A layout can recur on another planet. Its mountain passes do not.
    const chart = globe ? 'globe/' + theme : theme
    rights[chart] = lines.map((line) => {
      const { nodes, stations } = guideway({ ...line, seed }, () => 0)
      const point = ({ x, z }) => [+x.toFixed(1), +z.toFixed(1)]
      const path = nodes.filter((_, i) => i % 4 === 0 || i === nodes.length - 1).map(point)
      return { path, stops: stations.map(point) }
    })
  }
}
const rail = new URL('../../urban/rail.json', import.meta.url)
const corridors = JSON.stringify(rights) + '\n'
const check = process.argv.includes('--check')
const onlyRights = process.argv.includes('--rights')
if (onlyRights && !check) writeFileSync(rail, corridors)
else
  assert.ok(
    readFileSync(rail, 'utf8') === corridors,
    'Stale rail reservations. Run --rights and rebuild WASM.',
  )
if (onlyRights) process.exit(0)
const module = workerData?.module ??
  new WebAssembly.Module(readFileSync(new URL('../../../pkg/gravity_bg.wasm', import.meta.url)))
function bake(mission, world) {
  // The planet owns the heights, including the fine grid used to seat the
  // piers. Change the seed only when passing the survey to the transit team.
  goTo(world)
  const recipe = JSON.stringify(world)
  const site = decodeSite(game.site_plan(recipe))
  const { step, half, rows } = seating
  const grid = game.survey_heights(recipe, step / 8, half)
  const n = grid[0]
  assert.ok(Number.isInteger(n) && n > 1 && n <= 513)
  assert.equal(grid.length, 1 + n + n * n + rows * rows)
  assert.ok(grid.every(Number.isFinite))
  const east = Float64Array.from(grid.subarray(1, 1 + n))
  const south = east
  const coarse = grid.subarray(1 + n, 1 + n + n * n)
  // Air lanes and city elevations read the height component of the
  // landscape's RGBA vertices. They do not use surface chemistry.
  const vertices = new Float32Array(4 * n * n)
  for (let i = 0; i < coarse.length; i++) vertices[4 * i] = coarse[i]
  const seat = { step, heights: grid.subarray(1 + n + n * n) }
  const prefix = process.env.HARBOR_ATLAS
  if (prefix) {
    const name = prefix + (world.globe ? '-' : '-legacy-') + mission + '.json'
    const heights = Array.from(coarse)
    writeFileSync(name.slice(0, -5) + '.seat', seat.heights)
    writeFileSync(name, JSON.stringify({ world, site, axis: Array.from(east), heights }))
  }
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
  const bundle = transitContact(data, site)
  const reservations = rightsOfWay(world.theme, data.seed, world.globe)
  assert.deepEqual(
    bundle.routes.map((r) => r.stops.length),
    reservations.map((r) => r.stops.length),
    mission + ' missing reserved stops',
  )
  // A fallback can have the correct stop count on a completely different
  // line. Match each platform to its reservation and each court to its
  // station. Extra lots at one stop must never mask a missing entrance.
  let index = 0
  for (const [line, alignment] of reservations.entries()) {
    for (const at of alignment.stops) {
      const station = bundle.stations[index++]
      const [x, z] = alignment.points[at]
      const origin = mission + ' line ' + line + ' at ' + x + ', ' + z
      assert.ok(Math.hypot(station.x - x, station.z - z) < 0.001, origin + ' displaced platform')
      const court = bundle.courts.find((c) => c.site === station)
      assert.ok(court?.lots.length, origin + ' missing station frontage')
      if (line === 0) assert.ok(court.path.length, origin + ' missing road exit')
    }
  }
  for (const box of bundle.boxes) {
    assert.ok(box.length === 8 && box.every(Number.isFinite))
    assert.ok(box[2] > 0 && box[3] > 0 && box[5] > 0)
    assert.ok(Math.abs(Math.hypot(box[6], box[7]) - 1) < 1e-5)
  }
  for (const lot of bundle.lots) {
    assert.ok(lot.length === 14 && lot.every(Number.isFinite))
    assert.ok(lot[2] > 0 && lot[3] > 0 && lot[5] > 0)
    assert.ok(Math.abs(Math.hypot(lot[6], lot[7]) - 1) < 1e-5)
  }
  const { seed, boxes, lots } = bundle
  console.log(
    world.globe ? 'globe' : 'legacy',
    world.theme,
    bundle.routes.length,
    'lines',
    bundle.stations.length,
    'stations',
    bundle.boxes.length,
    'collision boxes',
    bundle.lots.length,
    'lots',
  )
  return { seed, boxes, lots }
}
// Keep submillimetre coordinates and unit rotations. Each theme occupies
// one row so a change in one region leaves the others byte-identical.
const rounded = (_, n) =>
  typeof n === 'number' ? (Math.abs(n) < 1 ? +n.toFixed(8) : +n.toFixed(4)) : n
const globeOnly = process.argv.includes('--globe')
const legacyOnly = process.argv.includes('--legacy')
assert.ok(!(globeOnly && legacyOnly), 'Choose either --globe or --legacy')
const jobs = Number(process.argv.find(s => s.startsWith('--jobs='))?.slice(7) ?? 1)
assert.ok(Number.isInteger(jobs) && jobs >= 1 && jobs <= 6, 'Use --jobs=1 through --jobs=6')

// Send a compiled module and an immutable world key. Each worker recreates
// the authoritative site, roads, contacts and fine heights in fresh memory.
// The parent alone compares or writes charts, always in their original order.
function isolated(mission, world) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { module, mission, world } })
    let answer
    worker.once('message', result => { answer = result })
    worker.once('error', reject)
    worker.once('exit', code => {
      if (code === 0 && answer) resolve(answer)
      else reject(Error('Incomplete survey of ' + mission + ' (worker exit ' + code + ')'))
    })
  })
}

async function survey() {
  const charts = (globeOnly ? [true] : legacyOnly ? [false] : [true, false]).map(globe => ({
    file: new URL(globe ? './globe-contact.json' : './contact.json', import.meta.url),
    entries: missions.map(mission => {
      const world = worldFor(globe ? { mission, ...siteFor(mission) } : { mission })
      assert.ok(world.port && !!world.globe === globe, mission + ' is missing its port chart')
      // Match Town::interchanges exactly. Two worlds can share horizontal
      // alignments without sharing a single support elevation.
      const id = globe ? [world.theme, world.seed, ...world.place].join('/') : world.theme
      return { mission, world, id }
    }),
  }))
  const errors = []
  const queue = charts.flatMap(chart => chart.entries)
  async function run() {
    for (let item; (item = queue.shift());) {
      const { mission, world, id } = item
      try {
        const bundle = jobs === 1 ? bake(mission, world) : await isolated(mission, world)
        item.text = '  ' + JSON.stringify(id) + ': ' + JSON.stringify(bundle, rounded)
      } catch (error) {
        console.error(id, error)
        errors.push(id)
      }
    }
  }
  if (jobs === 1) game.initSync({ module })
  await Promise.all(Array.from({ length: Math.min(jobs, queue.length) }, run))
  // Keep both previous bundles intact if a single route fails validation.
  assert.equal(errors.length, 0, 'Invalid rail surveys for ' + errors.join(', '))
  for (const { file, entries } of charts) {
    const source = '{\n' + entries.map(e => e.text).join(',\n') + '\n}\n'
    if (check)
      assert.ok(readFileSync(file, 'utf8') === source, 'Stale transit contacts in ' + file.pathname)
    else writeFileSync(file, source)
  }
}

if (parentPort && workerData?.world) {
  game.initSync({ module })
  parentPort.postMessage(bake(workerData.mission, workerData.world))
} else await survey()
