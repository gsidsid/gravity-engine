import { alarmBus, annunciator } from '../avionics/chime'
import type { Warning } from '../avionics/alerts'
import { pressureCycle, jetCurve } from '../acoustics/propulsion'
import { mounts, type Vibration } from '../transmission'
import { soundscape, type BayAudio } from '../acoustics/index'
import type { Tick } from '../simulation/schema'
// Interior acoustics. The crew hears pumps, pressure valves and vibration through the frame.
type Cue = 'lock' | 'success' | 'warning'
type Stem = 'cabin' | 'drive' | 'jet' | 'panel' | 'cycle'
type Controls = { power: number; jets: readonly number[]; heat: number }
type Track = {
  source: AudioBufferSourceNode
  level: GainNode
  pan: StereoPannerNode
  tone: BiquadFilterNode
}

const clamp = (x: number) => (Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0)
const idle: Controls = { power: 0, jets: [0, 0, 0], heat: 0 }
const clips = {
  // Padded start and length in seconds within the two one-shot recordings.
  press: ['panel', 0.12, 0.22],
  soft: ['panel', 0.37, 0.22],
  latch: ['panel', 0.62, 0.22],
  valve: ['panel', 0.87, 0.26],
  vent: ['panel', 1.19, 0.51],
  shut: ['panel', 1.75, 0.42],
  ignite: ['cycle', 0.12, 1.46],
  stop: ['cycle', 1.72, 2.31],
} as const
type Clip = keyof typeof clips

