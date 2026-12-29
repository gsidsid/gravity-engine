// Browser instrumentation for propulsion-response.mjs. The comparison is over
// one actual draw on the production target, before later passes and HUD layers.
// Diagnostic pass splits and readbacks make this unsuitable for timing runs.
export function contribution(before, after, width, height) {
  if (before.length !== width * height * 4 || after.length !== before.length)
    throw Error('Expected equal RGBA targets')
  const scale = before instanceof Uint8Array ? 1 / 255 : 1
  let pixels = 0,
    peak = 0,
    energy = 0,
    x = 0,
    y = 0
  for (let i = 0; i < before.length; i += 4) {
    let difference = 0
    for (let j = i; j < i + 3; j++) difference += Math.abs(after[j] - before[j]) * scale
    if (!Number.isFinite(difference)) throw Error('Non-finite RGB on the effect target')
    if (!difference) continue
    pixels++
    peak = Math.max(peak, difference)
    energy += difference
    x += ((i / 4) % width) * difference
    y += (height - 1 - Math.floor(i / (4 * width))) * difference
  }
  return { width, height, pixels, peak, energy, center: energy ? [x / energy, y / energy] : null }
}

// The same overlay on every frame must not satisfy a motion check.
export function changed(a, b) {
  return (
    b.pixels > 0 &&
    (!a ||
      a.pixels !== b.pixels ||
      a.energy !== b.energy ||
      a.center[0] !== b.center[0] ||
      a.center[1] !== b.center[1])
  )
}

