// node tests/gpu-flight-particles.test.mjs --gpu [--save /tmp/flight.gz | --compare /tmp/flight.gz]
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import test from 'node:test'
import { gzipSync, gunzipSync } from 'node:zlib'
import { withGPU } from './gpu-fixture.mjs'

const option = key => process.argv.includes(key) && process.argv[process.argv.indexOf(key)+1]
if (process.argv.includes('--gpu')) test('flight particles preserve coverage, depth and HDR transfer', async t => {
  const rows = await withGPU(async () => (await import('/tests/gpu-flight-particles-browser.mjs')).exercise(window.fixture))
  if (option('--save')) writeFileSync(option('--save'),gzipSync(JSON.stringify(rows)))
  const control = option('--compare') && JSON.parse(gunzipSync(readFileSync(option('--compare'))))
  if (control) assert.deepEqual(Object.keys(rows),Object.keys(control))
  for (const [name,row] of Object.entries(rows))
    t.diagnostic(name + ' pixels=' + row.pixels + ' power=' + row.power.toFixed(3) + (control && control[name].data !== row.data ? ' changed' : ''))
  for (const [name,row] of Object.entries(rows)) {
    if (name === 'dust5') assert.equal(row.pixels,0)
    else assert(row.pixels > 10 && Number.isFinite(row.power) && row.power > .001,name)
    if (control) assert(control[name].data === row.data,name + ' radiance changed on this driver')
  }
  assert(rows.dust0.power > rows['dust12.6'].power)
  for (const [a,b] of [['grit0','grit110'],['lift100','lift101325'],['jet100','jet101325'],
    ['layer4','layer22'],['splash0.3','splash1.4'],['mist6','mist18'],['decktrue','deckfalse'],['outflow0','outflow0.82']])
    assert(rows[a].data !== rows[b].data,a)
})
