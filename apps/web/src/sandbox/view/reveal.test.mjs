// node --test apps/web/src/sandbox/view/reveal.test.mjs
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { resumeOnReply, wait } from './slices.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !name.endsWith('.ts')) name += '.ts'
    }
    return next(name, context)
  },
})
const { drawable, reveal } = await import('./reveal.ts')
hooks.deregister()

function signal() {
  const listeners = new Set()
  return {
    add(fn) {
      listeners.add(fn)
      return fn
    },
    remove(fn) {
      listeners.delete(fn)
    },
    fire() {
      for (const fn of [...listeners]) fn()
    },
    count: () => listeners.size,
  }
}

function view(t) {
  let now = 0,
    id = 0
  t.mock.method(performance, 'now', () => now)
  const spend = (ms) => {
    now += ms
  }
  const canvas = { dataset: { state: 'ready' }, parentElement: {}, width: 2048, height: 1024 }
  const rendered = signal(),
    disposed = signal(),
    lost = signal()
  const engine = { getRenderingCanvas: () => canvas, onContextLostObservable: lost }
  const meshes = []
  const scene = {
    get meshes() {
      return meshes
    },
    getEngine: () => engine,
    getUniqueId: () => ++id,
    getWaitingItemsCount: () => 0,
    onAfterRenderObservable: rendered,
    onDisposeObservable: disposed,
    isReady() {
      assert.fail('a later upload can hold up the entire scene')
    },
  }
  function mesh(ready = true, cost = 0) {
    const m = {
      uniqueId: scene.getUniqueId(),
      material: { getEffect: () => null },
      subMeshes: [{}],
      isVisible: false,
      isEnabled: () => false,
      isDisposed: () => false,
      ready,
      asks: 0,
      isReady(whole) {
        assert.equal(whole, true)
        this.asks++
        spend(cost)
        return this.ready
      },
    }
    meshes.push(m)
    return m
  }
  const state = { standing: true, veiled: false }
  const run = (parts, fail = assert.fail) =>
    reveal(
      scene,
      () => state.standing,
      () => state.veiled,
      parts,
      fail,
    )
  function frame(delay = 16) {
    spend(delay)
    const start = now
    rendered.fire()
    return now - start
  }
  const idle = () => assert.deepEqual([rendered.count(), disposed.count(), lost.count()], [0, 0, 0])
  return {
    scene,
    canvas,
    spend,
    state,
    mesh,
    run,
    frame,
    idle,
    dispose: disposed.fire,
    lose: lost.fire,
  }
}

test('the first picture asks all visible shaders together and ignores hidden staging', (t) => {
  const { scene, mesh } = view(t)
  const a = mesh(false),
    b = mesh(),
    hidden = mesh(false)
  for (const m of [a, b]) {
    m.isEnabled = () => true
    m.isVisible = true
  }
  assert.equal(drawable(scene), false)
  assert.deepEqual([a.asks, b.asks, hidden.asks], [1, 1, 0])
  a.ready = true
  assert.equal(drawable(scene), true)
  scene.getWaitingItemsCount = () => 1
  assert.equal(drawable(scene), false)
})

test('a speculative and a finished sweep both request the future street and district instance layouts', t => {
  const { mesh, run, frame, idle } = view(t)
  const copies = [], calls = []
  let shown = false
  run([{
    *work() {
      for (const kind of ['street', 'district']) {
        const panel = mesh()
        copies.push(panel)
        panel.forcedInstanceCount = 0
        panel.doNotSyncBoundingInfo = false
        Object.defineProperty(panel, 'hasThinInstances', { get: () => !!panel.forcedInstanceCount })
        if (kind === 'street') panel.metadata = { streetInstances: true }
        else panel._thinInstanceDataStorage = { matrixBuffer: {} }
        panel.isReady = (whole, instances) => {
          assert(whole && instances && panel.hasThinInstances)
          calls.push(kind)
          return true
        }
      }
      yield wait
    },
    show() { shown = true },
  }])
  frame()
  frame()
  assert.deepEqual(calls, ['street', 'district'])
  assert(!shown)
  frame()
  assert.deepEqual(calls, ['street', 'district', 'street', 'district'])
  assert(shown)
  for (const panel of copies) assert(!panel.hasThinInstances && !panel.doNotSyncBoundingInfo)
  idle()
})

