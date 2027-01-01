import assert from 'node:assert/strict'
import test from 'node:test'
import { transitionPictures, verifyTransitions } from '../scripts/raysynapse-transitions.mjs'

// Deliberately leave noisy padding at the end of each WebGPU row.
function image(color, bgra = false) {
  const w = 160, h = 90, stride = 768, bytes = new Uint8Array(stride * h).fill(137)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [r, g, b] = color(x, y)
    bytes.set(bgra ? [b,g,r,255] : [r,g,b,255], y * stride + x * 4)
  }
  return { w, h, stride, bytes, bgra }
}
const surface = image((x, y) => [100 + x % 16, 128, 92 + y % 32])
function inspect(frames) {
  const check = transitionPictures()
  for (const [i, { picture = surface, ...fields }] of frames.entries()) {
    const { w, h, stride, bytes, bgra } = picture, display = w + 'x' + h
    check.sample({ id: i + 1, action: 'flight', grid: display, viewport: display, display, w, h,
      clock: i / 20, level: 2, band: 'ship', camera: 'track', ...fields }, bytes, stride, bgra)
  }
  return check.report()
}

test('dim scenes, smooth motion and intentional camera cuts stay valid', () => {
  const dark = image((x, y) => [0, (x + y) % 3, 2], true)
  const report = inspect([{}, { picture: dark, band: 'cockpit', camera: 'pilot' }, {}])
  assert.deepEqual(report.errors, [])
  const motion = Array.from({ length: 9 }, (_, t) => ({
    picture: image(x => (x < 45 + t * 8 ? [0,1,2] : [135,146,150])),
  }))
  assert.deepEqual(inspect(motion).errors, [])
  const swapped = image((x, y) => [100 + x % 16, 128, 92 + y % 32], true)
  assert.equal(inspect([{}, { picture: swapped }]).steps[0].repeats, 1)
})

test('uniform output fails even at a cut, but stars missed by the sample grid survive', () => {
  for (const color of [[0,0,0], [255,0,255]]) {
    const picture = image(() => color)
    assert.match(inspect([{}, { picture, camera: 'pilot' }]).errors.join(), /#2 uniform picture/)
  }
  const bytes = new Uint8Array(1280 * 180)
  bytes[0] = 255
  assert.deepEqual(inspect([{ picture: { w: 320, h: 180, stride: 1280, bytes } }]).errors, [])
})

test('a vanished block or flash needs evidence from both adjacent submissions', () => {
  const block = image((x, y) => x >= 35 && x < 43 && y >= 18 && y < 26 ?
    [0,0,0] : [100 + x % 16, 128, 92 + y % 32])
  const flash = image((x, y) => [x % 8, 245, y % 8])
  for (const picture of [block, flash]) {
    assert.match(inspect([{}, { picture }, {}]).errors.join(), /#2 one-frame/)
    assert.deepEqual(inspect([{}, { picture }, { picture }]).errors, [])
  }
})

test('repeated pictures must span a moving lens or an advancing simulation', () => {
  const held = Array.from({ length: 8 }, () => ({ clock: 0 }))
  assert.deepEqual(inspect(held).errors, [])
  assert.deepEqual(inspect([{}, {}, {}, {}]).errors, [])
  assert.match(inspect([{}, {}, {}, {}, {}]).errors.join(), /stale/)
  assert.match(inspect(held.map((f, i) => ({ ...f, level: 2 + i / 10 }))).errors.join(), /stale/)
})

test('the native draw, internal grid and submitted output must agree across a resize', () => {
  const picture = { w: 1281, h: 721, stride: 5376, bytes: new Uint8Array(5376 * 721) }
  picture.bytes[0] = 255
  const reduced = { picture, grid: '859x484', viewport: '859x484' }
  assert.deepEqual(inspect([{}, reduced, {}]).errors, [])
  const dense = { w: 1919, h: 1079, stride: 7680, bytes: new Uint8Array(7680 * 1079) }
  dense.bytes[0] = 255
  const half = { picture: dense, grid: '960x540', viewport: '960x540' }
  assert.deepEqual(inspect([{}, reduced, half, {}]).errors, [])
  assert.match(inspect([{}, { ...half, viewport: '959x539' }]).errors.join(), /wrong grid/)
  assert.match(inspect([{}, { ...reduced, viewport: '641x361', grid: '641x361' }]).errors.join(), /wrong grid/)
  for (const mismatch of [{ viewport: '1281x721' }, { display: '1280x720' }, { grid: '858x484', viewport: '858x484' }])
    assert.match(inspect([{}, { ...reduced, ...mismatch }]).errors.join(), /wrong grid/)
  assert.match(inspect([{}, { id: 3 }]).errors.join(), /missing submission/)
})

test('camera metadata alone cannot stand in for a changed view or an active clock', () => {
  const frame = (clock, level = 2) => ({ clock, fuel: 100 - clock, status: 'Coasting', display: '1280x720',
    level, band: level === 1 ? 'cockpit' : level === 4 ? 'orbit' : 'ship', pixels: btoa(String.fromCharCode(clock * 25, 1, 2)) })
  const actions = ['ready','turn','cockpit','chase','orbit','return','retina','density','desktop']
  const steps = actions.map((action, i) => ({ action, frames: 6, moves: 4,
    pictures: [frame(i), frame(i + 1, action === 'cockpit' ? 1 : action === 'orbit' ? 4 : 2)] }))
  steps[6].pictures[1].display = '2026x1154'
  steps[7].pictures[1].display = '1013x577'
  const verify = () => verifyTransitions('station', { steps, width: 1, height: 1 })
  verify()
  steps[7].pictures[1].display = '2026x1154'
  assert.throws(verify, /Stale display after density/)
  steps[7].pictures[1].display = '1013x577'
  steps[2].pictures[1].pixels = steps[2].pictures[0].pixels
  assert.throws(verify, /No visible camera/)
  steps[1].pictures[1].clock = steps[1].pictures[0].clock
  assert.throws(verify, /Clock stopped/)
})
