import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { levels, pack, sides, tallest } from '../src/sandbox/genesis/far.ts'
import { crowns } from '../src/sandbox/genesis/farview.ts'
import * as foliage from '../src/sandbox/land/foliage.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { cards } = await import('../src/sandbox/light/growth.ts')
hooks.deregister()

// The conical approximation used to choose the 2% trunk sample when the
// ray passed down the axis. Compare the rendered section to the actual
// projected outline, independently for every side of each packed tree.
test('an overhead view retains the broad lower boughs of spruce, fir and larch', () => {
  const shader = crowns(cards(foliage)).fragmentSource.replace(/\s/g, '')
  assert.ok(shader.includes('floatbase_=cone?mix(.02,crownSpan.x/6.,smoothstep(.7,.96,-dir.y)):.02;'))
  assert.ok(shader.includes('floatu=(base_-q.y)/dir.y,v=(crownSpan.x-q.y)/dir.y;'))
  assert.ok(shader.includes('t=clamp(t,t0,t1);'))
  for (const species of [0, 1, 2]) {
    let shoulder = 0, projected = 0, foot = 0
    for (let i = 0; i < 20; i++) {
      const { body } = pack({ species, x: i * 17.3, z: i * 13.2, height: 16 + i % 10, seed: (i + .5) / 20 }, 2026)
      for (let a = 0; a < sides; a++) {
        const radius = row => body[2 * (row * sides + a)]
        let peak = 0
        for (let row = 0; row < levels; row++) peak = Math.max(peak, radius(row))
        projected += peak ** 2
        // Linear filtering between the two neighbouring row centres.
        const v = (tallest / 6) / tallest * levels - .5, r = Math.floor(v)
        shoulder += (radius(r) + (radius(r + 1) - radius(r)) * (v - r)) ** 2
        // crownAtSide tapers the lowest 5% into the trunk.
        foot += (radius(0) * .4 ** 2 * (3 - 2 * .4)) ** 2
      }
    }
    assert.ok(shoulder > projected * .5, 'at least half of the packed projected area survives')
    assert.ok(shoulder > foot * 5, 'reproduced the nadir gap in the trunk-only section')
  }
})
