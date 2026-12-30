import test from 'node:test'
import assert from 'node:assert/strict'
import { launchFence } from './launch.ts'

function fixture(paint) {
  const queue = []
  const end = []
  const gate = launchFence({
    onSubmittedWorkDone() {
      const ticket = Promise.withResolvers()
      queue.push(ticket)
      return ticket.promise
    },
  }, done => end.push(done), paint)
  return { gate, queue, submit: () => end.shift()() }
}

test('one hidden picture at a time, and only a completed picture can release flight', async () => {
  const { gate, queue, submit } = fixture()
  assert.equal(gate.submitted(false), false)
  assert.equal(gate.pending(), true)
  assert.equal(gate.submitted(true), false)
  assert.equal(queue.length, 0, 'submission runs after rendering returns')
  submit()
  assert.equal(queue.length, 1)
  queue.shift().resolve()
  await Promise.resolve()
  assert.equal(gate.pending(), false)
  assert.equal(gate.submitted(true), false)
  submit()
  queue.shift().resolve()
  await Promise.resolve()
  assert.equal(gate.submitted(true), true)
  assert.equal(queue.length, 0)
})

test('teleports cancel both unsubmitted and in-flight work without releasing a new launch', async () => {
  const { gate, queue, submit } = fixture()
  gate.submitted(true)
  gate.reset()
  submit()
  assert.equal(queue.length, 0)
  gate.submitted(true)
  submit()
  gate.reset()
  gate.submitted(true)
  submit()
  queue.shift().resolve()
  await Promise.resolve()
  assert.equal(gate.pending(), true)
  queue.shift().reject(Error('lost'))
  await Promise.resolve()
  assert.equal(gate.pending(), false)
  assert.equal(gate.submitted(true), false)
})
test('only the next isolated material job consumes its queue feedback, with no double submit', async () => {
  const samples = []
  const { gate, queue, submit } = fixture(ms => {
    samples.push(ms)
    return samples.length < 3
  })
  const draw = () => gate.camera(0, false, true, false, false)
  assert.equal(draw(), false)
  assert.equal(draw(), false)
  assert.deepEqual(samples, [undefined])
  submit()
  queue.shift().resolve()
  await Promise.resolve()
  assert.equal(draw(), false)
  assert.ok(samples[1] >= 0)
  submit()
  queue.shift().resolve()
  await Promise.resolve()
  assert.equal(draw(), true)
  assert.ok(samples[2] >= 0)
  assert.equal(gate.submitted(true), false)
  submit()
  queue.shift().resolve()
  await Promise.resolve()
  assert.equal(draw(), true)
  assert.equal(samples[3], undefined)
  assert.equal(gate.submitted(true), true)
})

test('discarding an in-flight generator cannot throttle or release the new view', async () => {
  const samples = []
  const { gate, queue, submit } = fixture(ms => { samples.push(ms); return true })
  assert.equal(gate.camera(0, false, false, false, false), false)
  submit()
  gate.reset()
  queue.shift().resolve()
  await Promise.resolve()
  assert.equal(gate.pending(), false)
  assert.equal(gate.camera(1, false, false, false, true), false)
  assert.deepEqual(samples, [undefined, undefined])
})
