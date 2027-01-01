// node tests/gpu-contact.test.mjs --gpu
import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu'))
  test('contact GPU attributes and raster agree with scalar samples across seams and excavations', async () => {
    const views = await withGPU(async () => {
      const { exercise } = await import('/tests/gpu-contact-browser.mjs')
      return exercise(window.fixture)
    })
    console.log(JSON.stringify(views))
    for (const v of views) {
      assert.equal(v.invalid,0,v.mode)
      assert(v.peak < .000002 && v.kelvin < .00015, JSON.stringify(v))
      assert(v.pixels > 150 && v.mismatch <= 1 && v.alpha === 0, JSON.stringify(v))
    }
    assert(views.find(v => v.mode === 'ridge').splits > 100)
    assert.equal(views.find(v => v.mode === 'restore').splits,0)
    assert(views.find(v => v.mode === 'cuts').cuts > 20)
    assert(views.find(v => v.mode === 'packed-ridge').splits > 100)
    assert.equal(views.find(v => v.mode === 'packed-restore').splits,0)
    assert.notEqual(views.find(v => v.mode === 'packed-cuts').count,
      views.find(v => v.mode === 'packed-moving').count)
  })