export function mixer(ctx: AudioContext) {
  const master = ctx.createGain()
  master.gain.value = 0
  const guard = ctx.createBiquadFilter()
  guard.type = 'highpass'
  guard.frequency.value = 31
  guard.Q.value = 0.65
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -12
  limiter.knee.value = 8
  limiter.ratio.value = 7
  limiter.attack.value = 0.003
  limiter.release.value = 0.18
  guard.connect(limiter).connect(master).connect(ctx.destination)

  const drive = pressureCycle()
  const mounting=mounts(ctx,guard)
  const warningLine=alarmBus(ctx,guard)
  const alarm=annunciator(ctx,warningLine.input)
  let field:ReturnType<typeof soundscape>|undefined
  try {
    field=soundscape(ctx,guard)
  } catch {
    // A missing spatializer need not silence the engine or the controls.
    console.warn('Spatial flight effects unavailable')
  }
  const abort = new AbortController()
  const samples = new Map<Stem, AudioBuffer>()
  const transient = new Set<AudioBufferSourceNode>()
  const cycle = new Map<AudioBufferSourceNode, GainNode>()
  const last = new Map<string, number>()
  let hull: Track | undefined, motor: Track | undefined, pressure: Track | undefined
  const jets: Track[] = []
  let state = idle,
    enabled = false,
    switchId = 0
  let suspend: ReturnType<typeof setTimeout> | undefined

  function track(stem: Stem, seconds: number, stagger = 0): Track {
    const source = ctx.createBufferSource()
    const level = ctx.createGain()
    const pan = ctx.createStereoPanner()
    const tone = ctx.createBiquadFilter()
    tone.Q.value = 0.45
    level.gain.value = 0
    source.buffer = samples.get(stem)!
    // Both ends have 120 ms of matched material around an equal-power splice.
    // Never loop through the MP3 encoder delay or the end padding.
    source.loop = true
    source.loopStart = 0.12
    source.loopEnd = 0.12 + seconds
    source.connect(tone).connect(level).connect(pan).connect(guard)
    if (stem === 'drive' && field) pan.connect(field.drive)
    source.start(0, source.loopStart + stagger)
    return { source, level, pan, tone }
  }

  function voice(clip: Clip, level: number, rate = 1, pan = 0, delay = 0) {
    const [stem, offset, length] = clips[clip]
    const buffer = samples.get(stem)
    if (!enabled || !buffer || transient.size >= 24) return
    const start = ctx.currentTime + delay
    const source = ctx.createBufferSource()
    const gain = ctx.createGain()
    const position = ctx.createStereoPanner()
    source.buffer = buffer
    source.playbackRate.value = rate
    gain.gain.value = level
    position.pan.value = pan
    if (stem === 'cycle') cycle.set(source, gain)
    source.connect(gain).connect(position).connect(guard)
    source.onended = () => {
      transient.delete(source)
      cycle.delete(source)
      position.disconnect()
    }
    transient.add(source)
    source.start(start, offset, length)
  }

  // Suppress duplicate edges when an input and the corresponding telemetry arrive together.
  function admit(key: string, seconds: number) {
    if (!enabled || ctx.currentTime - (last.get(key) ?? -Infinity) < seconds) return false
    last.set(key, ctx.currentTime)
    return true
  }
  // A pulse can end before the ignition recording reaches full pressure.
  function releaseCycle() {
    for (const [source, gain] of cycle) {
      gain.gain.setTargetAtTime(0, ctx.currentTime, 0.016)
      source.stop(ctx.currentTime + 0.09)
    }
    cycle.clear()
  }
  function combustion(active:boolean) {
    const edge=drive.advance(ctx.currentTime,state.power,active)
    if(!edge)return
    releaseCycle()
    if(edge.phase==='ignite')voice('ignite',.34+.33*Math.sqrt(edge.load),.92+.13*edge.load)
    if(edge.phase==='shutdown')voice('stop',.22+.28*Math.sqrt(edge.load),.95+.065*edge.load)
  }

  function shape(
    track: Track | undefined,
    gain: number,
    speed: number,
    hz: number,
    pan: number,
    lag: number,
  ) {
    if (!track) return
    const now = ctx.currentTime
    track.level.gain.setTargetAtTime(gain, now, lag)
    track.source.playbackRate.setTargetAtTime(speed, now, lag * 1.55)
    track.tone.frequency.setTargetAtTime(hz, now, lag)
    track.pan.pan.setTargetAtTime(pan, now, 0.018)
  }

  function mix(previous?: Controls) {
    const { power, heat } = state
    const load = Math.sqrt(power)
    const rise = power > (previous?.power ?? 0)
    // Different shaft, combustion and pressure responses keep the burn from
    // behaving like a single volume slider. Heat opens the frame's high end.
    shape(hull, 0.22 + 0.07 * heat - 0.055 * load, 1 + 0.09 * heat, 1150 + 1950 * heat, 0, 0.34)
    shape(
      motor,
      power ? 0.17 + 0.69 * load : 0,
      0.69 + 0.39 * load,
      390 + power * 3600,
      0,
      rise ? 0.12 : 0.048,
    )
    shape(
      pressure,
      0.083 * power + 0.11 * heat,
      0.37 + 0.23 * power + 0.11 * heat,
      1450 + 3200 * heat,
      0.03,
      0.19,
    )
    jets.forEach((track, axis) => {
      const f = state.jets[axis]
      const before = previous?.jets[axis] ?? 0
      const jet=jetCurve(axis,f,before)
      shape(track,jet.gain,jet.rate,jet.cutoff,jet.pan,jet.lag)
    })
  }

  async function load(name: Stem) {
    const response = await fetch('./sandbox/audio/' + name + '.mp3', { signal: abort.signal })
    if (!response.ok) throw Error('Cockpit sample unavailable')
    const sound = await ctx.decodeAudioData(await response.arrayBuffer())
    if (abort.signal.aborted) return
    samples.set(name, sound)
    if (name === 'cabin') hull = track(name, 11)
    if (name === 'drive') motor = track(name, 8.4)
    if (name === 'jet') {
      pressure = track(name, 1.9)
      for (const delay of [0.18, 0.75, 1.32]) jets.push(track(name, 1.9, delay))
    }
    mix(state)
  }
  // Failure to decode one layer must not silence the others or interrupt flight.
  const ready = Promise.all((['panel', 'cycle', 'cabin', 'jet', 'drive'] as const).map(stem =>
    load(stem).catch(() => {
      if (!abort.signal.aborted) console.warn('Unable to load cockpit audio:', stem)
    })))
  return {
    ready,
    warn(w?:Warning,inside=false){
      warningLine.listen(inside)
      alarm.sound(enabled?w:undefined)
    },
    frame(tick:Tick,active:boolean,cockpit:boolean,bay?:BayAudio,shake?:Vibration){
      // Observe the accepted controls once per audio frame, even when
      // throttle has remained exactly zero since the last input.
      if(enabled&&samples.has('cycle'))combustion(active)
      if(enabled&&shake)mounting.frame(shake)
      field?.frame(tick,active,cockpit,bay)
    },
    reset(){
      alarm.stop()
      drive.reset()
      mounting.reset()
      field?.reset()
      releaseCycle()
      last.clear()
      for(const s of transient) s.stop(ctx.currentTime+.02)
    },
    play(active: boolean) {
      if(!active){alarm.stop();mounting.reset();drive.reset();releaseCycle()}
      field?.play(active)
      enabled = active
      clearTimeout(suspend)
      master.gain.setTargetAtTime(active ? 0.865 : 0, ctx.currentTime, active ? 0.058 : 0.012)
      if (active) {
        void ctx.resume().catch(() => {})
        mix(state)
      } else {
        for (const s of transient) s.stop(ctx.currentTime + 0.07)
        suspend = setTimeout(() => {
          if (!enabled) void ctx.suspend().catch(() => {})
        }, 100)
      }
    },
    update(next: Controls) {
      const previous = state
      state = next
      if (!enabled) return
      mix(previous)
    },
    click() {
      if (!admit('click', 0.065)) return
      const clip = (['soft', 'press', 'soft', 'latch'] as const)[switchId++ % 4]
      voice(clip, 0.18, 0.78 + Math.random() * 0.12, -0.09)
    },
    cue(kind: Cue) {
      if (!admit(kind, kind === 'warning' ? 1.15 : 0.55)) return
      if (kind === 'lock') {
        voice('valve', 0.28, 1.07, -0.16)
        voice('latch', 0.33, 0.85, 0.14, 0.066)
      } else if (kind === 'success') {
        // Clamps seat on either side, then the pressure equalizes.
        voice('latch', 0.44, 0.59, -0.53)
        voice('latch', 0.46, 0.68, 0.53, 0.105)
        voice('vent', 0.19, 0.48, 0, 0.19)
        voice('press', 0.26, 0.99, 0, 0.54)
      } else {
        // A short pair of relay trips, with no sustained alarm in the cabin.
        for (const t of [0, 0.19]) {
          voice('shut', 0.17, 0.75, 0, t)
          voice('latch', 0.41, 0.54, 0, t + 0.015)
        }
      }
    },
    close() {
      alarm.stop()
      mounting.close()
      field?.close()
      abort.abort()
      clearTimeout(suspend)
      enabled = false
      master.disconnect()
      void ctx.close().catch(() => {})
    },
  }
}

