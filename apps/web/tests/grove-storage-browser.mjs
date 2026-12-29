import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { Buffer, VertexBuffer } from '@babylonjs/core/Buffers/buffer.js'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js'
import { grove } from '../src/sandbox/genesis/grove.ts'
import { pack, stride } from '../src/sandbox/genesis/pack.ts'
import { natives } from '../src/sandbox/genesis/natives.ts'

// Draw actual worker-grown geometry twice. The reference uses complete CPU
// arrays with full capacity in every slot and independently built indices.
export async function compareGrove() {
  const { scene, engine, Vector3, FreeCamera, Color4 } = window.fixture
  scene.activeCamera = new FreeCamera('observer', new Vector3(0, 0, -3), scene)
  scene.clearColor = new Color4(0, 0, 0, 1)
  const writes = []
  const write = GPUQueue.prototype.writeBuffer
  GPUQueue.prototype.writeBuffer = function (buffer, offset, data, start = 0, length) {
    if (buffer.label.includes('Sparse proof')) {
      const unit = data.BYTES_PER_ELEMENT ?? 1
      writes.push({ index: !!(buffer.usage & GPUBufferUsage.INDEX), offset,
        size: length === undefined ? data.byteLength - start * unit : length * unit })
    }
    return write.apply(this, arguments)
  }
  const slots = 2, room = 6144
  const sparse = new Mesh('Sparse proof', scene)
  sparse.alwaysSelectAsActiveMesh = true
  sparse.isPickable = false
  const material = sparse.material = new ShaderMaterial('Inspect every branch channel', scene, {
    vertexSource: `precision highp float;
      attribute vec3 position;
      attribute vec3 treeNormal;
      attribute vec4 trait;
      attribute vec4 own;
      uniform sampler2D roots;
      varying vec3 tint;
      void main() {
        int slot = int(own.y * 65535. + .5) & 255;
        vec4 site = texelFetch(roots, ivec2(slot, 0), 0);
        gl_Position = vec4(position.x + site.x, position.y * 1.45 - .76, .5 + position.z * .15, 1.);
        tint = .12 + .34 * (treeNormal + 1.) + .12 * trait.xyz + .06 * own.xzw;
      }`,
    fragmentSource: `precision highp float;
      varying vec3 tint;
      void main() { gl_FragColor = vec4(tint, 1.); }`,
  }, { attributes: ['position', 'own', 'trait', 'treeNormal'], samplers: ['roots'], uniforms: [] })
  material.backFaceCulling = false
  const packets = new Map()
  const plants = grove(scene, sparse, material, slots, room, false, 4101, {
    ask(order, done) {
      const tree = pack(order)
      packets.set(order.id, tree)
      done({ ...tree, ms: 0 })
    },
  })
  const initial = writes.length
  const species = natives.findIndex(s => s.id === 'palm')
  const tree = (id, x) => ({ id, record: [x, 0, id, 12, 0, 0, .42, species], at: 0, far: id })
  const a = tree(1, -.45), b = tree(2, .45), c = tree(3, -.32)
  async function pixels() {
    await scene.whenReadyAsync()
    engine.beginFrame()
    scene.render()
    const result = engine.readPixels(0, 0, engine.getRenderWidth(true), engine.getRenderHeight(true))
    engine.endFrame()
    return new Uint8Array(await result)
  }
  async function compare(selected) {
    plants.want(selected)
    plants.want(selected)
    const ids = selected.map(t => t.id)
    plants.show(ids)
    const current = await pixels()
    sparse.setEnabled(false)
    const reference = new Mesh('Full proof', scene)
    reference.alwaysSelectAsActiveMesh = true
    const raw = new Uint8Array(slots * room * 4 * stride), order = []
    for (const id of ids) {
      const { data, slot, quads } = packets.get(id)
      raw.set(new Uint8Array(data), slot * room * 4 * stride)
      for (let q = 0; q < quads; q++) {
        const i = (slot * room + q) * 4
        order.push(i, i + 1, i + 2, i, i + 2, i + 3)
      }
    }
    const buffer = new Buffer(engine, raw, false, stride, false, false, true)
    for (const [kind, offset, size, type] of [
      ['position', 0, 3, VertexBuffer.FLOAT], ['trait', 12, 4, VertexBuffer.UNSIGNED_BYTE],
      ['treeNormal', 16, 3, VertexBuffer.BYTE], ['own', 20, 4, VertexBuffer.UNSIGNED_SHORT],
    ]) reference.setVerticesBuffer(new VertexBuffer(engine, buffer, kind, {
      type, size, offset, stride, useBytes: true, normalized: kind !== 'position',
    }), false, slots * room * 4)
    reference.setIndices(new Uint32Array(order), slots * room * 4)
    reference.material = material
    const complete = await pixels()
    reference.dispose()
    buffer.dispose()
    sparse.setEnabled(true)
    if (current.length !== complete.length) throw Error('Mismatched canvas byte count')
    let changed = 0, ink = 0
    for (let i = 0; i < current.length; i++) {
      changed += +(current[i] !== complete[i])
      if (!(i % 4) && current[i]) ink++
    }
    return { changed, ink, expected: order.length, bound: sparse.subMeshes[0].indexCount }
  }
  const checks = [await compare([a, b]), await compare([b, a]), await compare([c, b])]
  GPUQueue.prototype.writeBuffer = write
  plants.dispose()
  return {
    checks, writes, initial, capacity: room * 4 * stride,
    expected: [...packets.values()].map(({ quads, slot }) => ({ offset: slot * room * 4 * stride, size: quads * 4 * stride })),
  }
}
