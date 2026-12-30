import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Geometry } from '../src/gpu/draw.ts'
import { districtBatches, prepareDistricts } from '../src/sandbox/port/districts.ts'
import { cityOutline } from '../src/sandbox/view/cityOutline.ts'
import { portCoverage } from '../src/sandbox/light/shelter.wgsl.ts'

export async function exercise({ device, scene, read, fragment, ShaderLanguage }) {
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
    shaderLanguage: ShaderLanguage.WGSL,
    source: `uniform portShare: f32;
      ${portCoverage}
      @fragment fn main(input: FragmentInputs) -> FragmentOutputs {
        fragmentOutputs.color = vec4f(f32(portAt(input.position.xy, uniforms.portShare)));
      }`,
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

// The local worker and the neighbouring chart both use thin placements.
// Exercise the render pass with real outline geometry, including the restore
// that distinguishes curved districts from the rigid arrival terminal.
export async function skyline({ scene, engine, FreeCamera, Vector3, read, ShaderLanguage }) {
  const { nearbyPort } = await import('../src/sandbox/port/distant.ts')
  const { surfaceTarget } = await import('../src/gpu/surfaces.ts')
  const { fall } = await import('../src/sandbox/land/curve.ts')
  scene.useRightHandedSystem = true
  const eye = scene.activeCamera = new FreeCamera('Arrival', new Vector3(), scene)
  const ground = new TransformNode('Chart', scene)
  const site = { world: { theme: 'ice' }, x: 0, z: 0, cos: .8, sin: .6 }
  const central = [[-10,0,7,5,20],[10,0,6,4,18]]
  const town = nearbyPort(ground, site, {
    base: 0, central, districts: [{ base: 0, openGround: true, kind: 'plant', blocks: central }],
  })
  const [rigid, curved] = town.getChildMeshes()
  const target = engine.createMultipleRenderTarget({ width: 160, height: 160 }, {
    textureCount: 4, types: [2,0,0,0], formats: [5,5,5,5], samplingModes: [1,1,1,1],
    generateDepthBuffer: true, generateMipMaps: false,
  }, true)
  const masks = surfaceTarget(engine, target)
  engine.asynchronousPipelineCreation = false
  async function draw(mesh, lower, upper, distance = 0) {
    ground.position.z = distance
    const level = 10 - fall(distance)
    eye.position.set(0,level,distance - 49)
    eye.setTarget(new Vector3(0,level,distance))
    scene.setTransformMatrix(eye.getViewMatrix(),eye.getProjectionMatrix())
    scene.onBeforeRenderObservable.notifyObservers(scene)
    scene.incrementRenderId()
    scene.resetCachedMaterial()
    mesh.computeWorldMatrix(true)
    const part = mesh.subMeshes[0]
    mesh.material.setFloat('lower',lower).setFloat('upper',upper)
    mesh.material.isReadyForSubMesh(mesh,part,mesh.hasThinInstances)
    await part.effect.whenCompiledAsync()
    engine.beginFrame()
    engine.bindFramebuffer(target)
    engine.clearAttachments({ r: 0, g: 0, b: 0, a: 0 }, masks.all, true, true)
    mesh.render(part,false)
    engine.unBindFramebuffer(target)
    engine.endFrame()
    return Promise.all(target.textures.slice(0,4).map(t => read(t)))
  }
  const [emission, normal, base, wall] = await draw(rigid,0,1)
  const entry = (await draw(rigid,0,.37))[3], exit = (await draw(rigid,.37,1))[3]
  const remote = (await draw(curved,0,1,24000))[3]
  let pixels = 0, entering = 0, seams = 0, displaced = 0, panes = 0, invalid = 0
  for (let i = 0; i < wall.length; i += 4) {
    if (entry[i+3]) entering++
    if (entry[i+3] + exit[i+3] !== wall[i+3]) seams++
    if (wall[i+3] !== remote[i+3]) displaced++
    if (!wall[i+3]) continue
    pixels++
    if (base[i+3] < 100) panes++
    if (wall[i+3] !== 1 || wall[i+1] !== 255 || !base[i] || !(normal[i] || normal[i+1]) ||
        (emission[i] || emission[i+1] || emission[i+2])) invalid++
  }
  const native = rigid.material.options.shaderLanguage === ShaderLanguage.WGSL
  target.dispose()
  ground.dispose()
  return { native, pixels, entering, seams, displaced, panes, invalid }
}
