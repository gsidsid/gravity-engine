import assert from 'node:assert/strict'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { Scene } from '@babylonjs/core/scene.js'
import { bed, bindSurface } from '../berths/foundations.ts'
import { soilBytes } from '../simulation/survey.ts'
import { refine } from './detail.ts'
import { contactWindow } from './contact.ts'
import { grid, triangle } from './field.ts'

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
function movingGrid() {
  const data = { ...constantGrid(9), theme:'dune', seed:700 }
  data.axis = data.east
  const base = grid(data), ledger = contactWindow()
  let last, reference
  function next(packet) {
    const around = (x,z) => x/3 + z/7
    last = refine(data, base, packet, around, last, ledger)
    reference = refine(data, base, packet, around, reference)
    for (let k=0;k<reference.heights.length;k++) reference.position[3*k+1]=packet.vertices[4*k]
    for (const key of ['indices','position','normal','uv','climate','grass','mineral','earth','state','burnt','heights'])
      assert.ok(Buffer.from(last[key].buffer).equals(Buffer.from(reference[key].buffer)), key)
    return last
  }
  return {next, base, ledger}
}

test('a constant contact cover survives movement, buffer replacement and restoration', t => {
  const engine = new NullEngine(), scene = new Scene(engine), mesh = new Mesh('contact', scene)
  t.after(() => { scene.dispose(); engine.dispose() })
  const {next, ledger} = movingGrid()
  let bytes = 0
  const update = engine.updateDynamicVertexBuffer
  engine.updateDynamicVertexBuffer = function(buffer, data, ...args) {
    bytes += data.byteLength
    return update.call(this, buffer, data, ...args)
  }
  function move(x) {
    const high = next(constantGrid(257,x))
    bytes = 0
    bindSurface(mesh,high,undefined,true,ledger.keep)
    return high
  }
  const first = move(0)
  assert.ok(!Object.values(ledger.keep).some(Boolean))
  const second = move(8)
  assert.ok(Object.values(ledger.keep).every(Boolean))
  assert.equal(bytes, 257*257*16*4)
  assert.equal(first.indices, second.indices)
  assert.notEqual(second.position[1], second.heights[0])
  const parked = mesh.geometry.getIndexBuffer()
  mesh.setEnabled(false)
  const resumed = move(20)
  mesh.setEnabled(true)
  assert.equal(mesh.geometry.getIndexBuffer(), parked)
  assert.equal(resumed.normal, second.normal)
  assert.equal(bytes, 257*257*16*4)
  mesh.geometry._rebuild()
  move(32)
  assert.equal(mesh.getBoundingInfo().boundingBox.minimum.x, -96)
  mesh.setVerticesData('pasture', new Float32Array(first.grass.length), true, 4)
  const current = move(48)
  assert.equal(bytes, 257*257*20*4)
  assert.deepEqual(mesh.getVerticesData('pasture'), current.grass)
})

test('a single changed source or surveyed corner invalidates an entire contact field', () => {
  const {next, base, ledger} = movingGrid()
  const clean = constantGrid(257), changed = constantGrid(257)
  next(clean)
  changed.biomes[8*(128*257+128)] = 2**-56
  changed.biomes[changed.biomes.length-1] = -0
  changed.soils[12*2+8] = 1
  base.earth[4*(2*9+2)] = .75
  next(changed)
  assert.ok(!Object.values(ledger.keep).some(Boolean))
  base.earth[4*(2*9+2)] = 111/255
  next(clean)
  assert.ok(!Object.values(ledger.keep).some(Boolean))
  next(clean)
  assert.ok(Object.values(ledger.keep).every(Boolean))
  const bad = constantGrid(257)
  bad.biomes[bad.biomes.length-1] = NaN
  assert.throws(()=>next(bad), /Invalid near surface coverage/)
  next(clean)
  assert.ok(!Object.values(ledger.keep).some(Boolean))
  next({...clean, soils:undefined})
  assert.ok(!Object.values(ledger.keep).some(Boolean))
})

