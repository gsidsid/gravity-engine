import assert from 'node:assert/strict'
import test from 'node:test'
import { Observable } from '@babylonjs/core/Misc/observable.js'
import { takeTurns } from './compile.ts'

const long = 'x'.repeat(50000)
function stand(drawing = () => true, cores = 4) {
  const begun = [],
    state = new Map()
  const engine = {
    _gl: { getProgramParameter: (p) => state.get(p) ?? null },
    getCaps: () => ({ parallelShaderCompile: { COMPLETION_STATUS_KHR: 1 } }),
    onBeginFrameObservable: new Observable(),
    onContextLostObservable: new Observable(),
    _preparePipelineContextAsync(p) {
      if (p.broken) throw Error('no shader')
      begun.push(p.name)
      p.program = { of: p.name }
      p.onCompiled = () => {}
      state.set(p.program, false)
    },
  }
  takeTurns(engine, drawing, cores)
  const ask = (name, source = long, more = {}) => {
    const p = { name, isParallelCompiled: true, _isDisposed: false, ...more }
    engine._preparePipelineContextAsync(p, '', source)
    return p
  }
  return { begun, ask, frame: () => engine.onBeginFrameObservable.notifyObservers(engine), state }
}

test('large shaders wait for each other while the scene is drawn, small ones do not', () => {
  const { begun, ask, frame, state } = stand()
  const a = ask('a')
  ask('b')
  ask('small', 'x')
  frame()
  assert.deepEqual(begun, ['a', 'small'])
  state.set(a.program, true)
  frame()
  assert.deepEqual(begun, ['a', 'small', 'b'])
})

test('a shader that is thrown away gives its turn to the next', () => {
  const { begun, ask, frame, state } = stand()
  const a = ask('a'),
    b = ask('b')
  ask('c')
  a._isDisposed = true
  state.delete(a.program)
  b._isDisposed = true
  frame()
  assert.deepEqual(begun, ['a', 'c'])
})

test('one that fails does not hold back the rest', (t) => {
  t.mock.method(console, 'error', () => {})
  const { begun, ask, frame, state } = stand()
  const a = ask('a')
  ask('b', long, { broken: true })
  ask('c')
  state.set(a.program, true)
  frame()
  assert.deepEqual(begun, ['a', 'c'])
})

test('nothing waits behind the loading screen', () => {
  const { begun, ask } = stand(() => false)
  ask('a')
  ask('b')
  assert.deepEqual(begun, ['a', 'b'])
})
