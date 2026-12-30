// Build the same rigid bodies and species profiles as the flight.
// Keep these imports confined to the asset step, including Babylon's
// geometry authoring helpers and the RaySynapse simplifier.
import { registerHooks } from 'node:module'
import { MeshoptEncoder } from 'meshoptimizer/encoder'
import { habits } from '../src/sandbox/genesis/far.ts'
import { detailGeometry } from '../src/raysynapse/detailGeometry.ts'
import { digest, fingerprint } from '../src/raysynapse/detailStock.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|js|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { Shell } = await import('../src/sandbox/vessel/geometry.ts')
const { chassis } = await import('../src/sandbox/vessel/hull.ts')
const { moduleShell } = await import('../src/sandbox/vessel/pods.ts')
const { resolveHull } = await import('../src/sandbox/vessel/shape.ts')
const { shellBuffers } = await import('../src/sandbox/vessel/buffers.ts')
const { finish } = await import('../src/sandbox/view/slices.ts')
const { buildHulls } = await import('../src/sandbox/station/hulls.ts')
hooks.deregister()

export function* stockModels() {
  const shape = resolveHull()
  const controls = () => ({ elevon: new Shell(true), rudder: new Shell(true) })
  const body = new Shell(true)
  chassis(body, shape, [controls(), controls()])
  function ship(shell, part) {
    const data = finish(shellBuffers(shell, 'plates'))
    return { name: 'Kestrel • ' + part, station: false, source: { ...data, indices: Uint32Array.from(data.indices) } }
  }
  yield ship(body, 'flight chassis')
  for (const id of ['freight', 'tanker', 'survey']) {
    const pod = new Shell(true)
    moduleShell(pod, id, shape)
    yield ship(pod, id)
  }
  const { dock, wheel } = buildHulls()
  for (const [name, mesh] of [['station.hull', dock], ['station.habitat.hull', wheel]]) {
    const { positions: position, normals: normal, colors: color, uvs: uv, uvs2: uv2, indices } = mesh
    yield { name, station: true, source: { position, normal, color, uv, uv2, indices } }
  }
}

export async function stockLevels({ name, station, source }) {
  const chain = await detailGeometry(source, station)
  if (!chain.length) return
  await MeshoptEncoder.ready
  // Encode exact index sequences, including the provoking vertices.
  const pieces = chain.map(({ index }) => MeshoptEncoder.encodeIndexSequence(new Uint8Array(index.buffer), index.length, 4))
  const levels = chain.map(({ index, error }, i) => ({ count: index.length, error, bytes: pieces[i].byteLength }))
  const bytes = Buffer.concat(pieces)
  return { name, source: await fingerprint(source), payload: await digest(bytes), levels, data: bytes.toString('base64') }
}

// The stock species share this seed across charts. Rebuild these pixels
// with the actual tree generator whenever we package a release.
export function stockHabits() {
  const world = 4101
  return { world, data: Buffer.from(habits(world)).toString('base64') }
}

if (process.argv.includes('--release')) {
  const rows = []
  for (const model of stockModels()) {
    const result = await stockLevels(model)
    if (result) rows.push(result)
  }
  process.stdout.write(JSON.stringify({ rows, species: stockHabits() }))
}