test('mixed contact fields keep only independently certified spans on a moving asymmetric grid', () => {
  const {next, ledger} = movingGrid()
  next(constantGrid(257))
  const packet = constantGrid(257, 8)
  // The last full-weight column and row depend on the actual axes.
  packet.east[256] += 19
  packet.south[0] -= 33
  for (let k = 0; k < 257 * 257; k++) {
    packet.biomes[k * 8] = k % 9 === 0 ? 2 ** -56 : k % 7 / 7
    packet.biomes[k * 8 + 3] = -0
    packet.vertices[k * 4 + 1] = k % 3 === 0 ? 2 ** -56 : -.02
    packet.soils[k * soilBytes + 1] = k
  }
  next(packet)
  assert.deepEqual(ledger.keep, {pasture:false, arid:true, earth:false, burnt:true})
  const k = 128 * 257 + 128
  packet.biomes[k * 8 + 6] = NaN
  assert.throws(() => next(packet), /Invalid near surface coverage/)
  packet.biomes[k * 8 + 6] = 0
  next(packet)
  assert.ok(!Object.values(ledger.keep).some(Boolean))
  packet.vertices[k * 4 + 1] = Infinity
  assert.throws(() => next(packet), /Invalid surface detail height/)
})

test('a moving contact window refills the same grid, including tiny biome weights and soil bytes', () => {
  const { data, base } = measurements()
  const a = refine(data, base, sample(33, 0))
  const input = sample(33, 64)
  const k = 16 * 33 + 16
  input.biomes[8 * k] = 2 ** -56
  const b = refine(data, base, input, () => -3, a)
  for (const key of ['indices', 'position', 'normal', 'climate', 'grass', 'mineral', 'earth', 'state',
    'burnt', 'uv', 'heights']) assert.equal(b[key], a[key], key)
  const coarse = triangle(base.grass, 3, 4, 0.5, 0, 0)
  assert.equal(b.grass[4 * k], Math.fround(coarse + (input.biomes[8 * k] - coarse)))
  assert.equal(b.heights[k], input.vertices[k * 4])
  assert.equal(b.heights[0], -3)
  assert.equal(b.burnt[4 * k + 3], Math.fround(input.soils[k * soilBytes + 11] / 255))
  assert.deepEqual(b, refine(data, base, input, () => -3))
  const resized = refine(data, base, sample(17, 15), undefined, b)
  assert.notEqual(resized.indices, a.indices)
  assert.deepEqual(resized, refine(data, base, sample(17, 15)))
  input.biomes[8 * k + 3] = NaN
  assert.throws(() => refine(data, base, input), /Invalid near surface coverage/)
})

test('contact uploads keep bounds, buffers and restored data through open ground and excavations', t => {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  t.after(() => { scene.dispose(); engine.dispose() })
  const moving = new Mesh('Contact surface', scene)
  const control = new Mesh('Static excavation', scene)
  const { data, base } = measurements()
  const cuts = [bed(0, 0, 4.75, 2.4), bed(6.5, 1.5, 1, 2)]
  let prior, last
  for (const offset of [-90, -53, 0, 3, 48, 77]) {
    const next = refine(data, base, sample(33, offset), undefined, prior)
    bindSurface(moving, next, cuts, true)
    bindSurface(control, next, cuts)
    assert.deepEqual(moving.getIndices(), control.getIndices())
    const current = moving.geometry.getIndexBuffer()
    if (offset === -53 || offset === 77) assert.equal(current, last)
    else assert.notEqual(current, last)
    assert.equal(moving.isVertexBufferUpdatable('position'), Math.abs(offset) > 30)
    const box = moving.getBoundingInfo().boundingBox
    assert.equal(box.minimum.x, offset - 16)
    assert.equal(box.maximum.x, offset + 16)
    assert.deepEqual(moving.geometry.extend.minimum.asArray(), box.minimum.asArray())
    assert.deepEqual(moving.geometry.extend.maximum.asArray(), box.maximum.asArray())
    if (offset === -53 || offset === 3) {
      moving.geometry._rebuild()
      assert.notEqual(moving.geometry.getIndexBuffer(), current)
    }
    for (const kind of control.getVerticesDataKinds())
      assert.deepEqual(moving.getVerticesData(kind), control.getVerticesData(kind), kind)
    prior = next
    last = moving.geometry.getIndexBuffer()
  }
})
