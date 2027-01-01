import assert from 'node:assert/strict'
import test from 'node:test'
import { crowns as crown } from '../src/sandbox/genesis/crowns.wgsl.ts'
import { limbs as limb } from '../src/sandbox/genesis/limbs.wgsl.ts'
import { stockShader as stock, timber as close, herbs } from '../src/sandbox/genesis/stock.wgsl.ts'
import { leaves as plate } from '../src/sandbox/genesis/leaves.wgsl.ts'
import { crossed as brush } from '../src/sandbox/land/foliage.wgsl.ts'

test('the grown crown owns the only portrait pass, with no second atlas on the understory', () => {
  assert.doesNotMatch(brush.fragmentSource, /fn pose\(|\bcrown(?:Tone|Shape)\b/)
  assert.ok(brush.fragmentSource.includes('plant = roundedLeaves(pigment,false)'))
  assert.ok(crown.fragmentSource.includes('let plant = roundedLeaves(pigment,card.x >= 0.)'))
  assert.equal(crown.fragmentSource.match(/fn pose\(/g)?.length, 1)
  assert.ok(crown.fragmentSource.includes('if (tree) { surface = pose(grain,dx,dy); }'))
  assert.doesNotMatch(crown.fragmentSource, /\bcrown(?:Tone|Shape)\b/)
  assert.ok(crown.fragmentSource.includes('leafSurface(plant.normal,plant.tone'))
})

test('tree forms share only the varyings needed by their fragment shader', () => {
  const native = source => source.match(/^(?:flat )?varying [^;]+;/gm)
  for (const [{ vertexSource, fragmentSource }, max] of [[crown,4], [limb,7], [stock,9], [close,9], [herbs,9], [plate,9]]) {
    const fields = native(vertexSource)
    assert.deepEqual(native(fragmentSource), fields)
    assert.ok(fields.length > 0 && fields.length <= 16, 'portable interstage variable limit')
    assert.ok(fields.filter(line => !line.startsWith('flat')).length <= max)
  }
  assert.match(plate.vertexSource, /textureDimensions\(leafage\)/)
  assert.doesNotMatch(plate.vertexSource, /varying (middle|rind|bulge):/)
  assert.match(close.fragmentSource, /fn furrow\(/)
  assert.doesNotMatch(herbs.fragmentSource, /fn furrow\(/)
  assert.doesNotMatch(limb.vertexSource, /varying float shown/)
})

test('the ground shadow reaches the understory but does not shadow native treetops twice', () => {
  // The old grass test, kind > 3.5, also matches the generated tree species.
  // The same boolean must control both the ground exemption and crown draw.
  const v = crown.vertexSource
  assert.ok(v.includes('let tree = select(i < 4 && origin.w >= 4.5,PlantKinds.kindForm[i].w > .5,genes)'))
  assert.match(v, /if \(tree\) \{ crown\(.*\n\s*else \{ understory\(/)
  assert.ok(v.slice(v.indexOf('fn understory'), v.indexOf('fn crown(')).includes('crownShade(p,.37)'))
  assert.ok(v.includes('let mask = crownShade(base,0.);'))
  for (const h of ['.25', '.55', '.85']) assert.ok(v.includes('overtopped(base.xz,' + h + '*tall,tall)'))
  assert.ok(crown.fragmentSource.includes('shade = span.w*(1. - smoothstep(.08,.72,h))'))
  assert.ok(crown.fragmentSource.includes('body.x*(1. - .57*shade)*neighbours'))
})

test('compact broadleaf sprays meet the card pigment without changing close trees or stripping leaf detail', () => {
  const tone = source => source.match(/fn crownToneAt\(.*?\n}/s)?.[0]
  assert.equal(tone(close.vertexSource), undefined)
  assert.equal(tone(limb.vertexSource),tone(crown.fragmentSource))
  assert.ok(crown.fragmentSource.includes('let tone = crownToneAt(rim,shelf,h);'))
  assert.ok(limb.vertexSource.includes('if (code == 255.)'))
  assert.ok(limb.vertexSource.includes('if (broad && d > 47.)'))
  assert.ok(limb.vertexSource.includes('crownToneAt(rim,0.,saturate(h))'))
  // Factor out the individual-leaf gain once. Keep the sampled vein,
  // leaf hue, normal and sunlight on each branch through the transfer.
  assert.ok(crown.fragmentSource.includes('hue.rgb*select(select(1.04,.98,conifer),1.12,genes)*tone'))
  assert.ok(limb.vertexSource.includes('let pigment = select(.88,1.12/1.2,genes)'))
  assert.ok(limb.vertexSource.includes('mix(tint,leaf*pigment*tone,select(1. - bare,1.,genes)*smoothstep(47.,92.,d))'))
  assert.ok(limb.fragmentSource.includes('skin*mix(1.,1.2,blade.share)'))
  assert.ok(limb.fragmentSource.includes('tone *= blade.hue;'))
  assert.ok(limb.fragmentSource.includes('Plant(normalize(normal),tone'))
  assert.ok(limb.fragmentSource.includes('sun = light.x*mix(light.z,'))
})
