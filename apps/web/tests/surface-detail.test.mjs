import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { trackFlight } from '../src/sandbox/renderer/motionDetail.ts'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Scene } from '@babylonjs/core/scene.js'
import { grain } from '../src/sandbox/simulation/survey.ts'
import { fading, flightSharpness, look, reach, sharpen } from '../src/sandbox/view/detail.ts'
import { inSight, sight } from '../src/sandbox/land/footprint.ts'
import { gravelBed, litterTexels, strew } from '../src/sandbox/land/gravel.ts'
import {
  coarsest,
  iceFields,
  largest,
  least,
  row,
  side,
  smallest,
  splitFor,
  stonePrefix,
  stride,
  top,
  widest,
} from '../src/sandbox/land/rubble.ts'
import {
  bladeBytes,
  bladeRange,
  bladeShare,
  channels,
  lawnReach,
  levels,
  shareAt,
  sow,
  span,
  steps,
  stretchFor,
  thinning,
} from '../src/sandbox/genesis/pasture.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { createBoulders } = await import('../src/sandbox/land/boulders.ts')
hooks.deregister()

// Pilot lens at the flight seat in view/dolly.ts.
const fov = 1.08
const pixel = (2 * Math.tan(fov / 2)) / 1080

test('the first useful width comes from the same pitch and cutoff as the flight worker', () => {
  const rust = readFileSync(new URL('../../worker/src/planet/stones.rs', import.meta.url), 'utf8')
  const rubble = readFileSync(
    new URL('../../../crates/environment/src/planet/rubble.rs', import.meta.url),
    'utf8',
  )
  const pitch = Number(rust.match(/const LARGEST_M: f64 = ([\d.]+);/)[1])
  const fraction = Number(rubble.match(/if pitch \* ([\d.]+) < least_m/)[1])
  assert.equal(pitch * fraction, largest)
  assert.ok(coarsest < top)
  assert.ok(least * 2 ** coarsest <= largest)
  assert.ok(least * 2 ** (coarsest + 1) > largest)
  look(fov, 1080)
  const min = smallest(splitFor())
  assert.ok(Math.abs(min / pixel - fading.to / flightSharpness) < 1e-6)
  assert.ok(0.5 / 50 > min && 0.5 / 50 < smallest(1))
  assert.ok(Math.abs(reach(least) - side * splitFor()) < 1e-6)
})

test('only a glacier needs 512 m roots, including ice on a non-polar chart', () => {
  const source = readFileSync(new URL('../../worker/src/planet/seracs.rs', import.meta.url), 'utf8')
  assert.equal(widest, Number(source.match(/const WIDEST_M: f64 = ([\d.]+);/)[1]))
  assert.ok(widest >= least * 2 ** top)
  const axis = Float64Array.of(-1440, 0, 1440)
  const soils = new Uint8Array(9 * 12)
  const chart = { axis, theme: 'ice', soils }
  assert.equal(iceFields(chart), undefined, 'tundra has no glacial ice')
  chart.theme = 'meadow'
  soils[5] = 1
  const icy = iceFields(chart)
  assert.ok(icy(-3, -3) && icy(-2, -2))
  assert.ok(!icy(0, 0))
  const cover = new Uint8Array(9 * grain)
  cover[4 * grain + 17] = 255
  const fine = iceFields({ ...chart, at: [1910, -900], seat: { step: 8, heights: new Float32Array(9), cover } })
  assert.ok(fine(3, -2))
})

