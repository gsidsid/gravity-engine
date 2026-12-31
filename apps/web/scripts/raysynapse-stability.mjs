// Measure output-code variation separately from submission timing. This
// runs in the browser so that no pictures cross the automation connection.
export function pixelChanges() {
  const delta = new Uint32Array(256), reversal = new Uint32Array(256)
  let older, previous, count = 0, width, height, step, brightest = 0, darkest = 255
  function sample(bytes, w, h, stride, bgra) {
    if (count && (w !== width || h !== height)) throw Error('Display resized during stability sample')
    width = w
    height = h
    step = Math.ceil(Math.sqrt(w * h / 1048576))
    const image = older ?? new Uint8Array(Math.ceil(w / step) * Math.ceil(h / step))
    const r = bgra ? 2 : 0, b = 2 - r
    let i = 0
    for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) {
      const j = stride * y + 4 * x
      const next = (54 * bytes[j + r] + 183 * bytes[j + 1] + 19 * bytes[j + b] + 128) >> 8
      if (count) {
        const mid = previous[i]
        delta[Math.abs(mid - next)]++
        // Only count a spike above or below BOTH neighbours. A gradual
        // exposure change contributes to delta, never to this measure.
        if (older) reversal[Math.max(0, mid - Math.max(next, older[i]), Math.min(next, older[i]) - mid)]++
      }
      brightest = Math.max(brightest, next)
      darkest = Math.min(darkest, next)
      image[i++] = next
    }
    older = previous
    previous = image
    count++
  }
  function stats(histogram) {
    let sum = 0, spikes = 0, n = 0
    for (let i = 0; i < 256; i++) {
      sum += i * histogram[i]
      n += histogram[i]
      if (i >= 12) spikes += histogram[i]
    }
    function percentile(q) {
      let left = n * q
      for (let i = 0; i < 256; i++) if ((left -= histogram[i]) <= 0) return i
    }
    return { n, mean: sum / n, p99: percentile(.99), p999: percentile(.999), over12: spikes / n }
  }
  return { sample, report() {
    if (count < 3) throw Error('A temporal sample needs at least three pictures')
    return { count, width, height, step, brightest, darkest, delta: stats(delta), reversal: stats(reversal) }
  } }
}

export async function readPictures(changes, n) {
  const device = document.querySelector('#space').getContext('webgpu').getConfiguration().device
  const images = [], sizes = []
  let done
  const complete = new Promise(resolve => { done = resolve })
  const timer = setTimeout(done, 15000)
  window.__recordFlightImage = (image, size) => {
    sizes.push(size)
    if (sizes.length === n) delete window.__recordFlightImage
    // A last overlay can be submitted to the same swap image in this task.
    queueMicrotask(() => {
      const { width, height, format } = image
      const stride = Math.ceil(width * 4 / 256) * 256
      const buffer = device.createBuffer({ size: stride * height, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ })
      const encoder = device.createCommandEncoder()
      encoder.copyTextureToBuffer({ texture: image }, { buffer, bytesPerRow: stride }, [width, height])
      device.queue.submit([encoder.finish()])
      images.push({ buffer, width, height, format, stride })
      if (images.length === n) done()
    })
  }
  try {
    await complete
    if (images.length !== n) throw Error('Timed out reading consecutive pictures')
    for (const { buffer, width, height, format, stride } of images) {
      if (!['rgba8unorm', 'bgra8unorm'].includes(format)) throw Error('Unsupported canvas format ' + format)
      await buffer.mapAsync(GPUMapMode.READ)
      changes.sample(new Uint8Array(buffer.getMappedRange()), width, height, stride, format === 'bgra8unorm')
      buffer.unmap()
    }
    return { ...changes.report(), sizes }
  } finally {
    clearTimeout(timer)
    delete window.__recordFlightImage
    for (const { buffer } of images) buffer.destroy()
  }
}
