import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Matrix } from '@babylonjs/core/Maths/math.vector.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Scene } from '@babylonjs/core/scene.js'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/light/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (name.startsWith('./') && !name.endsWith('.ts')) name += '.ts'
    }
    return next(name, context)
  },
})
const { openWeb } = await import('../src/sandbox/light/web.ts').finally(() => hooks.deregister())

test('fixed roofs, lamps and ray records retain the surveyed altitude while an apron moves', t => {
  const engine = new NullEngine(), scene = new Scene(engine), web = openWeb(scene)
  t.after(() => { web.dispose(); scene.dispose(); engine.dispose() })
  const town = new TransformNode('city', scene)
  const rail = new TransformNode('rail', scene)
  rail.parent = town
  web.aboveSeaLevel(town, 180)
  web.hide(town)
  function fix(parent, x, y) {
    const mesh = new TransformNode('roof', scene)
    mesh.parent = parent
    mesh.getVerticesData = () => [0, 0, 0, 1, 0, 0, 0, 0, 1]
    mesh.getIndices = () => [0, 1, 2]
    const pose = Matrix.Translation(x, y, 0).m.slice()
    web.fix(mesh, pose, (_i, _indices, color) => {
      color.r = color.g = color.b = color.glow = 1
    })
    assert.equal(pose[13], y)
  }
  fix(null, 0, 3)
  fix(rail, 20, 186)
  fix(town, 40, 173)
  // Some assets carry the elevation in their local vertices. Even an
  // identity placement must express those vertices in the site frame.
  fix(town, 60, 0)
  for (const _ of web.prepare(town)) {}
  web.show(town)
  assert.ok(web.update(Infinity))
  const actual = () => {
    const result = []
    const visit = root => {
      if (root < 0) {
        const leaf = -root - 1
        if (leaf & 7) {
          const start = 4 * (leaf >> 3)
          result.push([-web.data[start + 3] || 0, -web.data[start + 7]])
        }
        return
      }
      const at = 4 * root
      for (const j of [3, 7]) visit(web.data[at + j] + 65536 * web.data[at + j + 8])
    }
    visit(web.root)
    return result.sort((a, b) => a[0] - b[0])
  }
  const expected = [[0, 3], [20, 6], [40, -7], [60, -180]]
  assert.deepEqual(actual(), expected)
  const lamps = [...web.glowing()].map(p => [p.matrices[12], p.matrices[13]])
  assert.deepEqual(lamps.sort((a, b) => a[0] - b[0]), expected)
  const writes = t.mock.method(engine, 'updateTextureData')
  const revision = web.staticRevision
  for (const y of [180, 179, 102, 180]) {
    web.deckHeight = y
    assert.ok(web.update())
    assert.equal(web.staticRevision, revision)
    assert.deepEqual(actual(), expected)
  }
  assert.equal(writes.mock.callCount(), 0)
  town.dispose()
  assert.ok(web.update(Infinity))
  assert.deepEqual(actual(), [[0, 3]])
})
