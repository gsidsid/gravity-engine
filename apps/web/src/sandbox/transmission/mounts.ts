import type { Vibration } from './loads.ts'

// Driven resonances in the instrument rails, canopy catch and display
// surround. The impact plate, engine cycle and exterior pressure recordings
// are already mixed elsewhere. This narrow bus only carries structure.
const modes = [
  [106, 2.9, 1.86],
  [287, 4.1, 1.13],
  [652, 5.7, 0.65],
  [1663, 7.8, 0.49],
] as const

function texture(ctx: BaseAudioContext, seed: number, impulse: boolean) {
  let state = seed
  const next = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
  const rate = ctx.sampleRate
  const count = Math.ceil(rate * (impulse ? 0.093 : 1.613))
  const sound = ctx.createBuffer(impulse ? 1 : 2, count, rate)
  // The intermittent rubbing and secondary contacts feed real resonators,
  // so the output waveform stays continuous even at a source wrap. The two
  // rails have independent contact sequences and a common excitation level.
  const drag = Math.exp(-1 / (0.0021 * rate))
  const scale = Math.sqrt(rate / 48000)
  for (let channel = 0; channel < sound.numberOfChannels; channel++) {
    const data = sound.getChannelData(channel)
    let level = 0,
      tooth = 0,
      kick = 0.96
    for (let i = 0; i < count; i++) {
      if (i === tooth) {
        level = impulse ? kick : 0.032 + 0.32 * next() ** 3
        kick *= 0.39 + 0.37 * next()
        tooth += Math.max(1, Math.round(rate * (0.003 + 0.016 * next())))
      }
      const taper = impulse ? Math.min(1, 5 * (1 - i / count)) : 1
      data[i] = (2 * next() - 1) * ((impulse ? 0 : 0.043) + level) * scale * taper
      level *= drag
    }
  }
  return sound
}

function rail(ctx: BaseAudioContext, output: AudioNode, bed: AudioBuffer, seed: number) {
  const deck = ctx.createGain()
  const gate = ctx.createGain()
  // Rubber isolation and the instrument cover roll off the sharp edge of
  // a metal contact well before the band occupied by the jet hiss.
  const cover = ctx.createBiquadFilter()
  cover.type = 'lowpass'
  cover.frequency.value = 2850
  cover.Q.value = -3
  cover.connect(gate).connect(output)
  const continuous = ctx.createBufferSource()
  continuous.buffer = bed
  continuous.loop = true
  const hum = ctx.createGain()
  hum.gain.value = 0
  const pan = ctx.createStereoPanner()
  continuous.connect(hum).connect(pan).connect(deck)
  const filters = modes.map(([hz, q, weight]) => {
    const mode = ctx.createBiquadFilter()
    mode.type = 'bandpass'
    mode.frequency.value = hz
    mode.Q.value = q
    const amplitude = ctx.createGain()
    amplitude.gain.value = weight
    deck.connect(mode).connect(amplitude).connect(cover)
    return mode
  })
  const taps = new Set<AudioBufferSourceNode>()
  const start = ctx.currentTime
  let nextMix = start,
    nextTap = start,
    until = start
  continuous.start(start, (seed / 4294967296) * bed.duration)
  return {
    update(v: Vibration) {
      const now = ctx.currentTime
      if (v.energy > 0.0004) until = now + 0.17
      if (v.strike || now >= nextMix) {
        hum.gain.setTargetAtTime(0.61 * v.energy, now, 0.031)
        pan.pan.setTargetAtTime(0.76 * v.pan, now, 0.031)
        continuous.playbackRate.setTargetAtTime(v.frictionRate, now, 0.073)
        filters.forEach((f, i) => {
          f.frequency.setTargetAtTime(v.pitch * modes[i][0], now, 0.047)
        })
        nextMix = now + 1 / 48
      }
      const hit = v.strike
      if (hit && now >= nextTap && taps.size < 5) {
        const emitter = ctx.createBufferSource()
        const gain = ctx.createGain()
        const side = ctx.createStereoPanner()
        gain.gain.value = 1.28 * hit.strength
        side.pan.value = hit.pan
        emitter.buffer = texture(ctx, hit.seed, true)
        emitter.playbackRate.value = hit.pitch
        emitter.connect(gain).connect(side).connect(deck)
        taps.add(emitter)
        emitter.onended = () => {
          emitter.disconnect()
          gain.disconnect()
          side.disconnect()
          taps.delete(emitter)
        }
        emitter.start(now)
        nextTap = now + 0.036
        until = now + 0.23
      }
      return now < until
    },
    release(close: boolean) {
      const now = ctx.currentTime
      gate.gain.setTargetAtTime(0, now, 0.004)
      const end = now + (close ? 0 : 0.031)
      continuous.onended = () => {
        continuous.disconnect()
        hum.disconnect()
        pan.disconnect()
        deck.disconnect()
        for (const f of filters) f.disconnect()
        cover.disconnect()
        gate.disconnect()
      }
      if (close) gate.disconnect()
      continuous.stop(end)
      for (const source of taps) source.stop(end)
    },
  }
}

/** Reuse the cockpit context and connect upstream of its master limiter.
 * The resonators exist only while a loaded, occupied cabin is audible. */
export function mounts(ctx: BaseAudioContext, output: AudioNode) {
  let bed: AudioBuffer | undefined
  let playing: ReturnType<typeof rail> | undefined
  let closed = false
  function reset() {
    playing?.release(closed)
    playing = undefined
  }
  return {
    frame(value?: Vibration) {
      if (closed) return
      if (!value?.awake) return reset()
      if (!playing) {
        if (!value.strike && value.energy <= 0.0004) return
        bed ??= texture(ctx, 580871, false)
        playing = rail(ctx, output, bed, value.strike?.seed ?? 0)
      }
      if (!playing.update(value)) reset()
    },
    reset,
    close() {
      closed = true
      reset()
      bed = undefined
    },
  }
}
