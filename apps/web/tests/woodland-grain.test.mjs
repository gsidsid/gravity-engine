import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { burden, crowns, limbs } from '../src/sandbox/genesis/farview.ts'
import { sprays } from '../src/sandbox/genesis/spray.ts'
import * as foliage from '../src/sandbox/land/foliage.ts'
import { treeVertex, treeFragment } from '../src/sandbox/land/tree.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const growth = await import('../src/sandbox/light/growth.ts')
hooks.deregister()

test('both tree forms transfer the same pixel, keeping the near tree on the original pattern', () => {
  const card = crowns(growth.cards(foliage))
  const limb = limbs(burden(sprays(growth.boughs({ vertexSource: treeVertex, fragmentSource: treeFragment }))))
  const transfer = source => source.match(/float branchGrain\([^}]+}/)?.[0]
  const body = transfer(card.fragmentSource)
  assert.ok(body)
  assert.equal(transfer(limb.fragmentSource), body)
  assert.match(body, /cover_<=0\.\|\|cover_>=1\.\|\|key_<0\.\)return grain_/)
  assert.ok(card.vertexSource.includes('branchLimit,floor(seed*65535.+.5)'))
  assert.ok(limb.vertexSource.includes('branchSeed=d<47.?-1.:floor(seed*65535.+.5)'))
  assert.ok(card.fragmentSource.includes('branchGrain(grain,passed,crownOwn.y>1.5||crownAt.z<47.?-1.:crownForm.w)<passed'))
  assert.ok(limb.fragmentSource.includes('grain_<turns.x||branchGrain(grain_,turns.y,branchSeed)>=turns.y'))
})

// Project the transfer mask onto the interleaved pattern's own spatial
// frequency. Bound both the visible stripe and the area that changed hands.
test('overlapping crowns keep their cover without a shared diagonal band', () => {
  for (const amount of [.1, .35, .5, .89]) {
    const sent = [0, 0, 0], re = [0, 0, 0], im = [0, 0, 0]
    const size = 192
    let different = 0
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const grain = (52.9829189 * (((x + .5) * .06711056 + (y + .5) * .00583715) % 1)) % 1
      function branch(key) {
        const phase = Math.imul(x >>> 2, 0x9e3779b1) ^ Math.imul(y >>> 2, 0x85ebca77) ^ Math.imul(key, 0xc2b2ae3d)
        return (grain + ((phase ^ (phase >>> 16)) & 255) / 256) % 1 < amount
      }
      const hits = [grain < amount, branch(17612), branch(44921)]
      if (hits[1] !== hits[2]) different++
      for (let i = 0; i < 3; i++) if (hits[i]) {
        sent[i]++
        re[i] += Math.cos(2 * Math.PI * grain)
        im[i] += Math.sin(2 * Math.PI * grain)
      }
    }
    const band = i => Math.hypot(re[i], im[i])
    for (const i of [1, 2]) {
      assert.ok(Math.abs(sent[i] / size ** 2 - amount) < .01)
      assert.ok(band(i) < band(0) * .15)
    }
    assert.ok(different > size ** 2 * .05)
  }
})
