import assert from 'node:assert/strict'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { Scene } from '@babylonjs/core/scene.js'
import { bed, contactCut } from '../berths/foundations.ts'
import { soilBytes } from '../simulation/survey.ts'
import { refine } from './detail.ts'
import { contactFeed } from './contactGPU.ts'
import { grid } from './field.ts'
import { contactDevice } from '../../../tests/contact-device.mjs'
import { packet } from '../../../tests/contact-reference.mjs'

function sample(n, offset, step = 1) {
  const east = Float64Array.from({ length: n }, (_, i) => offset + (i - (n - 1) / 2) * step)
  const south = Float64Array.from(east, x => x - offset)
  const vertices = new Float32Array(4 * n * n)
  const biomes = new Float32Array(8 * n * n)
  const soils = new Uint8Array(soilBytes * n * n)
  for (let k = 0; k < n * n; k++) {
    vertices.set([offset + k / n, 0.37, 0.5, 288], k * 4)
    biomes.set([0.3, 0.5, 0.2, 0, 0.4, 0.6, 0, 0], k * 8)
    for (let c = 0; c < soilBytes; c++) soils[k * soilBytes + c] = k + offset + c
  }
  return { east, south, vertices, biomes, soils }
}

function measurements() {
  const data = { ...sample(3, 0, 128), theme: 'meadow', seed: 700 }
  data.axis = data.east
  return { data, base: grid(data) }
}

function constantGrid(n, offset = 0) {
  const d = sample(n, offset, 64)
  for (let k = 0; k < n*n; k++) {
    d.soils.set([111, 255, 3, 73], k * soilBytes)
    d.soils.set([0, 0, 0, 0], k * soilBytes + 8)
  }
  if (n === 257) for (let i = 0; i < n; i++) {
    const r = Math.abs(i - 128)
    const x = r <= 48 ? .25*r : r <= 80 ? r*.5-12 : r <= 100 ? r-52 : r <= 116 ? r*2-152 : r*4-384
    d.south[i] = Math.sign(i-128) * x
    d.east[i] = d.south[i] + offset
  }
  return d
}

async function record(t,data,cuts) {
  const engine = new NullEngine(), scene = new Scene(engine), mesh = new Mesh('contact', scene)
  const recorder = await contactDevice(t,engine)
  const feed = contactFeed(mesh, grid(data), cuts)
  t.after(() => { feed.dispose(); scene.dispose(); engine.dispose() })
  let previous
  function move(input) {
    recorder.writes.length = 0
    const high = refine(data,input,(x,z) => x/3+z/7,previous,true)
    feed.upload(high,false)
    recorder.submit()
    previous = high
    return high
  }
  return { move, mesh, recorder }
}

const survey = () => {
  const data = { ...constantGrid(9), theme:'dune', seed:700 }
  data.axis = data.east
  return data
}

test('a moving contact uploads one packed survey and holds its chart and output allocation', async t => {
  const { move,mesh,recorder } = await record(t,survey())
  const first = move(packet(257))
  const shape = mesh.geometry.getIndexBuffer()
  const material = mesh.getVertexBuffer('normal')
  const second = move(packet(257,8))
  const { buffers } = recorder.calls.at(-1)
  assert.equal(recorder.writes.length,3)
  assert.equal(recorder.writes.filter(w => w.buffer === buffers[1]).length,1)
  assert.deepEqual(recorder.writes.map(w => w.size),[257*257*60,(4+10*257)*4,257*257*4])
  assert.equal(first.indices,second.indices)
  assert.notEqual(second.position[1],second.heights[0])
  mesh.setEnabled(false)
  move(packet(257,20))
  mesh.setEnabled(true)
  assert.equal(mesh.geometry.getIndexBuffer(),shape)
  assert.equal(mesh.getVertexBuffer('normal'),material)
  assert.equal(mesh.getVertexBuffer('uv').getBuffer(),material.getBuffer())
})

