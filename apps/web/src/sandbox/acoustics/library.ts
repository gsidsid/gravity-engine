import type { Loop } from './flight.ts'
import type { Shot } from './events.ts'

export type Sample = Loop | Shot
type Clip = { file: string; start: number; duration: number; loop: boolean; gain: number }
export type Recording = Clip & { buffer: AudioBuffer }
type Catalog = { version: 1; clips: Partial<Record<Sample, Clip>> }
const field = './sandbox/audio/field/'

function usable(c: Clip) {
  return (
    typeof c.file === 'string' &&
    /^[a-z0-9_-]+\.mp3$/i.test(c.file) &&
    Number.isFinite(c.start) &&
    c.start >= 0 &&
    c.start < 180 &&
    Number.isFinite(c.duration) &&
    c.duration > 0 &&
    c.duration <= 60 &&
    Number.isFinite(c.gain) &&
    c.gain > 0 &&
    c.gain <= 4 &&
    typeof c.loop === 'boolean'
  )
}

/** Mission-scoped demand, cabin-scoped cache. Several zones of the same
 * recording share one fetch, decode and AudioBuffer. No orbital preload. */
export function recordings(ctx: BaseAudioContext, available: (sample: Sample) => void) {
  const abort = new AbortController()
  const signal = abort.signal
  const files = new Map<string, Promise<AudioBuffer | undefined>>()
  const jobs = new Map<Sample, Promise<void>>()
  const clips = new Map<Sample, Recording>()
  let manifest: Promise<Catalog['clips']> | undefined

  async function read(file: string) {
    const response = await fetch(field + file, { signal })
    if (!response.ok) throw Error('Unavailable field recording')
    return response
  }
  async function catalog() {
    try {
      const data: Catalog = await (await read('manifest.json')).json()
      if (data.version !== 1 || !data.clips || typeof data.clips !== 'object')
        throw Error('Invalid catalog')
      return data.clips
    } catch {
      if (!signal.aborted) console.warn('Field recording manifest unavailable')
      return {}
    }
  }
  async function decode(file: string) {
    try {
      const raw = await (await read(file)).arrayBuffer()
      if (signal.aborted || raw.byteLength > 4 * 1024 * 1024) return
      return await ctx.decodeAudioData(raw)
    } catch {
      if (!signal.aborted) console.warn('Unable to decode field recording:', file)
    }
  }
  async function resolve(name: Sample) {
    const index = await (manifest ??= catalog())
    const clip = index[name]
    if (signal.aborted || !clip || !usable(clip)) return
    let decoded = files.get(clip.file)
    if (!decoded) {
      decoded = decode(clip.file)
      files.set(clip.file, decoded)
    }
    const buffer = await decoded
    if (
      !buffer ||
      signal.aborted ||
      clip.start + clip.duration > buffer.duration + 1 / buffer.sampleRate
    )
      return
    clips.set(name, { ...clip, buffer })
    // Start a persistent emitter in the *current* scene. There is no
    // backlog of transient sounds to play after a slow network response.
    if (clip.loop) available(name)
  }
  return {
    request(name: Sample) {
      if (!signal.aborted && !jobs.has(name)) jobs.set(name, resolve(name))
    },
    get(name: Sample) {
      return clips.get(name)
    },
    async ready() {
      await Promise.all(jobs.values())
    },
    close() {
      abort.abort()
      files.clear()
      jobs.clear()
      clips.clear()
    },
  }
}
