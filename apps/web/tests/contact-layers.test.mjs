import assert from 'node:assert/strict'
import test from 'node:test'
import { refine } from '../src/sandbox/land/detail.ts'
import { grid } from '../src/sandbox/land/field.ts'
import { soilBytes } from '../src/sandbox/simulation/survey.ts'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { Scene } from '@babylonjs/core/scene.js'
import { contactDevice } from './contact-device.mjs'
import { contactFeed } from '../src/sandbox/land/contactGPU.ts'

const data = {
  theme: 'meadow', seed: 2026, axis: Float64Array.of(-256, 256),
  vertices: new Float32Array(4 * 4).fill(.5),
  biomes: new Float32Array(8 * 4).fill(.25),
}

async function setup(t) {
  const engine = new NullEngine(), scene = new Scene(engine)
  const recorder = await contactDevice(t, engine)
  const feed = contactFeed(new Mesh('survey',scene),grid(data))
  t.after(() => { feed.dispose(); scene.dispose(); engine.dispose() })
  let prior
  return detail => {
    const high = refine(data,detail,undefined,prior)
    feed.upload(high,false)
    recorder.submit()
    prior = high
    return recorder.calls.at(-1).buffers[1]
  }
}

test('all 65,536 soil byte pairs reach the GPU unchanged across offsets and reuse', async t => {
  const send = await setup(t)
  const n = 257, size = n * n * soilBytes
  const axis = Float64Array.from({ length: n }, (_, i) => i - 128)
  const detail = {
    east: axis, south: axis, vertices: new Float32Array(4 * n * n),
    biomes: new Float32Array(8 * n * n),
  }
  let resident
  for (const offset of [0, 1, 2]) {
    const soils = new Uint8Array(new ArrayBuffer(offset + size), offset)
    let word = 0
    // Leave the feathered rim alone. These code words all reach the
    // unblended path, including a zero in the high half of a pair.
    for (let j = 24; j <= 232; j++) for (let i = 24; i <= 232; i++) {
      const at = (j * n + i) * soilBytes
      for (let c = 0; c < soilBytes; c += 4) {
        const code = word + 131 * c + 17 * offset
        soils[at + c] = code
        soils[at + c + 1] = code >>> 8
        soils[at + c + 2] = code + 1
        soils[at + c + 3] = (code + 1) >>> 8
      }
      word += 2
    }
    assert.ok(word >= 65536)
    const buffer = send({ ...detail, soils })
    if (resident) assert.equal(buffer,resident)
    assert.deepEqual(buffer.bytes.subarray(48*n*n),soils)
    resident = buffer
  }
})

test('minute biome weights and signed zeros are sent raw while nonfinite inputs fail before upload', async t => {
  const send = await setup(t)
  const axis = Float64Array.of(-16, 0, 16)
  const detail = {
    east: axis, south: axis, vertices: new Float32Array(36),
    biomes: new Float32Array(72).fill(.875), soils: new Uint8Array(soilBytes * 9),
  }
  const center = 4
  for (let c = 0; c < 8; c++) {
    const k = 8 * center + c
    for (const value of [-0, 2 ** -149, 2 ** -55, 1e-7, 1e-5, 1]) {
      detail.biomes[k] = value
      const buffer = send(detail)
      assert.equal(new Float32Array(buffer.bytes.buffer)[36+k],detail.biomes[k])
    }
    detail.biomes[k] = c % 2 ? NaN : Infinity
    assert.throws(() => send(detail), /coverage/)
    detail.biomes[k] = .875
  }
})
