import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { burden, crowns, limbs } from '../src/sandbox/genesis/farview.ts'
import { leaves } from '../src/sandbox/genesis/leafview.ts'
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
const crown = crowns(growth.cards(foliage))
const close = burden(sprays(growth.boughs({ vertexSource: treeVertex, fragmentSource: treeFragment })))
const limb = limbs(close)

test('the grown crown owns the only portrait pass, with no second atlas on the understory', () => {
  const brush = growth.snowy(growth.cards(foliage))
  assert.doesNotMatch(brush.fragmentSource, /void pose\(|\bcrown(?:Tone|Shape)\b/)
  assert.equal(crown.fragmentSource.match(/void pose\(/g)?.length, 1)
  assert.match(crown.fragmentSource, /if\(crownTree>\.5\)\{pose\(\);grow\(\)/)
  assert.doesNotMatch(crown.fragmentSource, /\bcrown(?:Tone|Shape)\b/)
  assert.throws(() => crowns({ ...brush, vertexSource: '' }), /tree crowns/)
})

test('tree forms share only the varyings needed by their fragment shader', () => {
  const plate = leaves(8192)(close)
  const varyings = source => Array.from(source.matchAll(/\b(flat\s+)?varying\s+(\w+)\s+([\w, ]+);/g))
    .flatMap(([, flat, type, list]) => list.split(',').map(name => [name.trim(), type, Boolean(flat)]))
    .sort(([a], [b]) => a.localeCompare(b))
  for (const { vertexSource, fragmentSource } of [crown, close, plate, limb]) {
    const outputs = varyings(vertexSource)
    assert.deepEqual(varyings(fragmentSource), outputs)
    assert.ok(outputs.length <= 28, 'Apple GPU interstage variable limit')
    assert.doesNotMatch(fragmentSource, /uniform sampler2D shoots;/)
  }
  assert.match(plate.fragmentSource, /float organKind=1\./)
  assert.doesNotMatch(plate.vertexSource, /varying float organKind|organMiddle|organSpine|organRind/)
  assert.doesNotMatch(limb.vertexSource, /varying float shown/)
})

test('the ground shadow reaches the understory but does not shadow native treetops twice', () => {
  // The old grass test, kind > 3.5, also matches the generated tree species.
  // The same boolean must control both the ground exemption and crown draw.
  const v = crown.vertexSource
  assert.ok(v.includes('tree_=kindTree(kind,origin.w)'))
  assert.ok(v.includes('bool portrait=layer>-.5&&layer<1.5&&tree_;'))
  assert.match(v, /if\(!portrait&&\(layer>1\.5\|\|kind>3\.5\)\)\{[^}]*dapple\(p,sun,[^}]*illumination\.g\*=/)
  assert.ok(v.includes('if(portrait){'))
  for (const h of ['.25', '.55', '.85']) assert.ok(v.includes('overtopped(coverTexture,coverSampler,origin.xz,extent,sun,' + h + '*origin.w,origin.w)'))
  assert.ok(crown.fragmentSource.includes('shade=underneath*(1.-smoothstep(.08,.72,h))'))
  assert.ok(crown.fragmentSource.includes('body.x*(1.-.57*shade)*mix(mix(neighbours.x,neighbours.y'))
})

test('compact broadleaf sprays meet the card pigment without changing close trees or stripping leaf detail', () => {
  const tone = source => source.match(/float crownToneAt\([^}]+}/)?.[0]
  assert.ok(tone(crown.fragmentSource))
  assert.equal(tone(limb.vertexSource), tone(crown.fragmentSource))
  assert.equal(tone(close.vertexSource), undefined)
  assert.ok(crown.fragmentSource.includes('crownToneAt(out_,shelf,h)'))
  assert.ok(limb.vertexSource.includes('leafForm=vec4(3.,wide_,field,broad?0.:1.)'))
  assert.ok(limb.vertexSource.includes('if(genes&&leafForm.x>2.5&&leafForm.w<.5&&d>47.)'))
  assert.ok(limb.vertexSource.includes('crownToneAt(rim,0.,clamp(h,0.,1.))'))
  // Factor out the individual-leaf gain once. Keep the sampled vein,
  // leaf hue, normal and sunlight on each branch through the transfer.
  assert.ok(crown.fragmentSource.includes('hue*(genes?1.12:'))
  assert.ok(limb.vertexSource.includes('mix(tint,leaf*(1.12/1.2)*tone,smoothstep(47.,92.,d))'))
  assert.ok(limb.fragmentSource.includes('skin*mix(1.,1.2,leaf)'))
  assert.ok(limb.fragmentSource.includes(')*leafHue;'))
  assert.ok(limb.fragmentSource.includes('gN=organN;'))
  assert.ok(limb.fragmentSource.includes('gSun=illumination.r*mix(bough.x,'))
})
