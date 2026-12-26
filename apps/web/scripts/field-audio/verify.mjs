// Decode the shipped files in Chromium without speakers or an autoplay grant.
// Compare the actual wrap against uninterrupted playback through its guard.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const field =
  process.argv[2] ?? fileURLToPath(new URL('../../public/sandbox/audio/field/', import.meta.url))
const read = (file) => readFileSync(resolve(field, file))
const { clips } = JSON.parse(read('manifest.json'))
const files = new Set(Object.values(clips).map((c) => c.file))

async function inspect({ base64, cues, sampleRate }) {
  const data = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
  const decoder = new OfflineAudioContext(2, 128, sampleRate)
  const buffer = await decoder.decodeAudioData(data.buffer)
  const { length, numberOfChannels } = buffer
  const db = (power) => 10 * Math.log10(Math.max(1e-18, power))
  const frame = (seconds) => Math.round(sampleRate * seconds)
  async function compare(cue, rate) {
    const ctx = new OfflineAudioContext(4, frame(0.1), sampleRate)
    const merger = ctx.createChannelMerger(4)
    merger.connect(ctx.destination)
    for (let i = 0; i < 2; i++) {
      const source = ctx.createBufferSource()
      const split = ctx.createChannelSplitter(2)
      source.buffer = buffer
      source.loop = !!i
      source.loopStart = cue.start
      source.loopEnd = cue.start + cue.duration
      source.playbackRate.value = rate
      source.connect(split)
      split.connect(merger, 0, 2 * i)
      split.connect(merger, 1, 2 * i + 1)
      // Both play the last 55 ms of the ring. Then one continues into
      // matching material in the guard and the other wraps to loopStart.
      source.start(0, source.loopEnd - 0.055)
    }
    const output = await ctx.startRendering()
    let error = 0,
      energy = 0
    for (let i = 0; i < 2; i++) {
      const a = output.getChannelData(i),
        b = output.getChannelData(i + 2)
      for (let j = frame(0.055 / rate); j < a.length; j++) {
        error += (a[j] - b[j]) ** 2
        energy += a[j] * a[j]
      }
    }
    if (!energy) throw Error('Silent loop guard')
    return db(error / energy)
  }
  const results = []
  for (const [name, cue] of cues) {
    const start = frame(cue.start),
      end = frame(cue.start + cue.duration)
    const n = end - start
    if (start < frame(0.08) || end > length - frame(0.08)) throw Error('Truncated ' + name)
    let power = 0,
      peak = 0,
      first = n,
      last = 0
    for (let c = 0; c < numberOfChannels; c++) {
      const x = buffer.getChannelData(c)
      for (let i = 0; i < n; i++) {
        const value = x[start + i] * cue.gain
        power += value * value
        peak = Math.max(peak, Math.abs(value))
        if (Math.abs(value) > 0.009) {
          first = Math.min(first, i)
          last = Math.max(last, i)
        }
      }
    }
    const seam = []
    if (cue.loop) for (const rate of [0.7, 1, 1.36]) seam.push(await compare(cue, rate))
    results.push({
      name,
      rms: db(power / (n * numberOfChannels)),
      peak: db(peak * peak),
      first: first / sampleRate,
      tail: (n - last) / sampleRate,
      seam,
    })
  }
  return { results, channels: numberOfChannels, length }
}

const browser = await chromium.launch({ channel: process.env.GRAVITY_BROWSER ?? 'chrome' })
try {
  const page = await browser.newPage()
  for (const sampleRate of [44100, 48000]) {
    let decoded = 0
    const events = [],
      loops = []
    for (const file of files) {
      const cues = Object.entries(clips).filter(([, c]) => c.file === file)
      const { results, channels, length } = await page.evaluate(inspect, {
        base64: read(file).toString('base64'),
        cues,
        sampleRate,
      })
      decoded += length * channels
      for (const row of results) {
        const { name, rms, peak, first, tail, seam } = row
        assert.ok(peak < -0.5 && peak > -10, name + ' peak ' + peak + ' dBFS')
        if (clips[name].loop) {
          assert.equal(channels, 2)
          assert.ok(Math.abs(rms + 19) < 0.5, name + ' bed level ' + rms + ' dBFS')
          assert.ok(Math.max(...seam) < -40, name + ' join error ' + JSON.stringify(seam))
          loops.push(row)
        } else {
          assert.ok(peak > -4, name + ' transient peak ' + peak + ' dBFS')
          assert.ok(
            first < 0.065 && tail > 0.015,
            name + ' onset and decay ' + JSON.stringify([first, tail]),
          )
          events.push(row)
        }
      }
    }
    const worst = Math.max(...loops.flatMap((c) => c.seam))
    const delay = Math.max(...events.map((c) => c.first)) * 1000
    const peak = Math.max(...events.concat(loops).map((c) => c.peak))
    console.log(
      sampleRate +
        ' Hz, ' +
        decoded +
        ' channel samples, ' +
        loops.length +
        ' loops, ' +
        events.length +
        ' shots, highest peak ' +
        peak.toFixed(2) +
        ' dBFS, maximum attack delay ' +
        delay.toFixed(1) +
        ' ms, worst rendered join error ' +
        worst.toFixed(1) +
        ' dB',
    )
    assert.ok(decoded < 14000000, 'Decoded sample budget exceeded')
  }
} finally {
  await browser.close()
}