test('warm during worker waits, then require the finished snapshot even after a long pause', (t) => {
  const { mesh, run, frame, idle, scene } = view(t)
  const unrelated = mesh(false)
  let early,
    late,
    attempts = 0,
    shown = 0
  run([
    {
      *work() {
        early = mesh()
        while (++attempts < 3) yield wait
        late = mesh(false)
      },
      show() {
        shown++
      },
    },
  ])
  frame()
  assert.equal(attempts, 1)
  frame()
  assert.equal(attempts, 2)
  assert.ok(early.asks > 0)
  frame()
  Object.freeze(scene.meshes)
  frame(50000)
  assert.ok(late.asks > 0)
  assert.equal(shown, 0)
  assert.equal(unrelated.asks, 0)
  late.ready = true
  frame()
  assert.equal(shown, 1)
  idle()
})

test('stand-ins remain live through a trial, and later work cannot block or outrun its predecessor', (t) => {
  const { run, frame, mesh, idle } = view(t)
  const log = []
  let district, traffic, port
  run([
    {
      *work() {
        district = mesh(false)
      },
    },
    {
      *work() {
        port = mesh()
      },
      *trial() {
        log.push('trial')
        yield
        log.push('restored')
      },
      show() {
        log.push('port')
      },
    },
    {
      *work() {
        traffic = mesh(false)
        log.push('building traffic')
      },
      show() {
        log.push('traffic')
      },
    },
    {
      *work() {
        log.push('whole')
      },
    },
  ])
  frame()
  frame()
  assert.ok(port.asks && traffic.asks)
  assert.deepEqual(log, ['building traffic'])
  district.ready = true
  frame()
  assert.deepEqual(log, ['building traffic', 'trial'])
  port.ready = false
  frame()
  assert.deepEqual(log, ['building traffic', 'trial', 'restored'])
  port.ready = true
  frame()
  assert.equal(log.at(-1), 'port')
  traffic.ready = true
  frame()
  assert.deepEqual(log.slice(-3), ['port', 'traffic', 'whole'])
  idle()
})

test('snapshot includes pre-existing replacement ground and skips disposed pieces', (t) => {
  const { run, frame, mesh, state, idle } = view(t)
  const old = mesh(false),
    fresh = mesh(false),
    gone = mesh(false)
  gone.isDisposed = () => true
  let shown = 0
  state.standing = false
  run([
    {
      *work() {},
      meshes: () => [fresh, gone],
      show() {
        shown++
      },
    },
  ])
  frame()
  frame()
  state.standing = true
  frame()
  assert.equal(shown, 0)
  fresh.ready = true
  frame()
  assert.equal(shown, 1)
  assert.deepEqual([old.asks, gone.asks], [0, 0])
  idle()
})

test('the replacement snapshot includes late tiles and never keeps a mutable scene list', (t) => {
  const { run, frame, mesh, state, idle } = view(t)
  const tiles = [mesh()]
  let shown = false
  state.standing = false
  run([
    {
      *work() {},
      meshes: () => tiles,
      show() {
        shown = true
      },
    },
  ])
  frame()
  const late = mesh(false)
  tiles.push(late)
  state.standing = true
  frame()
  assert.equal(shown, false)
  tiles.push(mesh(false))
  late.ready = true
  frame()
  assert.equal(shown, true)
  idle()
})

test('shader failure reaches the caller only after Babylon has exhausted its fallbacks', (t) => {
  const { run, frame, mesh, idle } = view(t)
  let terminal = false,
    error
  const piece = mesh(false)
  piece.name = 'roof'
  piece.subMeshes[0].effect = {
    allFallbacksProcessed: () => terminal,
    getCompilationError: () => 'bad shader',
  }
  run([{ *work() {}, meshes: () => [piece], show: assert.fail }], (e) => {
    error = e
  })
  frame()
  frame()
  assert.equal(error, undefined)
  terminal = true
  frame()
  assert.match(error.message, /roof: bad shader/)
  idle()
})

test('construction has a fixed budget even after a slow frame and yields promptly for the first picture', (t) => {
  const { run, frame, spend, canvas, state, idle } = view(t)
  const stop = run([
    {
      *work() {
        for (let i = 0; i < 200; i++) {
          spend(1)
          yield
        }
      },
    },
  ])
  assert.equal(frame(1500), 8)
  canvas.dataset.state = 'loading'
  assert.equal(frame(), 2)
  state.veiled = true
  assert.equal(frame(), 16)
  state.standing = false
  assert.equal(frame(), 16)
  stop()
  idle()
})

