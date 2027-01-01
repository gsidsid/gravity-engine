// node tests/ocean-ice.test.mjs --gpu
import assert from 'node:assert/strict'
import test from 'node:test'
import { gzipSync, gunzipSync } from 'node:zlib'
import { readFileSync, writeFileSync } from 'node:fs'
import { withGPU } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu')) test('opaque ice skips water shading without losing material channels', async t => {
  const option = key => process.argv.includes(key) && process.argv[process.argv.indexOf(key)+1]
  const rows = await withGPU(async capture => {
    const { compare } = await import('/tests/ocean-ice-browser.mjs')
    return compare(window.fixture, capture)
  }, Boolean(option('--save') || option('--compare')))
  const planes = rows.map(row => row.planes)
  if (option('--save')) writeFileSync(option('--save'),gzipSync(JSON.stringify(planes)))
  if (option('--compare')) {
    const control = JSON.parse(gunzipSync(readFileSync(option('--compare'))))
    assert.equal(planes.length,control.length)
    const changes = planes.map((sample,i) => sample.map((plane,j) => {
      const a = Buffer.from(plane,'base64'), b = Buffer.from(control[i][j],'base64')
      assert.equal(a.length,b.length)
      return a.reduce((n,x,k) => n + Number(x !== b[k]),0)
    }))
    t.diagnostic(JSON.stringify({ changes }))
    assert.ok(changes.every(sample => sample.every(n => n===0)), 'material attachments differ on the same driver')
  }
  t.diagnostic(JSON.stringify(rows.map(({planes,...report}) => report)))
  assert(rows.some(row => row.tags[1] > 0 && row.tags[5] > 0))
  assert(rows.some(row => row.metres < .2 && row.shadow > 100))
  assert(rows.some(row => row.tags[6] > 0))
  const open = rows.flatMap(row => row.open)
  const wake = rows.flatMap(row => row.wake)
  assert.equal(open.length, 4)
  assert.equal(wake.length, 4)
  for (const [, , colour] of open) assert.equal(colour.changed, 0)
  for (const [glow, normals, colour, material] of [...open,...wake]) {
    // The wet colour can also move by one code under an active plume.
    // Surface identity, Fresnel and coverage still match bit for bit.
    assert.equal(material.changed, 0)
    for (const plane of [glow, normals, colour]) {
      assert(plane.largest <= 1 && plane.changed < plane.length / 1000, JSON.stringify(plane))
    }
  }
  for (const row of rows) {
    assert.equal(row.tags[0], undefined)
    assert.deepEqual(row.exact, [0, 0, 0, 0])
  }
})
