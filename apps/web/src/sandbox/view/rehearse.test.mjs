import assert from 'node:assert/strict'
import test from 'node:test'
import { readyForDraw } from './rehearse.ts'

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
  const check = mesh.isReady
  assert(readyForDraw(mesh))
  mesh.metadata = { city: true }
  assert(readyForDraw(mesh))
  mesh.metadata.streetInstances = true
  assert(readyForDraw(mesh))
  assert.equal(mesh.isReady, check)
  assert(mesh.isReady())
  assert.equal(mesh.forcedInstanceCount, 0)
  assert.equal(mesh.doNotSyncBoundingInfo, false)
  mesh.count = 12
  assert(readyForDraw(mesh))
  mesh.count = 0
  mesh.fail = true
  assert.throws(() => readyForDraw(mesh), /compile/)
  assert.equal(mesh.forcedInstanceCount, 0)
  assert.equal(mesh.doNotSyncBoundingInfo, false)
  assert.deepEqual(calls, [
    [true, undefined, false], [true, undefined, false], [true, true, true],
    [undefined, undefined, false], [true, undefined, true], [true, true, true],
  ])
})
