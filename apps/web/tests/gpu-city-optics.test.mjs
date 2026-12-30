// node tests/gpu-city-optics.test.mjs --gpu [--save /tmp/city.gz | --compare /tmp/city.gz]
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import test from 'node:test'
import { gzipSync, gunzipSync } from 'node:zlib'
import { withGPU } from './gpu-fixture.mjs'

const option = key => process.argv.includes(key) && process.argv[process.argv.indexOf(key)+1]
async function capture() {
  const port = await withGPU(async () => (await import('/tests/gpu-city-optics-browser.mjs')).port(window.fixture))
  if (process.argv.includes('--port')) return port
  const city = await withGPU(async () => (await import('/tests/gpu-city-optics-browser.mjs')).city(window.fixture))
  const street = await withGPU(async () => (await import('/tests/gpu-streets-browser.mjs')).street(window.fixture))
  const venues = await withGPU(async () => (await import('/tests/gpu-streets-browser.mjs')).promenade(window.fixture))
  return { ...port, ...city, ...street, ...venues }
}

if (process.argv.includes('--gpu')) test('native city optics retain signs, projection, haze and approach lighting', async t => {
  const frames = await capture()
  if (option('--save')) writeFileSync(option('--save'),gzipSync(JSON.stringify(frames)))
  const control = option('--compare') && JSON.parse(gunzipSync(readFileSync(option('--compare'))))
  if (control) assert.deepEqual(Object.keys(frames),Object.keys(control))
  for (const [name,row] of Object.entries(frames)) {
    t.diagnostic(name + ' pixels=' + row.pixels + ' power=' + row.power.toFixed(3))
    if (name === 'retired') assert.equal(row.pixels,0)
    else assert(row.pixels > 10 && Number.isFinite(row.power) && row.power > .001,name)
    if (control) assert(control[name].data === row.data, name + ' radiance changed on this driver')
  }
  assert(frames.haze.power < frames.vehicle.power)
  assert(frames.apron.data !== frames.pulse.data)
  assert(frames.approach.data !== frames.snow.data)
  assert(frames.approach.data !== frames.zoom.data)
  if (!process.argv.includes('--port')) {
    assert(frames.steam.data !== frames.wind.data)
    assert(frames.insideSteam.pixels > frames.steam.pixels)
    assert(frames.alpineGarden.data !== frames.iceGarden.data)
    assert(frames.badlandsTimber.data !== frames.iceTimber.data)
  }
})
