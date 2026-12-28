// From apps/web with the release WASM worker built:
// node scripts/equivalence/collect-forest.mjs artifacts/forest.json
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { createServer } from 'vite'

const output = process.argv[2]
if (!output || existsSync(output)) throw Error('Supply a new output file')
const query = 'flight=forest&day=7'
const server = await createServer({ configFile: false, logLevel: 'error',
  server: { middlewareMode: true, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true } })
try {
  const load = path => server.ssrLoadModule('/src/sandbox/' + path + '.ts')
  const engine = await server.ssrLoadModule('/src/pkg/gravity.js')
  engine.initSync({ module: readFileSync('src/pkg/gravity_bg.wasm') })
  const { launchParameters } = await load('simulation/launch')
  const { worldFor } = await load('simulation/worlds')
  const { goTo } = await load('simulation/body')
  const { unpack, unseat, seating } = await load('simulation/survey')
  const { groundOf } = await load('land/groundwork')
  const { grid } = await load('land/field')
  const { scatter } = await load('land/scatter')
  const { drought } = await load('land/company')
  const { wooded } = await load('genesis/natives')
  const { bareness, falls } = await load('genesis/fall')
  const { pack } = await load('genesis/pack')
  const world = worldFor(launchParameters(query).setup)
  goTo(world)
  const key = JSON.stringify(world)
  const land = groundOf(world, unpack(engine.landscape(key, false, 0, 0)))
  const { step, half, rows } = seating
  land.seat = { step, ...unseat(engine.ground_seat(key, step / 8, half, 0, rows, 0, 0)) }
  const dry = drought(land)
  const { patches } = scatter(land, grid(land).climate)

  // Search a 16 m grid of route midpoints in the central 2 km. Each
  // wooded root votes for each 400 m line passing within 20 m sideways.
  const all = [], radius = 64, side = 2 * radius + 1
  const votes = new Uint32Array(side * side)
  for (const { trees: r } of patches) for (let k = 0; k < r.length; k += 8) {
    const x = r[k], y = r[k+1], z = r[k+2], h = r[k+3], seed = r[k+6], species = r[k+7]
    if (Math.abs(x) > radius * 16 + 90 || Math.abs(z) > radius * 16 + 320 || !wooded(species, h)) continue
    all.push({ x, y, z, h, species, seed })
    for (let j = Math.max(-radius, Math.ceil((z-200)/16)); j <= Math.min(radius, (z+200)/16); j++)
      for (let i = Math.max(-radius, Math.ceil((x-20)/16)); i <= Math.min(radius, (x+20)/16); i++)
        votes[(j + radius) * side + i + radius]++
  }
  const best = votes.reduce((i,n,j) => n > votes[i] ? j : i, 0)
  if (!votes[best]) throw Error('No wooded route in forest chart')
  const origin = [(best % side - radius) * 16, (Math.floor(best / side) - radius) * 16 - 200]
  const trees = all.filter(({x,z}) => Math.abs(x-origin[0]) <= 90 && z >= origin[1]-120 && z <= origin[1]+520)
    .sort((a,b) => a.z-b.z || a.x-b.x)
  const mature = trees.map((_,i) => i).filter(i => trees[i].h >= 4.5)
  if (!mature.length) throw Error('Route contains no mature trees')
  const limits = { fine: { quads: 6144, leaves: 32768 }, coarse: { quads: 1200, leaves: 8192 } }
  const count = Math.min(48, mature.length), samples = []
  for (let i = 0; i < count; i++) {
    const index = mature[Math.floor((i + .5) * mature.length / count)]
    const { x, z, h, species, seed } = trees[index]
    const whole = 72.347 * seed
    const common = { id: index, x, z, height: h, species, slot: 0, world: 4101,
      fullness: .665 + .691 * (whole - Math.floor(whole)),
      bare: falls[species] ? bareness(2.5 * dry(species, x, z), seed) : 0 }
    const sample = { index }
    // Alternate order to spread initial compilation and cache effects.
    for (const name of i % 2 ? ['fine','coarse'] : ['coarse','fine']) {
      const order = { ...common, fine: name === 'fine', ...limits[name] }
      const start = performance.now()
      const { data, leaves } = pack(order)
      const ms = performance.now() - start
      const bytes = data.byteLength + (leaves ? leaves.table.buffer.byteLength + leaves.bounds.buffer.byteLength : 0)
      sample[name] = { ms, bytes }
    }
    samples.push(sample)
  }
  const notes = 'Dense 400 m +Z route in the central chart. Absolute metres. Up to 48 roots at least 4.5 m tall sampled evenly by Z rank. One synchronous Node pack per form including cold calls. Bytes count transferred buffers. Excludes scheduling, transfer time, GPU upload and drawing.'
  mkdirSync(dirname(output), { recursive: true })
  writeFileSync(output, JSON.stringify({ query, origin, trees, samples, limits, notes }), { flag: 'wx' })
  console.log({ origin, corridor: votes[best], trees: trees.length, mature: mature.length, samples: samples.length })
} finally {
  await server.close()
}
