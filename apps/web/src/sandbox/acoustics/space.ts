import type { Excitation } from './events.ts'
import type { Listening } from './flight.ts'

function scattering(seed: number) {
  let n = seed
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0
    return n / 2147483648 - 1
  }
}

// Impact response of two different structures. Each term is a bending mode
// with its own centre frequency, relative amplitude and e-fold time. These
// short impulses supply the immediate transmitted jolt under the recordings.
const modes = {
  plate: [
    [55, 1, 0.117],
    [83, 0.71, 0.073],
    [132, 0.4, 0.093],
    [226, 0.32, 0.038],
    [349, 0.14, 0.071],
    [731, 0.11, 0.024],
    [977, 0.098, 0.029],
  ],
  glass: [
    [730, 0.75, 0.0047],
    [1331, 0.54, 0.008],
    [2130, 0.43, 0.0037],
    [4112, 0.26, 0.007],
  ],
}
export function impulse(ctx: BaseAudioContext, surface: Excitation) {
  const rate = ctx.sampleRate
  const plate = surface === 'plate'
  const sound = ctx.createBuffer(1, Math.ceil((plate ? 0.84 : 0.061) * rate), rate)
  const wave = sound.getChannelData(0)
  const rand = scattering(332)
  for (const [hz, weight, decay] of modes[surface]) {
    // Two-pole impulse response. Evaluating the pole pair once per mode
    // keeps the first touch independent of per-sample trig and exp calls.
    const r = Math.exp(-1 / (rate * decay))
    const angle = (2 * Math.PI * hz) / rate
    const a = 2 * r * Math.cos(angle),
      b = -r * r
    let before = 0,
      value = weight * Math.sin(angle)
    for (let i = 1; i < wave.length; i++) {
      wave[i] += value
      const next = a * value + b * before
      before = value
      value = next
    }
  }
  const decay = Math.exp(-1 / (rate * (plate ? 0.005 : 0.0018)))
  let peak = 0,
    edge = plate ? 0.33 : 1
  for (let i = 1; i < wave.length; i++) {
    wave[i] += rand() * edge
    peak = Math.max(peak, Math.abs(wave[i]))
    edge *= decay
  }
  for (let i = 0; i < wave.length; i++) wave[i] *= 0.93 / peak
  return sound
}

// Image-source first returns in metres, then a diffuse, progressively
// absorbed field. Per-ear path offsets stay below the head diameter. Energy
// is normalized ourselves, so 44.1 kHz and 48 kHz devices hear the same mix.
function room(ctx: BaseAudioContext, hangar: boolean) {
  const rate = ctx.sampleRate
  const seconds = hangar ? 1.54 : 0.192
  const response = ctx.createBuffer(2, Math.ceil(rate * seconds), rate)
  const paths = hangar ? [19, 34, 51, 74, 87, 136, 163] : [1.57, 2.14, 3.65, 5.72, 7.99, 11.35]
  const decay = Math.exp(-Math.log(1000) / (seconds * rate))
  for (let ear = 0; ear < 2; ear++) {
    const rand = scattering(1020 + ear * 871)
    const wave = response.getChannelData(ear)
    paths.forEach((metres, i) => {
      const offset = (ear ? 1 : -1) * (i % 2 ? 0.074 : -0.093)
      wave[Math.round(((metres + offset) * rate) / 343)] = (i % 3 === 2 ? -0.85 : 1) / (1 + 0.36 * i)
    })
    let tail = 1,
      low = 0,
      energy = 0
    const start = Math.round((rate * paths[2]) / 343)
    for (let i = 0; i < wave.length; i++) {
      if (i >= start) {
        low += (rand() - low) * (0.18 + 0.39 * tail)
        wave[i] += low * tail * (hangar ? 0.103 : 0.14)
        tail *= decay
      }
      energy += wave[i] ** 2
    }
    const gain = 1 / Math.sqrt(energy)
    for (let i = 0; i < wave.length; i++) wave[i] *= gain
  }
  return response
}

/** Existing cabin recordings retain their own dry mix. Only the vibration
 * and room return of the main drive enter this additional signal path. */
export function acoustics(ctx: BaseAudioContext, output: AudioNode) {
  const field = ctx.createGain()
  field.connect(output)
  const drive = ctx.createGain()
  const mount = ctx.createBiquadFilter()
  mount.type = 'bandpass'
  mount.frequency.value = 83
  mount.Q.value = 1.28
  const body = ctx.createGain()
  body.gain.value = 0
  drive.connect(mount).connect(body).connect(field)

  function returnPath(hangar: boolean) {
    let send: GainNode | undefined, convolver: ConvolverNode | undefined
    let response: AudioBuffer | undefined,
      last = 0
    return {
      mix(gain: number) {
        if (Math.abs(gain - last) < 0.002 && (gain > 0 || last === 0)) return
        last = gain
        if (!send) {
          send = ctx.createGain()
          send.gain.value = 0
          convolver = ctx.createConvolver()
          convolver.normalize = false
          convolver.buffer = response ??= room(ctx, hangar)
          drive.connect(send)
          field.connect(send)
          send.connect(convolver).connect(output)
        }
        send.gain.setTargetAtTime(gain, ctx.currentTime, hangar ? 0.126 : 0.053)
      },
      clear() {
        if (!send) return
        drive.disconnect(send)
        field.disconnect(send)
        send.disconnect()
        convolver?.disconnect()
        send = convolver = undefined
        last = 0
      },
    }
  }
  const cabin = returnPath(false),
    bay = returnPath(true)
  function reset() {
    cabin.clear()
    bay.clear()
    body.gain.setTargetAtTime(0, ctx.currentTime, 0.009)
  }
  return {
    field,
    drive,
    reset,
    configure(f: Listening) {
      cabin.mix(f.cockpit ? 0.19 : 0)
      bay.mix(f.inside ? (0.35 - 0.08 * f.open) * (f.cockpit ? 0.72 : 1) : 0.17 * f.near * f.open)
      body.gain.setTargetAtTime(
        f.cockpit ? 0.31 + 0.14 * f.strain : 0.055 * f.wash,
        ctx.currentTime,
        0.056,
      )
      mount.frequency.setTargetAtTime((73 + 17 * f.thrust) * f.pitch, ctx.currentTime, 0.16)
    },
    close() {
      reset()
      field.disconnect()
      body.disconnect()
      mount.disconnect()
      drive.disconnect()
    },
  }
}
