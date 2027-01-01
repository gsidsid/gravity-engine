// Exercise the live asset builders, exact carrier motion and uploaded lot
// transforms without WebAssembly, a saved site or a browser.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { test } from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Scene } from '@babylonjs/core/scene.js'
import { instanceUploads } from './instance-uploads.mjs'
import { adopt, look, seen } from '../src/sandbox/view/detail.ts'

const hooks = registerHooks({
  resolve(id, ctx, next) {
    if (ctx.parentURL?.includes('/src/sandbox/')) {
      if (id.startsWith('@babylonjs/core/') && !id.endsWith('.js')) id += '.js'
      if (/^\.\.?\//.test(id) && !/\.(ts|json)$/.test(id)) id += '.ts'
    }
    return next(id, ctx)
  },
})
const { railworks } = await import('../src/sandbox/districts/railworks/index.ts')
const { chart, cycle, delivery, stations, railHeight } =
  await import('../src/sandbox/districts/railworks/stroke.ts')
const { boxHeight, head } = await import('../src/sandbox/districts/railworks/load.ts')
const { links, obstructions, manifest, transferRun } =
  await import('../src/sandbox/districts/railworks/sites.ts')
const { orders } = await import('../src/sandbox/districts/survey.ts')
hooks.deregister()

const regions = ['alpine', 'ice', 'badlands']
function lot(width = 96, depth = 70, height = 36, turn = 0, x = 0, z = 0) {
  const swap = Math.abs(Math.sin(turn)) > 0.5
  return {
    block: [x, z, (swap ? depth : width) * 0.5, (swap ? width : depth) * 0.5, height - 3.42],
    turn,
    base: 43,
    tile: 0,
    embedded: true,
    tint: 0.382,
  }
}
function close(a, b, tol = 0.0001) {
  assert.ok(Math.abs(a - b) < tol, a + ' / ' + b)
}

test('travel, lift and laydown use the real rail and cargo dimensions across the surveyed size range', () => {
  for (const dims of [
    [61, 29, 15.42],
    [93.6, 70.52, 36.42],
    [231, 181, 21],
    [159, 118, 99],
  ]) {
    const q = chart(lot(...dims, Math.PI * 0.5), 1, 'alpine')
    const dock = stations(q)
    close(q.width, dims[0])
    close(q.depth, dims[1])
    const boxes = manifest(q, [])
    let prev = cycle(q, -100),
      loading = 0,
      unloading = 0
    for (let i = -999; i <= 7000; i++) {
      const a = cycle(q, i * 0.1),
        dy = a.y - prev.y
      assert.ok(a.y >= q.floor + boxHeight + head - 1e-8)
      assert.ok(a.y < q.top - 2.65)
      assert.ok(Math.abs(a.x) + 3.36 < q.width * 0.448)
      assert.ok(Math.abs(a.z) + 1.81 < q.shoulder)
      assert.ok(Math.abs(dy) <= 0.14801)
      assert.ok(Math.abs(a.x - prev.x) <= 0.33201 && Math.abs(a.z - prev.z) <= 0.18301)
      if (Math.abs(dy) > 1e-6) {
        const dropping = a.x === dock.a || Math.abs(a.x - dock.a) < 1e-7
        close(a.x, dropping ? dock.a : dock.b)
        close(a.z, dropping ? dock.near : dock.far)
      }
      if (Math.abs(a.y - q.floor - boxHeight - head) < 0.00001) {
        if (Math.abs(a.x - dock.a) < 0.0001) loading++
        if (Math.abs(a.x - dock.b) < 0.0001) unloading++
      }
      prev = a
    }
    assert.ok(loading > 20 && unloading > 20)
    for (const [x, y, z] of boxes) {
      assert.ok(Math.abs(x) + 1.86 < q.width * 0.42)
      assert.ok(z + 1.28 < dock.near - 3.42)
      assert.ok(y + boxHeight < q.top - 2.71)
    }
  }
})

test('freight stock leaves room for bridges, roof limits and end travel on either side', () => {
  for (const region of regions)
    for (let alt = 0; alt < 3; alt++) {
      const q = chart(lot(123, 92, 31), alt, region)
      assert.equal(q.usable, true)
      const blocked = { lot: { ...q.lot, block: [-12, q.rail, 8, 3, 8] }, bridge: true }
      const sites = obstructions(q, [blocked])
      const { origin, length } = transferRun(q, sites)
      assert.ok(origin > 0 && length > 17)
      assert.ok(origin - length * 0.5 > -4)
      const car = { ...q, length }
      let dwell = 0,
        moved = 0
      let x = delivery(car, -20)
      for (let j = -199; j <= 2170; j++) {
        const next = delivery(car, 0.1 * j)
        if (x === next) dwell++
        else moved++
        assert.ok(Math.abs(next - x) < 0.337)
        assert.ok(Math.abs(next) + 2.65 < length * 0.5 - 0.74)
        assert.ok(origin + next - 2.65 > -4)
        x = next
      }
      assert.ok(dwell > 20 && moved > 40)
      assert.equal(chart(lot(75, 18, 27), alt, region).usable, false)
    }
})

test('a footbridge lands outside the yard stroke and the public bay faces away from the transfer track', () => {
  const d = {
    kind: 'yards',
    seed: 9321,
    x: 0,
    z: 0,
    halfX: 325,
    halfZ: 201,
    base: 43,
    core: 0,
    openGround: true,
    hub: [0, 0],
    pad: 32,
    stop: [0, -52],
    blocks: [
      [-121, 93, 68, 47, 44],
      [77, 93, 67, 48, 48],
    ],
    uses: ['yards', 'cargo'],
    bridge: [[0, 1, 21, 6]],
    spans: [[-31.5, 93, 21.5, 6, 21]],
  }
  const batches = [...orders({ theme: 'alpine', seed: 7, port: true }, [d])]
  const one = (family, alt) =>
    batches.find(
      (b) => b.family === family && b.stage === 'mass' && (alt === undefined || b.alt === alt),
    ).lots[0]
  const yard = chart(one('yards'), 0, 'alpine')
  const landing = links(yard, obstructions(yard, [{ lot: one('apron', 1), bridge: true }]))
  assert.equal(landing.length, 1)
  const join = landing[0]
  assert.ok(join.onEnd && Math.abs(join.x) - join.depth * 0.5 > yard.motion + 4)
  const cargo = chart(one('cargo'), 0, 'alpine')
  const [x, z, u, v] = cargo.lot.block
  const publicBay = batches
    .flatMap((b) => (b.family === 'apron' && b.alt === 2 ? b.lots : []))
    .find((b) => Math.abs(b.block[0] - x) < u + b.block[2] && Math.abs(b.block[1] - z) < v + b.block[3])
  assert.ok(publicBay)
  const area = obstructions(cargo, [{ lot: publicBay, bridge: false }])[0]
  assert.ok(area.z - area.v > cargo.rail + 0.63)
})

function shapeCheck(mesh) {
  const pos = mesh.getVerticesData('position'),
    norm = mesh.getVerticesData('normal'),
    idx = mesh.getIndices()
  assert.ok(
    pos.length === norm.length && pos.every(Number.isFinite) && norm.every(Number.isFinite),
    mesh.name,
  )
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3,
      b = idx[i + 1] * 3,
      c = idx[i + 2] * 3
    const x = pos[b] - pos[a],
      y = pos[b + 1] - pos[a + 1],
      z = pos[b + 2] - pos[a + 2]
    const u = pos[c] - pos[a],
      v = pos[c + 1] - pos[a + 1],
      w = pos[c + 2] - pos[a + 2]
    const nx = y * w - z * v,
      ny = z * u - x * w,
      nz = x * v - y * u
    if (!(
      nx * nx + ny * ny + nz * nz > 1e-21 && nx * norm[a] + ny * norm[a + 1] + nz * norm[a + 2] < 1e-9
    ))
      assert.fail(mesh.name + ' triangle ' + i / 3 + ' has a reversed or zero-area face')
  }
}

