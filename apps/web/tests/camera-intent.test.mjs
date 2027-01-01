import assert from 'node:assert/strict'
import test from 'node:test'
import { cameraMotion } from '../src/presentation/cameraMotion.ts'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { cycleCamera, flightDrag, lenses, navigation, stops, updateFlightCamera } from '../src/sandbox/view/navigation.ts'

test('a pending drag moves the current lens and does not advance inertia twice', () => {
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine)
    const eye = new ArcRotateCamera('flight', 2, 1, 45, Vector3.Zero(), scene)
    let updates = 0
    eye.onAfterCheckInputsObservable.add(() => updates++)
    eye.movement.rotationAccumulatedPixels.x = 110
    const before = eye.alpha
    const earlyCamera = updateFlightCamera(eye)
    const lens = eye.alpha
    assert.notEqual(lens, before)
    scene.render(!earlyCamera)
    assert.equal(eye.alpha, lens)
    assert.equal(updates, 1)
    // Recentring the flight camera clears the previous drag.
    eye.inertialAlphaOffset = eye.inertialBetaOffset = 0
    eye.alpha = before
    scene.render(!updateFlightCamera(eye))
    assert.equal(eye.alpha, before)
    assert.equal(updates, 2)
    const other = new ArcRotateCamera('mirror', 3, 1, 40, Vector3.Zero(), scene)
    scene.activeCamera = other
    assert.equal(updateFlightCamera(eye), false)
    scene.activeCamera = eye
    scene.activeCameras = [eye, other]
    assert.equal(updateFlightCamera(eye), false)
    assert.equal(updates, 2)
  } finally {
    engine.dispose()
  }
})

test('successive camera commands resolve against the requested band before it appears', () => {
  const rig = navigation()
  assert.equal(cycleCamera('track', rig.targetBand, 'forest'), 'pilot')
  rig.go(stops.cockpit)
  rig.step(1 / 15)
  assert.equal(rig.band, 'ship')
  assert.equal(cycleCamera('track', rig.targetBand, 'forest'), 'chase')
  rig.go(stops.ship)
  assert.equal(cycleCamera('chase', rig.targetBand, 'forest'), 'track')
  assert.equal(cycleCamera('chase', rig.targetBand, 'station'), 'station')
  assert.equal(cycleCamera('chase', rig.targetBand, 'landing'), 'range')
  assert.equal(cycleCamera('station', rig.targetBand, 'station'), 'track')
  assert.equal(cycleCamera('range', rig.targetBand, 'landing'), 'track')
})

test('double C keeps chase on either side of the cockpit crossing at slow and fast frame rates', () => {
  for (const hz of [15, 30, 60, 120]) for (const start of [1.72, 2, 3]) {
    for (const delay of [0, 0.08, 0.18, 0.25, 0.5, 1]) {
      const rig = navigation(start)
      let camera = 'track'
      const step = () => {
        const prior = rig.band
        rig.step(1 / hz)
        if (prior === rig.band) return
        if (rig.band === 'cockpit') camera = 'pilot'
        else if (camera === 'pilot') camera = 'track'
      }
      rig.go(stops.cockpit)
      for (let i = 0; i < Math.round(hz * delay); i++) step()
      camera = cycleCamera(camera, rig.targetBand, 'forest')
      rig.go(stops.ship)
      for (let i = 0; i < 3 * hz; i++) step()
      assert.equal(camera, 'chase', JSON.stringify({ hz, start, delay }))
      assert.equal(rig.band, 'ship')
    }
  }
})

test('a reversal before crossing into another mode never visits the cancelled mode', () => {
  for (const [target, boundary] of [['cockpit', 1.48], ['orbit', lenses.map]]) {
    // Reverse on the very last ship frame in each direction.
    const uninterrupted = navigation()
    uninterrupted.go(stops[target])
    let crossing = 0
    while (uninterrupted.band === 'ship' && crossing < 3 * 120) {
      uninterrupted.step(1 / 120)
      crossing++
    }
    assert.equal(uninterrupted.band, target)
    const rig = navigation()
    rig.go(stops[target])
    for (let i = 1; i < crossing; i++) assert.equal(rig.step(1 / 120).band, 'ship')
    assert.ok(Math.abs(rig.level - boundary) <= 0.024)
    assert.equal(rig.band, 'ship')
    assert.equal(rig.targetBand, target)
    const last = Math.abs(rig.level - stops.ship)
    rig.go(stops.ship)
    rig.step(1 / 15)
    assert.ok(Math.abs(rig.level - stops.ship) < last)
    for (let i = 0; i < 90; i++) assert.equal(rig.step(1 / 30).band, 'ship')
    assert.equal(rig.level, stops.ship)
  }
})

test('wheel travel, immediate restoration and reduced motion share the requested destination', () => {
  const rig = navigation(stops.distant)
  for (let k = 0; k < 5; k++) rig.scroll(160)
  assert.equal(rig.targetBand, 'orbit')
  assert.equal(rig.band, 'ship')
  assert.equal(rig.step(1 / 60, true).band, 'orbit')
  rig.go(stops.maneuver, true)
  assert.equal(rig.targetBand, 'maneuver')
  assert.equal(rig.band, 'maneuver')
  rig.go(stops.cockpit)
  assert.equal(rig.targetBand, 'cockpit')
  assert.equal(rig.step(1 / 60, true).band, 'cockpit')
})

