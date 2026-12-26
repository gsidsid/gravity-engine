import assert from 'node:assert/strict'
import test from 'node:test'
import { fitCanvas } from '../view/gizmo.ts'

test('focus changes the raster without moving the chart or resizing between draws', (t) => {
  t.after(() => {
    delete globalThis.devicePixelRatio
  })
  globalThis.devicePixelRatio = 2
  const context = {
    setTransform(x, _, __, y) {
      assert.ok(Math.abs(x * canvas.clientWidth - canvas.width) < 1e-8)
      assert.ok(Math.abs(y * canvas.clientHeight - canvas.height) < 1e-8)
    },
    clearRect() {},
  }
  const canvas = { clientWidth: 1200, clientHeight: 675, dataset: {}, getContext: () => context }
  fitCanvas(canvas, 1.2)
  assert.deepEqual([canvas.width, canvas.height], [1440, 810])
  canvas.dataset.focus = ''
  const { w, h } = fitCanvas(canvas, 1.2)
  assert.deepEqual([canvas.width, canvas.height, w, h], [2400, 1350, 1200, 675])
  fitCanvas(Object.freeze({ ...canvas }), 1.2)
  canvas.clientWidth = 1920
  canvas.clientHeight = 1080
  fitCanvas(canvas, 1.2)
  assert.ok(canvas.width * canvas.height <= 3340000 && canvas.width * canvas.height > 3330000)
  globalThis.devicePixelRatio = 1
  fitCanvas(canvas, 1.2)
  assert.deepEqual([canvas.width, canvas.height], [1920, 1080])
})
