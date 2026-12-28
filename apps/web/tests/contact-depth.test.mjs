import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { ContactDepth } from '../src/sandbox/renderer/contactDepth.ts'

function fixture() {
  let color = true, seed = 0, remove
  const calls = []
  const engine = {
    getColorWrite: () => color,
    setColorWrite: value => { color = value },
    applyStates: () => calls.push(color ? 'rgba' : 'depth'),
    wipeCaches: force => calls.push(force ? 'wipe' : 'cached'),
  }
  const scene = { resetCachedMaterial: () => calls.push('bind') }
  const material = { setInt(k, value) { assert.equal(k, 'contactDepthOnly'); seed = value } }
  const mesh = { onDisposeObservable: { addOnce(fn) { remove = fn } } }
  const part = {
    getMesh: () => mesh, getMaterial: () => material, indexCount: 9,
    render(blended) {
      assert.equal(blended, false)
      assert.deepEqual([color, seed], [false, 1])
      calls.push('surface')
    },
  }
  const depth = new ContactDepth()
  depth.track(mesh, [material])
  const render = (parts = [part], length = parts.length) =>
    depth.seed(scene, engine, { data: parts, length })
  return { part, scene, engine, material, depth, calls, render, remove, state: () => [color, seed] }
}

test('only submitted fine geometry seeds depth, never shared trial material or stale queue capacity', () => {
  const { part, render, remove, state, depth, calls } = fixture()
  const trial = { ...part, getMesh: () => ({}) }
  render([trial, part], 1)
  render([trial, part, { ...part, getMaterial: () => null }, { ...part, indexCount: 0 }])
  assert.deepEqual(calls, ['bind', 'depth', 'surface', 'rgba', 'bind', 'wipe'])
  assert.deepEqual(state(), [true, 0])
  remove()
  render()
  assert.equal(depth.draws, 1)
})

test('capture, read-only views and non-writing surfaces leave all targets alone', () => {
  const { scene, engine, material, render, depth, calls } = fixture()
  scene.metadata = { portCapture: true }
  render()
  scene.metadata.portCapture = false
  scene._viewHistoryIsReadOnly = true
  render()
  scene._viewHistoryIsReadOnly = false
  material.disableDepthWrite = true
  render()
  material.disableDepthWrite = false
  engine.setColorWrite(false)
  render()
  assert.deepEqual(calls, [])
  assert.equal(depth.draws, 0)
})

test('an interrupted pass restores the colour mask and material even on a camera cut', () => {
  const { part, render, state, depth, calls } = fixture()
  assert.throws(() => render([{ ...part, render() { throw Error('stopped') } }]), /stopped/)
  assert.deepEqual(state(), [true, 0])
  assert.deepEqual(calls.slice(-3), ['rgba', 'bind', 'wipe'])
  assert.equal(depth.draws, 0)
  render()
  assert.equal(depth.draws, 1)
})

test('the depth shortcut follows the last coverage test and preserves fixed-function depth', () => {
  const ground = readFileSync(new URL('../src/sandbox/land/ground.ts', import.meta.url), 'utf8')
  const shade = readFileSync(new URL('../src/sandbox/light/ground.ts', import.meta.url), 'utf8')
  const point = '  sown=uint(landed);'
  assert.equal(ground.split(point).length, 2)
  assert.ok(ground.indexOf(point) > ground.lastIndexOf('discard;'))
  assert.ok(shade.includes("before('" + point + "'"))
  assert.doesNotMatch(ground + shade, /gl_FragDepth\s*=/)
})
