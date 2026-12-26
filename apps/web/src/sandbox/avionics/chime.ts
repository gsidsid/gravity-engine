import type { Warning } from './alerts.ts'

// The audio clock sets cadence independently of frame rate and time warp.
// Both scheduled and sounding notes stop on pause, mute or acknowledgement.
export function annunciator(ctx: AudioContext, output: AudioNode) {
  const voices = new Map<OscillatorNode, GainNode>()
  let code: Warning['code'] | undefined, due = 0
  function stop() {
    const now = ctx.currentTime
    for (const [voice, level] of voices) {
      level.gain.cancelScheduledValues(now)
      level.gain.setTargetAtTime(0, now, .005)
      voice.stop(now + .022)
    }
    voices.clear()
    code = undefined
    due = 0
  }
  function sound(w?: Warning) {
    if (w?.code !== code) stop()
    if (!w || w.acknowledged || w.quiet || ctx.currentTime < due || ctx.state !== 'running') return
    code = w.code
    const urgent = w.urgent
    const notes = code === 'terrain' ? [848, 1175, 848] :
      urgent ? [988, 740, 494] : code === 'low' || code === 'gear' ? [552, 738] : [660, 440]
    const spacing = urgent ? .118 : .185
    due = ctx.currentTime + (urgent ? 1.45 : 8)
    notes.forEach((hz, i) => {
      const at = ctx.currentTime + i * spacing, duration = spacing * .88
      const voice = ctx.createOscillator(), level = ctx.createGain()
      voice.type = 'sine'
      voice.frequency.value = hz
      level.gain.value = 0
      level.gain.setValueAtTime(0, at)
      level.gain.linearRampToValueAtTime(urgent ? .136 : .09, at + .009)
      level.gain.exponentialRampToValueAtTime(.0001, at + duration)
      voice.connect(level).connect(output)
      voices.set(voice, level)
      voice.onended = () => {
        voices.delete(voice)
        voice.disconnect()
        level.disconnect()
      }
      voice.start(at)
      voice.stop(at + duration + .006)
    })
  }
  return { sound, stop }
}
