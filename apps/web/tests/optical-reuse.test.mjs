import assert from 'node:assert/strict'
import test from 'node:test'
import { temporalShader } from '../src/sandbox/light/temporal.wgsl.ts'

// webgpu-light.test exercises the results against all nine direct taps.
// Here exhaust the edge tiles and the extra internal texel on odd displays.
test('one workgroup can share every temporal tap on the native and scaled grids', () => {
  const tile = /@workgroup_size\((\d+), (\d+)\)/.exec(temporalShader)
  const stride = Number(/let j = xy.y \* (\d+) \+ xy.x/.exec(temporalShader)[1])
  const capacity = Number(/var<workgroup> colour: array<vec4f, (\d+)>/.exec(temporalShader)[1])
  for (const axis of [1, 2]) {
    const extent = Number(tile[axis])
    const limit = axis === 1 ? stride : Math.floor(capacity / stride)
    for (const output of [1, 2, 7, 8, 9, 15, 16, 17, 37, 39, 73, 719, 1370, 1921]) {
      for (let input = 2; input <= output + 1; input += 2) {
        const centre = i => Math.floor((2 * i + 1) * input / (2 * output))
        for (let at = 0; at < output; at += extent) {
          const first = Math.max(0, centre(at) - 1)
          const last = Math.min(input - 1, centre(Math.min(at + extent, output) - 1) + 1)
          assert.ok(last - first + 1 <= limit)
        }
      }
    }
  }
})
