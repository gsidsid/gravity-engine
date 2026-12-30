import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import ts from 'typescript'
import { installWork, workSummary } from '../scripts/flight-work.mjs'
import { operations, workScopes } from '../scripts/work-scopes.mjs'

test('direct spans separate frame work, incoming work, nested calls and worker time', async () => {
  let now = 0, complete
  const trace = {}, host = {}
  const timer = installWork(() => now, host)({
    onEndFrameObservable: { addOnce(done) { complete = done } },
  }, trace)
  const scope = host.__flightWork
  const a = { at: 0 }, b = { at: 4 }
  scope.run('startup', () => { now += 500 })
  timer.begin()
  const marker = new Error('stop')
  const value = scope.run('scene', () => {
    now++
    assert.throws(() => scope.run('nested', () => { now += 4; throw marker }), e => e === marker)
    now++
    return scope.run('nested', () => { now += 2; return 42 })
  })
  assert.equal(value, 42)
  timer.end(a)
  now += 100
  scope.run('survey.reply', () => { now += 3 })
  scope.lawn(19)
  timer.begin()
  scope.stand({ above: 20 })
  const ready = new Float32Array(0)
  assert.equal(scope.bed(undefined), undefined)
  assert.equal(scope.bed(null), null)
  assert.equal(scope.bed(ready), ready)
  scope.fields({ sampled: 8, fields: 13 })
  scope.wood({ near: 19, far: 81 })
  scope.clumps(true, 90, 80, 73)
  scope.clumps(true, 42, 19, 25)
  scope.clumps(false, 15, 0, 4)
  scope.wall(64, 0, 399)
  scope.wall(64, 1, 240)
  scope.wall(68, 1, 142)
  scope.wall(72, 2, 10)
  const field = { x: 576, z: -288, unit: 3 }, eye = { x: 665, z: -295 }
  scope.daylight('paint', field, eye)
  scope.daylight('publish', field, eye, 2359296)
  eye.z = 900
  scope.candidates(3000, 500)
  scope.candidates(3000, 501)
  scope.placements(true, 44, 13, 2, 3, [{ used: 64 }, { used: 16 }])
  scope.placements(false, 12, 0, 0, 6, [])
  scope.placements(true, 8, 0, 0, 6, [], true)
  scope.fittings(240, 96)
  scope.fittings(120, 120)
  scope.run('scene', () => { now += 4 })
  timer.end(b)
  const end = timer.close()
  scope.run('submit', () => { now++ })
  complete()
  await end
  assert.equal(a.work.elapsedMs, 8)
  assert.equal(trace.startup.spans.startup.self, 500)
  assert.equal(a.work.incoming, undefined)
  assert.deepEqual(b.work.incoming.lawn, { replies: 1, workerMs: 19 })
  assert.deepEqual(b.work.draw.stands, [{ above: 20 }])
  assert.deepEqual(b.work.draw.beds, { requested: 3, ready: 1 })
  assert.deepEqual(b.work.draw.fields, [{ sampled: 8, fields: 13 }])
  assert.deepEqual(b.work.draw.wood, [{ near: 19, far: 81 }])
  assert.deepEqual(b.work.draw.clumps, [
    { swept: true, due: 10, grown: 17, missing: 0, ahead: 73 },
    { swept: true, due: 23, grown: 17, missing: 6, ahead: 19 },
    { swept: false, due: 15, grown: 11, missing: 4, ahead: 0 },
  ])
  assert.deepEqual(b.work.draw.walls, { count: [1, 2, 1], pending: [{ type: 64, distance: 399 }] })
  assert.deepEqual(b.work.draw.daylight, [
    { stage: 'paint', ...field, bytes: 0, offset: 89 },
    { stage: 'publish', ...field, bytes: 2359296, offset: 89 },
  ])
  assert.deepEqual(b.work.draw.candidates, [{ resident: 3000, eligible: 500 }, { resident: 3000, eligible: 501 }])
  assert.deepEqual(b.work.draw.placements, {
    fixed: { total: 52, retained: 8, outsideBlocks: 13, close: 2, regular: 9, simplified: 5 },
    tracked: { total: 12, outsideBlocks: 0, close: 0, regular: 6, simplified: 0 },
  })
  assert.deepEqual(b.work.draw.fittings, { blocks: 2, triangles: 120, selected: 72 })
  assert.equal(trace.tail.spans.submit.self, 1)
  const summary = workSummary([{ at: -1 }, a, b])
  assert.equal(summary.frames, 2)
  assert.equal(summary.meanFrameMs, 6)
  assert.deepEqual(summary.draw.find(r => r.name === 'scene'),
    { name: 'scene', frames: 2, calls: 2, meanMs: 6, meanSelfMs: 3, p95SelfMs: 4 })
  assert.deepEqual(summary.draw.find(r => r.name === 'nested'),
    { name: 'nested', frames: 1, calls: 2, meanMs: 3, meanSelfMs: 3, p95SelfMs: 6 })
  assert.equal(summary.incoming[0].meanMs, 1.5)
  assert.ok(workSummary([a, { at: 1 }]).unavailable)
  assert.ok(workSummary([{ at: 0, work: { draw: { spans: {} } } }]).unavailable)
})

