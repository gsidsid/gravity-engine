import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  copyFileSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname, basename } from 'node:path'
import { NodeIO } from '@gltf-transform/core'
import { compileCatalog, digest, migrate, recipeFor } from '../scripts/content/catalog.mjs'
import { importGLB } from '../scripts/content/import.mjs'
import { distance } from '../src/presentation/space.ts'
import { MiB, checkEnvelope } from '../src/presentation/glb.ts'

const file = 'examples/assets/relay.json'
const recipe = migrate({ file })
const base = recipe.assets[0]
const source = readFileSync('public/relay.glb')
const io = new NodeIO()
const workshop = JSON.parse(readFileSync('../../examples/workshop/shipyard.json'))
const json = (path) => JSON.parse(readFileSync(path))
const manifests = (root) =>
  readdirSync(join(root, 'pack/public'))
    .filter((f) => f.endsWith('.manifest.json'))
    .sort()
function temp(t) {
  const root = mkdtempSync(join(tmpdir(), 'gravity-assets-'))
  t.after(() => rmSync(root, { force: true, recursive: true }))
  const copy = structuredClone(recipe)
  copy.workshop = 'physical.json'
  for (const m of copy.assets) {
    m.source = m.id + '.glb'
    copyFileSync('public/relay.glb', join(root, m.source))
  }
  const save = (name, doc) => writeFileSync(join(root, name), JSON.stringify(doc))
  save('assets.json', copy)
  save('physical.json', workshop)
  const pack = (options) => compileCatalog({ root, file: 'assets.json', out: 'pack', ...options })
  return { root, copy, save, pack }
}

test('external relay GLB pins the shipyard port, basis and digest, independent of artwork replacement', async (t) => {
  const r = await compileCatalog({ file })
  assert.deepEqual(r.bindings, [
    {
      asset: 'relay-01',
      part: 'relay',
      node: 'socket.port-a',
      connector: 9,
      error_m: 0,
      outward_error: 0,
      up_error: 0,
    },
  ])
  const [actual, blue] = r.imports
  const expected = workshop.parts.find((p) => p.kind === 'relay').connectors.find((c) => c.id === 9)
  assert.equal(actual.model.sha256, digest(source))
  assert.equal(actual.model.sha256, workshop.artwork[0].sha256)
  assert.equal(actual.validator.errors, 0)
  assert.equal(actual.validator.warnings, 0)
  assert(distance(actual.poses[0].at_m, expected.at_m) < 0.001)
  assert.deepEqual(actual.poses[0].outward, expected.outward)
  assert.deepEqual(actual.poses[0].up, expected.up)
  assert.notEqual(blue.model.sha256, actual.model.sha256)
  assert.deepEqual(blue.poses, actual.poses)
  const { save, pack } = temp(t)
  const altered = structuredClone(workshop)
  altered.artwork[0].asset = blue.id
  altered.artwork[0].sha256 = blue.model.sha256
  save('physical.json', altered)
  const other = await pack()
  assert.equal(other.bindings[0].asset, blue.id)
  assert.equal(other.manifests.public.sha256, r.manifests.public.sha256)
  assert.notEqual(other.manifests.restricted.sha256, r.manifests.restricted.sha256)
})

test('migration accepts the precise legacy shape, invalid units, origins, metadata and dependency graphs fail', () => {
  const old = structuredClone(recipe)
  old.schema = 1
  delete old.basis
  old.assets = old.assets.map(({ source, ...v }) => ({ ...v, file: source }))
  assert.deepEqual(recipeFor(old), recipe)
  old.assets[0].source = 'unsure.glb'
  assert.throws(() => recipeFor(old), /legacy/)
  for (const edit of [
    (d) => (d.schema = 99),
    (d) => (d.unit = 'ft'),
    (d) => (d.basis = 'left'),
    (d) => (d.assets[0].credit.origin = ' '),
    (d) => (d.assets[0].source = '../relay.glb'),
    (d) => (d.assets[0].source = 'https://localhost/test.glb'),
    (d) => (d.assets[0].source = '/tmp/test.glb'),
    (d) => (d.assets[0].script = 'run'),
    (d) => (d.assets[0].fallback = 'missing'),
    (d) => (d.assets[1].fallback = d.assets[0].id),
    (d) => d.assets.push(d.assets[0]),
    (d) => d.assets[0].sockets.push(d.assets[0].sockets[0]),
    (d) => (d.assets[1].colors[0].rgba[2] = 1.1),
  ]) {
    const d = structuredClone(recipe)
    edit(d)
    assert.throws(() => recipeFor(d))
  }
})