test('an expensive subtree snapshot or final shader defers the next indivisible piece', (t) => {
  const { run, frame, spend, mesh, idle } = view(t)
  const part = mesh(true, 9)
  run([
    {
      *work() {},
      meshes() {
        spend(7)
        return [part]
      },
      show() {
        spend(3)
      },
    },
  ])
  frame()
  assert.equal(frame(), 7)
  assert.equal(frame(), 9)
  assert.equal(frame(), 3)
  idle()
})

test('a prerequisite blocks later work, and the first picture precedes the live trial', (t) => {
  const { run, frame, canvas, idle } = view(t)
  const log = []
  let open = false
  canvas.dataset.state = 'loading'
  run([
    {
      when: () => open,
      *work() {
        log.push('port')
      },
      *trial() {
        log.push('trial')
        yield
      },
      show() {
        log.push('replace')
      },
    },
    {
      *work() {
        log.push('traffic')
      },
      show() {
        log.push('done')
      },
    },
  ])
  frame()
  assert.deepEqual(log, [])
  open = true
  frame()
  frame()
  assert.deepEqual(log, ['port', 'traffic'])
  canvas.dataset.state = 'ready'
  frame()
  assert.equal(log.at(-1), 'trial')
  frame()
  frame()
  assert.deepEqual(log.slice(-2), ['replace', 'done'])
  idle()
})

test('readiness and later building share one budget, and every shader gets a chance', (t) => {
  const { run, frame, spend, mesh } = view(t)
  const shaders = []
  let building = 0
  const stop = run([
    {
      *work() {
        for (let i = 0; i < 24; i++) shaders.push(mesh(false, 1))
      },
      show: assert.fail,
    },
    {
      *work() {
        for (let i = 0; i < 200; i++) {
          building++
          spend(1)
          yield
        }
      },
      show: assert.fail,
    },
  ])
  frame()
  const before = building
  for (let i = 0; i < 6; i++) assert.equal(frame(700), 8)
  assert.ok(building > before)
  assert.ok(shaders.every((m) => m.asks === 1))
  stop()
})

test('a material warms once per instancing variant, but an unready sibling blocks the handoff', (t) => {
  const { run, frame, mesh, idle } = view(t)
  const material = { uniqueId: 3, getEffect: () => null }
  const pieces = []
  let shown = false
  run([
    {
      *work() {
        for (let i = 0; i < 40; i++) {
          const part = mesh(i !== 37)
          part.material = material
          part.hasThinInstances = !!(i % 2)
          pieces.push(part)
        }
        yield wait
      },
      show() {
        shown = true
      },
    },
  ])
  frame()
  frame()
  assert.deepEqual(pieces.map((m) => m.asks), [1, 1, ...Array(38).fill(0)])
  frame()
  assert.ok(pieces.every((m) => m.asks > 0))
  assert.equal(shown, false)
  pieces[37].ready = true
  frame()
  assert.equal(shown, true)
  idle()
})

test('validation can use the remaining turn while a completion marker is blocked', (t) => {
  const { run, frame, mesh, idle } = view(t)
  const parts = Array.from({ length: 40 }, () => mesh(true, 0.5))
  const log = []
  run([
    { *work() {}, meshes: () => parts, show: () => log.push('shown') },
    { *work() { log.push('complete') } },
  ])
  assert.equal(frame(), 0)
  assert.equal(frame(), 4)
  assert.equal(frame(3000), 8)
  assert.equal(frame(), 8)
  assert.deepEqual(log, [])
  assert.equal(frame(), 0)
  assert.deepEqual(log, ['shown', 'complete'])
  assert.ok(parts.every((m) => m.asks === 1))
  idle()
})