test('open-ground rig uses bounded geometry, static shadows, firm rail contact and deterministic LOD replay', () => {
  const engine = new NullEngine()
  try {
    for (const region of regions) {
      const scene = new Scene(engine),
        root = new TransformNode('test', scene)
      const shadows = []
      const rig = railworks(root, null, region, (_, mesh, matrices) =>
        shadows.push([mesh.name, matrices.slice()]),
      )
      const yard = lot(),
        hall = lot(116, 103, 39, Math.PI * 0.5, 105, 0)
      for (const [family, body] of [
        ['yards', yard],
        ['cargo', hall],
      ]) {
        assert.equal(rig.collect({ family, alt: 0, stage: 'mass', lots: [body] }), false)
        assert.equal(rig.collect({ family, alt: 0, stage: 'motion', lots: [body] }), true)
      }
      rig.install()
      const meshes = root.getChildMeshes()
      const visible = () => meshes.filter((m) => m.isEnabled())
      const total = () =>
        visible().reduce((n, m) => n + (m.thinInstanceCount * m.getTotalIndices()) / 3, 0)
      const data = new Map(meshes.map((m) => [m, m.getVertexBuffer('world0').getData()]))
      const capture = () => visible().map((m) => data.get(m).slice(0, m.thinInstanceCount * 16))
      const find = (name) => meshes.find((m) => m.name === 'District • ' + name)
      const q = chart(yard, 0, region),
        car = chart(hall, 0, region)
      const at = [5, 57, -23]
      assert.ok(shadows.length && shadows.every(([name]) => name.includes('Bonded inventory')))
      for (const mesh of meshes) shapeCheck(mesh)
      rig.update(17, at)
      const initial = capture()
      assert.ok(total() > 20000 && total() < 246000, region + ' ' + total())
      close(data.get(find('End trucks'))[13], q.y + q.top + railHeight)
      close(data.get(find('Operator cradle'))[14], q.z + q.cabZ)
      for (const name of ['Winding gear', 'Spreader', 'Lifted unit', 'Hoist falls']) {
        const pose = cycle(q, 17),
          m = data.get(find(name))
        close(m[12], pose.x)
        close(m[14], pose.z)
      }
      rig.update(44, [car.x + car.rail, car.y + car.shuttleDeck, 0])
      close(data.get(find('Rail carrier'))[13], car.y + car.shuttleDeck + railHeight)
      close(data.get(find('Rail carrier'))[12], car.x + car.rail)
      assert.notDeepEqual(capture(), initial)
      rig.update(280, [0, 21000, 0])
      assert.equal(total(), 0)
      rig.update(17, at)
      assert.deepEqual(capture(), initial)
      root.dispose()
      assert.equal(scene.meshes.length, 0)
      scene.dispose()
    }
  } finally {
    engine.dispose()
  }
})