for (const [name, sharpness, outside] of [
  ['a 22 m serac stays grounded where the finest terrain ends', 1 / 3, true],
  ['a glacier keeps its towers past the close split of the flight lens', flightSharpness, true],
  ['at 2150 m the current lens resolves ice children without losing their tower', flightSharpness, false],
]) test(name, (t) => {
  look(fov, 1080)
  sharpen(sharpness)
  t.after(() => sharpen(flightSharpness))
  const engine = new NullEngine({ renderWidth: 1920, renderHeight: 1080 })
  const scene = new Scene(engine)
  const root = new TransformNode('Icefall', scene)
  // Keep the original 2150 m crossing. At twice the projected reach
  // that same altitude now resolves the next family. Check both sides
  // of the physical split, allowing for the conservative ground bounds.
  const radius = reach(least * 2 ** top)
  const altitude = outside ? Math.max(2150, radius + 100) : 2150
  assert.equal(altitude > radius, outside)
  assert.ok(reach(22) > altitude)
  const eye = new Vector3(256, altitude, 256)
  const lens = (scene.activeCamera = new FreeCamera('Cockpit', eye, scene))
  lens.fov = fov
  lens.setTarget(eye.add(new Vector3(0.01, -1, 0)))
  lens.getViewMatrix(true)
  const pending = []
  const field = createBoulders(
    root,
    { defines: [], samplers: [], uniforms: [] },
    new Vector4(),
    [(v) => v, (v) => v],
    (_x, _z, towers) => towers,
    (k) => pending.push(k),
    () => 0,
    { axis: Float64Array.of(0, 512), soils: new Uint8Array(4 * 12).fill(255) },
  )
  t.after(() => { field.dispose(); scene.dispose(); engine.dispose() })
  field.update(eye, pixel)
  assert.ok(pending.length && pending.length <= 3)
  const levels = new Set()
  for (let lap = 0; lap < 50 && !field.complete; lap++) {
    for (const key of pending.splice(0)) {
      const { x, z, level } = key
      levels.add(level)
      if (outside) assert.equal(level, top)
      const size = side * 2 ** level
      const under = x === Math.floor(eye.x / size) && z === Math.floor(eye.z / size)
      const stones = new Float32Array(under ? row : 0)
      if (under) {
        stones[0] = eye.x - x * size
        stones[2] = eye.z - z * size
        stones[11] = 22
      }
      field.receive(key, {
        origin: [x * size, 0, z * size],
        low: 0,
        high: 22,
        stones,
        vertices: new Uint8Array(under ? 3 * stride : 0),
        indices: under ? Uint32Array.of(0, 1, 2) : new Uint32Array(),
        ranges: under ? Uint32Array.of(0, 3) : new Uint32Array(),
        casting: 0,
      })
    }
    field.update(eye, pixel)
    assert.ok(pending.length <= 3)
  }
  assert.ok(field.complete)
  assert.deepEqual([...levels].sort(), outside ? [top] : [coarsest, top])
  assert.equal(field.stats.triangles, 1)
  assert.equal([...field.around(256, 256, 1)].length, 1)
})

test('a lens retains the corners of a plot, even across its guard on turns', () => {
  for (const aspect of [0.6, 1.75, 2.5]) {
    const cone = sight(fov, aspect)
    const x = Math.tan(fov / 2) * aspect,
      y = Math.tan(fov / 2)
    assert.ok(inSight(cone, 1, 1 + x * x + y * y, 0))
    assert.ok(inSight(cone, 1, 1 + (x + 1) ** 2 + y * y, 1))
    assert.ok(!inSight(cone, -5, 25, 1))
    assert.ok(inSight(cone, -1, 1, 3))
  }
})

test('GPU index prefixes and the ground mask both skip gaps left by paved areas', () => {
  const stones = new Float32Array(4 * row)
  ;[1.5, 0.8, 0.18, 0.12].forEach((width, i) => {
    stones[i * row + 11] = width
    stones[i * row] = i * 8
  })
  const tile = { origin: [0, 0, 0], stones, ranges: Uint32Array.of(0, 12, 0, 0, 12, 6, 18, 6) }
  assert.equal(stonePrefix(tile, 2), 0)
  assert.equal(stonePrefix(tile, 0.7), 12)
  assert.equal(stonePrefix(tile, 0.16), 18)
  assert.equal(stonePrefix(tile, 0), 24)
  const chips = new Uint8Array(2 * litterTexels * litterTexels)
  strew(chips, [tile], 0, 0)
  const at = (x) =>
    chips[
      2 * ((litterTexels / 2) * litterTexels + litterTexels / 2 + Math.floor((x * litterTexels) / 96)) +
        1
    ]
  assert.ok(at(0) > 0)
  assert.equal(at(8), 0)
  assert.ok(at(16) > 0)
  assert.equal(at(24), 0)
})

