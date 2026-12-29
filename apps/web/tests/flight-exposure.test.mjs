import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import sharp from 'sharp'
import { describeAlert, exposure, saveStrips, visualAlerts } from '../scripts/flight-exposure.mjs'
import { analyse } from '../scripts/flight-paths.mjs'

const w = 64, h = 40
const view = Array.from({ length: 16 }, (_, i) => Number(i % 5 === 0))
const projection = view.with(0, 2).with(5, 2).with(11, -1)
function picture(mean, z = 0) {
  return { r: { planet: [0, 0, -1.2], view, projection, mean },
    gray: new Uint8Array(w * h).fill(mean), depth: new Float32Array(w * h).fill(z) }
}

test('every black tile survives the top-five jump limit, with depth and actual limb crossing required', () => {
  const before = picture(170), now = picture(0)
  Object.assign(now.r, analyse(before.gray, now.gray, w, h))
  const blocks = now.r.blacks, count = blocks * 64
  assert(blocks > 5 && now.r.blackTiles.length === blocks)
  exposure(before, null, now, w, h)
  assert.equal(now.r.blackExposure.space, 0, 'Darkness at an unchanged pose is not evidence of space')
  now.r.planet = [20, 0, -5]
  exposure(before, null, now, w, h)
  assert.equal(now.r.blackExposure.space, count)
  now.depth[8 * w + 8] = -3
  now.depth[8 * w + 9] = 10
  exposure(before, null, now, w, h)
  assert.deepEqual(now.r.blackExposure, { space: count - 2, ship: 1, surface: 1, otherSky: 0, unknown: 0 })
  delete now.depth
  exposure(before, null, now, w, h)
  assert.equal(now.r.blackExposure.unknown, count)
  assert.equal(now.r.blacks, blocks)
})

test('a flash supported by foreground, cloud, surface or missing depth keeps its raw event', () => {
  const prior = picture(100, 50), middle = picture(138), next = picture(100, 50)
  middle.r.flash = true
  function pulse() {
    exposure(middle, prior, next, w, h)
    assert(middle.r.flash)
    return middle.r.flashExposure.pulse
  }
  assert.equal(pulse().skyEdge, 1)
  middle.surface = prior.depth
  assert.equal(pulse().cloudEdge, 1)
  middle.depth.fill(-1)
  assert.equal(pulse().shipEdge, 1)
  middle.depth.fill(50)
  assert.equal(pulse().surface, 1)
  assert.equal(middle.r.flashExposure.rebound, 1)
  delete middle.depth
  assert.equal(pulse().unknown, 1)
})

test('an edge moving monotonically across the image can change the mean without a local brightness reversal', () => {
  const prior = picture(100), middle = picture(120), next = picture(100)
  prior.gray.fill(140, 0, w * h / 2)
  prior.gray.fill(60, w * h / 2)
  next.gray.fill(60, 0, w * h / 2)
  next.gray.fill(140, w * h / 2)
  middle.r.flash = true
  exposure(middle, prior, next, w, h)
  assert.equal(middle.r.flashExposure.rebound, 0)
  assert.equal(middle.r.flashExposure.pulse.sky, 1)
})

test('a nearby return supplies context, never a pose match or a cleared alert', () => {
  const frames = [95, 110, 140, 155, 110.3].map((distance, at) => ({
    at, distance, fov: .7, view, eye: [0, distance, 0], t: 0, controller: 'chase',
    zoomLeg: at < 3 ? 1 : 2, mean: at === 1 ? 109 : 100, detail: 2, flash: at === 1,
  }))
  const [event] = visualAlerts(frames)
  assert.equal(event.revisit.at, 4)
  assert.equal(event.kind, 'one-frame flash')
  assert.match(describeAlert(event), /return at 4/)
  frames[4].t++
  assert.equal(visualAlerts(frames)[0].revisit, undefined)
})

test('an orbital flash retains the conservative gap only for fully disjoint sea-level views', () => {
  const frames = [-.2, 0, .18].map((angle, at) => {
    const s = Math.sin(angle), c = Math.cos(angle)
    return { at, t: 0, controller: 'chase', flash: at === 1, mean: at === 1 ? 110 : 100,
      planet: [1.05 * s, 0, -1.05 * c], projection,
      view: view.with(0,c).with(2,-s).with(8,s).with(10,c) }
  })
  const alert = () => visualAlerts(frames)[0]
  const [before, after] = alert().groundGapKm
  assert.ok(before > 120 && before < 130 && after === before - 20)
  assert.match(describeAlert(alert()), /sea-level footprints/)
  frames[0].t = 1
  assert.equal(alert().groundGapKm, undefined)
  frames[0].t = 0
  frames[0].projection = projection.with(8, 10)
  assert.equal(alert().groundGapKm, undefined)
  frames[0] = { ...frames[1], flash: false }
  assert.equal(alert().groundGapKm, undefined)
  assert.equal(alert().kind, 'one-frame flash')
})

test('previews retain detector samples in chronological order, bounded to four per recording', async t => {
  const out = mkdtempSync(join(tmpdir(), 'exposure-'))
  t.after(() => rmSync(out, { recursive: true, force: true }))
  const frames = Array.from({ length: 7 }, (_, i) => ({ frame: i, flash: true, mean: i % 2 ? 120 : 40 }))
  const samples = frames.map(r => ({ r, gray: new Uint8Array(256 * 144).fill(r.mean) }))
  const strips = []
  for (let i = 1; i < 6; i++) exposure(samples[i], samples[i - 1], samples[i + 1], 256, 144, strips)
  assert.equal(strips.length, 4)
  const movie = { frames, strips }
  await saveStrips(movie, out)
  assert.equal(movie.strips, undefined)
  assert.equal(frames[5].strip, undefined)
  const raw = await sharp(join(out, frames[1].strip)).extractChannel(0).raw().toBuffer()
  assert.equal(raw.length, 768 * 144)
  assert.deepEqual([raw[0], raw[256], raw[512]], [40, 120, 40])
})
