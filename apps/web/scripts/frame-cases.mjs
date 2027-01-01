// From apps/web, node scripts/frame-cases.mjs --suite full --shards 4 --shard 0
// emits jobs. Append --out and --dist for the production build (live) or
// renderer-fixture.mjs build (motion). Pass args directly, without a shell.
import { parseArgs } from 'node:util'
import home from '../../../worlds/home.json' with { type: 'json' }
import { equipment } from '../src/sandbox/avionics/vehicle.ts'
import { hasStand } from '../src/sandbox/berths/reserve.ts'
import { globe } from '../src/sandbox/simulation/body.ts'
import { destinations, island } from '../src/sandbox/simulation/destinations.ts'
import { launchParameters } from '../src/sandbox/simulation/launch.ts'
import { heightRange, MISSIONS } from '../src/sandbox/simulation/schema.ts'
import { siteCount, siteFor } from '../src/sandbox/simulation/worlds.ts'

// A repeatable cruise sample and the Kestrel air-control cutoff. Neither
// is an estimate of player behaviour or the maximum physical velocity.
const cruise = 160, fast = equipment('kestrel').airControl.disengageAboveMps
const exterior = 'ship,distant,close,ship'
const degrees = place => place.map(n => n / 1e6).join(',')
const coordinates = mission => degrees(siteFor(mission).place)

// The live runner checks the mission after loading. A bare "ocean" is
// redirected to the island bookmark, whose actual mission is meadow.
const launches = {
  dustport: '&stand=C4', spaceport: '&stand=P1', snowport: '&stand=F1',
  station: '&camera=orbit', entry: '&camera=cockpit', raise: '&camera=ship',
  ocean: '&globe=0',
}
function live(mission, orbit) {
  const site = orbit ? mission + '&start=orbit&at=' + coordinates(mission) + ',' + orbit : mission + (launches[mission] ?? '')
  const [width, height] = mission === 'rings' ? [2560, 1080] : mission === 'meadow' ? [393, 852] : [1280, 720]
  // Short descents can hit the ground during an unpiloted sample.
  const ms = mission === 'forest' ? 1000 : ['landing', 'marsh', 'ocean'].includes(mission) ? 2000 : 5000
  return { id: orbit ? 'world-orbit-' + orbit : 'live-' + mission, kind: 'live', mission, site, width, height, ms }
}

function motion(id, site, { profile = 'contour', speed = fast, margin = 45, width = 1280,
  camera = 'chase', zoom = exterior, steps = 300, ...fields } = {}) {
  const query = site.startsWith('?') ? site : '?flight=' + site
  const { setup, problem } = launchParameters(query, 'kestrel')
  if (problem || !setup.globe || !setup.place) throw Error('Invalid flight ' + id)
  return { id, kind: 'motion', mission: setup.mission, site, profile, speed, margin, width,
    height: Math.round(width * 9 / 16), camera, zoom, steps, rate: 30, seed: 68341, ...fields }
}

function smoke() {
  return [
    // Preserve the three low-flight controls in docs/unified-renderer.md.
    motion('low-forest', 'forest'),
    motion('low-dustport', '?start=air&at=' + coordinates('dustport') + ',500&heading=205&time=12:45&weather=15&stand=C4'),
    motion('low-dune', 'dune'),
    live('dustport'), live('station'),
    motion('reverse-meadow', '?start=landed&at=' + coordinates('meadow') + ',0&heading=255&weather=98&time=12:45',
      { profile: 'hold', margin: 0, speed: 0, steps: 120, zoom: 'ship,distant,close,distant,close,distant,close,ship' }),
    motion('cloud-island', '?start=air&at=' + degrees(island.place) + ',133&heading=278&time=12:45&weather=92',
      { profile: 'cloud', margin: 100, width: 1920, zoom: 'cockpit,ship,distant,ship' }),
  ]
}

