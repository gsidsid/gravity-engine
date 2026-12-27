import assert from 'node:assert/strict'
import {mkdtempSync, mkdirSync, rmSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {setImmediate as tick} from 'node:timers/promises'
import {test} from 'node:test'
import {releaseGlobe} from '../../../scripts/releaseGlobe.ts'
import {homeSeed} from '../simulation/home.ts'
import {firstGlobe, firstWidth} from './first.ts'
import {grain} from './tiles.ts'

const world = {theme:'meadow', seed:homeSeed, port:false, globe:true}
const plan = {seed:homeSeed, width:firstWidth, url:'/globe.bin'}
const bytes = firstWidth * firstWidth / 2 * grain

test('only the matching season and globe can take the first chart', async t => {
  const accepted = [], calls = []
  t.mock.method(globalThis, 'fetch', async (url, {signal}) => {
    calls.push({url, signal})
    return new Response(new Uint8Array(bytes).fill(17))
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
  writeFileSync(join(root, 'artifacts/globe/first.bin'), Buffer.alloc(bytes, 19))
  assert.equal(await load('serve'), undefined)
  await load('build')
  assert.equal(files[1].source[0], 7)
  writeFileSync(wasm, Buffer.from([53]))
  assert.equal(await load('serve'), undefined)
  await load('build')
  assert.equal(files[2].source[0], 53)
})
