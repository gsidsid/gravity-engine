import assert from 'node:assert/strict'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { Scene } from '@babylonjs/core/scene.js'
import { groundPath } from '../src/sandbox/land/groundPath.ts'

test('ground tiles share short effect keys only for identical sources and defines', async (t) => {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  t.after(() => {
    scene.dispose()
    engine.dispose()
  })
  const tile = new Mesh('tile', scene)
  tile.setVerticesData('position', [0, 0, 0, 1, 0, 0, 0, 0, 1])
  tile.setIndices([0, 1, 2])
  const sub = tile.subMeshes[0]
  function effect(path, define = 'TILED') {
    const material = new ShaderMaterial('Mountain ecology', scene, path, { defines: [define] })
    material.freeze()
    tile.material = material
    assert.ok(material.isReadyForSubMesh(tile, sub, false))
    return sub.effect
  }

  const original = {
    vertexSource: 'attribute vec3 position; void main(){gl_Position=vec4(position,1.);}',
    fragmentSource: 'void main(){gl_FragColor=vec4(1.);}',
  }
  const path = groundPath(original)
  const before = effect(original),
    after = effect(path)
  assert.ok(after.key.length < before.key.length)
  for (const key of ['defines', 'vertexSourceCode', 'fragmentSourceCode'])
    assert.equal(after[key], before[key])
  engine.currentRenderPassId = 2
  assert.ok(effect(groundPath({ ...original })) === after)
  assert.ok(effect(path, 'CONTACT_GROUND') !== after)
  engine.useReverseDepthBuffer = true
  assert.ok(effect(path) !== after)
  engine.useReverseDepthBuffer = false

  // The forward-lighting rewrite copies the shader path before editing it.
  const edited = { ...path, vertexSource: path.vertexSource.replace('1.', '2.') }
  assert.equal(effect(edited).rawVertexSourceCode, edited.vertexSource)
  assert.ok(effect(groundPath(edited)) !== after)
  const flat = { ...original, fragmentSource: original.fragmentSource.replace('1.', '0.') }
  assert.ok(effect(groundPath(flat)) !== after)
  const reload = await import('../src/sandbox/land/groundPath.ts?reload')
  assert.equal(effect(reload.groundPath(flat)).rawFragmentSourceCode, flat.fragmentSource)
})