test('direct source refresh reuses its sibling, preserves releases and validates cached artifacts', async (t) => {
  const { root, pack, copy, save } = temp(t)
  const first = await pack()
  assert.deepEqual(
    first.imports.map((v) => v.action),
    ['imported', 'imported'],
  )
  const pub = first.manifests.public
  assert.equal(basename(pub.path), pub.sha256 + '.manifest.json')
  assert.equal(digest(readFileSync(pub.path)), pub.sha256)
  const m = json(pub.path),
    entries = m.entries
  assert.equal(m.scope, 'public')
  assert.deepEqual(entries['relay-01'].requires, ['relay-blue'])
  assert.equal(json(first.manifests.restricted.path).scope, 'restricted')
  for (const meta of Object.values(entries)) {
    const desc = readFileSync(join(dirname(pub.path), meta.location))
    assert.equal(digest(desc), meta.sha256)
    assert.equal(desc.length, meta.bytes)
    assert.doesNotMatch(desc.toString(), /physical.json|service_peers|workshop|source|actor|fuel_mg/)
  }
  const second = await pack()
  assert.deepEqual(
    second.imports.map((v) => v.action),
    ['reused', 'reused'],
  )
  assert.equal(second.revision, first.revision)
  const changed = await io.readBinary(source)
  changed.getRoot().listMaterials()[1].setRoughnessFactor(0.2)
  writeFileSync(join(root, copy.assets[1].source), await io.writeBinary(changed))
  const third = await pack()
  assert.deepEqual(
    third.imports.map((v) => v.action),
    ['reused', 'imported'],
  )
  assert.notEqual(third.revision, first.revision)
  assert.notEqual(third.manifests.public.sha256, pub.sha256)
  assert.equal(digest(readFileSync(pub.path)), pub.sha256)
  const fresh = await pack({ force: true })
  assert.deepEqual(
    fresh.imports.map((v) => v.action),
    ['imported', 'imported'],
  )
  assert.deepEqual(fresh.manifests, third.manifests)
  assert.equal(manifests(root).length, 2)
  copy.assets[1].colors[0].rgba[1] = 0.9
  save('assets.json', copy)
  const fourth = await pack()
  assert.deepEqual(
    fourth.imports.map((v) => v.action),
    ['reused', 'imported'],
  )
  const damaged = join(dirname(pub.path), fourth.imports[0].model.location)
  writeFileSync(damaged, Buffer.from('corrupt'))
  await assert.rejects(pack(), /Cached GLB mismatch/)
  await assert.rejects(pack({ force: true }), /Immutable artifact mismatch/)
})

test('missing, relinked and changed sources cannot pass from cache or issue a new manifest', async (t) => {
  const { root, copy, pack, save } = temp(t)
  const first = await pack()
  assert(existsSync(first.manifests.public.path))
  const before = manifests(root)
  const sourcePath = join(root, copy.assets[0].source)
  rmSync(sourcePath)
  await assert.rejects(pack(), /ENOENT/)
  symlinkSync(join(process.cwd(), 'public/relay.glb'), sourcePath)
  await assert.rejects(pack(), /Outside import root/)
  rmSync(sourcePath)
  const modified = await io.readBinary(source)
  modified.getRoot().listMaterials()[0].setRoughnessFactor(0.5)
  writeFileSync(sourcePath, await io.writeBinary(modified))
  await assert.rejects(pack(), /revision mismatch/)
  copyFileSync('public/relay.glb', sourcePath)
  const stale = pack({ force: true })
  copy.assets[1].prune = false
  save('assets.json', copy)
  await assert.rejects(stale, /Input changed during import/)
  assert.deepEqual(manifests(root), before)
})

test('missing, duplicated, scaled, mirrored, non-orthogonal and outdated sockets fail at the named binding', async (t) => {
  const { copy, save, pack } = temp(t)
  for (const edit of [
    (d) => (d.artwork[0].anchors[0].position[0] += 0.0011),
    (d) => (d.parts[0].connectors[1].at_m[2] -= 0.0011),
    (d) => (d.parts[0].connectors[1].outward = [0, -1, 0]),
    (d) => (d.artwork[0].anchors[0].connector = 5),
    (d) => d.artwork[0].anchors.push(d.artwork[0].anchors[0]),
  ]) {
    const data = structuredClone(workshop)
    edit(data)
    save('physical.json', data)
    await assert.rejects(pack(), /connector/)
  }
  save('physical.json', workshop)
  copy.assets[0].sockets[0].node = 'socket.missing'
  save('assets.json', copy)
  await assert.rejects(pack(), /Missing connector node socket.missing/)
  await assert.rejects(importGLB(source, { sockets: [{ ...base.sockets[0], up: '-X' }] }), /orthogonal/)
  await assert.rejects(
    importGLB(source, { ...base, colors: [{ material: 'absent', rgba: [1, 1, 1, 1] }] }),
    /Missing material/,
  )
  for (const shift of [null, [2, 1, 1], [-1, 1, 1]]) {
    const d = await io.readBinary(source)
    const socket = d
      .getRoot()
      .listNodes()
      .find((n) => n.getName() === 'socket.port-a')
    if (shift) socket.setScale(shift)
    else d.getRoot().listScenes()[0].addChild(d.createNode(socket.getName()))
    await assert.rejects(importGLB(await io.writeBinary(d), base), /Ambiguous|rigid/)
  }
})

