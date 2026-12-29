import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { pathGrid } from '../src/sandbox/light/pathGrid.ts'

function camera(frame, width, height, fov) {
  const grid = pathGrid(frame)
  const straight = Matrix.PerspectiveFovRH(fov, width / height, .16, 52000)
  const drawn = straight.clone()
  const m = straight.m
  drawn.setRowFromFloats(2, m[8] - 2 * grid.jx / width, m[9] - 2 * grid.jy / height, m[10], m[11])
  return { grid, straight, drawn }
}

function pixel(point, projection, w, h) {
  const p = Vector3.TransformCoordinates(point, projection)
  return [(p.x + 1) * w / 2, (p.y + 1) * h / 2]
}

test('the camera and material keep their Halton and four-corner schedules across wraps', () => {
  const corners = [[0, 0], [1, 1], [1, 0], [0, 1]]
  for (let n = 0; n < 32; ++n) {
    const grid = pathGrid(n)
    assert.deepEqual([grid.x, grid.y], corners[n % 4])
    for (const [base, point] of [[2, grid.jx], [3, grid.jy]]) {
      const digits = (n + 1).toString(base).split('').reverse().join('')
      assert.ok(Math.abs(parseInt(digits, base) / base ** digits.length - .5 - point) < 1e-12)
    }
    assert.deepEqual(pathGrid(n + 32), grid)
  }
})

test('every previous guide projects to its own texel centre, including edge pixels after resize', () => {
  for (const [w, h] of [[2, 2], [1504, 846], [2558, 1438]]) {
    for (let frame = 1; frame <= 32; ++frame) {
      const { x, y, jx, jy } = pathGrid(frame - 1)
      const { dx, dy } = pathGrid(frame)
      for (const [size, corner, shift, offset] of [[w, x, jx, dx], [h, y, jy, dy]]) {
        for (const p of [0, size / 2 - 1]) {
          const uv = Math.fround((2 * p + corner + .5 - shift) / size)
          const guide = Math.fround(Math.fround(uv * size / 2) + Math.fround(offset))
          assert.ok(Math.abs(guide - (p + .5)) < .0002)
          assert.equal(Math.floor(guide), p)
        }
        // Trace clamps off-screen projections to 0 or 1 and reads only
        // strictly interior guides. No phase can bring an edge inside.
        assert.ok(Math.floor(Math.fround(offset)) <= 0)
        assert.ok(Math.floor(Math.fround(size / 2 + offset)) >= size / 2 - 1)
      }
    }
  }
})

test('resting and gathering locate the last actual ray during turns, ship motion and zoom', () => {
  for (const [w, h] of [[1280, 720], [1504, 846], [1920, 1080]]) {
    for (let frame = 1; frame <= 32; ++frame) {
      const { drawn, grid } = camera(frame, w, h, .86)
      const { x, y, dx, dy } = grid
      const px = 2 * Math.floor(.26 * w) + x + .5
      const py = 2 * Math.floor(.22 * h) + y + .5
      // worldAt on the current full-resolution pixel, looking along -Z.
      const m = drawn.m
      const p = new Vector3((2 * px / w - 1 + m[8]) / m[0], (2 * py / h - 1 + m[9]) / m[5], -1).scale(120)
      for (const fov of [.86, .34, 1.3]) {
        const prior = camera(frame - 1, w, h, fov)
        const turn = Matrix.RotationYawPitchRoll(.036, -.018, .06)
        const site = Matrix.Translation(11.5, 1.7, 3.3)
        for (const move of [Matrix.Identity(), turn, site.multiply(turn)]) {
          // Reference: project into the actual previous, jittered render.
          const [a, b] = pixel(p, move.multiply(prior.drawn), w, h)
          const expectedX = (a - .5 - prior.grid.x) / 2
          const expectedY = (b - .5 - prior.grid.y) / 2
          // Pipeline projects without jitter, then indexes its half-sized guides.
          const [u, v] = pixel(p, move.multiply(prior.straight), w / 2, h / 2)
          assert.ok(Math.abs(u + dx - .5 - expectedX) < .0001)
          assert.ok(Math.abs(v + dy - .5 - expectedY) < .0001)
          assert.equal(Math.floor(u + dx), Math.round(expectedX))
          assert.equal(Math.floor(v + dy), Math.round(expectedY))
        }
      }
    }
  }
})
