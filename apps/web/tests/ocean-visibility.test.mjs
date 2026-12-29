import assert from 'node:assert/strict'
import test from 'node:test'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { createCascade } from '../src/sandbox/ocean/cascades.ts'
import { dryShelf, seaReach } from '../src/sandbox/ocean/inView.ts'
import { seas } from '../src/sandbox/ocean/liquids.ts'

test('only a fully downward view has a bounded dry footprint, including rolled corners', () => {
  const project = Matrix.PerspectiveFovRH(0.9, 16 / 9, 0.3, 100_000, true)
  const rays = (target, up) => Matrix.LookAtRH(Vector3.Zero(), target, up).multiply(project).invert().m
  const down = rays(Vector3.Down(), new Vector3(3, 0, 4))
  const radius = seaReach(down, 574)
  const corner = 574 * Math.tan(0.45) * Math.hypot(1, 16 / 9)
  assert.ok(radius > corner && radius < 1_000)
  assert.equal(seaReach(rays(new Vector3(0, -0.2, -1), Vector3.Up()), 574), Infinity)
  assert.equal(seaReach(rays(Vector3.Up(), Vector3.Right()), 574), Infinity)
  for (const height of [0, 149, 1800, NaN]) assert.equal(seaReach(down, height), Infinity)
})

test('a dry shelf needs all bracketing cells of the irregular survey, even across an edge', () => {
  const axis = Float64Array.of(-1000, -80, -11, 0, 60, 198, 1000)
  const vertices = new Float32Array(axis.length ** 2 * 4).fill(120)
  const chart = { east: axis, south: axis, vertices }
  const dry = () => dryShelf(chart, 0, 0, 42, 52)
  assert.equal(dry(), true)
  vertices[0] = 0
  assert.equal(dry(), true)
  const edge = (1 + axis.length * 4) * 4
  vertices[edge] = 52
  assert.equal(dry(), false)
  vertices[edge] = NaN
  assert.equal(dry(), false)
  assert.equal(dryShelf(chart, 980, 0, 42, 52), false)
  assert.equal(dryShelf({ ...chart, south: new Float64Array() }, 0, 0, 42, 52), false)
})

test('foam, slopes and height return byte-for-byte after gusts, a pause, slow frames and seeks', () => {
  for (const i of [0, 1, 2]) {
    const full = createCascade(seas.ocean, i)
    const hidden = createCascade(seas.ocean, i)
    const times = [0, 0.033, 0.071, 0.072, 0.072, 0.183, 0.201, 0.32, 0.608, 0.62, 0.7, 0.1, 0.2, 12, 12]
    for (const [k, time] of times.entries()) {
      const wind = [14 + 2 * Math.sin(k), 4 - Math.cos(k)]
      const visible = [4, 7, 9, 10, 12, 14].includes(k)
      full.step(time, ...wind)
      hidden.step(time, ...wind, visible)
      assert.equal(hidden.variance, full.variance)
      if (visible) assert.deepEqual(hidden.pixels, full.pixels)
      else if (!k) assert.equal(hidden.pixels.some(Boolean), false)
    }
  }
})
