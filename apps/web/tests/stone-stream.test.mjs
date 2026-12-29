// node tests/stone-stream.test.mjs --gpu
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { withGPU } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu')) test('stone streaming reuses bindings without aliasing retired geometry or paint', async t => {
  const report = await withGPU(async () => {
    const { engine, scene, fragment, read, FreeCamera, Vector3, Vector4 } = window.fixture
    const { createBoulders } = await import('/src/sandbox/land/boulders.ts')
    const { stoneRows } = await import('/src/sandbox/land/stoneRows.ts')
    const { row, side, stride } = await import('/src/sandbox/land/rubble.ts')
    const cache = engine._cacheBindGroups.constructor
    if (engine.disableCacheBindGroups) throw Error('Expected the flight bind group cache')
    const fx = await fragment({
      source: `precision highp float;
        uniform sampler2D stones;
        uniform vec4 origin;
        void main(){gl_FragColor=texelFetch(stones,ivec2(int(gl_FragCoord.x),int(origin.w)),0);}`,
      width: 7, outputs: ['rgba32float'], uniforms: ['origin'], samplers: ['stones'],
    })
    function draw({ texture, first }) {
      fx.draw(e => {
        e.setTexture('stones', texture)
        e.setFloat4('origin', 1, 2, 3, first)
      })
    }
    function check(bytes, offset, data, patch = [0, 0, 0, 0]) {
      for (let i = 0; i < 28; i++) {
        const expected = i < row ? data[i] : patch[i - row]
        if (bytes[offset + i] !== expected)
          throw Error('Stone record ' + offset + ' lane ' + i + ' expected ' + expected + ', got ' + bytes[offset + i])
      }
    }
    const paint = new Float32Array([43, 57, 32, 15])
    const mark = rows => engine.updateTextureData(rows.texture.getInternalTexture(), paint, 6, rows.first, 1, 1)
    // queue.writeTexture takes effect before commands still awaiting submission.
    // Reassigning a range immediately after dispose() would corrupt this draw.
    engine.beginFrame()
    const data = new Float32Array(row * 11).fill(19)
    const old = stoneRows(scene, data)
    mark(old)
    draw(old)
    old.dispose()
    old.dispose()
    const neighbour = stoneRows(scene, new Float32Array(row * 5).fill(23))
    mark(neighbour)
    neighbour.dispose()
    engine.endFrame()
    check(await fx.read(), 0, data, paint)

    // Exercise the flight selector, 6-job dispatch limit, packed mesh creation
    // and actual LRU evictions. Script worker replies, with known float lanes
    // and varying tile populations. Isolate the fetch in a small readout draw.
    const root = new FreeCamera('Site', Vector3.Zero(), scene)
    scene.activeCamera = null
    const pending = [], ids = new Set(), snapshots = []
    const field = createBoulders(root, { defines: [], samplers: [], uniforms: [] },
      new Vector4(), [x => x, z => z], () => true, key => pending.push(key))
    const used = new Set()
    let received = 0, reused = 0, sampled = 0
    for (let frame = 0; frame < 96; frame++) {
      engine.beginFrame()
      field.update(new Vector3(-12000 + frame * 240, 123, -4), 0.001)
      let last
      while (pending.length) {
        const key = pending.shift(), size = side * 2 ** key.level
        const count = 2 + received % 5
        const stones = new Float32Array(count * row)
        for (let k = 0; k < stones.length; k++) stones[k] = (received * 256 + k) / 65536
        field.receive(key, { low: 120, high: 121, origin: [key.x * size, 120, key.z * size],
          stones, vertices: new Uint8Array(3 * stride), indices: Uint32Array.of(0, 1, 2),
          ranges: Uint32Array.of(0, 3), casting: 3 })
        const { node, rows } = scene.meshes.at(-1).metadata
        if (node.data.stones !== stones) throw Error('Expected a new tile')
        ids.add(rows.texture.getInternalTexture().uniqueId)
        if (used.has(rows.first)) reused++
        used.add(rows.first)
        // Some rows carry live painted sides. The next occupant must never see them.
        if (received % 3 === 0) mark(rows)
        draw(rows)
        last = { rows, stones, patch: received % 3 === 0 ? paint : undefined }
        received++
      }
      engine.endFrame()
      if (!last) throw Error('No tiles dispatched in frame ' + frame)
      if ([7, 47, 71, 95].includes(frame)) {
        check(await fx.read(), 0, last.stones, last.patch)
        snapshots.push({ frame: frame + 1, received, reused, kept: field.stats.kept, pages: ids.size,
          groups: cache.Statistics.totalCreated })
        const page = await read(last.rows.texture)
        const live = new Set()
        for (const mesh of scene.meshes) {
          const { node, rows } = mesh.metadata
          if (node.meshes[0] !== mesh) continue
          const { stones } = node.data
          const painted = Math.round(stones[0] * 256) % 3 === 0
          for (let i = 0; i < stones.length / row; i++) {
            const address = rows.first + i
            if (live.has(address)) throw Error('Overlapping live stone rows')
            live.add(address)
            check(page, address * 28, stones.subarray(i * row), i === 0 && painted ? paint : undefined)
            sampled++
          }
        }
      }
    }
    field.dispose()
    root.dispose()
    fx.dispose()
    return { received, reused, sampled, snapshots }
  })
  t.diagnostic(JSON.stringify(report))
  assert.ok(report.received >= 512)
  assert.ok(report.reused >= 128)
  assert.ok(report.sampled > 2000)
  assert.equal(report.snapshots.at(-1).pages, 1)
  const groups = report.snapshots.map(s => s.groups)
  assert.ok(groups[0] > 0)
  assert.equal(groups.at(-1), groups[0], 'the same draws must reuse their bind groups after warm-up')
})
