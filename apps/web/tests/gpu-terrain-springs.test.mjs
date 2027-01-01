// node tests/gpu-terrain-springs.test.mjs --gpu
import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu')) test('moving height atlas uploads endpoints once, handles reversals and keeps the last owner', async () => {
  const report = await withGPU(async () => {
    const { engine, scene, FreeCamera, Vector3, read } = window.fixture
    const { footings } = await import('/src/sandbox/land/footings.ts')
    const { spring } = await import('/src/sandbox/land/morph.ts')
    const { quads, top } = await import('/src/sandbox/land/tile.ts')
    const side = quads + 1, length = side ** 2
    scene.activeCamera = new FreeCamera('observer', new Vector3(0,400,0), scene)
    const page = footings(scene, false, undefined, true)
    const field = (mean, scale) => Float32Array.from({ length }, (_,i) => mean + scale * Math.sin(i*.01))
    const tile = (x,y) => ({
      level: top, x, z: 0, base: field(y, 80),
      get heights() { return this.spring?.read() ?? this.base },
    })
    const a = tile(-1,160), b = tile(0,250)
    page.show([a,b])
    a.spring = spring(a.base, field(810,90), undefined, new Float32Array(length))
    b.spring = spring(b.base, field(422,121), field(-230,6), new Float32Array(length))
    const calls = []
    const launch = GPUComputePassEncoder.prototype.dispatchWorkgroups
    GPUComputePassEncoder.prototype.dispatchWorkgroups = function(...args) {
      if (this.label === 'Ground • changing heights') calls.push(args[1])
      return launch.apply(this,args)
    }
    const write = GPUQueue.prototype.writeBuffer
    let endpoints = 0
    const writes = []
    GPUQueue.prototype.writeBuffer = function(buffer, ...args) {
      if (buffer.label.includes('Ground • changing heights')) {
        const [, data, start = 0, size] = args, unit = data.BYTES_PER_ELEMENT ?? 1
        const bytes = size === undefined ? data.byteLength - start * unit : size * unit
        writes.push(bytes)
        if (bytes === length * 4) endpoints++
      }
      return write.call(this, buffer, ...args)
    }
    const draw = () => {
      page.finishHeights()
      engine.beginFrame()
      scene.render()
      engine.endFrame()
    }
    let peak = 0, samples = 0
    async function check(t, exact = false) {
      const [x,y] = t.source
      const data = await read(page.texture, { x, y, width: side, height: side })
      const target = t.heights
      for (let i = 0; i < length; i++) {
        if (!Number.isFinite(data[i]) || exact && target[i] !== data[i]) throw Error('invalid height at ' + i)
        peak = Math.max(peak,Math.abs(target[i] - data[i]))
        samples++
      }
    }
    try {
      for (let i = 0; i < 80 && !calls.length; i++) {
        for (const t of [a,b]) {
          t.spring.step(.75,.012)
          page.refresh(t,undefined,true)
        }
        draw()
        await new Promise(done => setTimeout(done,10))
      }
      await check(a)
      await check(b)
      const first = endpoints
      for (const t of [a,b]) {
        t.spring.step(.2981,.0067)
        page.refresh(t,undefined,true)
      }
      draw()
      await check(a)
      await check(b)
      const repeated = endpoints
      // The terrain's restoration observer re-registers every live grid.
      // This turn uses the CPU values until the new pipeline is available.
      page.refresh(a,undefined,true)
      engine.onContextRestoredObservable.notifyObservers(engine)
      page.release(a)
      page.release(b)
      a.spring.step(.27,.006)
      b.spring.step(.26,.007)
      page.show([a,b])
      draw()
      await check(a,true)
      await check(b,true)
      for (const t of [a,b]) {
        t.spring.step(.228,.005)
        page.refresh(t,undefined,true)
      }
      draw()
      await check(a)
      await check(b)
      const restored = endpoints
      // An older reservation must never overwrite an immediate direct
      // update or a different tile that has inherited its atlas slot.
      page.refresh(a,undefined,true)
      page.refresh(b,undefined,true)
      const slot = b.source
      page.release(b)
      const c = tile(0,-100)
      page.show([a,c])
      if (String(c.source) !== String(slot)) throw Error('test did not reuse the released slot')
      a.spring = spring(a.heights, field(-125,75), field(170,12), new Float32Array(length))
      a.spring.step(.52,.01)
      page.refresh(a,undefined,true)
      draw()
      await check(a)
      await check(c,true)
      a.spring.step(.28,.017)
      page.refresh(a,undefined,true)
      a.spring = undefined
      page.refresh(a,undefined,true)
      draw()
      await check(a,true)
      await check(c,true)
      return { first,repeated,restored,endpoints,calls,peak,samples,length,writes }
    } finally {
      GPUComputePassEncoder.prototype.dispatchWorkgroups = launch
      GPUQueue.prototype.writeBuffer = write
      page.texture.dispose()
    }
  })
  console.log(report)
  assert.deepEqual(report.calls,[2,2,2,1])
  assert.equal(report.first,5)
  assert.equal(report.repeated,report.first)
  assert.equal(report.restored,10)
  assert.equal(report.endpoints,13)
  assert.deepEqual(report.writes.filter(n => n !== report.length * 4), [32,32,32,16])
  assert.equal(report.samples,12 * report.length)
  assert.ok(report.peak < .00025)
})
