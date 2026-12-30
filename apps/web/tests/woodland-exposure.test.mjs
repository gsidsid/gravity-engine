import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { crowns as crown } from '../src/sandbox/genesis/crowns.wgsl.ts'
import { burden, limbs } from '../src/sandbox/genesis/farview.ts'
import { leaves } from '../src/sandbox/genesis/leafview.ts'
import { sprays } from '../src/sandbox/genesis/spray.ts'
import { crossed as brush } from '../src/sandbox/land/foliage.wgsl.ts'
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
const close = burden(sprays(growth.boughs({ vertexSource: treeVertex, fragmentSource: treeFragment })))
const limb = limbs(close)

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
  const plate = leaves(8192)(close)
  const varyings = source => Array.from(source.matchAll(/\b(flat\s+)?varying\s+(\w+)\s+([\w, ]+);/g))
    .flatMap(([, flat, type, list]) => list.split(',').map(name => [name.trim(), type, Boolean(flat)]))
    .sort(([a], [b]) => a.localeCompare(b))
  const native = source => source.match(/^(?:flat )?varying [^;]+;/gm)
  const fields = native(crown.vertexSource)
  assert.deepEqual(native(crown.fragmentSource), fields)
  assert.ok(fields.length > 0 && fields.length <= 16, 'portable interstage variable limit')
  assert.equal(fields.filter(line => !line.startsWith('flat')).length, 4)
  for (const { vertexSource, fragmentSource } of [close, plate, limb]) {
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
  assert.ok(v.includes('let tree = select(i < 4 && origin.w >= 4.5,PlantKinds.kindForm[i].w > .5,genes)'))
  assert.match(v, /if \(tree\) \{ crown\(.*\n\s*else \{ understory\(/)
  assert.ok(v.slice(v.indexOf('fn understory'), v.indexOf('fn crown(')).includes('crownShade(p,.37)'))
  assert.ok(v.includes('let mask = crownShade(base,0.);'))
  for (const h of ['.25', '.55', '.85']) assert.ok(v.includes('overtopped(base.xz,' + h + '*tall,tall)'))
  assert.ok(crown.fragmentSource.includes('shade = span.w*(1. - smoothstep(.08,.72,h))'))
  assert.ok(crown.fragmentSource.includes('body.x*(1. - .57*shade)*neighbours'))
})

test('compact broadleaf sprays meet the card pigment without changing close trees or stripping leaf detail', () => {
  const tone = source => source.match(/float crownToneAt\([^}]+}/)?.[0]
  const formula = tone(limb.vertexSource).match(/return ([^;]+);/)[1]
  assert.equal(tone(close.vertexSource), undefined)
  assert.ok(crown.fragmentSource.replace(/\s/g, '').includes('lettone=' + formula + ';'))
  assert.ok(limb.vertexSource.includes('leafForm=vec4(3.,wide_,field,broad?0.:1.)'))
  assert.ok(limb.vertexSource.includes('if(genes&&leafForm.x>2.5&&leafForm.w<.5&&d>47.)'))
  assert.ok(limb.vertexSource.includes('crownToneAt(rim,0.,clamp(h,0.,1.))'))
  // Factor out the individual-leaf gain once. Keep the sampled vein,
  // leaf hue, normal and sunlight on each branch through the transfer.
  assert.ok(crown.fragmentSource.includes('hue.rgb*select(select(1.04,.98,conifer),1.12,genes)*tone'))
  assert.ok(limb.vertexSource.includes('mix(tint,leaf*(1.12/1.2)*tone,smoothstep(47.,92.,d))'))
  assert.ok(limb.fragmentSource.includes('skin*mix(1.,1.2,leaf)'))
  assert.ok(limb.fragmentSource.includes(')*leafHue;'))
  assert.ok(limb.fragmentSource.includes('gN=organN;'))
  assert.ok(limb.fragmentSource.includes('gSun=illumination.r*mix(bough.x,'))
})
