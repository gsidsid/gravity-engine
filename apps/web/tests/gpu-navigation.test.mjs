import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu'))
  test('navigation lamps track a moving wing, a break, a restore and the pilot lens', async () => {
    const result = await withGPU(async () => {
      const { stage } = await import('/tests/gpu-flight-overlay.mjs')
      const { navigation } = await import('/src/sandbox/vessel/navigation.ts')
      const { setReveal } = await import('/src/sandbox/vessel/reveal.ts')
      const { root, shot, finish } = stage(window.fixture)
      const lamps = navigation(root, [[[0,0,0],0x41deb8,.55,true]], true)
      const render = name => shot(name, lamps.mesh, [0,0,4])
      lamps.update(1)
      await render('dim')
      lamps.update(.08)
      await render('lit')
      lamps.place(() => [1,0,0])
      await render('bent')
      lamps.place(() => undefined)
      await render('lost')
      lamps.place(p => p)
      await render('restored')
      setReveal(root, 0)
      await render('hidden')
      lamps.dispose()
      return finish()
    })
    assert.ok(result.dim.power > 0 && result.lit.power > result.dim.power*3)
    assert.ok(result.bent.power > 0 && result.bent.data !== result.lit.data)
    assert.equal(result.lost.pixels, 0)
    assert.equal(result.hidden.pixels, 0)
    assert.equal(result.restored.data, result.lit.data)
  })
