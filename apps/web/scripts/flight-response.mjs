// Browser instrumentation for propulsion-response.mjs. The comparison is over
// one actual draw on the production target, before later passes and HUD layers.
// Deliberate readback stalls make this unsuitable for performance measurements.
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
  const shader = new WeakMap(),
    program = new WeakMap(),
    current = new WeakMap()
  const gl = WebGL2RenderingContext.prototype
  let frame = 0,
    armed = new Set()
  if (pixels) {
    requestAnimationFrame(function next() {
      frame++
      requestAnimationFrame(next)
    })
    window.inspectFlight = (keys) => {
      armed = new Set(keys)
      const start = frame
      window.measured = () =>
        keys.every((key) => proof[key]?.samples.length >= 2) || frame - start >= 120
    }
  }
  function listen(key, read) {
    const original = gl[key]
    gl[key] = function (...args) {
      const result = original.apply(this, args)
      read(this, ...args)
      return result
    }
  }
  listen('shaderSource', (_, handle, source) => {
    const kind =
      source.includes('vRun') && source.includes('hullReveal')
        ? 'plume'
        : source.includes('vanes') &&
            source.includes('phase,face,reach') &&
            source.includes('power')
          ? 'lift'
          : source.includes('bodyAt') && source.includes('flameLight')
            ? 'cloud'
            : source.includes('vLong') && source.includes('vShow')
              ? 'grit'
              : source.includes('launch.w') && source.includes('mist') && source.includes('opacity')
                ? 'spray'
                : pixels && source.includes('dropFall') && source.includes('airPlace')
                  ? 'weather'
                  : pixels && source.includes('weatherDrift')
                    ? 'weatherDrift'
                    : pixels && source.includes('creepWind') && source.includes('dustTone')
                      ? 'dust'
                      : undefined
    // On capable GPUs a volume carries the lifted soil instead of individual puffs.
    // Only its composite can prove that it changed the visible picture.
    if (source.includes('bodyMap') && source.includes('surfaceGuide') && source.includes('flameLight'))
      shader.set(handle, 'layerLight')
    else if (source.includes('sampler2D cloud;') && source.includes('body(c.rgb/c.a,c.a)'))
      shader.set(handle, 'layerOver')
    else if (kind) shader.set(handle, kind)
  })
  listen('attachShader', (_, p, h) => {
    if (shader.has(h)) program.set(p, { p, kind: shader.get(h) })
  })
  listen('useProgram', (ctx, p) => current.set(ctx, program.get(p)))

  // Do not change the engine's framebuffer, pixel-store state or buffers.
  function target(ctx) {
    const [x, y, width, height] = ctx.getParameter(ctx.VIEWPORT)
    const read = ctx.getParameter(ctx.READ_FRAMEBUFFER_BINDING)
    if (
      read !== ctx.getParameter(ctx.DRAW_FRAMEBUFFER_BINDING) ||
      (read && ctx.getParameter(ctx.SAMPLES)) ||
      ctx.getParameter(ctx.PIXEL_PACK_BUFFER_BINDING)
    )
      throw Error('Cannot sample this target without changing renderer state')
    const type = ctx.getParameter(ctx.IMPLEMENTATION_COLOR_READ_TYPE)
    if (
      ctx.getParameter(ctx.IMPLEMENTATION_COLOR_READ_FORMAT) !== ctx.RGBA ||
      ![ctx.UNSIGNED_BYTE, ctx.FLOAT, ctx.HALF_FLOAT].includes(type)
    )
      throw Error('Unsupported color attachment')
    function capture() {
      const data =
        type === ctx.UNSIGNED_BYTE
          ? new Uint8Array(width * height * 4)
          : type === ctx.FLOAT
            ? new Float32Array(width * height * 4)
            : new Uint16Array(width * height * 4)
      ctx.readPixels(x, y, width, height, ctx.RGBA, type, data)
      return type === ctx.HALF_FLOAT ? new Float16Array(data.buffer) : data
    }
    const before = capture()
    return () => {
      const after = capture()
      const metrics = contribution(before, after, width, height)
      // This image depicts where the effect contributes. It is normalized to
      // its own peak. Energy and peak in the JSON retain the actual strength.
      function png() {
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const pen = canvas.getContext('2d'),
          image = pen.createImageData(width, height)
        const factor = (type === ctx.UNSIGNED_BYTE ? 1 / 255 : 1) / metrics.peak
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
    }
  }
  function inspect(ctx) {
    const item = current.get(ctx)
    if (!item || item.done || ctx.canvas.id !== 'space') return
    const { p, kind } = item
    function uniform(name) {
      const loc = ctx.getUniformLocation(p, name)
      if (!loc) throw Error('Missing ' + kind + ' uniform ' + name)
      const value = ctx.getUniform(p, loc)
      return typeof value === 'number' ? value : Array.from(value)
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
      record.error ||
      record.samples.length >= 2 ||
      record.samples.at(-1)?.frame === frame ||
      // Newly lifted material takes simulation time to reach the eye.
      // Retain the two independent RGB tests even on fast headless runs.
      record.attempts >= 60
    )
      return
    record.attempts++
    try {
      const read = target(ctx)
      return () => {
        try {
          const { metrics, png } = read()
          if (!changed(record.samples[0], metrics)) return
          record.samples.push({ frame, clock, ...sample, ...metrics })
          ;(maps[key] ??= []).push(png())
        } catch (e) {
          record.error = String(e)
        }
      }
    } catch (e) {
      record.error = String(e)
    }
  }
  for (const fn of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
    const original = gl[fn]
    gl[fn] = function (...args) {
      const finish = inspect(this)
      const result = original.apply(this, args)
      finish?.()
      return result
    }
  }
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