test('a large settlement gets two complete readiness checks within the visible budget', (t) => {
  const { run, frame, mesh, spend, idle } = view(t)
  const materials = Array.from({ length: 6 }, (_, uniqueId) => ({ uniqueId, getEffect: () => null }))
  const buildings = []
  let turns = 0, shown = false
  run([
    {
      *work() {
        for (let i = 0; i < 2500; i++) {
          spend(0.02)
          const building = mesh(true, 0.024)
          building.material = materials[i % materials.length]
          buildings.push(building)
          yield
        }
      },
      *trial() {
        for (let i = 0; i < 5; i++) yield
      },
      show() {
        shown = true
      },
    },
  ])
  // The previous sweep of every speculative mesh took 46 turns. Allow
  // one final indivisible readiness probe on top of the 8 ms budget.
  while (!shown && ++turns <= 30) assert.ok(frame(100) <= 8.025)
  assert.ok(shown)
  assert.equal(buildings.length, 2500)
  assert.ok(buildings.every((m) => m.asks >= 2))
  idle()
})

for (const cause of ['stop', 'dispose', 'failure']) {
  test(cause + ' restores a live trial, closes outstanding work and prevents stale reveals', (t) => {
    const { run, frame, dispose, idle } = view(t)
    const log = []
    let fail = false
    const stop = run(
      [
        {
          *work() {},
          *trial() {
            try {
              log.push('trial')
              yield
              yield
            } finally {
              log.push('restored')
            }
          },
          show: assert.fail,
        },
        {
          *work() {
            try {
              while (!fail) yield wait
              throw Error('failed')
            } finally {
              log.push('closed')
            }
          },
          show: assert.fail,
        },
      ],
      (e) => log.push(e.message),
    )
    frame()
    frame()
    assert.deepEqual(log, ['trial'])
    if (cause === 'dispose') dispose()
    if (cause === 'failure') {
      fail = true
      frame()
    }
    stop()
    dispose()
    frame()
    assert.deepEqual(
      log.slice(1).sort(),
      cause === 'failure' ? ['closed', 'failed', 'restored'] : ['closed', 'restored'],
    )
    idle()
  })
}

test('context loss and a retreat from the ground both unwind a rehearsal and require new readiness', (t) => {
  const { run, frame, lose, state, mesh, idle } = view(t)
  let trials = 0,
    backed = 0,
    shown = 0
  const m = mesh()
  run([
    {
      *work() {},
      meshes: () => [m],
      *trial() {
        try {
          trials++
          yield
        } finally {
          backed++
        }
      },
      show() {
        shown++
      },
    },
  ])
  frame()
  frame()
  lose()
  assert.equal(backed, 1)
  m.ready = false
  frame()
  assert.equal(trials, 1)
  m.ready = true
  frame()
  state.standing = false
  frame()
  assert.equal(backed, 2)
  assert.equal(shown, 0)
  state.standing = true
  frame()
  frame()
  assert.deepEqual([trials, backed, shown], [3, 3, 1])
  idle()
})

test('a real Babylon scene can be disposed and rebuilt on the same engine', () => {
  const engine = new NullEngine()
  const log = []
  try {
    const old = new Scene(engine)
    reveal(
      old,
      () => true,
      () => false,
      [
        {
          *work() {
            try {
              yield wait
            } finally {
              log.push('disposed')
            }
          },
          show: assert.fail,
        },
      ],
      assert.fail,
    )
    old.onAfterRenderObservable.notifyObservers(old)
    old.dispose()
    const fresh = new Scene(engine)
    reveal(
      fresh,
      () => true,
      () => false,
      [
        {
          *work() {},
          show() {
            log.push('fresh')
          },
        },
      ],
      assert.fail,
    )
    for (let i = 0; i < 3; i++) fresh.onAfterRenderObservable.notifyObservers(fresh)
    fresh.dispose()
    assert.deepEqual(log, ['disposed', 'fresh'])
  } finally {
    engine.dispose()
  }
})

function slack(t) {
  const saved = ['requestIdleCallback', 'cancelIdleCallback'].map((key) =>
    [key, Object.getOwnPropertyDescriptor(globalThis, key)])
  t.after(() => {
    for (const [key, descriptor] of saved)
      if (descriptor) Object.defineProperty(globalThis, key, descriptor)
      else delete globalThis[key]
  })
  const queue = new Map()
  let id = 0
  globalThis.requestIdleCallback = (f) => {
    queue.set(++id, f)
    return id
  }
  globalThis.cancelIdleCallback = (key) => queue.delete(key)
  return {
    size: () => queue.size,
    run(ms = 20) {
      assert.equal(queue.size, 1)
      const [key, f] = queue.entries().next().value
      queue.delete(key)
      f({ didTimeout: false, timeRemaining: () => ms })
    },
  }
}

