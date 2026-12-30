// Visual-only fixture run. The game consumes real inputs. Hold between
// actions to prevent Playwright transport latency from picking the pose.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { analyse } from './flight-paths.mjs'
import { flightCapture } from './flight-capture.mjs'
import { exposure, saveStrips } from './flight-exposure.mjs'
import { readCanvas } from './renderer-webgpu.mjs'

export const cameraPlan = { rate: 20, legs: [
  { name: 'exterior', frames: 1, plates: [1], target: 2 },
  { name: 'drag', move: [.11, .03], frames: 4, plates: [1, 4], target: 2 },
  { name: 'drag back', move: [-.05, -.02], frames: 4, plates: [2, 4], target: 2 },
  { name: 'cockpit', key: 'KeyC', frames: 24, plates: [3, 7, 24], target: 1 },
  { name: 'chase', key: 'KeyC', frames: 24, plates: [3, 7, 24], target: 2 },
  { name: 'orbit', key: 'KeyM', frames: 90, plates: [7, 16, 31, 44, 55, 90], target: 4 },
  { name: 'orbit drag', move: [-.12, .04], frames: 5, plates: [2, 5], target: 4 },
  { name: 'return', key: 'Digit1', frames: 15, plates: [6, 15], target: 2 },
  { name: 'reverse', key: 'KeyM', frames: 8, plates: [4, 8], target: 4 },
] }

// Serialized into the fixture page after loading. Use both readbacks from
// one command stream, retaining preview evidence even between full plates.
function install(plan, capture, plate, score, exposure) {
  const state = window.__cameraReplay = { ready: false }
  const frames = [], plates = [], faults = [], encodes = []
  const movie = state.movie = { params: plan, frames, plates, faults }
  let probe, previous, older, controller, leg = -1, step
  const fail = error => { state.error = String(error); window.__holdFlight = true }
  function accept({ r }, pixels, depth) {
    const gray = new Uint8Array(256 * 144)
    for (let i = 0, p = 0; i < gray.length; i++, p += 4)
      gray[i] = (54 * pixels[p] + 183 * pixels[p + 1] + 19 * pixels[p + 2]) >> 8
    Object.assign(r, score(previous?.gray ?? gray, gray, 256, 144))
    const last = frames[r.at - 1], prior = frames[r.at - 2]
    if (r.blacks) faults.push({ at: r.at, reasons: ['black block'] })
    if (prior && r.hard > .01 && Math.abs(r.mean - prior.mean) < 2 && Math.abs(r.mean - last.mean) > 6) {
      last.flash = true
      faults.push({ at: last.at, reasons: ['one-frame flash'] })
    }
    const snapshot = { r, gray, depth }
    if (r.blacks || last?.flash || last?.blacks) exposure(previous, older, snapshot, 256, 144, movie.strips ??= [])
    older = previous
    previous = snapshot
  }
  state.advance = () => {
    state.ready = false
    leg++
    step = 0
    window.__holdFlight = false
  }
  window.__beforeFlightFrame = (_, { ctrl, zoom }) => {
    if (leg < 0) return
    controller = ctrl.camera
    // navigation.go ignores a non-finite target. Supply only the lens
    // timestep through the existing fixture, never force the requested view.
    zoom(undefined, 1 / plan.rate)
    window.__flightAnimation = frames.length / plan.rate
    window.__flightPhase = 32 + frames.length
  }
  window.__afterFlightFrame = f => {
    const engine = f.scene.getEngine()
    if (leg < 0) {
      if (f.level !== 2 || f.lumen.count % 32 || f.canvas.dataset.state !== 'ready') return
      // Babylon's pointer inertia reads this separately from the lens.
      engine.getDeltaTime = () => 1000 / plan.rate
      window.__holdFlight = state.ready = true
      return
    }
    const action = plan.legs[leg], at = frames.length, d = f.describe()
    movie.start ??= d
    const { eye, view, projection, fov, sun, t, level, distance, band, film, jitter } = d
    const r = { at, frame: at, ms: performance.now(), t, sim: d.time, alt: f.elev, eye, view, projection,
      fov, sun, level, distance, band, film, jitter, controller, zoomTarget: f.zoomTarget, zoomLeg: leg,
      outputWidth: d.output[0], output: d.output[1], width: d.render[0], internalHeight: d.render[1] }
    if (d.mission !== 'rings') r.planet = f.lens.center.asArray()
    frames.push(r)
    if (action.plates.includes(++step)) {
      const shot = { at, frame: at }
      plates.push(shot)
      encodes.push(plate(engine).then(({ png }) => { shot.png = png }).catch(fail))
    }
    probe ??= capture(engine, 256, 144, accept, fail, 1)
    // Same diagnostic dispatch, buffer and fence as the luma preview.
    probe.enqueue({ r }, f.lumen.targets?.image?.[f.lumen.count & 1])
    if (step < action.frames) return
    window.__holdFlight = true
    if (leg + 1 < plan.legs.length) state.ready = true
    else probe.finish(count => Promise.all(encodes).then(() => {
      if (count !== frames.length) return fail('Incomplete camera previews')
      movie.done = state.ready = true
    }))
  }
}

