import { afterDraws } from '../src/gpu/commands.ts'
import { lightView } from '../src/sandbox/light/dispatch.ts'
import { scene } from './gpu-light-paths-browser.mjs'
import { settlement } from './gpu-rays-browser.mjs'

// Every path receives the same frozen inputs, including its previous view.
// Defeat false equality from a skipped write by clearing all destinations
// to an impossible signal before each comparison, outside timing samples.
function poison(engine, images) {
  for (const target of [images.paths, images.wave[0], images.history]) {
    afterDraws(engine).beginRenderPass({ colorAttachments: target.textures.map(t => ({
      view: lightView(t), loadOp: 'clear', storeOp: 'store', clearValue: [-1, -2, -3, -4],
    })) }).end()
  }
}

function clock({ engine, device }, batch) {
  const query = device.features.has('timestamp-query') && device.createQuerySet({ type: 'timestamp', count: 2 })
  const result = query && device.createBuffer({ size: 16, usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC })
  const copy = query && device.createBuffer({ size: 16, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST })
  return {
    async sample(paths, { view, tiled }) {
      let passes = 0
      globalThis.__pathTimer = () => {
        const index = passes++
        if (!query || (index > 0 && index < batch - 1)) return
        return { querySet: query, beginningOfPassWriteIndex: index === 0 ? 0 : undefined,
          endOfPassWriteIndex: index === batch - 1 ? 1 : undefined }
      }
      const start = performance.now()
      try {
        for (let i = 0; i < batch; i++) paths.run(view, tiled)
      } finally {
        delete globalThis.__pathTimer
      }
      if (passes !== batch) throw Error('Missing Vite path probe')
      engine.flushFramebuffer()
      const encoded = performance.now()
      await device.queue.onSubmittedWorkDone()
      const sample = { completionMs: (performance.now() - start) / batch, encodeMs: (encoded - start) / batch }
      if (query) {
        const commands = device.createCommandEncoder()
        commands.resolveQuerySet(query, 0, 2, result, 0)
        commands.copyBufferToBuffer(result, 0, copy, 0, 16)
        device.queue.submit([commands.finish()])
        await copy.mapAsync(GPUMapMode.READ)
        const [a, b] = new BigUint64Array(copy.getMappedRange())
        copy.unmap()
        sample.gpuMs = a && b > a ? Number(b - a) / 1e6 / batch : null
      }
      return sample
    },
    dispose() { if (query) for (const r of [query, result, copy]) r.destroy() },
  }
}

export async function study(fixture, { width, height, pairs, batch, contrasts }) {
  const { engine, device } = fixture
  const ids = [...new Set(contrasts.flat())]
  const paths = {}
  for (const id of ids) {
    const url = '/src/sandbox/light/paths.ts?pathProbe=' + id
    const { Paths } = await import(/* @vite-ignore */ url)
    paths[id] = new Paths(engine)
    await paths[id].prepared
  }
  const timer = clock(fixture, batch)
  const web = settlement(fixture)
  const camera = scene(fixture, web, [width, height], false)
  const { vendor, architecture, description } = device.adapterInfo ?? {}
  const report = { vendor, architecture, description, timestampQuery: device.features.has('timestamp-query'), cases: [] }
  for (const mode of ['full', 'mixed', 'islands']) {
    console.debug('WebGPU probe ' + mode)
    const initial = camera.prepare(mode, 0)
    // Prime both history banks with the same control, then freeze parity.
    paths.before.run(initial.view, initial.reference)
    paths.before.run(initial.view, initial.tiled)
    engine.flushFramebuffer()
    const frame = camera.prepare(mode, 1)
    const { view, reference, tiled, compare } = frame
    paths.before.run(view, reference)
    const group = { mode, checks: {}, samples: [] }
    for (const id of ids) {
      poison(engine, tiled)
      paths[id].run(view, tiled)
      const read = compare()
      engine.flushFramebuffer()
      const row = group.checks[id] = await read()
      if (!row.lit || row.changes !== row.rounded) throw Error(id + ' failed visual parity ' + JSON.stringify(row))
    }
    if (pairs) {
      for (const id of ids) await timer.sample(paths[id], frame)
      for (let i = 0; i < pairs; i++) {
        // Reverse both within and between contrasts to balance drift.
        for (const [a, b] of i % 2 ? contrasts.toReversed() : contrasts) {
          const order = i % 2 ? [b, a] : [a, b]
          const row = { a, b, order }
          for (const id of order) row[id] = await timer.sample(paths[id], frame)
          group.samples.push(row)
        }
      }
    }
    report.cases.push(group)
  }
  timer.dispose()
  for (const kernel of Object.values(paths)) kernel.dispose()
  camera.dispose()
  web.dispose()
  return report
}
