// node tests/gpu-lawn.test.mjs --gpu
import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu')) test('blades and litter share terrain height, wind, snow and wet leaf output', async () => {
  const rows = await withGPU(async () => (await import('/tests/gpu-lawn-browser.mjs')).exercise(window.fixture))
  if (process.argv.includes('--records')) console.log(JSON.stringify(rows))
  for (const kind of ['near','far','litter']) {
    const {pixels, green, tag, hashes} = rows[kind+'.dry']
    assert.ok(pixels > 10 && green > 30 * pixels)
    assert.equal(tag, 0)
    for (const planet of ['globe','older']) {
      const placed = rows[kind+'.'+planet]
      const y = rows[kind+'.dry'].y / pixels
      assert.ok(Math.abs(placed.y/placed.pixels - y) < 1, kind + ' lost contact on ' + planet)
    }
    const wet = rows[kind+'.wet']
    assert.equal(wet.pixels, pixels)
    assert.equal(wet.tag, 127 * pixels)
    assert.equal(rows[kind+'.snow'].pixels, 0)
    assert.equal(rows[kind+'.high'].pixels, 0)
    assert.deepEqual(rows[kind+'.snow'].hashes, rows[kind+'.high'].hashes)
    assert.notEqual(rows[kind+'.shade'].hashes[2], hashes[2])
    if (kind !== 'litter') {
      for (const mode of ['two','wide','other'])
        assert.ok(rows[kind+'.'+mode].pixels > pixels, kind + ' lost second blade in ' + mode)
      assert.deepEqual(rows[kind+'.again'].hashes, hashes)
      if (kind === 'far') assert.deepEqual(rows['far.two'].hashes, rows['far.wide'].hashes)
    }
    for (const mode of ['slope','opposite','nested',...kind === 'litter' ? [] : ['wind','gust','wake','jet']]) {
      const placed = rows[kind+'.'+mode]
      assert.ok(placed.pixels > 0, kind + ' disappeared in ' + mode)
      assert.notEqual(placed.hashes[0], hashes[0], kind + ' ignored ' + mode)
    }
  }
})
