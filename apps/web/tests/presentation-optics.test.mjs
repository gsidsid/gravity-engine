import assert from 'node:assert/strict'
import test from 'node:test'
import { chartPresentation, traced } from '../src/sandbox/presentation/index.ts'

test('flight keeps the traced renderer unless forward lighting is asked for', () => {
  for (const query of ['?light=classic', '?light=forward&stand=F1', '?light=classic&quality=high', '?light=classic&buffer=1'])
    assert.equal(traced(new URLSearchParams(query)), false)
  for (const query of ['', '?flight=snowport&stand=F1', '?quality=native', '?light=traced', '?buffer=7', '?quality=high'])
    assert.equal(traced(new URLSearchParams(query)), true)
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
