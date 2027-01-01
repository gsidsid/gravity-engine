import { test } from 'node:test'
import assert from 'node:assert/strict'
import { contribution, changed, flightObserver } from '../scripts/flight-response.mjs'
import { withGPU } from './gpu-fixture.mjs'

test('alpha writes and discarded pixels cannot satisfy a visible pass', () => {
  const original = new Uint8Array([255, 0, 0, 255, 0, 0, 0, 0])
  const pixels = original.slice()
  pixels[7] = 255
  const metrics = contribution(original, pixels, 1, 2)
  assert.equal(metrics.pixels, 0)
  assert.equal(metrics.energy, 0)
  assert.equal(changed(null, metrics), false)
})

test('compare energized pixels in top-down screen coordinates including byte and HDR targets', () => {
  const first = contribution(new Uint8Array(8), new Uint8Array([255, 0, 0, 255, 0, 0, 0, 0]), 1, 2)
  assert.deepEqual(first, { width: 1, height: 2, energy: 1, peak: 1, pixels: 1, center: [0, 1] })
  assert.equal(changed(null, first), true)
  const next = contribution(new Float32Array(8), new Float32Array([0, 0, 0, 0, 1, 0, 0, 1]), 1, 2)
  assert.equal(changed(first, next), true)
  assert.equal(changed(next, { ...next }), false)
  const hdr = contribution(new Float32Array([4, 1, 0, 1]), new Float32Array([2, 3, 1, 0]), 1, 1)
  assert.equal(hdr.energy, 5)
  assert.equal(hdr.peak, 5)
})

test('bad buffers or non-finite colors fail a proof', () => {
  assert.throws(() => contribution(new Float32Array(3), new Float32Array(4), 1, 1), /RGBA/)
  assert.throws(
    () => contribution(new Float32Array([NaN, 1, 1, 1]), new Float32Array(4), 1, 1),
    /finite/,
  )
})

if (process.argv.includes('--gpu'))
  test('WebGPU observer records an individual HDR draw and its current uniform values across frames', async () => {
    const result = await withGPU(async content => {
      const { scene, engine, fragment } = window.fixture
      document.body.append(document.createElement('main'))
      window.__scene = scene
      Function(content)()
      const wait = () => new Promise(done => requestAnimationFrame(done))
      while (!window.flightObserverReady) await wait()
      // Deliberately exercise padding in the uniform block and the copied
      // rows. The observer must measure only the delta from a nonblack clear.
      const shader = await fragment({
        width: 37, height: 9, outputs: ['rgba16float'],
        uniforms: ['vanes', 'power', 'hullReveal', 'ground'],
        source: `uniform vanes: vec2f;
          uniform power: f32;
          uniform hullReveal: f32;
          uniform ground: f32;
          @fragment
          fn main(input: FragmentInputs) -> FragmentOutputs {
            fragmentOutputs.color = vec4f(.5 + uniforms.power * uniforms.hullReveal, uniforms.vanes, uniforms.ground);
          }`,
      })
      // Both jets and their reflected pools have power and vanes. The pool
      // cannot count as proof of a visible jet, even when a source comment
      // mentions ground. The real draw must remain identifiable without any
      // cached shader text.
      const pool = await fragment({
        width: 37, height: 9, outputs: ['rgba16float'],
        uniforms: ['vanes', 'power', 'hullReveal'],
        source: `uniform vanes: vec2f;
          uniform power: f32;
          uniform hullReveal: f32; // light on the ground
          @fragment
          fn main(input: FragmentInputs) -> FragmentOutputs {
            fragmentOutputs.color = vec4f(uniforms.power * uniforms.hullReveal, uniforms.vanes, 1.);
          }`,
      })
      shader.effect.clearCodeCache()
      window.inspectFlight(['lift'])
      for (const power of [.25, .5]) {
        engine.beginFrame()
        pool.draw(e => {
          e.setFloat2('vanes', 1, 1)
          e.setFloat('power', .75)
          e.setFloat('hullReveal', 1)
        }, {clear: [0, 0, 0, 1]})
        shader.draw(e => {
          e.setFloat2('vanes', .125, .25)
          e.setFloat('power', power)
          e.setFloat('hullReveal', 1)
          e.setFloat('ground', 1)
        }, {clear: [.5, .125, .25, 1]})
        engine.endFrame()
        do { await wait() } while (window.flightProof.lift?.pending)
      }
      const values = window.flightProof.lift
      const pngs = window.flightMaps.lift?.length
      shader.dispose()
      pool.dispose()
      return { values, pngs }
    }, flightObserver(true).content)
    assert(!result.values?.error, result.values?.error)
    assert.equal(result.pngs, 2)
    assert.deepEqual(result.values.samples.map(s => s.power), [.25, .5])
    assert.deepEqual(result.values.samples.map(s => s.peak), [.25, .5])
    for (const s of result.values.samples) {
      assert.equal(s.pixels, 37 * 9)
      assert.deepEqual(s.vanes, [.125, .25])
    }
  })
