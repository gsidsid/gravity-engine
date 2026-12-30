import assert from 'node:assert/strict'
import {mkdtempSync, mkdirSync, rmSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {setImmediate as tick} from 'node:timers/promises'
import {test} from 'node:test'
import {releaseGlobe} from '../../../scripts/releaseGlobe.ts'
import {homeSeed} from '../simulation/home.ts'
import {firstGlobe, firstWeather, firstWidth, weatherWidth, weatherSpan, initialMaps} from './first.ts'
import {chartBytes} from './chartBytes.ts'
import {grain} from './tiles.ts'

const world = {theme:'meadow', seed:homeSeed, port:false, globe:true}
const plan = {seed:homeSeed, width:firstWidth, url:'/globe.bin'}
const bytes = firstWidth * firstWidth / 2 * grain
const weatherBytes = weatherWidth ** 2 * 2

test('launch maps recover all channels, including wrapped differences at the seam', () => {
  for (const [width, channels] of [[firstWidth, grain], [weatherWidth, 4]]) {
    const source = Uint8Array.from({ length: width * width / 2 * channels }, (_, i) => (i * 173) ^ (i >> 11))
    const packed = chartBytes(source, width, channels, true)
    assert.equal(packed.length, source.length)
    assert.deepEqual(chartBytes(packed, width, channels, false), source)
  }
})

test('only the matching season and globe can take the first chart', async t => {
  const accepted = [], calls = []
  t.mock.method(globalThis, 'fetch', async (url, {signal}) => {
    calls.push({url, signal})
    return new Response(chartBytes(new Uint8Array(bytes).fill(17), firstWidth, grain, true))
  })
  const accept = b => accepted.push(b)
  for (const w of [{...world, day:78}, {...world, seed:7}, {...world, globe:false}]) {
    assert.equal(firstGlobe(w, plan, accept), undefined)
  }
  assert.equal(firstGlobe(world, undefined, accept), undefined)
  assert.equal(firstGlobe(world, {...plan, width:512}, accept), undefined)
  assert.equal(calls.length, 0)
  firstGlobe(world, plan, accept)()
  firstGlobe({...world, day:0}, plan, accept)
  await tick()
  assert.ok(calls[0].signal.aborted)
  assert.equal(calls[1].url, plan.url)
  assert.equal(accepted.length, 1)
  assert.deepEqual(accepted[0], new Uint8Array(bytes).fill(17))
})

test('a failed or truncated chart leaves the live strips in charge', async t => {
  const cases = [new Response(null, {status:404}), new Response(new Uint8Array(bytes - 1)), null]
  t.mock.method(globalThis, 'fetch', async () => {
    const response = cases.shift()
    if (!response) throw Error('offline')
    return response
  })
  const accepted = []
  for (let i=0; i<3; i++) firstGlobe(world, plan, b => accepted.push(b))
  await tick()
  assert.equal(accepted.length, 0)
})

test('the initial orbital view releases on both maps or a fault timeout and resets between launches', () => {
  const ready = initialMaps()
  assert.equal(ready(false, 0), true)
  assert.equal(ready(true, 5), false)
  assert.equal(ready(true, 7), false)
  assert.equal(ready(false, 7.1), true)
  assert.equal(ready(true, 10), false)
  assert.equal(ready(true, 18), true)
  assert.equal(ready(true, 19), true)
  assert.equal(ready(false, 40), true)
  assert.equal(ready(true, 41), false)
})

test('only the first forecast for the matching season can win over live weather', async t => {
  const sky = {...plan, sky:{width:weatherWidth, url:'/weather.bin'}}
  let calls = 0
  const accepted = []
  t.mock.method(globalThis, 'fetch', async url => {
    calls++
    assert.equal(url, sky.sky.url)
    return new Response(calls === 2 ? new Uint8Array(weatherBytes - 1) : chartBytes(new Uint8Array(weatherBytes).fill(101), weatherWidth, 4, true))
  })
  const accept = p => accepted.push(p)
  for (const seconds of [-1, weatherSpan, weatherSpan + 1, NaN]) {
    assert.equal(firstWeather(world, sky, seconds, accept), undefined)
  }
  for (const other of [{...world, day:78}, {...world, seed:7}, {...world, globe:false}])
    assert.equal(firstWeather(other, sky, 0, accept), undefined)
  for (const stale of [undefined, plan, {...sky, sky:{...sky.sky, width:256}}])
    assert.equal(firstWeather(world, stale, 0, accept), undefined)
  assert.equal(calls, 0)
  firstWeather(world, sky, 0, accept)()
  firstWeather(world, sky, 0, accept)
  firstWeather(world, sky, weatherSpan - 1, accept)
  await tick()
  assert.equal(calls, 3)
  assert.deepEqual(accepted, [new Uint8Array(weatherBytes).fill(101)])
})

test('the emitted map follows the active generator and dev never runs a cold bake', async t => {
  const root = mkdtempSync(join(tmpdir(), 'orbital-'))
  t.after(() => rmSync(root, {recursive:true, force:true}))
  const pkg = join(root, 'src/pkg')
  mkdirSync(pkg, {recursive:true})
  writeFileSync(join(root, 'package.json'), '{"type":"module"}')
  writeFileSync(join(pkg, 'gravity.js'), `
    let value
    export function initSync({module}) { value = module[0] }
    export function planet_rows(key, width, from, end) {
      if (key !== '${JSON.stringify(world)}' || width !== ${firstWidth} || from || end !== width/2) throw Error('wrong chart')
      return new Uint8Array(${bytes}).fill(value)
    }
    export function planet_sky(key, width, from, end, time) {
      if (key !== '${JSON.stringify(world)}' || width !== ${weatherWidth} || from || end !== width/2 || time !== 0) throw Error('wrong weather')
      return new Uint8Array(${weatherBytes}).fill(value + 1)
    }`)
  const id = join(root, 'src/sandbox/aloft/firstPlan.ts')
  const wasm = join(pkg, 'gravity_bg.wasm')
  const files = [], out = {emitFile(file) { files.push(file); return 'chart' }}
  function load(command) {
    const plugin = releaseGlobe()
    plugin.configResolved({command, build:{}})
    return plugin.load.call(out, id)
  }
  writeFileSync(wasm, Buffer.from([7]))
  assert.equal(await load('serve'), undefined)
  assert.match(await load('build'), /ROLLUP_FILE_URL_chart/)
  assert.match(await load('serve'), /artifacts\/globe\/first.bin/)
  assert.equal(files[0].source.length, bytes)
  assert.equal(files[0].source[0], 7)
  assert.equal(files[1].name, 'weather.bin')
  assert.equal(files[1].source.length, weatherBytes)
  assert.equal(files[1].source[0], 8)
  assert.match(await load('serve'), /artifacts\/globe\/weather.bin/)
  writeFileSync(join(root, 'artifacts/globe/first.bin'), Buffer.alloc(bytes, 19))
  assert.equal(await load('serve'), undefined)
  await load('build')
  assert.equal(files[2].source[0], 7)
  assert.equal(files[3].source[0], 8)
  writeFileSync(join(root, 'artifacts/globe/weather.bin'), Buffer.alloc(weatherBytes, 9))
  assert.equal(await load('serve'), undefined)
  await load('build')
  assert.equal(files[5].source[0], 8)
  writeFileSync(wasm, Buffer.from([53]))
  assert.equal(await load('serve'), undefined)
  await load('build')
  assert.equal(files[6].source[0], 53)
  assert.equal(files[7].source[0], 54)
})