function observe(pixels, contribution, changed) {
  const draws = (window.particleDraws = {})
  const proof = (window.flightProof = {})
  const maps = (window.flightMaps = {})
  const currents = (window.airCurrents = {})
  const litLayer = new WeakMap()
  const observed = new WeakSet(), programs = new WeakMap()
  let frame = 0, armed = new Set()
  if (pixels) {
    window.inspectFlight = keys => {
      armed = new Set(keys)
      const start = frame
      window.measured = () => keys.every(key => proof[key]?.samples.length >= 2 || proof[key]?.error) ||
        frame - start >= 120
    }
  }

  function classify(effect) {
    if (programs.has(effect)) return programs.get(effect)
    // Use the compiled bindings. Source text can be stripped by Babylon or
    // rewritten by shader migration. "ground" must be an actual uniform to
    // distinguish the jet body from the illuminated pool below the ship.
    const block = effect._pipelineContext.uniformBuffer
    const has = (...names) => names.every(name => block?.has(name))
    const attrs = (...names) => names.every(name => effect.getAttributesNames().includes(name))
    const samples = (...names) => names.every(name => effect.getSamplers().includes(name))
    const kind = has('box', 'command', 'hullReveal', 'small', 'gas', 'air') ? 'plume'
      : has('vanes', 'power', 'hullReveal', 'ground') ? 'lift'
      : has('flameLight') && samples('bodyMap', 'surfaceGuide') ? 'layerLight'
      : samples('cloud') ? 'layerOver'
      : has('flameLight') && attrs('place', 'state', 'motion') ? 'cloud'
      : has('pixel', 'sunLight', 'skyLight') && attrs('place', 'tone', 'motion') ? 'grit'
      : has('origin', 'air') && attrs('launch', 'carried', 'impulse') ? 'spray'
      : pixels && has('dropFall', 'airPlace') ? 'weather'
      : pixels && has('weatherDrift') ? 'weatherDrift'
      : pixels && has('creepWind', 'dustTone') ? 'dust'
      : undefined
    const item = kind && { kind }
    programs.set(effect, item)
    return item
  }

  // This diagnostic has exclusive access to two copies before and after a
  // single Babylon draw. Ending the render pass makes its target copyable.
  // Babylon resumes with loadOp=load. No extra frame or draw is replayed.
  function target(engine) {
    const current = engine._currentRenderTarget
    const texture = current ? current.texture?._hardwareTexture?.underlyingResource : engine._context.getCurrentTexture()
    if (!texture || texture.sampleCount !== 1 || !(texture.usage & GPUTextureUsage.COPY_SRC))
      throw Error('The effect has no copyable WebGPU colour attachment')
    const { width, height, format } = texture
    const bytes = { rgba8unorm: 1, bgra8unorm: 1, rgba16float: 2, rgba32float: 4 }[format]
    if (!bytes) throw Error('Unsupported effect colour attachment ' + format)
    const row = width * 4 * bytes, stride = Math.ceil(row / 256) * 256, span = height * stride
    const buffer = engine._device.createBuffer({
      label: 'Flight • effect evidence', size: span * 2, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST,
    })
    function copy(offset) {
      engine._endCurrentRenderPass()
      engine._renderEncoder.copyTextureToBuffer({ texture }, { buffer, offset, bytesPerRow: stride }, [width, height])
    }
    // Resolve a pending lazy clear before taking the baseline.
    engine._getRenderPassForDraw()
    copy(0)
    return async () => {
      copy(span)
      try {
        await new Promise(done => engine.onEndFrameObservable.addOnce(done))
        await buffer.mapAsync(GPUMapMode.READ)
        const data = new Uint8Array(buffer.getMappedRange())
        function plane(offset) {
          const out = new Uint8Array(row * height)
          for (let i = 0; i < height; i++) {
            const at = offset + i * stride
            out.set(data.subarray(at, at + row), (current ? i : height - i - 1) * row)
          }
          if (format === 'bgra8unorm') {
            for (let i = 0; i < out.length; i += 4) {
              const b = out[i]
              out[i] = out[i + 2]
              out[i + 2] = b
            }
          }
          return bytes === 1 ? out : bytes === 2 ? new Float16Array(out.buffer) : new Float32Array(out.buffer)
        }
        const before = plane(0), after = plane(span)
        const metrics = contribution(before, after, width, height)
        // This image depicts where the effect contributes. It is normalized to
        // its own peak. Energy and peak in the JSON retain the actual strength.
        function png() {
          const canvas = document.createElement('canvas')
          canvas.width = width
          canvas.height = height
          const pen = canvas.getContext('2d'),
            image = pen.createImageData(width, height)
          const factor = (bytes === 1 ? 1 / 255 : 1) / metrics.peak
          for (let i = 0; i < before.length; i += 4) {
            const dst = 4 * width * (height - 1 - Math.floor(i / (4 * width))) + (i % (4 * width))
            for (let c = 0; c < 3; c++)
              image.data[dst + c] = 255 * Math.sqrt(Math.abs(after[i + c] - before[i + c]) * factor)
            image.data[dst + 3] = 255
          }
          pen.putImageData(image, 0, 0)
          return canvas.toDataURL().split(',')[1]
        }
        return { metrics, png }
      } finally { buffer.destroy() }
    }
  }
  function inspect(ctx) {
    const effect = ctx._currentEffect
    const item = effect && classify(effect)
    if (!item || item.done) return
    const { kind } = item
    function uniform(name) {
      const block = effect._pipelineContext.uniformBuffer, first = name.endsWith('[0]')
      const field = first ? name.slice(0, -3) : name
      const at = block?._uniformLocations[field]
      if (at === undefined) throw Error('Missing ' + kind + ' uniform ' + name)
      const count = first ? 4 : block._uniformSizes[field], values = block.getData()
      return count === 1 ? values[at] : Array.from(values.subarray(at, at + count))
    }
    let key = kind
    if (kind === 'weatherDrift' || kind === 'dust') {
      if (!armed.has('lift')) return
      const history = (currents[kind] ??= [])
      if (history.length >= 2 || history.at(-1)?.frame === frame) return
      const run = kind === 'dust' ? uniform('dust').slice(2) : uniform('weatherDrift')
      if (history.length && run.every((n, i) => n === history[0].run[i])) return
      const local =
        kind === 'dust' && uniform('creepAt')[3] > 0
          ? { ground: uniform('creepRun'), wind: uniform('creepWind') }
          : {}
      history.push({ frame, run, ...local })
      return
    }
    const sample = {}
    if (kind === 'plume') {
      key = uniform('small') > 0.5 ? 'rcs' : 'drive'
      if (draws[key] && !armed.has(key)) return
      sample.box = uniform('box')
      sample.gas = uniform('gas')
      sample.air = uniform('air')
      if (!(uniform('hullReveal') > 0 && sample.box[2] > 0.001)) return
      if (key === 'rcs') {
        sample.command = uniform('command')
        if (!sample.command.some((x) => Math.abs(x) > 0.001)) return
      }
    } else if (kind === 'lift') {
      sample.power = uniform('power')
      if (!(sample.power > 0.001 && uniform('hullReveal') > 0)) return
      sample.vanes = uniform('vanes')
    } else if (kind === 'layerLight') {
      litLayer.set(ctx, { frame, flame: uniform('flameLight') })
      return
    } else if (kind === 'layerOver') {
      const lit = litLayer.get(ctx)
      if (lit?.frame !== frame || !lit.flame.some((x) => x > 0)) return
      key = 'cloud'
      sample.flame = lit.flame
      sample.source = 'advected'
    } else if (kind === 'cloud') {
      sample.source = 'puffs'
      sample.flame = uniform('flameLight')
      if (!sample.flame.some((x) => x > 0)) return
    } else if (kind === 'weather') {
      sample.blend = uniform('blend')
      sample.wind = uniform('airWind')
      sample.place = uniform('airPlace')
      sample.jet = uniform('airJets[0]')
    } else if (kind === 'spray') {
      sample.origin = uniform('origin')
      sample.drift = uniform('air')
    }
    const { clock, clearance, burn, lift } = document.querySelector('main').dataset
    draws[key] ??= { clock, clearance, burn, lift, ...sample }
    if (!pixels) {
      item.done = kind !== 'plume' || Boolean(draws[key === 'rcs' ? 'drive' : 'rcs'])
      return
    }
    if (!armed.has(key) && !(kind === 'weather' && armed.has('lift'))) return
    const record = (proof[key] ??= { attempts: 0, samples: [] })
    if (
      record.error || record.pending ||
      record.samples.length >= 2 ||
      record.samples.at(-1)?.frame === frame ||
      // Newly lifted material takes simulation time to reach the eye.
      // Retain the two independent RGB tests even on fast headless runs.
      record.attempts >= 60
    )
      return
    record.attempts++
    try {
      const read = target(ctx), sampled = frame
      record.pending = true
      return () => {
        void read().then(({ metrics, png }) => {
          if (!changed(record.samples[0], metrics)) return
          record.samples.push({ frame: sampled, clock, ...sample, ...metrics })
          ;(maps[key] ??= []).push(png())
        }).catch(e => { record.error = String(e) }).finally(() => { record.pending = false })
      }
    } catch (e) { record.error = String(e) }
  }

  // Only the flight-proof build exposes this scene. The production runtime
  // has no observer, no pass split and no readback.
  requestAnimationFrame(function watch() {
    frame++
    const engine = window.__scene?.getEngine()
    if (engine && !observed.has(engine)) {
      observed.add(engine)
      const draw = engine._draw
      engine._draw = function (...args) {
        const finish = args[3] > 0 && !this._snapshotRendering.play ? inspect(this) : undefined
        const result = draw.apply(this, args)
        finish?.()
        return result
      }
      window.flightObserverReady = true
    }
    requestAnimationFrame(watch)
  })
}

export function flightObserver(pixels) {
  return {
    content:
      '(' +
      observe.toString() +
      ')(' +
      Boolean(pixels) +
      ',' +
      contribution.toString() +
      ',' +
      changed.toString() +
      ')',
  }
}
