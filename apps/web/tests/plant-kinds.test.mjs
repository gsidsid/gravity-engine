import assert from 'node:assert/strict'
import test from 'node:test'
import { skin } from '../src/sandbox/genesis/bark.ts'
import { child, smooth } from '../src/sandbox/genesis/exact.ts'
import { falls } from '../src/sandbox/genesis/fall.ts'
import { palette } from '../src/sandbox/genesis/grow.ts'
import { species } from '../src/sandbox/genesis/kinds.ts'
import { edgeOf, leafletOf, outline, wilts } from '../src/sandbox/genesis/leaf.ts'
import { needleOf } from '../src/sandbox/genesis/leafage.ts'
import { natives, organs, spread } from '../src/sandbox/genesis/natives.ts'
import { field } from '../src/sandbox/genesis/sprigs.ts'
import { debris } from '../src/sandbox/genesis/lawn.wgsl.ts'
import { withGPU } from './gpu-fixture.mjs'

// Reconstruct the old shader literals independently, including the different
// rounding of near needles, palm lobes and distant branches. Check every row.
const before = natives.map(({ key, tree, form, give, leaf, genome: g }, i) => {
  const color = palette(g, child(key, 998)), { cracked, cork } = skin(g, .2)
  const needle = leaf === organs.needles, divided = g.leaflets >= 2
  const literal = v => String(Math.round(v * 1e4) / 1e4)
  return {
    kindLeaf: color.leaf.map(literal), kindOld: color.old.map(literal), kindBark: color.bark.map(literal),
    kindPetal: color.petal.map(literal), kindMiddle: color.middle.map(literal),
    kindSpine: color.spine.map(literal), kindSeed: color.seed.map(literal),
    kindForm: [spread[i], form === 'boughs' ? Number(needle && g.apical > .7) : -1, give, Number(tree)].map(literal),
    kindRind: [cracked, Math.min(1, .35 + 60 * cork), g.sheds, smooth(g.yields * 2 - .5)].map(literal),
    kindCut: [
      divided ? Math.min(.92, Math.max(.3, g.slim * leafletOf(g) * Math.max(3, g.leaflets))) : .6,
      divided ? g.again : g.slim, divided && g.fan > .5 ? .93 : Math.max(g.cut, g.split),
      g.shield > .12 ? 1 : g.thick > .3 ? -1 : 0,
    ].map(literal),
    kindEdge: [...edgeOf(g), .3 * g.gloss].map(literal),
    kindBlade: outline(g).map(literal),
    kindTraits: [falls[i] ? 1 : 0, literal(tree ? 0 : wilts(g)), (g.palm > .5 ? Math.max(.05, g.cut) : 0).toFixed(3)],
    kindNeedle: needle ? [needleOf(g), g.lean + .2, g.tuft > 8 ? 9 : 7.5, g.tuft > 8 ? .02 : .042].map(v => v.toFixed(4)) : [0, 0, 0, 0],
    kindField: [field[i][0], field[i][1], form === 'fronds' ? 1 : 0],
    kindFar: [leaf === organs.fan ? 2 : 1, g.swell > .5 || g.wood < .3 || g.joint > .5 ? 1 : 0,
      (g.slim * (g.holds < .5 ? 2 : 1)).toFixed(4),
      (needle ? Math.min(.5, Math.max(.36, 2.6 * needleOf(g))) : g.weep).toFixed(3)],
  }
})
const count = before.length
const columns = Object.keys(before[0]).map(name => ({ name, size: before[0][name].length }))
const expected = Float32Array.from(columns.flatMap(({ name, size }) =>
  before.flatMap(row => size === 3 ? [...row[name], 0] : row[name])))

test('all procedural plant kinds fit one baseline WebGPU uniform block with exact shader literals', () => {
  assert.ok(expected.byteLength <= 65536)
  assert.deepEqual(species.data, expected)
  const fields = columns.map(({ name, size }) => '  ' + name + ': array<vec' + size + 'f, ' + count + '>,\n').join('')
  assert.equal(species.wgsl, 'struct PlantTable {\n' + fields + '}\nvar<uniform> PlantKinds: PlantTable;\n')
})

test('litter draws the same five leaf profiles as the living plants', () => {
  const blade = columns.findIndex(column => column.name === 'kindBlade') * count * 4
  for (const id of ['aspen', 'maple', 'oak', 'birch', 'willow']) {
    const i = natives.findIndex(s => s.id === id)
    assert.deepEqual(species.data.slice(blade + 4*i,blade + 4*(i+1)),Float32Array.from(before[i].kindBlade))
  }
  assert.ok(debris.vertexSource.includes('PlantKinds.kindBlade[which - 1]'))
})

if (process.argv.includes('--gpu')) test('the flight vertex compiler reads every shared plant value exactly', async () => {
  const result = await withGPU(async ({ count, columns }) => {
    const { scene, engine, device, fragment, ShaderLanguage } = window.fixture
    const { plantKinds } = await import('/src/sandbox/genesis/species.ts')
    const { species } = await import('/src/sandbox/genesis/kinds.ts')
    const table = plantKinds(scene), width = columns.length * count
    if (table !== plantKinds(scene)) throw Error('Unexpected second plant upload')
    const lookup = columns.map(({ name, size }, i) => {
      const term = 'PlantKinds.' + name + '[row]'
      return 'if (column == ' + i + 'u) { vertexOutputs.tint = ' + (size === 3 ? 'vec4f(' + term + ',0.)' : term) + '; }'
    }).join('\n')
    const fx = await fragment({
      name: 'Plant kind readback', width, outputs: ['rgba32float'], attributeNames: [],
      shaderLanguage: ShaderLanguage.WGSL,
      vertexShader: `
        ${species.wgsl}
        varying tint: vec4f;
        @vertex fn main(input: VertexInputs) -> FragmentInputs {
          let row = vertexInputs.vertexIndex % ${count}u;
          let column = vertexInputs.vertexIndex / ${count}u;
          ${lookup}
          vertexOutputs.position = vec4f((f32(vertexInputs.vertexIndex) + .5)*2./${width}. - 1.,0.,.5,1.);
        }`,
      source: `
        varying tint: vec4f;
        @fragment fn main(input: FragmentInputs) -> FragmentOutputs {
          fragmentOutputs.color = fragmentInputs.tint;
        }`,
    })
    const buffer = table.getBuffer()
    // EffectWrapper's source-string path omits the UBO names from Effect.
    // Bind to the WebGPU draw context as ShaderMaterial does after lookup.
    fx.draw(() => engine.bindUniformBufferBase(buffer, 0, species.name), { points: width, clear: [-1, -1, -1, -1] })
    const values = await fx.read()
    fx.dispose()
    return { values: [...values], bytes: buffer.capacity, limit: device.limits.maxUniformBufferBindingSize }
  }, { count, columns })
  assert.equal(result.bytes, expected.byteLength)
  assert.ok(result.bytes <= result.limit)
  assert.deepEqual(Float32Array.from(result.values), expected)
})