test('stone work separates queue, delivery and map ownership through a survey handoff', () => {
  let now = 1
  const host = {}, trace = {}, frame = {}
  const timer = installWork(() => now++, host)({}, trace)
  const work = host.__flightWork
  const q = { kind:'gravel', to:2, world:{place:[3,4]}, x:-16, z:32 }
  work.stone('ask', q)
  work.stone('send', q)
  work.stone('send', { kind:'tile' })
  timer.begin()
  timer.end({})
  work.stone('reply', q, null)
  work.stone('reply', {kind:'rubble', tile:{level:1,x:2,z:3}}, 7)
  timer.begin()
  const map = { x:-48, y:96, z:576, w:1 }
  work.gravel({uniqueId:7, isEnabled:()=>true}, {x:100,z:50}, 40, map)
  map.x = 0
  timer.end(frame)
  assert.deepEqual(trace.startup.stones.map(({stage,at})=>[stage,at]), [['ask',1],['send',2]])
  assert.deepEqual(frame.work.incoming.stones.map(({to,x,z,level,owner})=>[to,x,z,level,owner]),
    [[2,-16,32,undefined,null],[0,2,3,1,7]])
  assert.deepEqual(frame.work.draw.gravel, [
    {owner:7, active:true, x:100, z:50, height:40, map:[-48,96,576], offset:148},
  ])
})

test('only measured operations are wrapped and missing, duplicate or async scopes fail loudly', () => {
  const scopes = workScopes()
  const transform = source => scopes.transform(source, '/src/sandbox/land/morph.ts')
  assert.equal(scopes.transform('', '/other/land/morph.ts'), undefined)
  const valid = 'function advance(){return 9} function choose(){return 6}'
  assert.throws(() => transform('function advance(){return 9}'), /Missing CPU scope/)
  assert.throws(() => transform(valid + ' function choose(){return 1}'), /Ambiguous CPU scope/)
  assert.throws(() => transform('async ' + valid), /must be synchronous/)
  const called = []
  const host = { __flightWork: { enter() { return 1 }, leave(name) { called.push(name) } } }
  const answer = new Function('globalThis', transform(valid) + ';return advance()+choose()')
  assert.equal(answer(host), 15)
  assert.deepEqual(called, ['morph', 'morph.choose'])
})

test('the flight fixture can mark the selected engine and game sources', () => {
  const scopes = workScopes(), require = createRequire(import.meta.url)
  for (const key in operations) {
    const file = key.endsWith('.js') ? require.resolve('@babylonjs/core/' + key)
      : require.resolve('../src/sandbox/' + key + '.ts')
    const marked = scopes.transform(readFileSync(file, 'utf8'), file)
    assert.match(marked, /__flightWork\.leave/)
    const ast = ts.createSourceFile(file, marked, ts.ScriptTarget.Latest)
    assert.deepEqual(ast.parseDiagnostics.map(e => e.messageText), [], key)
  }
  let manifest
  scopes.generateBundle.call({ emitFile(asset) { manifest = asset } })
  assert.equal(manifest.fileName, 'frame-work.json')
  assert.equal(JSON.parse(manifest.source)['scene.pure.js'].render, 'scene')
})
