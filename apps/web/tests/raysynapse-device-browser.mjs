import { createRenderer } from 'raysynapse'
import { takeDevice } from 'raysynapse/dist/support.js'

export async function lifecycle() {
  const canvas = document.querySelector('canvas')
  canvas.style.width = '960px'
  canvas.style.height = '540px'
  const errors = [], frames = [], counts = []
  const open = async () => {
    const { device, support } = await takeDevice()
    const active = new Set()
    let interrupt
    // These devices belong only to this test. Count registrations on
    // the real device and interrupt a native pipeline request in flight.
    const pipeline = device.createRenderPipelineAsync
    device.createRenderPipelineAsync = function (descriptor) {
      const pending = pipeline.call(this, descriptor)
      if (interrupt) {
        queueMicrotask(interrupt)
        interrupt = undefined
      }
      return pending
    }
    const add = device.addEventListener, remove = device.removeEventListener
    device.addEventListener = function (type, fn, options) {
      if (type === 'uncapturederror') active.add(fn)
      return add.call(this, type, fn, options)
    }
    device.removeEventListener = function (type, fn, options) {
      if (type === 'uncapturederror') active.delete(fn)
      return remove.call(this, type, fn, options)
    }
    let draws = 0
    const gravity = {
      device, support, reconstruction: 'off', shader: (_, text) => text,
      constants() {}, finished() {},
      camera(encoder, desc) {
        draws++
        return encoder.beginRenderPass(desc)
      },
      submit: (queue, commands) => queue.submit(commands),
    }
    async function mount(abort = false) {
      const controller = new AbortController()
      interrupt = abort ? () => controller.abort() : undefined
      canvas.width = canvas.clientWidth * devicePixelRatio
      canvas.height = canvas.clientHeight * devicePixelRatio
      const renderer = await createRenderer({
        canvas, gravity, quality: 'low', sky: null, animation: 'cpu', resize: 'manual',
        signal: controller.signal, onError: e => errors.push(e.code),
        pipeline: { shadowPages: 0, diffuseGrid: false, contactShadows: false, focusBlur: false },
      })
      await renderer.ready
      const start = draws
      renderer.render(1 / 60)
      renderer.resize(canvas.width + 1, canvas.height + 1)
      renderer.render(1 / 60)
      await device.queue.onSubmittedWorkDone()
      frames.push([canvas.width, canvas.height, active.size, draws - start])
      return renderer
    }
    async function close(renderer) {
      await renderer.dispose()
      counts.push(active.size)
    }
    return { device, mount, close, active }
  }
  const first = await open()
  let aborted = false
  try {
    for (let i = 0; i < 3; i++) await first.close(await first.mount())
    try { await first.close(await first.mount(true)) } catch (error) {
      if (error.name !== 'AbortError') throw error
      aborted = true
    }
    counts.push(first.active.size)
    const current = await first.mount()
    first.device.destroy()
    await first.device.lost
    await first.close(current)
  } finally { first.device.destroy() }
  const next = await open()
  try { await next.close(await next.mount()) } finally { next.device.destroy() }
  const { vendor, architecture, isFallbackAdapter } = next.device.adapterInfo
  return { errors, frames, counts, aborted, separate: next.device !== first.device, vendor, architecture, isFallbackAdapter }
}