export function cabin() {
  let engine: ReturnType<typeof mixer> | undefined
  let enabled = false,
    closed = false,
    state = idle
  // Opening an output device can block the first flight control. World
  // supplies a gesture earlier, while the flight is still being prepared.
  function open(silent: boolean) {
    if (closed || typeof AudioContext === 'undefined') return
    if (engine) return engine
    let ctx: AudioContext | undefined
    try {
      ctx = new AudioContext({ latencyHint: 'interactive' })
      let next: ReturnType<typeof mixer> | undefined
      if (silent) void ctx.suspend().catch(() => {
        // A denied preflight must leave the next gesture free to retry.
        if (next && engine === next && !enabled) {
          engine = undefined
          next.close()
        }
      })
      next = mixer(ctx)
      next.update(state)
      engine = next
      return engine
    } catch {
      // Leave activation retryable on the next gesture.
      void ctx?.close().catch(() => {})
    }
  }
  function enable() {
    try {
      const active = open(false)
      if (!active) return false
      active.play(true)
      enabled = true
      return true
    } catch {
      return false
    }
  }
  return {
    prime() {
      open(true)
    },
    // Never hold the launch cover for audio, or schedule a timeout that
    // could interrupt a live flight. The normal gesture still enables it.
    prepare(signal: AbortSignal, covered: () => boolean) {
      if (closed || engine || signal.aborted || typeof requestIdleCallback !== 'function') return
      const cancel = () => cancelIdleCallback(task)
      const task = requestIdleCallback(() => {
        signal.removeEventListener('abort', cancel)
        if (!signal.aborted && covered()) open(true)
      })
      signal.addEventListener('abort', cancel, { once: true })
    },
    enable,
    warn(w?:Warning,inside=false){engine?.warn(w,inside)},
    frame(tick:Tick,active:boolean,cockpit:boolean,bay?:BayAudio,shake?:Vibration){
      engine?.frame(tick,active,cockpit,bay,shake)
    },
    reset(){
      state=idle
      engine?.update(idle)
      engine?.reset()
    },
    toggle() {
      if (!enabled) return enable()
      engine?.play(false)
      enabled = false
      return false
    },
    update(throttle: number, jets: readonly number[] = idle.jets, heat = 0) {
      const power = clamp(throttle),
        temperature = clamp(heat)
      const axes = [0, 1, 2].map((i) =>
        Number.isFinite(jets[i]) ? Math.max(-1, Math.min(1, jets[i])) : 0,
      )
      if (
        power === state.power &&
        temperature === state.heat &&
        axes.every((v, i) => v === state.jets[i])
      )
        return
      state = { power, jets: axes, heat: temperature }
      engine?.update(state)
    },
    click() {
      engine?.click()
    },
    cue(kind: Cue) {
      engine?.cue(kind)
    },
    close() {
      closed = true
      enabled = false
      engine?.close()
      engine = undefined
    },
  }
}
