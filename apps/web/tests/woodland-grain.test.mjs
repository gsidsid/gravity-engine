import assert from 'node:assert/strict'
import test from 'node:test'
import { crowns as card } from '../src/sandbox/genesis/crowns.wgsl.ts'
import { limbs as limb } from '../src/sandbox/genesis/limbs.wgsl.ts'

test('both tree forms transfer the same pixel, keeping the near tree on the original pattern', () => {
  const transfer = shader => shader.fragmentSource.match(/fn branchGrain\(.*?\n}/s)?.[0].replace(/\s/g, '')
  const branch = transfer(card)
  assert.equal(transfer(limb), branch)
  assert.ok(branch.includes('share<=0.||share>=1.||d<=47.){returngrain;}'))
  assert.ok(branch.includes('if(d<92.){shift=(shift-step(.5,shift))*smoothstep(47.,92.,d);'))
  assert.ok(branch.includes('>>vec2u(2u)') && branch.includes('phase^=phase>>16u;'))
  assert.ok(card.vertexSource.includes('vec4f(full,f32(i),passed,floor(seed*65535. + .5)'))
  assert.ok(limb.vertexSource.includes('vec4f(turns,floor(seed*65535. + .5),d)'))
  assert.ok(card.fragmentSource.includes('form.z > 0. && branchGrain(grain,form.z,form.w,select(plane.z,0.,own.y > 1.5)) < form.z'))
  assert.ok(limb.fragmentSource.includes('grain < hand.x || branchGrain(grain,hand.y,hand.z,hand.w) >= hand.y'))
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
