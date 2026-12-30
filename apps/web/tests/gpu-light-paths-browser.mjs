import { afterDraws, submission } from '../src/gpu/commands.ts'
import { lightView } from '../src/sandbox/light/dispatch.ts'
import { pathFloats, writePathCamera } from '../src/sandbox/light/pathBindings.ts'
import { Paths } from '../src/sandbox/light/paths.ts'
import { Wavelet } from '../src/sandbox/light/wavelet.ts'
import { shader as gather } from './gpu-gather-browser.mjs'
import { settlement } from './gpu-rays-browser.mjs'
import { camera, shader as trace, surfaces } from './gpu-trace-browser.mjs'

// Use the complete image dispatches whose individual outputs are checked
// against raster in gpu-trace and gpu-gather. Keep independent histories so
// a wrong tile in frame N cannot become the reference for frame N+1.
async function dense({ device, engine }) {
  const [paths, accumulation] = await Promise.all([trace, gather].map(code =>
    device.createComputePipelineAsync({ layout: 'auto', compute: { module: device.createShaderModule({ code }) } })))
  const sky = device.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear' })
  const wavelet = new Wavelet(engine)
  return {
    run(view, images, uniforms) {
      const data = new Float32Array(pathFloats)
      writePathCamera(data, view)
      device.queue.writeBuffer(uniforms, 0, data)
      const { depth, emission, normal, base, meta, web, sun, roof, previous, paths: raw, history, wave } = images
      const pass = afterDraws(engine).beginComputePass({ label: 'Dense light path reference' })
      function run(pipeline, inputs, destination, groupWidth) {
        const entries = [{ binding: 0, resource: { buffer: uniforms } },
          ...inputs.map((resource, i) => ({ binding: i + 1, resource })),
          ...destination.textures.map((t, i) => ({ binding: 13 + i, resource: lightView(t) }))]
        pass.setPipeline(pipeline)
        pass.setBindGroup(0, device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries }))
        pass.dispatchWorkgroups(Math.ceil(raw.width / groupWidth), Math.ceil(raw.height / 8))
      }
      const past = previous.textures
      run(paths, [...[depth, emission, normal, base, meta, web, sun, roof, past[0], past[2], images.sky].map(lightView), sky], raw, 8)
      run(accumulation, [...raw.textures, ...past, base].map(lightView), history, 16)
      pass.end()
      wavelet.run(history, base, wave, view.observer, view.lens, ...view.pathGrid.slice(0, 2))
    },
    dispose() { wavelet.dispose() },
  }
}

function visible(mode, x, y, w, h) {
  if (mode === 'empty') return false
  if (mode === 'mixed') return y >= h * (.46 + .08 * Math.sin(14 * x / w))
  if (mode === 'islands') return (x < 18 && y < 10) || (x >= w - 2 && y >= h - 3) || (x === (w >> 1) && y === (h >> 1))
  if (mode === 'shift') return (x > w - 16 && y < 9) || (x < 4 && y >= h - 5)
  if (mode === 'turn') return x >= w / 2 || (x + 3 * y) % 19 === 0
  return true
}

export function scene(fixture, web, full, secondary) {
  const { engine, device, Constants, Matrix } = fixture
  const [w, h] = full.map(n => Math.ceil(n / 2))
  const maps = surfaces(fixture, full)
  const uniforms = device.createBuffer({ size: pathFloats * 4, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST })
  const targets = []
  function target(n, depth = false) {
    const size = depth ? { width: full[0], height: full[1] } : { width: w, height: h }
    const t = engine.createMultipleRenderTarget(size, {
      textureCount: n, generateMipMaps: false, generateDepthBuffer: depth, generateDepthTexture: depth,
      depthTextureFormat: Constants.TEXTUREFORMAT_DEPTH32_FLOAT,
      samplingModes: Array(n).fill(Constants.TEXTURE_NEAREST_SAMPLINGMODE),
      formats: Array(n).fill(Constants.TEXTUREFORMAT_RGBA), types: Array(n).fill(Constants.TEXTURETYPE_HALF_FLOAT),
      creationFlags: depth ? undefined : Array(n).fill(Constants.TEXTURE_CREATIONFLAG_STORAGE),
    }, true)
    targets.push(t)
    return t
  }
  const depth = target(1, true).depthStencilTexture
  const texture = key => maps[key].getInternalTexture()
  function images() {
    const paths = target(3)
    return {
      depth, emission: texture('emission'), normal: texture('surfaceNormal'), base: texture('surfaceBase'),
      meta: texture('surfaceMeta'), web: web.texture.getInternalTexture(), sun: texture('sunMap'), roof: texture('roof'),
      sky: texture('sky'), paths, previous: target(3), history: target(3), wave: [target(2), paths],
    }
  }
  const reference = images(), tiled = images()
  const materials = [1, 2, 3, 5, 6, 7, 9, 10, 17]
  const meta = new Uint8Array(full[0] * full[1] * 4)
  const emission = new Float32Array(meta.length)
  return {
    prepare(mode, frame) {
      const view = camera(fixture, web, frame + (secondary ? 11 : 0), 'town')
      view.full = full
      view.reset = Number(!frame || mode === 'turn')
      view.moving = Number(mode === 'shift' || mode === 'turn')
      if (secondary || mode === 'turn') {
        view.observer = Matrix.FromValues(0,0,1,0, -1,0,0,0, 0,1,0,0, -1,15,2,1)
        view.lens = [.37, .16, -.024, .009]
        view.shown = .3
      }
      // Exercise all three rejection rules independently. Only the sky
      // has clear depth. Shifted patches use emissive masking instead of
      // empty material codes, with a reused set of bound images.
      const depthClearValue = mode === 'empty' ? 1 : (1 - .125 / 15) / (1 - .125 / 100000)
      afterDraws(engine).beginRenderPass({
        colorAttachments: [],
        depthStencilAttachment: { view: lightView(depth), depthLoadOp: 'clear', depthClearValue, depthStoreOp: 'store' },
      }).end()
      for (let y = 0; y < full[1]; y++) for (let x = 0; x < full[0]; x++) {
        const i = (y * full[0] + x) * 4
        const active = visible(mode, x >> 1, y >> 1, w, h)
        const code = active || mode === 'empty' || mode === 'shift' ? materials[(x + y) % materials.length] : 0
        meta.set([12, 175, 177, code], i)
        emission[i + 3] = Number(!active && mode === 'shift')
      }
      maps.surfaceMeta.update(meta)
      maps.emission.update(emission)
      for (const images of [reference, tiled]) [images.previous, images.history] = [images.history, images.previous]
      return { view, reference, tiled, compare: () => capture(fixture, mode, reference, tiled) }
    },
    render(paths, baseline, mode, frame) {
      const f = this.prepare(mode, frame)
      baseline.run(f.view, f.reference, uniforms)
      if (paths.run(f.view, f.tiled) !== f.tiled.paths) throw Error('Denoising must finish in the raw paths target')
      return f.compare
    },
    dispose() {
      uniforms.destroy()
      for (const t of targets) t.dispose()
      for (const t of Object.values(maps)) t.dispose()
    },
  }
}

