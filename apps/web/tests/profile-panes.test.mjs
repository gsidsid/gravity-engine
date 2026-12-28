import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { facesOf } from '../src/sandbox/light/rooms.ts'
import { finish } from '../src/sandbox/view/slices.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name === './pipeline' && context.parentURL.endsWith('/light/glass.ts'))
        return { shortCircuit: true, url: 'data:text/javascript,export const pipelineOf=()=>null' }
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (name.endsWith('.json')) return { ...next(name, context), importAttributes: { type: 'json' } }
      if (/^\.\.?\//.test(name) && !/[.](ts|js)$/.test(name))
        name += existsSync(new URL(name + '.ts', context.parentURL)) ? '.ts' : '/index.ts'
    }
    return next(name, context)
  },
})
const { glaze } = await import('../src/sandbox/light/glass.ts')
const { Works } = await import('../src/sandbox/port/kit.ts')
const { prepareWorks } = await import('../src/sandbox/port/prepared.ts')
const { addressModel } = await import('../src/sandbox/urban/models.ts')
hooks.deregister()

function survey(data, streetInstances = true, name = 'Urban • profile 39/0 • launch facilities') {
  const fields = { ...data }
  const mesh = {
    name, metadata: { streetInstances },
    getVerticesData: kind => fields[kind],
    isVerticesDataPresent: kind => kind in fields,
    setVerticesData: (kind, values) => { fields[kind] = values },
  }
  const faces = glaze(mesh)
  assert.equal(glaze(mesh), faces)
  return { faces, fields }
}

test('the rigid profile stream preserves every window axis, room seed and survey across districts', () => {
  for (const theme of ['alpine', 'badlands', 'ice']) {
    const works = new Works()
    addressModel(works, theme, 39, 0, 0)
    const { data } = finish(prepareWorks(works))
    const ref = facesOf(data.position, data.uv)
    const { faces, fields } = survey(data)
    assert.ok(faces.length > 0)
    assert.deepEqual(faces, ref.faces)
    assert.ok(fields.profilePane)
    assert.equal(fields.paneRise, undefined)
    for (let k = 0; k < data.position.length / 3; k++) {
      assert.equal(fields.profilePane[k * 4], ref.edges[k * 4])
      assert.equal(fields.profilePane[k * 4 + 1], ref.rises[k * 3 + 1])
      assert.equal(fields.profilePane[k * 4 + 2], ref.edges[k * 4 + 2])
      assert.equal(fields.profilePane[k * 4 + 3], ref.edges[k * 4 + 3])
    }
  }
})

test('ordinary, pitched, moving and incompletely tagged glazing keeps the full two-edge representation', () => {
  const uv = [.76, .01, .99, .01, .99, .118, .76, .118]
  const position = [1, 5, -3, 7, 5, 1, 7, 1, 1, 1, 1, -3]
  assert.ok(survey({ position, uv }).fields.profilePane)
  const tilted = [...position]
  tilted[9] += 1
  for (const [input, street, name] of [
    [{ position, uv }, false],
    [{ position, uv }, true, 'Urban • street wall 39/0/2 • launch facilities'],
    [{ position, uv, motorPhase: [] }],
    [{ position: tilted, uv }],
    [{ position: [...position, 0, 0, 0], uv: [...uv, 0, -2.37] }],
    [{ position: [...position, 0, 0, 0], uv: [...uv, .77, .04] }],
  ]) {
    const { fields } = survey(input, street, name)
    const ref = facesOf(input.position, input.uv)
    assert.equal(fields.profilePane, undefined)
    assert.deepEqual(fields.pane, ref.edges)
    assert.deepEqual(fields.paneRise, ref.rises)
  }
})
