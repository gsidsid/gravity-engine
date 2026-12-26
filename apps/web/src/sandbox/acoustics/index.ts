import type { Tick } from '../simulation/schema.ts'
import { events, sameFlight, type Excitation, type Shot, type Strike } from './events.ts'
import { layers, listen, type BayAudio, type Layer, type Listening, type Loop } from './flight.ts'
import { recordings, type Recording } from './library.ts'
import { interlock } from './lockout.ts'
import { acoustics, impulse } from './space.ts'

export type { BayAudio } from './flight.ts'

type Voice = { source: AudioBufferSourceNode; level: GainNode }
type Track = Voice & { tone: BiquadFilterNode; balance: StereoPannerNode; compensation: number }
const audible = 0.002

function automate(ctx: BaseAudioContext, track: Track, setting: Layer) {
  const now = ctx.currentTime
  track.level.gain.setTargetAtTime(setting.gain * track.compensation, now, 0.068)
  track.tone.frequency.setTargetAtTime(Math.min(setting.tone, 0.48 * ctx.sampleRate), now, 0.085)
  track.source.playbackRate.setTargetAtTime(setting.rate, now, 0.15)
  track.balance.pan.setTargetAtTime(setting.pan, now, 0.046)
}
function fade(ctx: BaseAudioContext, voice: Voice) {
  voice.level.gain.setTargetAtTime(0, ctx.currentTime, 0.012)
  voice.source.stop(ctx.currentTime + 0.084)
}

/** Optional sink for the live flight. Reuses the cockpit's context, master
 * gain, subsonic guard and limiter. Does not advance or mutate the solver. */