// One readback after both cameras. Include the guide left beside the
// final signals and the guide used to reproject on the next frame.
function capture({ engine, device }, mode, reference, tiled) {
  const { width: w, height: h } = tiled.paths
  const rowBytes = Math.ceil(w * 8 / 256) * 256, plane = rowBytes * h
  const buffer = device.createBuffer({ size: plane * 12, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ })
  const encoder = afterDraws(engine)
  let offset = 0
  for (const images of [reference, tiled]) for (const target of [images.paths, images.history]) {
    for (const texture of target.textures) {
      encoder.copyTextureToBuffer({ texture: texture._hardwareTexture.underlyingResource },
        { buffer, offset, bytesPerRow: rowBytes }, [w, h])
      offset += plane
    }
  }
  return async () => {
    await buffer.mapAsync(GPUMapMode.READ)
    const data = new Float16Array(buffer.getMappedRange())
    const bits = new Uint16Array(data.buffer)
    const row = { mode, w, h, active: 0, lit: 0, history: 0, changes: 0, rounded: 0, peak: 0, worst: null }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * rowBytes / 2 + x * 4
      const valid = visible(mode, x, y, w, h)
      if (valid) {
        row.active++
        if (data[i] > 0 || data[plane / 2 + i] > 0) row.lit++
        if (data[3 * plane / 2 + i + 3] > 1) row.history++
      }
      for (let k = 0; k < 6; k++) {
        if (!valid && (k === 3 || k === 4)) continue // history storage outside its guide has no meaning
        for (let c = 0; c < 4; c++) {
          const a = data[k * plane / 2 + i + c], b = data[(k + 6) * plane / 2 + i + c]
          if (!Number.isFinite(a + b) || (!valid && (a !== 0 || b !== 0)) ||
              ((k === 2 || k === 5) && c === 2 && ((a !== 0) !== valid || a !== b)))
            throw Error([mode, w, x, y, 'plane', k, c, a, b].join(' '))
          if (a === b) continue
          row.changes++
          // Report adjacent, nonnegative binary16 values in final RGB only.
          // All tests still inspect changes. The timing study allows this class.
          const j = k * plane / 2 + i + c
          if (valid && k < 2 && c < 3 && a >= 0 && b >= 0 && Math.abs(bits[j] - bits[j + 3 * plane]) === 1)
            row.rounded++
          const error = Math.abs(a - b) / Math.max(1, Math.abs(a))
          if (error > row.peak) {
            row.peak = error
            row.worst = [x, y, k, c, a, b]
          }
        }
      }
    }
    buffer.unmap()
    buffer.destroy()
    return row
  }
}

export async function exercise(fixture) {
  const { engine } = fixture
  const web = settlement(fixture)
  const paths = new Paths(engine)
  await paths.prepared
  const baseline = await dense(fixture)
  const small = scene(fixture, web, [67, 33], true)
  const large = scene(fixture, web, [257, 129], false)
  const modes = ['full', 'islands', 'shift', 'empty', 'covered', 'turn', 'held']
  const rows = []
  for (const [frame, mode] of modes.entries()) {
    const serial = submission(engine)
    const first = small.render(paths, baseline, modes[(frame + 3) % modes.length], frame)
    const second = large.render(paths, baseline, mode, frame)
    const read = [first(), second()]
    if (serial !== submission(engine)) throw Error('Cameras were submitted separately')
    engine.flushFramebuffer()
    rows.push(...await Promise.all(read.map(f => f())))
  }
  small.dispose()
  large.dispose()
  baseline.dispose()
  paths.dispose()
  web.dispose()
  return rows
}
