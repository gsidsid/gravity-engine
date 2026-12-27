import assert from 'node:assert/strict'
import test from 'node:test'
import { registerHooks } from 'node:module'
import { covers, fading, flightSharpness, look, reach, sharpen, stays } from './detail.ts'

const hook = registerHooks({ resolve(s, c, next) {
  return next(s === './detail' ? './detail.ts' : s, c)
}})
const { forms } = await import('./forms.ts')
hook.deregister()

test('every display chain continues through the last two pixels', () => {
  const bounds = new Float32Array(2)
  for (const [key, chain] of Object.entries(forms)) {
    assert.ok(chain.after.trim().length, key)
    assert.equal(chain.forms.at(-1).until, 2, key)
    for (let p = 1; p < 100; p += .125) {
      let last = 0
      const distance = reach(1, p)
      for (let i = 0; i < chain.forms.length; i++) {
        const [a, b] = chain.bounds(i, 1, distance, bounds)
        assert.equal(last, a, key)
        assert.ok(b >= a && b <= 1, key)
        assert.ok(Math.abs(b - a - chain.share(i, 1, distance)) < 1e-6, key)
        last = b
      }
      assert.ok(Math.abs(last - stays(1, distance)) < 1e-6, key)
    }
  }
})

test('all ranges scale at once, independently of the lighting surface', () => {
  look(.8, 1080)
  for (const factor of [flightSharpness, 1, 2]) {
    sharpen(factor)
    for (const [height, metres] of [[.6,255],[.3,128],[1,425],[1.5,640],[2.5,1060]]) {
      assert.ok(Math.abs(covers(height, metres * factor) - 3) < .02)
      assert.ok(Math.abs(stays(height, reach(height, 3)) - .5) < .0001)
      assert.equal(stays(height, reach(height, fading.to)), 0)
    }
  }
})
