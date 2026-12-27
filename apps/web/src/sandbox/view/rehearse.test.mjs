import assert from 'node:assert/strict'
import test from 'node:test'
import { askForCopies } from './rehearse.ts'

test('a hidden street requests its real shader before any address enters view', () => {
  const calls = []
  const mesh = {
    forcedInstanceCount: 0,
    doNotSyncBoundingInfo: false,
    get hasThinInstances() { return this.forcedInstanceCount !== 0 || !!this.count },
    isReady(whole, copies) {
      calls.push([whole, copies, this.hasThinInstances])
      if (this.fail) throw Error('compile')
      return true
    },
  }
  askForCopies(mesh)
  assert(mesh.isReady(true))
  mesh.metadata = { city: true }
  assert(mesh.isReady(true))
  mesh.metadata.streetInstances = true
  assert(mesh.isReady(true))
  assert.equal(mesh.forcedInstanceCount, 0)
  assert.equal(mesh.doNotSyncBoundingInfo, false)
  mesh.count = 12
  assert(mesh.isReady(true))
  mesh.count = 0
  mesh.fail = true
  assert.throws(() => mesh.isReady(true), /compile/)
  assert.equal(mesh.forcedInstanceCount, 0)
  assert.equal(mesh.doNotSyncBoundingInfo, false)
  assert.deepEqual(calls, [
    [true, undefined, false], [true, undefined, false], [true, true, true],
    [true, undefined, true], [true, true, true],
  ])
})