test('rail clips compact in lot order when a preceding yard leaves range and re-enters', t => {
  const previous = seen()
  const engine = new NullEngine(), scene = new Scene(engine), root = new TransformNode('rail yard', scene)
  t.after(() => {
    adopt(previous)
    scene.dispose()
    engine.dispose()
  })
  const sent = new Map()
  const live = instanceUploads(engine, (buffer, _offset, bytes) => {
    sent.set(buffer, (sent.get(buffer) ?? 0) + bytes)
  })
  const rig = railworks(root, null, 'alpine')
  const first = lot(96, 70, 36, 0, -140), second = lot()
  rig.collect({ family: 'yards', alt: 0, stage: 'mass', lots: [first, second] })
  rig.install()
  const q = chart(second, 0, 'alpine')
  const clips = root.getChildMeshes().find(m => m.name === 'District • Rail clips')
  const poses = clips.getVertexBuffer('world0'), masks = clips.getVertexBuffer('stamp')
  const matrices = poses.getData(), stamps = masks.getData()
  const rows = (x, fov = .75) => {
    look(fov, 720)
    sent.clear()
    rig.update(32, [x, q.y + q.top + railHeight, q.shoulder])
    const n = clips.thinInstanceCount
    assert.equal(clips.isEnabled(), n > 0)
    for (const [stream, data] of [[poses, matrices], [masks, stamps]]) {
      const size = n * stream.byteStride
      const image = live.get(stream.getBuffer())
      assert.equal(image.byteLength, data.byteLength)
      assert.deepEqual(image.subarray(0, size), new Uint8Array(data.buffer, data.byteOffset, size))
      assert.ok((sent.get(stream.getBuffer()) ?? 0) <= size)
    }
    return {
      matrix: matrices.slice(0, 16 * n),
      stamps: stamps.slice(0, 4 * n),
    }
  }
  const right = rows(0)
  assert.equal(sent.get(masks.getBuffer()), right.stamps.byteLength)
  poses._rebuild()
  masks._rebuild()
  assert.ok(poses.getData() === matrices && masks.getData() === stamps)
  assert.deepEqual(rows(0), right)
  assert.equal(sent.size, 0, 'a paused view still owns its live rows after a rebuild')
  const left = rows(-140), both = rows(0, .05)
  assert(right.matrix.length && left.matrix.length)
  assert(right.matrix[12] > -70 && left.matrix[12] < -70)
  assert(both.matrix.length > right.matrix.length && both.matrix[12] < -70)
  assert.deepEqual(rows(0), right)
  assert.equal(rows(9000).matrix.length, 0)
  assert.equal(rows(9000).matrix.length, 0)
  assert.deepEqual(rows(0, .05), both)
  assert.deepEqual(rows(-140), left)
})