export async function cameraFilm(page, out, key) {
  const wait = async () => {
    await page.waitForFunction(() => window.__cameraReplay.ready || window.__cameraReplay.error, null, { timeout: 120000 })
    const error = await page.evaluate(() => window.__cameraReplay.error)
    if (error) throw Error(error)
  }
  // Normalise launches that opened on the map, in the cabin or at the plot.
  if (await page.evaluate(() => document.querySelector('main').dataset.view === 'local')) {
    await page.keyboard.press('Digit1')
    await page.waitForFunction(() => document.querySelector('main').dataset.view === 'flight')
  }
  await page.keyboard.press('Digit1')
  await page.evaluate('(' + install + ')(' + [JSON.stringify(cameraPlan), flightCapture, readCanvas, analyse, exposure].join(',') + ')')
  await wait()
  const { width, height } = page.viewportSize()
  let down = false
  for (const action of cameraPlan.legs) {
    if (action.move) {
      if (!down) {
        await page.mouse.move(width / 2, height / 2)
        await page.mouse.down()
        down = true
      }
      await page.mouse.move(width * (.5 + action.move[0]), height * (.5 + action.move[1]))
    } else if (down) { await page.mouse.up(); down = false }
    if (action.key) await page.keyboard.press(action.key)
    await page.evaluate(() => window.__cameraReplay.advance())
    await wait()
  }
  const movie = await page.evaluate(() => window.__cameraReplay.movie)
  movie.directory = key + '-camera'
  const dir = join(out, movie.directory)
  mkdirSync(dir, { recursive: true })
  await saveStrips(movie, dir)
  for (const p of movie.plates) {
    p.name = 'waypoint-' + p.at + '.png'
    writeFileSync(join(dir, p.name), Buffer.from(p.png, 'base64'))
    delete p.png
  }
  return movie
}

// Fail a silent input or a skipped film submission even when both builds
// missed it. Matching pictures at the wrong camera do not establish coverage.
export function cameraProof(job, movie) {
  assert(movie?.done && movie.start.mission === job.mission && movie.start.backend === 'webgpu', 'Incomplete camera replay')
  assert.deepEqual(movie.params, cameraPlan, 'Changed camera controls')
  const { frames, plates } = movie
  const expected = []
  const vector = (values, n) => values?.length === n && values.every(Number.isFinite)
  let first = 0
  for (const [leg, action] of cameraPlan.legs.entries()) {
    const end = first + action.frames
    for (const i of action.plates) expected.push(first + i - 1)
    for (let i = first; i < end; i++) {
      const f = frames[i]
      assert(f?.at === i && f.frame === i && f.zoomLeg === leg && f.zoomTarget === action.target &&
        f.film === frames[0].film + i && f.t === movie.start.t && f.sim === i / cameraPlan.rate &&
        vector(f.view, 16) && vector(f.projection, 16) && vector(f.eye, 3) && vector(f.sun, 3) && vector(f.jitter, 2) &&
        [f.t, f.alt, f.level, f.fov, f.distance, f.mean, f.detail, f.hard].every(Number.isFinite),
        'Missed frame or input at ' + action.name + ' ' + i)
    }
    const last = frames[end - 1]
    if (action.move) assert(!frames[first - 1].view.every((n, i) => last.view[i] === n), 'No camera movement at ' + action.name)
    if (action.name === 'cockpit') assert(last.band === 'cockpit' && last.controller === 'pilot', 'Missed cockpit')
    if (action.name === 'chase') assert(last.band === 'ship' && last.controller === 'chase', 'Missed chase')
    if (action.name === 'orbit') assert(last.band === 'orbit', 'Missed orbit')
    if (action.key) assert(action.target !== frames[first].level && last.level !== frames[first].level,
      'Missing transition at ' + action.name)
    first = end
  }
  assert(frames.length === first && plates.every(p => p.frame === p.at && p.name === 'waypoint-' + p.at + '.png'),
    'Incomplete camera pictures')
  assert.deepEqual(plates.map(p => p.at), expected, 'Missing camera picture')
  return plates.map(p => p.name)
}