test('nested authored poses conjugate positive yaw, preserve animation targets and keep moving ports out of physics', async () => {
  const d = await io.readBinary(source)
  const root = d.getRoot(),
    scene = root.listScenes()[0]
  const socket = root.listNodes().find((n) => n.getName() === 'socket.port-a')
  const rig = d
    .createNode('rig')
    .setTranslation([2, 3, 4])
    .setRotation([0, Math.SQRT1_2, 0, Math.SQRT1_2])
  scene.removeChild(socket).addChild(rig)
  rig.addChild(socket)
  const beacon = d.createNode('beacon')
  scene.addChild(beacon)
  const acc = (type, values) =>
    d.createAccessor().setBuffer(root.listBuffers()[0]).setType(type).setArray(new Float32Array(values))
  const sampler = d
    .createAnimationSampler()
    .setInput(acc('SCALAR', [0, 1]))
    .setOutput(acc('VEC3', [0, 0, 0, 1, 0, 0]))
  const channel = d
    .createAnimationChannel()
    .setTargetNode(beacon)
    .setTargetPath('translation')
    .setSampler(sampler)
  d.createAnimation('flash').addSampler(sampler).addChannel(channel)
  const {
    descriptor: {
      poses: [p],
      clips,
    },
  } = await importGLB(await io.writeBinary(d), { ...base, prune: true })
  assert(distance(p.at_m, [3.29, 2.94, 3.45]) < 1e-6)
  assert(distance(p.outward, [-1, 0, 0]) < 1e-6)
  assert(Math.abs(p.rotation_xyzw[2] - Math.SQRT1_2) < 1e-6)
  assert.deepEqual(clips, [{ name: 'flash', targets: [{ node: 'beacon', path: 'translation' }] }])
  channel.setTargetNode(rig)
  await assert.rejects(importGLB(await io.writeBinary(d), base), /static attachment/)
})

function mutateHeader(fn) {
  const at = source.readUInt32LE(12) + 20
  const data = JSON.parse(source.subarray(20, at))
  fn(data)
  const json = Buffer.from(JSON.stringify(data))
  const padded = Buffer.alloc(Math.ceil(json.length / 4) * 4, 0x20)
  json.copy(padded)
  const bytes = Buffer.concat([source.subarray(0, 20), padded, source.subarray(at)])
  bytes.writeUInt32LE(bytes.length, 8)
  bytes.writeUInt32LE(padded.length, 12)
  return bytes
}

test('rejects invalid chunks, data and network URIs, mandatory extensions and decoded allocation bombs before load', async () => {
  assert.throws(() => checkEnvelope(Buffer.alloc(9 * MiB)), /size/)
  assert.throws(() => checkEnvelope(source.subarray(0, source.length - 1)), /embedded BIN/)
  for (const edit of [
    (d) => (d.buffers[0].uri = 'data:application/octet-stream;base64,AAA'),
    (d) => (d.images = [{ uri: 'https://example.invalid/image.jpg' }]),
    (d) => (d.extensionsRequired = ['KHR_draco_mesh_compression']),
    (d) => (d.meshes[0].extensions = { arbitrary: {} }),
    (d) => (d.extras = { script: 'never' }),
    (d) => (d.accessors[0].count = 2 ** 32),
    (d) => (d.nodes[0].children = [0]),
    (d) => d.nodes.push({ name: 'unreachable' }),
    (d) => (d.extras = Array.from({ length: 40 }).reduce((v) => [v], null)),
  ])
    assert.throws(() => checkEnvelope(mutateHeader(edit)))
  await assert.rejects(
    importGLB(
      mutateHeader((d) => (d.bufferViews[0].byteOffset = 2 ** 26)),
      base,
    ),
    /Khronos/,
  )
})

test('local embedded JPEG decoder accepts the bounded texture and rejects oversized decoded residency', async () => {
  const d = await io.readBinary(source)
  const texture = d.createTexture().setMimeType('image/jpeg').setImage(readFileSync('public/earth.jpg'))
  const { descriptor } = await importGLB(await io.writeBinary(d), base)
  assert.deepEqual(descriptor.images, [{ format: 'jpeg', width: 2048, height: 1024 }])
  texture.setImage(readFileSync('public/night.jpg'))
  await assert.rejects(importGLB(await io.writeBinary(d), base), /texture budget/)
})
