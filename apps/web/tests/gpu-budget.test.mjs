// GRAVITY_BROWSER=chromium node tests/gpu-budget.test.mjs --gpu
import assert from 'node:assert/strict'
import test from 'node:test'
import { meter } from '../scripts/gpu-budget.mjs'
import { withGPUPage } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu'))
  test('the allocation meter distinguishes volume mips, array layers, MSAA and the actual canvas', async () => {
    const evidence = await withGPUPage(async page => {
      await page.evaluate(meter)
      return page.evaluate(() => {
        const { device } = window.fixture
        const canvas = document.createElement('canvas')
        canvas.width = 129
        const context = canvas.getContext('webgpu')
        context.configure({ device, format: navigator.gpu.getPreferredCanvasFormat() })
        const spec = {
          size: [7, 5, 3], mipLevelCount: 3, format: 'r8unorm', usage: GPUTextureUsage.TEXTURE_BINDING,
        }
        const layers = device.createTexture(spec)
        const volume = device.createTexture({ ...spec, dimension: '3d' })
        const msaa = device.createTexture({
          size: [8, 8], sampleCount: 4, format: 'rgba16float', usage: GPUTextureUsage.RENDER_ATTACHMENT,
        })
        const buffer = device.createBuffer({ size: 64, usage: GPUBufferUsage.VERTEX })
        layers.destroy()
        layers.destroy()
        const remaining = { ...window.memory.now }
        for (const item of [volume, msaa, buffer]) item.destroy()
        const screen = window.budgetScreen(canvas)
        context.unconfigure()
        return { ...window.memory, remaining, screen }
      })
    })
    assert.deepEqual(evidence.unknown, [])
    assert.equal(evidence.screen.width, 129)
    assert.equal(evidence.screen.pixelBytes, 4)
    assert.equal(evidence.screen.samples, 1)
    assert.equal(evidence.peak, 126 + 112 + 2048 + 64)
    assert.deepEqual(evidence.peak_parts, { textures: 238, targets: 2048, buffers: 64 })
    assert.deepEqual(evidence.remaining, { textures: 112, targets: 2048, buffers: 64 })
    assert.deepEqual(evidence.now, { textures: 0, targets: 0, buffers: 0 })
  })