test('empty coarse packets respect altitude and a lone valley rock never hides a high ridge', (t) => {
  const engine = new NullEngine({ renderWidth: 1920, renderHeight: 1080 })
  const scene = new Scene(engine)
  const root = new TransformNode('Surface', scene)
  look(fov, 1080)
  const eye = new Vector3(-1800, 2046 + reach(largest) + 100, 160)
  const lens = (scene.activeCamera = new FreeCamera('Cockpit', eye, scene))
  lens.fov = fov
  lens.setTarget(eye.add(new Vector3(1, -0.4, 0)))
  const pending = [],
    seen = new Set()
  const rocks = createBoulders(
    root,
    { defines: [], samplers: [], uniforms: [] },
    new Vector4(),
    [(v) => v, (v) => v],
    () => true,
    (k) => pending.push(k),
    () => 2046,
  )
  t.after(() => {
    rocks.dispose()
    scene.dispose()
    engine.dispose()
  })
  rocks.update(eye, pixel)
  assert.equal(pending.length, 0, 'no requests beyond the widest rock at this lens')
  eye.y = 2049
  engine.getDeltaTime = () => 16
  const update = () => {
    lens.getViewMatrix(true)
    rocks.update(eye, pixel)
    assert.ok(pending.length <= 3, 'flight work stays bounded')
  }
  const settle = () => {
    update()
    let frames = 0
    while (!rocks.complete && ++frames <= 150) {
      for (const key of pending.splice(0)) {
        const { level, x, z } = key
        assert.ok(level <= coarsest)
        const size = side * 2 ** level
        const under = x === Math.floor(eye.x / size) && z === Math.floor(eye.z / size)
        const empty = !under || (level > 0 && level < coarsest)
        const stones = new Float32Array(empty ? 0 : row)
        const y = level === coarsest ? 1666 : 2046
        if (stones.length) stones[11] = least * 2 ** level
        rocks.receive(key, {
          origin: [x * size, y, z * size],
          low: y - 1,
          high: y + 1,
          stones,
          vertices: new Uint8Array(empty ? 0 : 3 * stride),
          indices: empty ? new Uint32Array() : Uint32Array.of(0, 1, 2),
          ranges: empty ? new Uint32Array() : Uint32Array.of(0, 3),
          casting: empty ? 0 : 3,
        })
        if (under) seen.add(level)
      }
      update()
    }
    assert.ok(rocks.complete)
    assert.equal(rocks.busy, false)
  }
  settle()
  assert.equal(seen.size, coarsest + 1)
  const fine = scene.meshes.find((m) => m.isEnabled() && m.metadata.node.level === 0)
  assert.ok(fine, 'nearest real rock is present below the ship')
  assert.ok(rocks.stats.kept < 450)
  assert.equal(rocks.smallest, smallest(splitFor()), 'retain the full flight lens on sparse ground')
  for (let i = 0; i < 16; i++) update()
  assert.equal(fine.metadata.node.growth, 1)
  // An internal resolution change alone must leave the output lens alone.
  const old = rocks.smallest
  rocks.update(eye, 0.003)
  assert.equal(rocks.smallest, old)
  look(fov, 400)
  for (let i = 0; i < 16; i++) update()
  assert.ok(rocks.smallest > old)
})