test('changing one tuple or replacing a packet cannot expose stale input bytes', async t => {
  const { move,recorder } = await record(t,survey())
  const clean = constantGrid(257), changed = constantGrid(257)
  move(clean)
  changed.biomes[8*(128*257+128)] = 2**-56
  changed.biomes[changed.biomes.length-1] = -0
  changed.soils[12*2+8] = 1
  for (const detail of [changed,clean]) {
    move(detail)
    const { bytes } = recorder.calls.at(-1).buffers[1]
    const biome = new Float32Array(bytes.buffer,detail.vertices.byteLength,detail.biomes.length)
    assert.deepEqual(biome,detail.biomes)
    assert.deepEqual(bytes.subarray(48*257*257),detail.soils)
  }
  const bad = constantGrid(257)
  bad.biomes[bad.biomes.length-1] = NaN
  const jobs = recorder.calls.length
  assert.throws(() => move(bad),/Invalid near surface coverage/)
  assert.equal(recorder.calls.length,jobs)
  move({...clean,soils:undefined})
  assert.equal(new Float32Array(recorder.calls.at(-1).buffers[2].bytes.buffer)[3],0)
})

test('the moving asymmetric rim and interior keep exact CPU elevations after an invalid packet', () => {
  const data = survey(), next = constantGrid(257,8)
  next.east[256] += 19
  next.south[0] -= 33
  const around = (x,z) => x/3 + z/7
  const previous = refine(data,constantGrid(257),around)
  const k = 128*257+128
  next.biomes[k*8+6] = NaN
  assert.throws(() => refine(data,next,around,previous),/Invalid near surface coverage/)
  next.biomes[k*8+6] = 0
  const current = refine(data,next,around,previous,true)
  const ordinary = refine(data,next,around)
  assert.deepEqual(current.heights,ordinary.heights)
  for (let i = 0; i < current.heights.length; i++) {
    assert.equal(current.position[i*3+1],next.vertices[i*4])
    assert.equal(ordinary.position[i*3+1],ordinary.heights[i])
  }
})

test('patch topology and axis storage survive a refill and resize only with the grid', () => {
  const {data} = measurements()
  const a = refine(data,sample(33,0))
  const input = sample(33,16), k = 16*33+16
  input.biomes[8*k] = 2**-56
  const b = refine(data,input,() => -3,a)
  for (const key of ['indices','position','heights','axis','horizontal','vertical']) assert.equal(b[key],a[key])
  assert.equal(b.detail.biomes[8*k],2**-56)
  assert.equal(b.heights[k],input.vertices[k*4])
  assert.equal(b.heights[0],-3)
  assert.deepEqual(b,refine(data,input,() => -3))
  const resized = refine(data,sample(17,15),undefined,b)
  assert.notEqual(resized.indices,a.indices)
  assert.deepEqual(resized,refine(data,sample(17,15)))
})

test('contact uploads keep bounds and exactly one material stream through intersecting pits', async t => {
  const { data } = measurements()
  const cuts = [bed(0,0,4.75,2.4),bed(6.5,1.5,1,2)]
  const { move,mesh,recorder } = await record(t,data,cuts)
  let last
  for (const offset of [-90,-53,0,3,48,77]) {
    recorder.calls.length = 0
    const next = move(sample(33,offset))
    const cut = contactCut(next.position,next.indices,cuts)
    assert.deepEqual(mesh.getIndices(),cut?.indices ?? next.indices)
    assert.deepEqual(mesh.getVerticesData('position'),cut?.columns.position ?? next.position)
    const current = mesh.geometry.getIndexBuffer()
    if (offset === -53 || offset === 77) assert.equal(current,last)
    else assert.notEqual(current,last)
    const box = mesh.getBoundingInfo().boundingBox
    assert.equal(box.minimum.x,offset-16)
    assert.equal(box.maximum.x,offset+16)
    assert.deepEqual(mesh.geometry.extend.minimum.asArray(),box.minimum.asArray())
    assert.deepEqual(mesh.geometry.extend.maximum.asArray(),box.maximum.asArray())
    if (cut?.cutsAt.length) assert.ok(recorder.calls.length >= 2)
    const out = recorder.calls[0].buffers[4]
    for (const name of mesh.getVerticesDataKinds()) if (name !== 'position')
      assert.equal(mesh.getVertexBuffer(name).getBuffer().underlyingResource,out)
    last = current
  }
})
