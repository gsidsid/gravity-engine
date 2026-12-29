import test from 'node:test'
import assert from 'node:assert/strict'
import { launchFence } from './launch.ts'

function fixture() {
  const queue = []
  const end = []
  const gate = launchFence({
    onSubmittedWorkDone() {
      const ticket = Promise.withResolvers()
      queue.push(ticket)
      return ticket.promise
    },
  }, done => end.push(done))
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