test('idle construction borrows two bounded slices and only the next frame can present', (t) => {
  const v = view(t), spare = slack(t)
  let pieces = 0, shown = false, final = false
  v.run([{
    idle: true,
    *work() {
      for (let n = 0; n < 4; n++) {
        pieces++
        v.spend(4)
        yield
      }
    },
    show() { shown = true },
  }, { *work() { final = true } }])
  assert.equal(v.frame(), 8)
  assert.equal(pieces, 2)
  spare.run()
  assert.equal(pieces, 3)
  spare.run()
  assert.equal(pieces, 4)
  assert.equal(spare.size(), 0)
  assert.equal(shown || final, false)
  v.frame()
  assert.equal(final, false)
  v.frame()
  assert.ok(shown && final)
  v.idle()
})

test('a worker wait never polls in spare time or starts the next stage', (t) => {
  const v = view(t), spare = slack(t)
  const steps = []
  v.run([{
    idle: true,
    *work() {
      v.spend(8)
      yield
      steps.push('waiting')
      yield wait
      steps.push('ready')
    },
    show() { steps.push('visible') },
  }, { idle: true, *work() { steps.push('next') } }])
  v.frame()
  spare.run()
  assert.deepEqual(steps, ['waiting'])
  assert.equal(spare.size(), 0)
  v.frame()
  v.frame()
  assert.deepEqual(steps, ['waiting', 'ready', 'visible', 'next'])
  v.idle()
})

test('idle work respects short deadlines and is cancelled on context loss or disposal', (t) => {
  const v = view(t), spare = slack(t)
  let n = 0, finished = false
  v.run([{ idle: true, *work() {
    try {
      for (;;) { n++; v.spend(8); yield }
    } finally { finished = true }
  } }])
  v.frame()
  spare.run(2)
  assert.equal(n, 1)
  v.frame(8)
  assert.equal(spare.size(), 1)
  v.lose()
  assert.equal(spare.size(), 0)
  v.frame(8)
  assert.equal(spare.size(), 1)
  v.dispose()
  assert.equal(spare.size(), 0)
  assert.equal(finished, true)
  v.idle()
})

test('a real worker reply can use the gap on a slow display without polling or presenting', (t) => {
  const v = view(t)
  const queue = new Map()
  let id = 0, wake, done = false, shown = false, pieces = 0
  t.mock.method(globalThis, 'setTimeout', (f) => { queue.set(++id, f); return id })
  t.mock.method(globalThis, 'clearTimeout', (k) => queue.delete(k))
  v.run([{
    idle: true,
    *work() {
      yield wait
      wake = resumeOnReply()
      yield wait
      assert(done)
      for (;;) { pieces++; v.spend(4); yield }
    },
    show() { shown = true },
  }])
  v.frame()
  v.frame(42)
  assert.equal(queue.size, 0)
  assert.equal(resumeOnReply(), undefined)
  done = true
  wake()
  wake()
  assert.equal(queue.size, 1)
  // Give the browser one turn and then interrupt the next task.
  const [ticket, task] = queue.entries().next().value
  queue.delete(ticket)
  task()
  assert.equal(pieces, 1)
  assert.equal(queue.size, 1)
  v.lose()
  assert.equal(queue.size, 0)
  v.frame(33)
  assert.equal(pieces, 3)
  assert.equal(queue.size, 1)
  v.dispose()
  wake()
  assert.equal(queue.size, 0)
  assert.equal(shown, false)
  v.idle()
})


test('initial preparation runs to completion behind the panel, without a live trial', (t) => {
  const { canvas, run, frame, idle, mesh, spend } = view(t)
  canvas.dataset.state = 'loading'
  canvas.dataset.launch = 'preparing'
  const order = []
  const target = mesh(false)
  run([{
    *work() { for (let i = 0; i < 20; i++) { spend(1); yield }; order.push('built') },
    meshes: () => [target],
    *trial() { assert.fail('the flight is still hidden') },
    show() { order.push('shown') },
  }, { *work() { order.push('done') } }])
  frame()
  frame()
  assert.deepEqual(order, ['built'])
  target.ready = true
  for (let i = 0; i < 4; i++) frame()
  assert.deepEqual(order, ['built', 'shown', 'done'])
  idle()
})
