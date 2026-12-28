// node scripts/flight-study/urban-ray.mjs [alpine ice badlands]
// Count retained CPU arrays in Web for the stationary parts of each
// authored launch terminal. No transit, paving, districts or traffic.
// This is an allocation model, not measured RSS, VRAM or launch time.
import { existsSync, readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'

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
const { buildTree, triangleBounds } = await import(source + 'light/bvh.ts')
const { wholeDeck } = await import(source + 'port/weathering.ts')
const planning = {
  alpine: ['port/planning.ts', 'planPort'],
  ice: ['port/arcticPlanning.ts', 'planArctic'],
  badlands: ['copper/planning.ts', 'planTerminal'],
}

function count(theme, { works, yard }) {
  let triangles = 0, shapes = 0, orderBytes = 0, nodeBytes = 0, spareNodeBytes = 0
  function inspect(g) {
    const { divisor, center } = g.fit()
    // Recover the same metric float positions that prepareWorks publishes.
    const pos = g.g.pos, local = new Float32Array(pos.length)
    for (let i = 0; i < pos.length; i++) local[i] = pos[i] * divisor + center[i % 3]
    const index = g.g.idx
    if (!index.length) return
    const { nodes, order } = buildTree(triangleBounds(local, index), 4)
    shapes++
    triangles += index.length / 3
    orderBytes += order.byteLength
    nodeBytes += nodes.buffer.byteLength
    spareNodeBytes += nodes.buffer.byteLength - nodes.byteLength
  }
  for (const { name, poses, tracks, g } of yard.parts()) {
    if (tracks || !poses.length) continue
    if (name === 'Lower apron' && !poses.some(([x, , z, , sx = 1, , sz = 1]) => wholeDeck(x, z, sx * 50, sz * 50))) continue
    inspect(g)
  }
  // Only createPort (Range 04) registers the remaining equipment with Web.
  if (theme === 'alpine') inspect(works)
  const triangleBytes = triangles * 12 * Float32Array.BYTES_PER_ELEMENT
  return { theme, shapes, triangles, orderBytes, triangleBytes, nodeBytes, spareNodeBytes,
    beforeFirstPack: spareNodeBytes + orderBytes,
    afterFirstPack: spareNodeBytes + orderBytes + triangleBytes }
}
for (const theme of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(planning)) {
  const [file, name] = planning[theme]
  const plan = (await import(source + file))[name]
  console.log(JSON.stringify(count(theme, plan())))
}
hooks.deregister()
