import assert from 'node:assert/strict'
import test from 'node:test'
import { packVaryings } from '../src/gpu/varyings.ts'
import { withGPU } from './gpu-fixture.mjs'

// A cross-section of the tree shader. The vec3 values cannot all stay
// contiguous in vec4 slots, even when sorted largest first.
const fields = [
  ...Array(12).fill(3),
  2, 2, 1, 1,
  4, 4, 3, 3, 2, 1, 1, 1, 1,
].map((width, i) => ({
  width, type: width === 1 ? 'float' : 'vec' + width, flat: i >= 16 ? 'flat ' : '', name: 'signal' + i,
}))

function pair(list = fields) {
  function shader(direction) {
    const rows = list.map(({ type, flat, name }, i) =>
      'layout(location = ' + i + ') ' + flat + direction + ' ' + type + ' ' + name + ';')
    if (direction === 'in') rows.reverse()
    return rows.join('\n') + '\nvoid main() { return; }'
  }
  return [shader('out'), shader('in')]
}

test('a linked stage pair packs 42 smooth and 20 flat channels into 16 portable locations', () => {
  const { vertexCode, fragmentCode } = packVaryings(...pair())
  assert.equal(vertexCode.match(/layout\(/g).length, 16)
  assert.equal(vertexCode.match(/flat out/g).length, 5)
  assert.equal(fragmentCode.match(/flat in/g).length, 5)
  assert.match(vertexCode, /signal1\.x;/)
  assert.match(fragmentCode, /signal1\.yz=/)
  assert.ok(vertexCode.indexOf('gravityMaterial();') < vertexCode.indexOf('=signal0;'))
  assert.ok(fragmentCode.indexOf('signal0=') < fragmentCode.indexOf('gravityMaterial();'))
})

test('small, unrecognized and unmatched interfaces never get partially renumbered', () => {
  const [v, f] = pair()
  for (const [vertexCode, fragmentCode] of [
    pair(fields.slice(0, 16)),
    [v, f.replace('flat in', 'in')],
    [v.replace('signal0;', 'signal0[2];'), f],
    [v.replace('out vec3', 'out mat3'), f],
    [v, f.replace('signal1;', 'different;')],
    [v.replace('location = 1)', 'location = 0)'), f],
    [v + '\nlayout(location = 25) flat out uint flags;', f],
  ]) assert.deepEqual(packVaryings(vertexCode, fragmentCode), { vertexCode, fragmentCode })
})

if (process.argv.includes('--gpu'))
  test('the GPU reads every component in order at each pixel across a triangle', async () => {
    const pixels = await withGPU(async (fields) => {
      const { fragment } = window.fixture
      const declarations = fields.map(f => f.flat + 'varying ' + f.type + ' ' + f.name + ';')
      const common = 'precision highp float;\n' + declarations.join('\n') + '\n'
      const writes = [], checks = []
      let key = 0
      for (const { type, name, width, flat } of fields) {
        const constants = Array.from({ length: width }, () => (++key) + '.')
        const value = type + '(' + constants.join(',') + ')'
        const offset = flat ? '' : '+t'
        writes.push(name + '=' + value + offset + ';')
        checks.push('error_+=length(' + name + '-(' + value + offset + '));')
      }
      const fx = await fragment({
        name: 'Packed varying lanes', width: 32, height: 8,
        vertexShader: common + 'attribute vec2 position;\nvoid main(){float t=position.x*.5+.5;' +
          writes.join('\n') + 'gl_Position=vec4(position,0.,1.);}',
        source: common + 'void main(){float t=gl_FragCoord.x/32.;float error_=0.;' +
          checks.join('\n') + 'gl_FragColor=vec4(float(error_<.001),t,0.,1.);}',
      })
      try {
        fx.draw()
        return Array.from(await fx.read())
      } finally {
        fx.dispose()
      }
    }, fields)
    assert.equal(pixels.length, 32 * 8 * 4)
    for (let i = 0; i < pixels.length; i += 4) {
      assert.equal(pixels[i], 255)
      assert.equal(pixels[i+1], Math.round(255 * ((i / 4) % 32 + .5) / 32))
    }
  })
