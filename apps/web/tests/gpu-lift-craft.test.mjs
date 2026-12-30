import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from './gpu-fixture.mjs'

// The flight material uses procedural wear and painted registration
// numbers. Compile it even when the selected test city has no air traffic.
if (process.argv.includes('--gpu'))
  test('a lift craft compiles with its own surface attributes and wear', async () => {
    const ready = await withGPU(async () => {
      const { engine } = window.fixture
      const { craft, craftAttributes, craftUniforms, craftSamplers } =
        await import('../src/sandbox/light/craft.ts')
      const effect = engine.createEffect(
        craft,
        {
          attributes: craftAttributes,
          uniformsNames: craftUniforms,
          samplers: [...craftSamplers],
          defines: '',
        },
        engine,
      )
      await effect.whenCompiledAsync()
      return effect.isReady()
    })
    assert.equal(ready, true)
  })