// The seven distinct nonzero parities of three bits cover every pair of
// binary settings twice in eight rows per bookmark. Lots and stands rotate
// through these rows, with one extra row per remaining place. Day 39 is near
// equinox to exercise both sun signs even on the polar charts.
function* survey(d) {
  // Only a mission's own bookmark rotates through its alternate lots.
  // A second bookmark such as Mountain meadow needs its actual coordinates.
  const lots = d.kind === 'Terrain' && d.id === d.mission ? siteCount(d.mission) : 1
  for (let i = 0; i < Math.max(8, lots, d.stands?.length ?? 0); i++) {
    const a = i & 1, b = (i >> 1) & 1, c = (i >> 2) & 1
    const speed = a ? fast : cruise, width = b ? 1920 : 1280, margin = c ? 900 : 45
    const time = (a ^ b) ? '00:00' : '12:00', weather = (a ^ c) ? 100 : 0
    const profile = (b ^ c) ? 'sweep' : 'contour'
    const cockpit = a ^ b ^ c
    const place = lots > 1 ? siteFor(d.mission, i).place : d.place
    const stand = d.stands?.[i % d.stands.length]
    const height = stand ? (c ? 1800 : 500) : (c ? 1200 : 150)
    // Keep named terrain missions for alternate lots. A World start at
    // an unbookmarked coordinate would resolve to the generic meadow.
    const site = d.mission + (stand ? '&start=air&stand=' + stand.id : '') +
      '&at=' + degrees(place) + ',' + height + '&day=39&time=' + time + '&weather=' + weather
    yield motion(d.id + '-' + i, site, { destination: d.id, speed, width, margin, profile,
      camera: cockpit ? 'default' : 'chase', zoom: cockpit ? 'cockpit,ship,distant,cockpit' : exterior })
  }
}

function* cases(suite) {
  const controls = smoke()
  if (suite === 'braking' || suite === 'inspection') {
    for (const job of controls.filter(j => j.id.startsWith('low-'))) {
      const approach = { ...job, speed: 320, steps: 420, brake: true }
      if (suite === 'inspection') {
        // No zoom change can conceal a speed handoff on these two passes.
        yield { ...approach, id: job.id + '-side', camera: 'side', zoom: 'ship' }
        yield { ...approach, id: job.id + '-close', zoom: 'close' }
      } else {
        yield { ...approach, id: job.id + '-brake',
          zoom: 'ship,distant,close,ship,close,distant,ship,close' }
      }
    }
    return
  }
  yield* controls
  if (suite === 'smoke') return
  // Isolate zoom and speed at the same three sites. Keep metres per
  // waypoint fixed, so cruise does not miss the far end of the route.
  for (const job of controls.filter(j => j.id.startsWith('low-'))) {
    const slow = { ...job, id: job.id + '-cruise', speed: cruise, rate: job.rate * cruise / fast }
    yield slow
    for (const pass of [job, slow]) yield { ...pass, id: pass.id + '-fixed', zoom: 'ship' }
  }
  for (const mission of Object.keys(MISSIONS)) {
    if (controls.some(job => job.kind === 'live' && job.mission === mission)) continue
    const job = live(mission)
    yield mission === 'raise'
      ? { ...job, camera: 'ship', change: 'bFull11 used the maneuver chart. This case measures the 3D ship view.' }
      : job
  }
  yield live('dustport', heightRange.orbit[0])
  yield live('ice', heightRange.orbit[1])
  for (const d of destinations) yield* survey(d)
  // Shoulder stands have valid flight links outside the World selector.
  for (const { mission, stands } of destinations) for (const stand of stands ?? []) {
    if (stand.type !== 'terrace') continue
    for (const id of [stand.id + '-A', stand.id + '-C']) if (hasStand(MISSIONS[mission].theme, id))
      yield motion(mission + '-' + id.toLowerCase(), mission + '&stand=' + id, { speed: cruise, zoom: 'close,ship' })
  }
  for (const p of home.places) if (p.kind === 'land')
    yield motion(p.id, '?start=air&at=' + p.at.join(',') + ',450', { speed: cruise, zoom: 'ship' })
  // Synthetic vertical traversals hold attitude and meteorology constant.
  // Real entry and orbital initial conditions are covered by live missions.
  const orbital = Math.round(Math.sqrt(globe.mu / (globe.radius_m + MISSIONS.station.alt)))
  yield motion('entry-ice', 'ice', { profile: 'entry', speed: orbital })
  yield motion('orbit-dune', 'dune', { profile: 'orbit', speed: orbital, zoom: 'ship,orbit,farOrbit,orbit,ship' })
  yield motion('return-marsh', 'marsh', { profile: 'return', zoom: 'ship' })
  yield motion('climb-alpine', 'alpine', { profile: 'climb', camera: 'default', speed: cruise })
  // The storm in the fast forest control hides the canopy when the
  // camera enters the cloud deck. Hold a clear intermediate view too.
  yield motion('canopy-light', '?start=air&at=' + coordinates('forest') + ',100&heading=205&time=12:45&weather=0',
    { speed: cruise, zoom: 'ship,overlook,distant,overlook,close,ship', steps: 360 })
  // Append after all original jobs so every other case retains its shard.
  yield { ...live('raise'), id: 'live-raise-plot', site: 'raise&camera=maneuver', camera: 'maneuver', plot: true,
    change: 'The bFull11 maneuver view now has a separate chart redraw check.' }
}