test('a pull-up holds the refined family while waiting for a skipped parent', (t) => {
  look(fov, 1080)
  const engine = new NullEngine({ renderWidth: 1920, renderHeight: 1080 })
  const scene = new Scene(engine)
  const root = new TransformNode('Slope', scene)
  const eye = new Vector3(0, 190, 0)
  const lens = (scene.activeCamera = new FreeCamera('Cockpit', eye, scene))
  lens.fov = fov
  const pending = [],
    sent = new Set()
  const rocks = createBoulders(
    root,
    { defines: [], samplers: [], uniforms: [] },
    new Vector4(),
    [(x) => x, (z) => z],
    () => true,
    (key) => pending.push(key),
    () => 180,
  )
  t.after(() => {
    rocks.dispose()
    scene.dispose()
    engine.dispose()
  })
  const target = new Vector3(140, 180, 60)
  function update() {
    lens.setTarget(target)
    lens.getViewMatrix(true)
    rocks.update(eye, pixel)
    assert.ok(pending.length <= 3)
  }
  function deliver() {
    for (const key of pending.splice(0)) {
      const { x, z, level } = key
      const size = side * 2 ** level
      const inside = x === Math.floor(target.x / size) && z === Math.floor(target.z / size)
      // The first packet only contains the largest rock. Closer ones
      // include the second, already clearly visible through the climb.
      const count = !inside ? 0 : 2.4 >= least * 2 ** level ? 2 : 1
      if (inside) sent.add(level)
      const stones = new Float32Array(count * row)
      for (let i = 0; i < count; i++) {
        stones[i * row] = target.x - x * size + 2 * i
        stones[i * row + 2] = target.z - z * size + i
        stones[i * row + 11] = 4.8 / (i + 1)
      }
      rocks.receive(key, {
        origin: [x * size, 180, z * size],
        low: 180,
        high: 183,
        stones,
        vertices: new Uint8Array(count * 3 * stride),
        indices: Uint32Array.of(0, 1, 2, 3, 4, 5).slice(0, count * 3),
        ranges: Uint32Array.of(0, 3, 3, 3).slice(0, count * 2),
        casting: 0,
      })
    }
  }
  update()
  for (let i = 0; i < 240 && !rocks.complete; i++) {
    deliver()
    update()
  }
  assert.ok(rocks.complete)
  assert.equal(rocks.stats.triangles, 2)
  assert.ok(!sent.has(3), 'the intermediate form was not needed during approach')
  eye.y = 465
  // Freeze replies through the pull-up, then allow the missed parent.
  for (let i = 0; i < 240; i++) {
    if (i > 8) deliver()
    update()
    assert.equal(rocks.stats.triangles, 2, 'lost or duplicated a rock at step ' + i)
    if (rocks.complete) break
  }
  assert.ok(rocks.complete && sent.has(3))

  // Cross an uncached slope at speed. Every parent includes the two large
  // rocks. The first two small-rock levels may warm only on braking.
  sent.clear()
  target.x = -1500
  eye.copyFrom(target).addInPlace(new Vector3(1, 3, 1))
  function pass(time, speed, visible) {
    trackFlight(scene, time, [speed, 0, 0])
    update()
    for (let i = 0; i < 240 && !rocks.complete; i++) {
      deliver()
      update()
      if (time) assert.equal(rocks.stats.triangles, 2)
    }
    assert.ok(rocks.complete)
    assert.equal(rocks.stats.triangles, 2)
    assert.equal(scene.meshes.find(m => m.isEnabled() && m.metadata?.node)?.metadata.node.level, visible)
  }
  pass(0, 300, 2)
  assert.equal(Math.min(...sent), 2)
  pass(.25, 190, 2)
  assert.ok(sent.has(0))
  pass(.5, 120, 1)
  pass(.75, 0, 0)
  pass(1, 300, 2)
})

test('gravel packs repeatable concave slopes in the gaps of the existing texture', () => {
  const bed = gravelBed(39)
  assert.deepEqual(bed, gravelBed(39))
  let hills = 0,
    hollows = 0
  for (let k = 0; k < bed.length; k += 4) {
    if (bed[k + 2] > 0) hills++
    else if (bed[k + 3] < 95 && (bed[k] !== 128 || bed[k + 1] !== 128)) hollows++
  }
  assert.ok(hills > 1000 && hollows > 100)
})

test('the site keeps the same near blades but carries actual meadow grass down from the air', () => {
  const stretch = stretchFor(pixel)
  for (const d of [0, 2, 5, 8]) assert.equal(bladeRange(d, stretch), d)
  const far = lawnReach(stretch)
  assert.ok(far > 40 && far <= 44)
  assert.ok(lawnReach(stretchFor(1e-6)) + 3 * span < (32 * span) / 2)
  assert.ok(bladeShare(bladeRange(35, stretch)) > 0)
  assert.ok(bladeShare(bladeRange(far, stretch)) < 1e-12)
  assert.equal(bladeShare(bladeRange(far + 1, stretch)), 0)
  const ground = [0, 0.6, 1, 0.7, 0.05, 0, 0, 0, 288, 0.2, 0.35, 0.13, 0.09, 0.055, 0]
  const level = 3
  const plot = sow({
    id: 0,
    world: 26,
    level,
    i: 3,
    j: -2,
    ground: Float32Array.from({ length: (steps + 1) ** 2 * channels }, (_, k) => ground[k % channels]),
  })
  const packed = new Uint8Array(plot.blades)
  const sown = shareAt(levels[level].from)
  let last = plot.count
  for (let d = 11; d <= far + 1; d += 0.05) {
    const share = bladeShare(bladeRange(d, stretch))
    assert.ok(share <= thinning.most)
    const submitted = plot.ranks[Math.ceil(Math.min(1, share / sown) * 32)]
    assert.ok(submitted <= last)
    if (submitted < plot.count) assert.ok((packed[submitted * bladeBytes + 12] / 255) * sown >= share)
    last = submitted
  }
  assert.equal(last, 0)
})
