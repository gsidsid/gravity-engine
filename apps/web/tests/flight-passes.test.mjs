import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { flightSource } from '../scripts/raysynapse.ts'
import { markNativeSections, markSections, passTimer, passSummary, sections } from '../scripts/flight-passes.mjs'

test('the build-only pass markers match this pipeline', () => {
  const code = readFileSync(new URL('../src/sandbox/light/pipeline.ts', import.meta.url), 'utf8')
  assert(!code.includes('__flightPass'))
  const output = markSections(code)
  const sdk = createRequire(import.meta.url).resolve('raysynapse/dist/raysynapse.js')
  const port = flightSource('raysynapse.js', readFileSync(sdk, 'utf8'))
  const native = markNativeSections(port)
  assert.equal(output.match(/__flightPass/g)?.length, 8)
  assert.equal(native.match(/__flightPass/g)?.length, 2)
  assert.ok(output.indexOf('__flightPass?.("paths")') < output.indexOf('this.paths.run('))
  assert.ok(output.indexOf('__flightPass?.("shade")') > output.indexOf('}, this.extra)'))
  assert.ok(output.indexOf('__flightPass?.("resolve")') < output.indexOf('this.ray.publish('))
  assert.match(native, /"Bloom pyramid"\)globalThis\.__flightPass\?\.\("glare",b\);c=b\.beginComputePass/)
  assert.match(native, /"Output"\)globalThis\.__flightPass\?\.\("film",d\)/)
  assert.throws(() => markSections(code.replace('order.begin()', '')), /prepare/)
})

test('one query at most per frame, partial results stay separate and late results keep their owner', () => {
  const host = {}, report = {}, queue = [], frames = []
  let active = false, closed = false
  const timer = passTimer({
    begin() { assert(!active); active = true },
    end(record) { assert(active); active = false; queue.push(record) },
    close() { closed = true },
  }, sections, host, report)
  host.__flightPass('opaque')
  timer.end({})
  for (const _ of sections) {
    timer.begin()
    const prior = queue.length
    for (const key of sections.slice(2)) {
      host.__flightPass(key)
      host.__flightPass(key)
    }
    const frame = {}
    timer.end(frame)
    frames.push(frame)
    assert.equal(queue.length, prior + 1)
    assert(!active)
  }
  assert.equal(new Set(frames.map(f => f.gpuPass.name)).size, sections.length)
  assert.equal(queue.length, sections.length)
  const missing = passSummary(frames)
  assert.equal(missing.opaque.measured, 0)
  assert.equal(missing.opaque.medianMs, undefined)
  queue.forEach((data, k) => { data.gpuMs = k + 1 })
  timer.close()
  assert(closed && !host.__flightPass)
  assert.equal(frames.filter(f => f.gpuMs).length, 1)
  const stats = passSummary(frames)
  for (const [i, frame] of frames.entries()) {
    assert.equal(stats[frame.gpuPass.name].medianMs, i + 1)
    assert.equal(stats[frame.gpuPass.name].scheduled, 1)
  }
  assert.equal(stats.whole.medianMs, 1)
})

test('a skipped stage does not inherit the next measurement', () => {
  const host = {}, frames = []
  assert.equal(passTimer(undefined, sections, host, {}), undefined)
  const timer = passTimer({
    begin() {},
    end(target) { target.gpuMs = 12 },
    close() {},
  }, sections, host, {})
  for (const _ of sections) {
    timer.begin()
    host.__flightPass('opaque')
    host.__flightPass('shade')
    const frame = {}
    timer.end(frame)
    frames.push(frame)
  }
  const stats = passSummary(frames)
  assert.equal(stats.paths.measured, 0)
  assert.equal(stats.shade.measured, 1)
  assert.equal(stats.opaque.measured, 1)
  assert.equal(stats.update.measured, 1)
  assert.equal(stats.whole.measured, 1)
})
