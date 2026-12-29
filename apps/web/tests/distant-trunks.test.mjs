import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { loose, pack } from '../src/sandbox/genesis/far.ts'
import { crowns, handover } from '../src/sandbox/genesis/farview.ts'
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
const shader = crowns(cards(foliage)).fragmentSource.replace(/\s/g, '')

const fract = x => x - Math.floor(x)
const tap = (row, tick, seed) => fract((27 * row + 25 * tick + seed) / 64) - .5
const hits = (x, width, row, tick, seed) => Math.abs(x + tap(row, tick, seed)) < width / 2

test('the far strip only changes unresolved side views of exposed stems', () => {
  const footprint = shader.indexOf('vec2dx_=dFdx(crownAt.xy),dy_=dFdy(crownAt.xy);')
  const handoff = shader.indexOf('if(branchGrain(grain,passed,')
  const open = shader.indexOf('if((!in_||third<.8*crownBare)&&bareAt>-.01&&bare_<trunk+.5*crownFoot){')
  const small = shader.indexOf(`if(2.*trunk<crownFoot&&crownAt.z>=${handover.far[0]}.&&level_>.5){`)
  const resolved = shader.indexOf('else{stem=other<clamp((trunk+.5*crownFoot-bare_)/crownFoot,0.,1.)*min(1.,2.*trunk/crownFoot);')
  const limit = shader.indexOf('if(!stem&&limit_<=third*.98+.01)discard;')
  assert.ok(footprint > 0 && footprint < handoff && handoff < open)
  assert.ok(open < small && small < resolved && resolved < limit)
  assert.ok(shader.includes('row_=abs(dx_.x)>abs(dy_.x)?gl_FragCoord.y:gl_FragCoord.x;'))
  assert.ok(shader.includes('tap_=fract((27.*row_+25.*tick+crownForm.w)/64.)-.5;'))
  assert.ok(shader.includes('stem=abs(dot(aside,right.xz)+tap_*crownFoot)<trunk;'))
})

test('a full cycle integrates the pixel intersecting the strip exactly within one tap', () => {
  for (const seed of [0, 26211, 65535]) for (const row of [.5, 503.5, 2159.5]) {
    const taps = Array.from({ length: 64 }, (_, t) => tap(row, t, seed))
    assert.equal(new Set(taps).size, 64)
    for (let w = 0; w < 1; w += 1 / 32) for (let x = -1; x <= 1; x += 1 / 64) {
      const lo = Math.max(-.5, x - w / 2), hi = Math.min(.5, x + w / 2)
      const n = taps.filter(a => Math.abs(x + a) < w / 2).length
      if (hi <= lo) assert.equal(n, 0)
      else assert.ok(Math.abs(n - (hi - lo) * 64) <= 1)
    }
  }
})

test('the Meadow thorntree stays sampled along the visible trunk during a lateral crossing', () => {
  // Meadow at -10.5883, -99.8597. The 301.65 m view of this tree has
  // ten exposed rows below its first bough. Retain the measured taper,
  // a slight lean and 0.93-pixel transverse pitch from the edge of the lens.
  const tree = { species: 13, x: -191.23526000976562, z: 167.31503295898438, height: 5.0474958419799805, seed: .3999517858028412 }
  const radius = pack(tree, 4101).body.at(-4) * loose.radius / 255
  const seed = Math.round(tree.seed * 65535), foot = .04888
  let accepted = 0, expected = 0, prior = 0, longest = 0
  for (let phase = 0; phase < 64; phase++) for (let tick = 0; tick < 64; tick++) {
    let gap = 0
    for (let row = 0; row < 10; row++) {
      const width = 2 * radius * (1 - (.106 + foot * row)) ** .85 / foot
      const centre = phase / 64 + .123 * row - .0044 * row * row
      let count = 0
      for (let pixel = -1; pixel < 4; pixel++) {
        const x = .93 * (pixel - centre)
        const edge = Math.max(0, .5 + width / 2 - Math.abs(x))
        expected += Math.min(width, edge)
        prior += edge * width
        if (hits(x, width, 503.5 + row, tick, seed)) count++
      }
      accepted += count
      gap = count ? 0 : gap + 1
      longest = Math.max(gap, longest)
    }
  }
  assert.ok(prior < .72 * expected)
  assert.ok(Math.abs(accepted / expected - 1) < .01)
  assert.ok(longest <= 2)
})

test('sparse branches keep their resolved gaps through the last broad spray, with no extra fine sample', () => {
  const fine = shader.indexOf('floatleaf=crownFine>0.?.5*lumps3(p*vec3(21.,24.,21.),crownKey+433u):0.;')
  const fade = shader.indexOf('floatbough=(1.-crownFine)*(1.-smoothstep(.052,.071,crownFoot));')
  const edge = shader.indexOf('if(leafy&&crownFine+bough>0.&&abs(best)<.6*found.x&&thin(found)>0.){spray=sprays(here);sprayed=true;')
  const gate = shader.indexOf('if(!stem&&limit_<=third*.98+.01)discard;')
  const inner = shader.indexOf('if(sparse>0.&&crownFine+bough>0.&&!sprayed)spray=sprays(here);')
  assert.ok(fine > 0 && fine < fade && fade < edge && edge < gate && gate < inner)
  assert.ok(shader.includes('crownFine*(.5-.5*(spray.x+spray.y))+bough*(.5-.5*spray.x)'))
  assert.ok(shader.includes('crownFine*(spray.x+spray.y)+bough*spray.x'))
  assert.equal(shader.split('sprays(here)').length, 3)

  const smooth = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)
  }
  const weights = x => {
    const fine = 1 - smooth(.012, .04, x)
    const bough = (1 - fine) * (1 - smooth(.052, .071, x))
    return [fine, bough]
  }
  // In this Meadow view the old cutoff made sparse crowns opaque even
  // while the broadest clusters were still about 1.5 source pixels wide.
  assert.deepEqual(weights(.04888), [0, 1])
  let prev = 1
  for (let i = 0; i <= 1000; i++) {
    const x = i / 10000, [fine, bough] = weights(x)
    if (x <= .012 || x >= 1 / 14) assert.equal(bough, 0)
    if (x <= .052) assert.equal(fine + bough, 1)
    if (x >= .04) assert.equal(fine, 0)
    assert.ok(fine + bough >= 0 && fine + bough <= prev)
    assert.ok(Math.abs(fine + bough - prev) < .01)
    prev = fine + bough
  }
})
