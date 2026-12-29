import assert from 'node:assert/strict'
import test from 'node:test'
import { registerHooks } from 'node:module'
import { Process } from '@babylonjs/core/Engines/Processors/shaderProcessor.js'
import { WebGPUShaderProcessingContext } from '@babylonjs/core/Engines/WebGPU/webgpuShaderProcessingContext.js'
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage.js'
import { MaterialProcessor } from '../src/gpu/materials.ts'
import { climateDefines, permits } from '../src/sandbox/land/climate.ts'

const loader = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (name.startsWith('.') && !/\.[a-z]+$/.test(name)) name += '.ts'
    }
    if (name.endsWith('.json')) return { ...next(name, context), importAttributes: { type: 'json' } }
    return next(name, context)
  },
})
const { ground } = await import('../src/sandbox/light/ground.ts')
const source = ground(await import('../src/sandbox/land/ground.ts'))
loader.deregister()

function material(climate, shore = true) {
  const defines = ['#define GLOBE', '#define TILED', ...climateDefines(climate)]
  if (shore) defines.push('#define SHORE 12.0')
  let fragment
  const processor = new MaterialProcessor()
  const processingContext = new WebGPUShaderProcessingContext(ShaderLanguage.GLSL)
  processor.initializeShaders(processingContext)
  const options = {
    defines, shouldUseHighPrecisionShader: true,
    processor, processingContext, version: '450', platformName: 'WEBGPU', isNDCHalfZRange: true,
  }
  Process(source.vertexSource, { ...options, isFragment: false }, () => {})
  Process(source.fragmentSource, { ...options, isFragment: true }, text => { fragment = text })
  return fragment
}

const warm = ['WARM_TILE', 'WARM_NO_LAVA', 'WARM_NO_LAVA_OR_CLAY']

test('only warm materials omit the heath, frost stones and tundra in the linked ground pass', () => {
  for (const mode of [...warm, 'NO_DESERT_TILE', undefined]) {
    const cold = !warm.includes(mode)
    for (const shore of [true, false]) {
      const shader = material(mode, shore)
      for (const call of ['tundra(p.xz', 'heathAt(home.p', 'heavedAt(home.p'])
        assert.equal(shader.includes(call), cold, `${mode} ${call}`)
      assert.equal(shader.includes('sandy=smoothstep('), shore)
      assert.ok(shader.includes('gTone=natural(open)'))
      if (!cold) {
        assert.match(shader, /float yearly\(\)\s*\{\s*return 277\.5;/)
        assert.ok(shader.includes('pavedAt(home.p,floor_'))
      }
    }
  }
})

test('one cold corner of a blending triangle retains its cold surface even at the warm boundary', () => {
  const bytes = () => new Uint8Array(12)
  const own = { state: bytes(), arid: bytes(), burnt: bytes() }
  const far = { farState: bytes(), farArid: bytes() }
  // The last byte of farState carries the grid level. Annual mean
  // comes entirely from own.state, including during a parent blend.
  for (let k = 3; k < 12; k += 4) own.state[k] = 255
  for (const mode of warm) {
    for (let corner = 3; corner < 12; corner += 4) {
      for (const annual of [0, 144, 153, 154, 155, 156, 255]) {
        own.state[corner] = annual
        assert.equal(permits(mode, own, far), 200 + 0.5 * annual >= 277.5)
      }
    }
  }
})
