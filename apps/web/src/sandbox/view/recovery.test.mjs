import assert from 'node:assert/strict'
import test from 'node:test'
import { watchGraphics } from './recovery.ts'
import { launchFence } from './launch.ts'

const canvas = () => Object.assign(new EventTarget(), {dataset:{state:'ready',cockpit:'ready',shadows:'ready'}})
function fixture(t) {
  t.mock.timers.enable({apis:['setTimeout']})
  const run = {interruptions:0, starts:0, replacements:0, screen:canvas()}
  run.dispose = watchGraphics(run.screen, () => run.interruptions++, () => {
    assert.equal(run.screen.dataset.state, 'loading')
    assert.equal(run.screen.dataset.shadows, undefined)
    assert.equal(run.screen.dataset.cockpit, undefined)
    if (run.blocked) throw Error('context creation refused')
    run.starts++
  }, () => {
    run.replacements++
    return run.screen = canvas()
  }, action => {run.action = action})
  run.lose = () => assert.equal(run.screen.dispatchEvent(new Event('webglcontextlost',{cancelable:true})), false)
  run.restore = (screen=run.screen) => screen.dispatchEvent(new Event('webglcontextrestored'))
  return run
}

test('a prompt restore rebuilds once on the existing canvas and cancels the timer', t => {
  const r = fixture(t)
  const original = r.screen
  r.lose()
  assert.equal(original.dataset.state, 'lost')
  t.mock.timers.tick(500)
  r.restore()
  r.restore()
  t.mock.timers.tick(30_000)
  assert.equal(r.action, undefined)
  assert.equal(r.screen, original)
  assert.equal(r.interruptions, 1)
  assert.equal(r.starts, 1)
})

test('a long stall can restore automatically and invalidate a pending retry', t => {
  const r = fixture(t)
  r.lose()
  t.mock.timers.tick(9_999)
  assert.equal(r.action, undefined)
  t.mock.timers.tick(1)
  const retry = r.action.retry
  assert.equal(r.starts, 0)
  r.restore()
  assert.equal(r.action, undefined)
  r.lose()
  retry()
  assert.equal(r.replacements, 0)
  assert.equal(r.starts, 1)
  r.dispose()
  t.mock.timers.tick(20_000)
  r.restore()
  assert.equal(r.action, undefined)
  assert.equal(r.starts, 1)
})

test('an abandoned canvas cannot take back the flight after a retry', t => {
  const r = fixture(t)
  const old = r.screen
  r.lose()
  t.mock.timers.tick(10_000)
  const retry = r.action.retry
  retry()
  retry()
  assert.equal(r.replacements, 1)
  assert.equal(r.starts, 1)
  assert.equal(r.action, undefined)
  r.lose()
  r.restore(old)
  assert.equal(r.starts, 1)
  r.restore()
  assert.equal(r.interruptions, 2)
  assert.equal(r.starts, 2)
})

test('a refused replacement and repeated loss loop both allow manual retry', t => {
  t.mock.method(console,'error',()=>{})
  const r = fixture(t)
  for(let i=0;i<4;i++){r.lose();r.restore()}
  assert.equal(r.starts, 3)
  r.blocked = true
  r.action.retry()
  assert.equal(r.starts, 3)
  assert.equal(r.screen.dataset.state, 'lost')
  r.blocked = false
  r.action.retry()
  r.lose()
  r.restore()
  assert.equal(r.replacements, 2)
  assert.equal(r.starts, 5)
  assert.equal(r.action, undefined)
})

test('losing a pending launch fence requires a fresh completed picture', t => {
  t.mock.timers.enable({apis:['setTimeout']})
  const screen = canvas(), deleted = []
  let gate, id = 0
  const create = () => gate = launchFence({
    TIMEOUT_EXPIRED:0, WAIT_FAILED:2, clientWaitSync:()=>1,
    fenceSync:()=>++id, flush(){}, deleteSync:t=>deleted.push(t),
  })
  watchGraphics(screen, ()=>gate.reset(), create, assert.fail, ()=>{})
  screen.dataset.state='loading'
  create()
  assert.equal(gate.submitted(true), false)
  screen.dispatchEvent(new Event('webglcontextlost',{cancelable:true}))
  screen.dispatchEvent(new Event('webglcontextrestored'))
  assert.deepEqual(deleted,[1])
  assert.equal(gate.submitted(true), false)
  assert.equal(gate.pending(), false)
  assert.equal(gate.submitted(true), true)
  assert.deepEqual(deleted,[1,2])
})
