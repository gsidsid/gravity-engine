// Build the same rigid bodies and species profiles as the flight.
// Keep these imports confined to the asset step, including Babylon's
// geometry authoring helpers and the RaySynapse simplifier.
import { registerHooks } from 'node:module'
import { gzipSync } from 'node:zlib'
import { MeshoptEncoder } from 'meshoptimizer/encoder'
import { habits } from '../src/sandbox/genesis/far.ts'
import { baseSprigs } from '../src/sandbox/genesis/sprigs.ts'
import { detailGeometry } from '../src/raysynapse/detailGeometry.ts'
import { digest, fingerprint } from '../src/raysynapse/detailStock.ts'
import { channels } from '../src/sandbox/vessel/stock.ts'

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
const { flightHull, hullParts } = await import('../src/sandbox/vessel/hull.ts')
const { moduleShell } = await import('../src/sandbox/vessel/pods.ts')
const { resolveHull } = await import('../src/sandbox/vessel/shape.ts')
const { shellBuffers } = await import('../src/sandbox/vessel/buffers.ts')
const { finish } = await import('../src/sandbox/view/slices.ts')
const { buildHulls } = await import('../src/sandbox/station/hulls.ts')
const { fittingShell, wells, lamps, motors } = await import('../src/sandbox/undercarriage/fittings.ts')
const { truckShell } = await import('../src/sandbox/undercarriage/articulation.ts')
const { truck } = await import('../src/sandbox/undercarriage/trucks.ts')
const { wheels } = await import('../src/sandbox/undercarriage/layout.ts')
const { jetShell } = await import('../src/sandbox/thrusters/index.ts')
hooks.deregister()

function* shipModels(equipment) {
  const shape = resolveHull()
  const [body, ...moving] = flightHull(shape)
  function ship(shell, part) {
    const data = finish(shellBuffers(shell, 'plates'))
    return { name: 'Kestrel • ' + part, station: false, source: { ...data, indices: Uint32Array.from(data.indices) } }
  }
  yield ship(body, hullParts[0])
  for (const id of ['freight', 'tanker', 'survey']) {
    const pod = new Shell(true)
    moduleShell(pod, id, shape)
    yield ship(pod, id)
  }
  if (!equipment) return
  for (const [i, shell] of moving.entries()) yield { ...ship(shell, hullParts[i + 1]), equipment }
  for (const [part, build] of [['landing bays', wells], ['lift chambers', motors], ['approach lamps', lamps]]) {
    const { shell, coarse } = fittingShell(build)
    yield { ...ship(shell, part), equipment, coarse }
  }
  const { shell, coarse, closed, motion } = truckShell((g, j, trim) => truck(g, j, trim, wheels))
  yield { ...ship(shell, 'landing trucks'), equipment, coarse, closed, motion }
  yield { ...ship(jetShell(), 'attitude jets'), equipment }
}

function* stationModels() {
  const { dock, wheel } = buildHulls()
  for (const [name, mesh] of [['station.hull', dock], ['station.habitat.hull', wheel]]) {
    const { positions: position, normals: normal, colors: color, uvs: uv, uvs2: uv2, indices } = mesh
    yield { name, station: true, source: { position, normal, color, uv, uv2, indices } }
  }
}

export function* stockModels() {
  yield* shipModels(false)
  yield* stationModels()
}

export function stockParts() { return shipModels(true) }

// Preserve index order, every float bit, the exact closed/coarse landing
// ranges, and both bind arrays used to articulate the wheels in flight.
export async function packVessel(models) {
  await MeshoptEncoder.ready
  const parts = {}, blocks = []
  let offset = 0
  for (const { name, source, coarse = 0, closed = 0, motion, equipment } of models) {
    const vertices = source.position.length / 3, indices = source.indices.length
    function encode(a, stride) {
      if (!(a instanceof Float32Array) || a.length !== vertices * stride) throw Error('Invalid ' + name + ' channel')
      return MeshoptEncoder.encodeVertexBuffer(new Uint8Array(a.buffer, a.byteOffset, a.byteLength), vertices, stride * 4)
    }
    const fields = motion ? { ...source, position: motion.local, normal: motion.normals } : source
    const streams = Object.entries(channels).map(([key, stride]) => encode(fields[key], stride))
    streams.push(MeshoptEncoder.encodeIndexSequence(new Uint8Array(source.indices.buffer), indices, 4))
    const sizes = streams.map(data => data.byteLength)
    // Keep compact equipment indices. The four DetailMesh sources use
    // the same 32-bit sequences as their precomputed LOD fingerprints.
    const narrow = equipment && vertices < 65536
    parts[name.slice('Kestrel • '.length)] = { vertices, indices, offset, sizes, coarse, closed, narrow, joints: motion?.pieces }
    blocks.push(...streams)
    for (const size of sizes) offset += size
  }
  const archive = gzipSync(Buffer.concat(blocks), { level: 6 })
  return { parts, unpacked: offset, bytes: archive.length, payload: await digest(archive), data: archive.toString('base64') }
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

// Transpose RGBA into four planes before delta coding. The repeating
// leaf-centre offsets then compress without losing low coverage values.
export async function stockSprigs() {
  const pixels = baseSprigs(), count = pixels.length / 4
  const planes = new Uint8Array(pixels.length)
  for (let c = 0; c < 4; c++) {
    let previous = 0
    for (let j = 0; j < count; j++) {
      const next = pixels[4 * j + c]
      planes[c * count + j] = next - previous
      previous = next
    }
  }
  const bytes = gzipSync(planes)
  return { bytes: bytes.length, payload: await digest(bytes), data: bytes.toString('base64') }
}

if (process.argv.includes('--release')) {
  const rows = [], parts = Array.from(stockParts())
  for (const model of [...parts.filter(m => !m.equipment), ...stationModels()]) {
    const result = await stockLevels(model)
    if (result) rows.push(result)
  }
  const { terminalArchive } = await import('./terminal-detail.mjs')
  const terminals = {}
  for (const theme of ['alpine', 'ice', 'badlands']) terminals[theme] = await terminalArchive(theme)
  process.stdout.write(JSON.stringify({
    rows, terminals, species: stockHabits(), sprigs: await stockSprigs(), vessel: await packVessel(parts),
  }))
}