test('a drag and wheel have the same destination across stalls, rapid frames and reduced motion', () => {
  function view(times, reduced) {
    const engine = new NullEngine()
    try {
      const scene = new Scene(engine)
      const eye = new ArcRotateCamera('flight', 2, 1, 45, Vector3.Zero(), scene)
      const motion = cameraMotion(eye)
      for (let i = 0; i < 160; i++) {
        engine.getDeltaTime = () => times[i % times.length]
        const m = eye.movement
        if (i < 7) {
          m.rotationAccumulatedPixels.x += .008
          m.rotationAccumulatedPixels.y -= .004
          m.zoomAccumulatedPixels += .15
        }
        motion.step(reduced)
        updateFlightCamera(eye)
        if (!i) assert.ok(eye.alpha !== 2 && eye.beta !== 1 && eye.radius !== 45)
        if (i === 1) {
          motion.reset()
          eye.alpha = 2
          eye.beta = 1
          eye.radius = 45
        }
      }
      return [eye.alpha, eye.beta, eye.radius]
    } finally {
      engine.dispose()
    }
  }
  const reference = view([1000 / 60], true)
  assert.ok(Math.abs(reference[2] - 37.5) < 1e-6)
  for (const times of [[1000 / 60], [8, 60, 7, 113, 4, 18], [180, 2, 300, 1]]) {
    const result = view(times, false)
    for (let i = 0; i < 3; ++i) assert.ok(Math.abs(reference[i] - result[i]) < 1e-6, String(result))
  }
})

test('small reversals leave both zoom and tilt limits on the next input frame', () => {
  const engine = new NullEngine()
  try {
    engine.getDeltaTime = () => 1000 / 60
    const scene = new Scene(engine)
    const eye = new ArcRotateCamera('bounded', 2, 1, 45, Vector3.Zero(), scene)
    eye.lowerRadiusLimit = 20
    eye.upperRadiusLimit = 147
    eye.lowerBetaLimit = .1
    eye.upperBetaLimit = 3
    const motion = cameraMotion(eye)
    for (const sign of [-1, 1]) {
      motion.reset()
      const radius = sign < 0 ? 20 : 147, beta = sign < 0 ? .1 : 3
      eye.radius = radius - sign
      eye.beta = beta - sign * .01
      for (const scale of [1, -.125]) {
        eye.movement.zoomAccumulatedPixels = -8 * sign * scale
        eye.movement.rotationAccumulatedPixels.y = sign * .2 * scale
        motion.step(false)
        updateFlightCamera(eye)
        if (scale > 0) {
          assert.equal(eye.radius, radius)
          assert.equal(eye.beta, beta)
        } else {
          assert.ok((radius - eye.radius) * sign > .9)
          assert.ok((beta - eye.beta) * sign > .02)
        }
      }
    }
  } finally {
    engine.dispose()
  }
})

test('mouse ticks and subpixel trackpad deltas reach the same continuous zoom in either direction', () => {
  for (const size of [120, 20, .5]) {
    const rig = navigation(stops.cockpit)
    for (const sign of [1, -1]) {
      const travel = (840 + 1560 + 2160) / size
      for (let i = 0; i < travel; i++) {
        const previous = rig.level
        rig.scroll(size * sign)
        // Reduced motion removes the spring, making the wheel mapping directly observable.
        const { level } = rig.step(1 / 60, true)
        assert((level - previous) * sign > 0, String({ size, sign, previous, level }))
        assert(Math.abs(level - previous) < .19)
      }
      assert(Math.abs(rig.level - (sign > 0 ? stops.orbit : stops.cockpit)) < 1e-8)
    }
  }
})

test('a 100 px map drag including its inertial tail moves a small fraction of a turn', () => {
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine)
    const eye = new ArcRotateCamera('map', 2, 1, 45, Vector3.Zero(), scene)
    const motion = cameraMotion(eye)
    engine.getDeltaTime = () => 1000 / 60
    for (const [level, height, ratio] of [[2, 720], [3.4, 800], [4, 1080], [3.74, 720, .152]]) {
      const sensitivity = flightDrag(level, height, eye.movement.speed, ratio)
      const start = eye.alpha
      for (const sign of [1, -1]) {
        eye.movement.rotationAccumulatedPixels.x = sign * 100 / sensitivity
        for (let i = 0; i < 150; i++) {
          motion.step(false)
          updateFlightCamera(eye)
        }
        const distance = Math.abs(eye.alpha - start)
        if (sign > 0) {
          assert(distance < (level === 2 ? .36 : .2) && distance > .01, String(distance))
          if (ratio) assert(Math.abs(distance / ratio * height / .72 - 100) < .05)
        } else assert(distance < .00001)
      }
    }
  } finally {
    engine.dispose()
  }
})
