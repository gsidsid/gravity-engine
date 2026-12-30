import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { crowns as card } from '../src/sandbox/genesis/crowns.wgsl.ts'
import { burden, limbs } from '../src/sandbox/genesis/farview.ts'
import { sprays } from '../src/sandbox/genesis/spray.ts'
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
  const limb = limbs(burden(sprays(growth.boughs({ vertexSource: treeVertex, fragmentSource: treeFragment }))))
  const body = limb.fragmentSource.match(/float branchGrain\([^}]+}/)?.[0]
  const branch = card.fragmentSource.match(/fn branchGrain\(.*?\n}/s)?.[0].replace(/\s/g, '')
  assert.match(body, /cover_<=0\.\|\|cover_>=1\.\|\|root_\.y<=47\.\)return grain_/)
  assert.ok(branch.includes('share<=0.||share>=1.||d<=47.){returngrain;}'))
  assert.ok(body.includes('if(root_.y<92.)shift=(shift-step(.5,shift))*smoothstep(47.,92.,root_.y)'))
  assert.ok(branch.includes('if(d<92.){shift=(shift-step(.5,shift))*smoothstep(47.,92.,d);'))
  assert.deepEqual(branch.match(/0x\w+u/g), body.match(/0x\w+u/g))
  assert.ok(branch.includes('>>vec2u(2u)') && branch.includes('phase^=phase>>16u;'))
  assert.ok(card.vertexSource.includes('branchEnd,floor(seed*65535. + .5)'))
  assert.ok(limb.vertexSource.includes('branchSeed=vec2(floor(seed*65535.+.5),d)'))
  assert.ok(card.fragmentSource.includes('branchGrain(grain,passed,form.w,select(plane.z,0.,own.y > 1.5)) < passed'))
  assert.ok(limb.fragmentSource.includes('grain_<turns.x||branchGrain(grain_,turns.y,branchSeed)>=turns.y'))
})

test('an arriving leaf sheet can cross 47 m in either direction without resetting its pattern', () => {
  const fract = x => x - Math.floor(x)
  for (let i = 0; i < 256; ++i) {
    const shift = i / 256
    const value = d => {
      const t = Math.min(1, Math.max(0, (d - 47) / 45))
      return d >= 92 ? shift : (shift >= .5 ? shift - 1 : shift) * t * t * (3 - 2 * t)
    }
    assert.equal(Math.abs(value(47)), 0)
    assert.equal(value(92), shift)
    for (const d of [36, 40, 44, 46.95, 47, 47.1, 54, 69.5, 88, 91.9, 92]) {
      assert.ok(Math.abs(fract(value(d + .05) - value(d - .05) + .5) - .5) < .0017)
      // The visible bough interval ends where the card begins. At
      // close range the fully grown tree owns the start of that interval.
      for (const cover of [.28, .5, .97]) for (let j = 0; j < 32; ++j) {
        const grain = (j + .5) / 32
        const handoff = fract(grain + value(d))
        const t = Math.min(1, Math.max(0, (d - 38) / 9))
        const grown = cover * (1 - t * t * (3 - 2 * t))
        const claims = [grain < grown, grain >= grown && handoff < cover, handoff >= cover]
        assert.equal(claims.filter(Boolean).length, 1)
      }
    }
  }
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
