import assert from 'node:assert/strict'
import { test } from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import '@babylonjs/core/Meshes/thinInstanceMesh.js'
import { Scene } from '@babylonjs/core/scene.js'
import { portOpening } from '../src/sandbox/light/portOpening.ts'

const shell = 'Terminal • shell and glazing'
const effect = (thin = false) => ({
  defines: thin ? '#define INSTANCES\n#define THIN_INSTANCES' : '',
  program: {},
  ready: true,
  isReady() { return this.ready },
  getPipelineContext() { return this.program },
})

function rig(t) {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  t.after(() => { scene.dispose(); engine.dispose() })
  const draws = []
  let scissor, alpha = 0, depth = true
  const open = portOpening(scene, {
    enableScissor(...rectangle) { scissor = rectangle },
    disableScissor() { scissor = undefined },
    getAlphaMode: () => alpha, setAlphaMode(value) { alpha = value },
    getDepthWrite: () => depth, setDepthWrite(value) { depth = value },
  })
  function create(name, shader, metadata = {}) {
    const mesh = new Mesh('Hidden', scene)
    mesh.setVerticesData('position', [0,0,0, 1,0,0, 1,0,1, 0,0,1])
    mesh.setIndices([0,1,2, 2,3,0])
    mesh.material = new StandardMaterial(name, scene)
    if (name === shell || name.startsWith('Apron')) shader.defines += '\n#define PORT_FINISH 3'
    mesh.material.getEffect = () => shader
    mesh.material.needAlphaBlendingForMesh = () => name === 'City • letter lights'
    mesh.metadata = metadata
    mesh.isVisible = false
    mesh.setEnabled(false)
    mesh.doNotSyncBoundingInfo = true
    mesh.render = (part, blend, self) => {
      assert.equal(self, mesh)
      assert.deepEqual(scissor, [0,0,1,1])
      assert.equal(part.indexCount, 3)
      assert.equal(mesh.isVisible || mesh.isEnabled(), false)
      if (shader.defines.includes('THIN_INSTANCES')) {
        assert(mesh._thinInstanceDataStorage.matrixBuffer)
        assert.equal(mesh.forcedInstanceCount, 1)
      }
      draws.push([name, blend])
      alpha = 3
      depth = false
    }
    return mesh
  }
  function frame() {
    try {
      open((blend, draw) => {
        draw()
        assert.equal(blend, draws.at(-1)[1])
      })
    } finally {
      assert.deepEqual([scissor, alpha, depth], [undefined, 0, true])
      for (const mesh of scene.meshes) {
        assert.equal(mesh.subMeshes[0].indexCount, 6)
        assert.equal(mesh.forcedInstanceCount, 0)
      }
    }
  }
  return { create, draws, frame }
}

test('one ready program per frame, including dormant traffic, signs and restored programs', t => {
  const { create, draws, frame } = rig(t)
  const delayed = effect()
  delayed.ready = false
  create('Unrelated', effect())
  create('Apron • reinforced pavement', delayed)
  create('Port • lift craft', delayed)
  const letters = effect()
  create('City • letter lights', letters)
  frame()
  assert.deepEqual(draws, [['City • letter lights', true]])
  delayed.ready = true
  frame()
  frame()
  assert.deepEqual(draws, [['City • letter lights', true], ['Apron • reinforced pavement', false]])
  letters.program = {}
  frame()
  assert.equal(draws.length, 3)
  assert.equal(draws.at(-1)[0], 'City • letter lights')
})

test('street rehearsal supplies one address but never publishes it, real placements replace it', t => {
  const { create, draws, frame } = rig(t)
  const shader = effect(true)
  const street = create(shell, shader, { streetInstances: true, cityShapes: {} })
  const idle = create(shell, shader, { streetInstances: true })
  frame()
  frame()
  assert.deepEqual(draws, [[shell, false]])
  assert(!street.hasThinInstances && !idle.hasThinInstances)
  assert(street.isVerticesDataPresent('cityDrawing'))
  assert(!idle._thinInstanceDataStorage.matrixBuffer)
  const matrices = new Float32Array(32).fill(0.25)
  street.thinInstanceSetBuffer('matrix', matrices, 16, false)
  street.thinInstanceSetBuffer('cityDrawing', Float32Array.of(2, 3), 1, false)
  shader.program = {}
  frame()
  assert.equal(street.thinInstanceCount, 2)
  assert.equal(street._thinInstanceDataStorage.matrixData, matrices)
  assert.equal(draws.length, 2)
})

test('a failed draw restores state and does not count as a successful first use', t => {
  const { create, draws, frame } = rig(t)
  const mesh = create('Port • lift craft', effect())
  const draw = mesh.render
  mesh.render = () => { throw Error('context lost') }
  assert.throws(frame, /context lost/)
  mesh.render = draw
  frame()
  assert.deepEqual(draws, [['Port • lift craft', false]])
})
