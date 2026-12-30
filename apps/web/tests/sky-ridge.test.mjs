import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { Matrix } from '@babylonjs/core/Maths/math.vector.js'
import { smooth } from '../src/sandbox/view/navigation.ts'
import { pilotDepth } from '../src/sandbox/view/pilotDepth.ts'

// Read the two actual WGSL cutoffs so a test of projected depths cannot
// keep passing after either shader reintroduces an epsilon.
const paths = readFileSync(new URL('../src/sandbox/light/trace.wgsl.ts', import.meta.url), 'utf8')
const history = readFileSync(new URL('../src/sandbox/light/temporal.wgsl.ts', import.meta.url), 'utf8')
const ground = readFileSync(new URL('../src/sandbox/land/appearance.wgsl.ts', import.meta.url), 'utf8')
const f = Math.fround
const trace = f(paths.match(/if \(z >= ([\d.]+) \|\| kind == 0\)/)[1])
const resolve = f(history.match(/var sky = s\.nearest >= ([\d.]+);/)[1])

test('The clear depth stays sky even with stale metadata, down to a single written tap', () => {
  assert.match(paths, /let mark = textureLoad\(emission, q, 0\)\.a;\s*if \(mark > \.5\)/)
  const gap = 2 ** -24 // FP32 spacing immediately below 1
  const sky = Array(9).fill(1)
  const ray = (z, code, alpha) => z < trace && (code & 7) !== 0 && alpha <= .5
  assert.equal(Math.min(...sky) >= resolve, true)
  // A pre-light draw can overwrite colour 0 and leave an old material
  // behind it in colour 3. Its finished light must never seed a new ray.
  for (const code of [0, 1, 3, 4, 5, 6, 7, 9, 255]) {
    assert.equal(ray(1, code, 1), false)
    assert.equal(ray(1, code, 0), false)
    for (let i = 1; i <= 16; ++i) {
      const z = f(1 - gap * i)
      assert.equal(ray(z, code, 1), false)
      assert.equal(ray(z, code, 0), code !== 0)
      for (let p = 0; p < 9; ++p) {
        const samples = [...sky]
        samples[p] = z
        assert.equal(Math.min(...samples) >= resolve, false)
      }
    }
  }
})

test('A pilot at 535 m/s retains distant land through a cabin exit and return', () => {
  const far = 52000
  const old = f(.9999995)
  const crossings = [0, 0]
  for (let i = 0; i <= 192; i++) {
    const level = 1 + .42 * Math.sin(Math.PI * i / 192)
    const seat = 1 - smooth(1.04, 1.38, level)
    const near = seat ? pilotDepth(seat, 0) : .12
    const { m } = Matrix.PerspectiveFovRH(1.08, 16 / 9, near, far, true)
    for (const distance of [8, 2400, 16000, 29000, 31000, 35000, 40000, 44000]) {
      // Keep the cabin and near control fixed, fly toward the ridges.
      const w = f(distance < 10000 ? distance : distance - i * 535 / 60)
      const z = f(f(-w * m[10]) + m[14])
      const depth = f(z / w) // WebGPU clip depth is already zero to one.
      assert.ok(depth < 1)
      if (depth >= old) crossings[+(i > 96)]++
      assert.ok(depth < trace && depth < resolve)
    }
  }
  assert.ok(crossings.every(n => n > 0), 'must actually cross the previous threshold both ways')
})

test('The emitter and the resolve agree across the range where adjacent slopes share a depth step', () => {
  const [, cutoff, encode, lower] = ground.match(
    /if \(fragmentInputs\.position\.z > ([\d.]+)\) \{ mark\.a = -([\d.]+) \/ max\(fragmentInputs\.position\.w,([\de.-]+)\);/,
  )
  const [, at] = history.match(/let mark = s\.nearest > ([\d.]+) && s\.nearest < 1\.;/)
  const [, decode] = history.match(/if \(terrain < 0\.\) \{ depth = -([\d.]+) \* terrain;/)
  assert.equal(f(+cutoff), f(+at))
  const half = value => {
    const unit = 2 ** (Math.floor(Math.log2(Math.abs(value))) - 10)
    return Math.trunc(value / unit) * unit // worst case round toward zero
  }
  const mark = w => f(-Number(encode) / Math.max(f(w), Number(lower)))
  assert.ok(mark(0) >= -65504, 'the mark overflows a half-float on the farthest possible surface')
  let coarse = 0, marked = 0
  for (const near of [.035, .12, .28]) {
    const far = 52000
    const { m } = Matrix.PerspectiveFovRH(1.08, 16 / 9, near, far, true)
    for (let i = 0; i < 600; i++) {
      const distance = f(40000 - i * 535 / 60)
      const z = f(f(f(-distance * m[10]) + m[14]) / distance)
      const raw = f(near / f(1 - z + z * f(near / far)))
      if (Math.abs(raw / distance - 1) > .018) coarse++
      if (z <= f(+cutoff)) continue
      const recovered = -Number(decode) * half(mark(1 / distance))
      assert.ok(Math.abs(recovered / distance - 1) < 1 / 1024)
      marked++
    }
  }
  assert.ok(coarse > 0 && marked > 0, 'exercise coarser depths than the shader accepts for history')
})