export function soundscape(ctx: BaseAudioContext, output: AudioNode) {
  const room = acoustics(ctx, output)
  const sirens=interlock(ctx,room.field)
  const loops = new Map<Loop, Track>()
  const shots = new Set<Voice>()
  const responses = new Map<Excitation, AudioBuffer>()
  const emitters: PannerNode[] = []
  const library = recordings(ctx, (id) => update(id as Loop))
  const cutoff = (hertz: number) => Math.min(hertz, 0.48 * ctx.sampleRate)
  let enabled = false,
    closed = false
  let previous: Listening | undefined
  let current: Partial<Record<Loop, Layer>> = {}
  let movingUntil = 0,
    nextMix = 0
  let running = false

  function pointSource() {
    const source = ctx.createPanner()
    source.panningModel = 'HRTF'
    source.rolloffFactor = 0
    return source
  }

  function start(clip: Recording, setting: Layer): Track {
    const source = ctx.createBufferSource()
    const level = ctx.createGain()
    level.gain.value = 0
    const balance = ctx.createStereoPanner()
    balance.pan.value = setting.pan
    const tone = ctx.createBiquadFilter()
    tone.frequency.value = cutoff(setting.tone)
    tone.Q.value = -3
    source.buffer = clip.buffer
    source.playbackRate.value = setting.rate
    source.loop = true
    source.loopStart = clip.start
    source.loopEnd = clip.start + clip.duration
    source.connect(tone).connect(level).connect(balance).connect(room.field)
    source.onended = () => balance.disconnect()
    const phase = ((previous?.time ?? 0) * setting.rate) % clip.duration
    source.start(ctx.currentTime, clip.start + phase)
    return { source, level, tone, balance, compensation: clip.gain }
  }

  function update(key: Loop) {
    let track = loops.get(key)
    const desired = current[key]
    if (!enabled || !desired || desired.gain < audible) {
      if (track) {
        fade(ctx, track)
        loops.delete(key)
      }
      return
    }
    if (!track) {
      const clip = library.get(key)
      if (!clip?.loop) return
      track = start(clip, desired)
      loops.set(key, track)
    }
    automate(ctx, track, desired)
  }

  function playHit(hit: Strike, f: Listening) {
    // Reserve headroom for the contact sequence even in heavy weather.
    // A previous planetary flight must not change what plays in vacuum.
    if (shots.size >= (f.ended ? 18 : 10) || (!f.air && hit.sound !== 'plate')) return
    const { sound, gain, rate, pan, delay, point } = hit
    let buffer: AudioBuffer,
      start = 0,
      duration: number,
      compensation = 1
    if (sound === 'glass' || sound === 'plate') {
      const response = responses.get(sound) ?? impulse(ctx, sound)
      responses.set(sound, response)
      buffer = response
      duration = buffer.duration
    } else {
      const zone = library.get(sound)
      if (!zone || zone.loop) return
      ;({ buffer, start, duration, gain: compensation } = zone)
    }
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.playbackRate.value = rate
    const level = ctx.createGain()
    level.gain.value = compensation * gain
    const tone = ctx.createBiquadFilter()
    const outdoor = sound === 'splash' || sound === 'bay' || sound === 'thunder' || sound === 'skid'
    tone.frequency.value = cutoff(outdoor && f.cockpit ? 3100 : point && !f.cockpit ? 4900 : 16000)
    tone.Q.value = -3
    const voice = { source, level }
    shots.add(voice)
    const emitter = point ? (emitters.pop() ?? pointSource()) : undefined
    let position: PannerNode | StereoPannerNode
    if (point && emitter) {
      emitter.positionX.value = point[0]
      emitter.positionY.value = point[1]
      emitter.positionZ.value = point[2]
      position = emitter
    } else {
      position = ctx.createStereoPanner()
      position.pan.value = pan
    }
    source.connect(tone).connect(level).connect(position).connect(room.field)
    source.onended = () => {
      shots.delete(voice)
      level.disconnect()
      position.disconnect()
      if (emitter && !closed && emitters.length < 6) emitters.push(emitter)
    }
    // Keep sparse taps in time order if several fell between two frames.
    // Contacts and other immediate edges never wait for that short window.
    const offset = hit.at < f.time ? Math.max(0, 0.026 - (f.time - hit.at)) : 0
    source.start(ctx.currentTime + delay + offset, start, duration)
  }

  function warm(f: Listening, mix: Record<Loop, Layer>) {
    if (!f.air) return
    // Let the browser load its binaural impulse database alongside the first
    // air samples, before the first canopy tap needs to render synchronously.
    if (!emitters.length) emitters.push(pointSource())
    for (const key of Object.keys(mix) as Loop[]) if (mix[key].gain >= audible) library.request(key)
    // Pre-roll impacts while on approach. A late decode must not replay
    // either contact or a door strike from another lane.
    const upcoming: Shot[] = ['clank', 'chain', 'creak']
    if (f.height < 2500) {
      if (f.water) upcoming.push('splash')
      else upcoming.push('touchdown', 'suspension', 'latch', 'crash', 'skid')
    }
    if (f.port || f.near) {
      upcoming.push('bay', 'latch')
      library.request('hydraulics')
    }
    if (f.heat || f.hot) upcoming.push('thermal')
    if (f.rain > 0.4) upcoming.push('thunder')
    for (const shot of upcoming) library.request(shot)
  }

  function reset() {
    previous = undefined
    running = false
    movingUntil = nextMix = 0
    current = {}
    for (const track of loops.values()) fade(ctx, track)
    loops.clear()
    for (const shot of shots) fade(ctx, shot)
    shots.clear()
    sirens.reset()
    room.reset()
  }

  return {
    drive: room.drive,
    ready: library.ready,
    play(active: boolean) {
      if (closed || active === enabled) return
      enabled = active
      if (!enabled) reset()
    },
    frame(tick: Tick, active: boolean, cockpit: boolean, bay?: BayAudio) {
      if (!enabled) return
      const f = listen(tick, cockpit, bay)
      if (previous && !sameFlight(previous, f)) reset()
      const prior = previous
      const { moving, hits } = events(prior, f, active)
      previous = f
      const now = ctx.currentTime
      if (moving) movingUntil = now + 0.14
      const motor = now < movingUntil && (active || f.landed)
      const priming = f.landed && f.warning>0 && !!prior && f.doorTime>prior.doorTime
      const audibleScene = (active && !f.ended) || motor || priming
      // Edge handling always runs, including the very first stopped frame.
      // Continuous automation has its own bounded control rate.
      if (
        hits.length ||
        audibleScene !== running ||
        !prior ||
        cockpit !== prior.cockpit ||
        now >= nextMix
      ) {
        if (audibleScene || hits.length) room.configure(f)
        if (prior && f.berth!==prior.berth) sirens.reset()
        sirens.frame(f,audibleScene)
        for (const hit of hits) playHit(hit, f)
        nextMix = now + 1 / 35
        running = audibleScene
        if (!f.air) {
          current = {}
          for (const key of loops.keys()) update(key)
          return
        }
        const mix = layers(f, motor)
        if (!f.ended) warm(f, mix)
        current = !audibleScene
          ? {}
          : f.ended
            ? { machinery: mix.machinery, hydraulics: mix.hydraulics }
            : mix
        for (const key of Object.keys(mix) as Loop[]) update(key)
      }
    },
    reset,
    close() {
      if (closed) return
      enabled = false
      closed = true
      reset()
      library.close()
      room.close()
      responses.clear()
      emitters.length = 0
    },
  }
}
