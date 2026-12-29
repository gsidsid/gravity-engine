import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Geometry } from '../src/gpu/draw.ts'
import { districtBatches, prepareDistricts } from '../src/sandbox/port/districts.ts'
import { cityOutline } from '../src/sandbox/view/cityOutline.ts'
import { portCoverage } from '../src/sandbox/light/glsl.ts'

export async function exercise({ device, scene, read, fragment }) {
  const geometry = new Geometry(device)
  prepareDistricts(geometry)
  const chart = new TransformNode('survey', scene)
  const city = districtBatches(geometry, chart)
  const tower = x => cityOutline({
    wards: [[x,0,32,32,0,0,1,0,0,1,0,0]], houses: [[0,0,12,8,22,0,0,0]],
  }, 0, 'ice').next().value
  // The first range is offscreen. The visible address must use firstInstance=1.
  city.publish(tower(-300))
  city.publish(tower(0))
  const width = 96, height = 64
  const mask = await fragment({
    name: 'Commissioned port coverage', width, height, uniforms: ['portShare'],
    source: `precision highp float;
      ${portCoverage}
      void main() { gl_FragColor = vec4(commissioned(gl_FragCoord.xy) ? 1. : 0.); }`,
  })
  mask.draw(effect => effect.setFloat('portShare', .5))
  const commissioned = await mask.read()
  mask.dispose()
  while (!geometry.ready()) await new Promise(resolve => setTimeout(resolve, 1))

  const commands = device.createCommandEncoder()
  const textures = []
  function texture(format) {
    const texture = device.createTexture({
      size: { width, height }, format, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC,
    })
    textures.push(texture)
    return texture
  }
  const depth = texture('depth32float')
  function draw(elapsed, lower, x = -.25) {
    city.state.elapsed = elapsed
    city.state.lower = lower
    const images = ['rgba16float', 'rgba8unorm', 'rgba8unorm', 'rgba8unorm'].map(texture)
    const pass = commands.beginRenderPass({
      colorAttachments: images.map(t => ({
        view: t.createView(), clearValue: [0,0,0,0], loadOp: 'clear', storeOp: 'store',
      })),
      depthStencilAttachment: {
        view: depth.createView(), depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'discard',
      },
    })
    const clip = new Float32Array([.04,0,0,0, 0,.07,0,0, 0,0,-.012,0, x,-.75,.5,1])
    geometry.draw(pass, clip, width, height, 9)
    pass.end()
    return images
  }
  // All views deliberately share one encoder and one queue submit.
  const first = draw(0,0), half = draw(.21,0), full = draw(1,0)
  const other = draw(1,0,.25), leaving = draw(1,.5), gone = draw(1,1)
  city.dispose()
  device.queue.submit([commands.finish()])
  geometry.submitted(10)
  const [begin, arriving, meta, shifted, fading, retired, normal, base] = await Promise.all(
    [first[3], half[3], full[3], other[3], leaving[3], gone[3], full[1], full[2]].map(t => read(t)),
  )
  let pixels = 0, newlyArrived = 0, entering = 0, handedOver = 0
  let shiftMismatch = 0, maskMismatch = 0, invalid = 0
  for (let i = 0; i < meta.length; i += 4) {
    const visible = !!meta[i+3]
    if (begin[i+3]) newlyArrived++
    if (arriving[i+3]) entering++
    if (retired[i+3]) handedOver++
    if (!!shifted[i+3] !== (i / 4 % width >= 24 && !!meta[i+3-24*4])) shiftMismatch++
    if (!!arriving[i+3] !== (visible && !!commissioned[i]) ||
        !!fading[i+3] !== (visible && !commissioned[i])) maskMismatch++
    if (!visible) continue
    pixels++
    // The camera sees +Z-facing walls. Back faces have a different octant.
    if (meta[i+3] !== 1 || meta[i+1] !== 255 || Math.abs(meta[i+2] - 235) > 1 ||
        normal[i] !== 127 || normal[i+1] !== 127 || base[i+3] < 55 || base[i+3] > 146) invalid++
  }
  geometry.dispose()
  chart.dispose()
  for (const texture of textures) texture.destroy()
  return { pixels, newlyArrived, entering, handedOver, shiftMismatch, maskMismatch, invalid }
}