// Pixel readbacks change the cadence. Keep the same route and case id,
// using separate output directories for picture and timing evidence.
function command(job, visual) {
  const { width, height, site, ms, speed, profile, margin, steps, rate, seed, camera, zoom } = job
  const args = ['--width', String(width)]
  if (job.kind === 'live') {
    args.push('--height', String(height), '--ms', String(ms), ...(visual ? ['--capture', '--inspect'] : ['--reload']))
    return { ...job, script: 'scripts/renderer.mjs', args: [...args, site] }
  }
  // The hold profile is stationary and the CLI requires a positive speed.
  args.push('--profile', profile, '--speed', String(speed || cruise), '--margin', String(margin),
    '--steps', String(steps), '--rate', String(rate), '--seed', String(seed), '--camera', camera, '--zoom', zoom)
  if (job.brake) args.push('--brake')
  if (visual) args.push('--align-phase', '--noFilm', '--plates', Array.from({ length: 13 }, (_, i) => Math.round(i * steps / 12)).join(','))
  else args.push('--realtime', '--telemetry')
  return { ...job, script: 'scripts/renderer-motion.mjs', args: [...args, site] }
}

export function frameCases({ suite = 'smoke', shard = 0, shards = 1, visual = false } = {}) {
  if (!['smoke', 'full', 'braking', 'inspection'].includes(suite)) throw RangeError('Use smoke, full, braking or inspection')
  if (![shard, shards].every(Number.isSafeInteger) || shard < 0 || shard >= shards)
    throw RangeError('Use a zero-based shard below the shard count')
  return [...cases(suite)].filter((_, i) => i % shards === shard).map(job => command(job, visual))
}

// These are separate UI checks. A route drives lens targets directly and
// cannot validate input latency, interruption or recovery in the actual UI.
export const uiCoverage = {
  // From apps/web with the production build in dist.
  checks: [['node', 'scripts/smoke.mjs'], ['node', 'tests/context-recovery.test.mjs', '--gpu'],
    ['npx', 'playwright', 'test', 'tests/sandbox-access.spec.ts', 'tests/flight-failure.spec.ts',
      'tests/camera.spec.ts', 'tests/recovery.spec.ts', 'tests/webgpu.spec.ts', 'tests/visual.spec.ts']],
  unmeasured: ['drag, wheel and pinch reversals in flight', 'range and station tracking',
    'hangar and entry panel transitions', 'resize during flight', 'physical braking and evolving weather'],
}

if (import.meta.main) {
  const str = { type: 'string' }
  const { values } = parseArgs({ options: { suite: str, shards: str, shard: str, visual: { type: 'boolean' } } })
  const jobs = frameCases({ ...values, shard: Number(values.shard ?? 0), shards: Number(values.shards ?? 1) })
  console.log(JSON.stringify({ count: jobs.length, jobs, uiCoverage }, null, 2))
}
