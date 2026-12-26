import assert from 'node:assert/strict'
import test from 'node:test'
import { chartPresentation, supportsLighting } from '../src/sandbox/presentation/index.ts'

test('lighting needs WebGL 2, HDR attachments and filterable half floats', () => {
  const caps = { depthTextureExtension: true, textureHalfFloatRender: true,
    textureHalfFloatLinearFiltering: true, drawBuffersExtension: true }
  assert.equal(supportsLighting(2, caps), true)
  assert.equal(supportsLighting(1, caps), false)
  for (const capability of Object.keys(caps))
    assert.equal(supportsLighting(2, { ...caps, [capability]: false }), false)
})

test('the full-size chart requires a fresh, unobscured instrument and restores the 3D camera', () => {
  const attributes = new Set()
  const element = {
    toggleAttribute(key, on) { if (on) attributes.add(key); else attributes.delete(key) },
    removeAttribute(key) { attributes.delete(key) },
  }
  const classes = new Set(['local'])
  const chart = { ...element, width: 1920, height: 1080 }
  const view = chartPresentation({ ...element, classList: { contains: k => classes.has(k) } }, chart)
  assert.equal(view.present(true, true), false)
  assert.equal(view.prepare(true), true)
  assert.equal(view.present(false, true), false)
  assert.equal(view.present(true, false), false)
  assert.equal(view.present(false, true), true)
  assert.ok(attributes.has('data-direct-plot'))
  classes.add('cinema')
  assert.equal(view.present(true, true), false)
  classes.delete('cinema')
  assert.equal(view.present(true, true), true)
  assert.equal(view.prepare(false), true)
  assert.equal(view.present(false, true), false)
  view.prepare(true)
  assert.equal(view.present(false, true), false)
  view.dispose()
  assert.equal(attributes.size, 0)
})
