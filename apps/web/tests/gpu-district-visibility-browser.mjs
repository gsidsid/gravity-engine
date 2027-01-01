import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import '@babylonjs/core/Meshes/thinInstanceMesh.js'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js'
import { Constants } from '@babylonjs/core/Engines/constants.js'
import { surfaceMaterial, surfaceTarget } from '../src/gpu/surfaces.ts'
import { afterDraws } from '../src/gpu/commands.ts'
import { lightView } from '../src/sandbox/light/dispatch.ts'
import { writeRows } from '../src/sandbox/port/instanceRows.ts'
import { districtBatches } from '../src/sandbox/visibility/districts.ts'

export async function exercise({ engine, device, scene, Matrix, Vector3, FreeCamera, read }) {
  scene.useRightHandedSystem = true
  const camera = scene.activeCamera = new FreeCamera('approach', Vector3.Zero(), scene)
  const target = engine.createMultipleRenderTarget({ width: 64, height: 64 }, {
    textureCount: 4, types: [0, 0, 0, 0], formats: [5, 5, 5, 5],
    samplingModes: [1, 1, 1, 1], generateDepthBuffer: true, generateDepthTexture: true,
    depthTextureFormat: Constants.TEXTUREFORMAT_DEPTH32_FLOAT, generateMipMaps: false,
  }, true)
  const masks = surfaceTarget(engine, target)
  const mesh = new Mesh('survey', scene)
  mesh.metadata = { cityShapes: true }
  mesh.setVerticesData('position', [-.5,-.5,0, .5,-.5,0, .5,.5,0, -.5,.5,0])
  mesh.setIndices(Array.from({ length: 3 }, () => [0, 1, 2, 2, 3, 0]).flat())
  const n = 32769, houses = new Float32Array(n * 16), rows = new Float32Array(n)
  // Include off-screen buildings, occluded buildings, near-plane crossings
  // and coplanar windows across multiple scan lanes and the last partial block.
  for (let i = 0; i < n; i++) Matrix.Translation(i % 3 ? 0 : 40, -1, -8).copyToArray(houses, i * 16)
  for (const i of [1, 31, 32, 917, 22851, n - 1]) Matrix.Translation(2, 4, -8).copyToArray(houses, i * 16)
  // One wholly behind, and a distant building centred exactly on the
  // same one-pixel opening. The overview can see through dense weather.
  Matrix.Translation(0, 0, 8).copyToArray(houses, 105 * 16)
  Matrix.Translation(212.5, 412.5, -800).copyToArray(houses, 106 * 16)
  rows[n - 1] = 1
  Matrix.Translation(9, 0, -.2).copyToArray(houses, 104 * 16)
  mesh.thinInstanceSetBuffer('matrix', houses, 16, false)
  mesh.thinInstanceSetBuffer('cityDrawing', rows, 1, false)
  const material = mesh.material = new ShaderMaterial('paired', scene, {
    vertexSource: `
      attribute position: vec3f;
      attribute world3: vec4f;
      attribute cityDrawing: f32;
      uniform viewProjection: mat4x4f;
      varying row: f32;
      @vertex
      fn main(input: VertexInputs) -> FragmentInputs {
        vertexOutputs.position = uniforms.viewProjection * vec4f(input.position + input.world3.xyz, 1.);
        vertexOutputs.row = input.cityDrawing;
      }`,
    fragmentSource: `
      varying row: f32;
      @fragment
      fn main(input: FragmentInputs) -> FragmentOutputs {
        fragmentOutputs.fragData0 = vec4f(input.row, 1. - input.row, .5, 1.);
        fragmentOutputs.fragData1 = vec4f(1.);
        fragmentOutputs.fragData2 = vec4f(1.);
        fragmentOutputs.fragData3 = vec4f(1.);
      }`,
  }, { shaderLanguage: ShaderLanguage.WGSL, attributes: ['position', 'cityDrawing'], uniforms: ['viewProjection'] })
  material.backFaceCulling = false
  surfaceMaterial(material, 'skyline')
  mesh.computeWorldMatrix(true)
  const sub = mesh.subMeshes[0]
  const lens = { opaquePixels: 4096 }
  const box = [0, 0, 0, 0, .5, .5, 0, 0]
  const batch = districtBatches([mesh], new Float32Array([...box, ...box]), lens)
  engine.currentRenderPassId = camera.renderPassId
  material.isReadyForSubMesh(mesh, sub, true)
  await Promise.all([batch.prepared, sub.effect.whenCompiledAsync()])
  const module = device.createShaderModule({ code: `
    @vertex fn plane(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
      return vec4f(vec2f(f32((i << 1) & 2u), f32(i & 2u)) * 2. - 1., .5, 1.);
    }
    @fragment fn window(@builtin(position) pixel: vec4f) -> @builtin(frag_depth) f32 {
      return select(.5, 1., all(vec2i(pixel.xy) == vec2i(40,48)));
    }` })
  const plane = await device.createRenderPipelineAsync({
    layout: 'auto', vertex: { module, entryPoint: 'plane' }, fragment: { module, entryPoint: 'window', targets: [] },
    depthStencil: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'always' },
  })
  const data = device.createBuffer({ size: 60, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST })
  engine.beginFrame()
  engine.bindFramebuffer(target)
  engine.bindAttachments(masks.all)
  engine.setDepthFunctionToLessOrEqual()
  const checks = []
  const projection = Matrix.PerspectiveFovRH(Math.PI / 2, 1, .1, 1500, true)
  function draw(view, offset) {
    scene.setTransformMatrix(view, projection)
    engine.clearAttachments({ r: 0, g: 0, b: 0, a: 0 }, masks.all, true, true)
    const depth = afterDraws(engine).beginRenderPass({
      colorAttachments: [], depthStencilAttachment: {
        view: lightView(target.depthStencilTexture), depthLoadOp: 'clear', depthClearValue: 1, depthStoreOp: 'store',
      },
    })
    depth.setPipeline(plane)
    depth.draw(3)
    depth.end()
    scene.onBeforeRenderingGroupObservable.notifyObservers({ camera, renderingManager: scene.renderingManager }, 1)
    mesh.render(sub, false)
    const args = sub._indirectDrawBuffers?.get(camera.renderPassId)
    checks.push(!!args)
    if (args) afterDraws(engine).copyBufferToBuffer(args.buffer.underlyingResource, 0, data, offset, 20)
    scene.onAfterDrawPhaseObservable.notifyObservers(scene)
    if (sub._indirectDrawBuffers?.size) throw Error('Leaked indirect binding after primary draw')
  }
  scene.metadata = { portCapture: true }
  draw(Matrix.Identity())
  scene.metadata = {}
  draw(Matrix.Translation(0, -4, 0), 0)
  lens.frame = { haze: [1, 1, .15, 0], overview: 0 }
  draw(Matrix.Identity(), 20)
  lens.frame.overview = 1
  draw(Matrix.Identity(), 40)
  engine.unBindFramebuffer(target)
  engine.endFrame()
  await data.mapAsync(GPUMapMode.READ)
  const args = [...new Uint32Array(data.getMappedRange())]
  data.unmap()
  const opening = () => read(target.textures[0], { x: 40, y: 48, width: 1, height: 1 })
  const pixel = [...await opening()]
  // Rebuild only the facade stream between submissions. A prefix edit must
  // keep room for the last row, and the next dispatch must read its new ID.
  const forms = mesh.getVertexBuffer('cityDrawing')
  const prior = forms.getBuffer().underlyingResource
  writeRows(mesh, 'cityDrawing', rows, 0, 1)
  forms._rebuild()
  if (forms.getBuffer().underlyingResource === prior) throw Error('Expected a new facade buffer')
  rows[n - 1] = 0
  writeRows(mesh, 'cityDrawing', rows, n - 1, n)
  engine.currentRenderPassId = camera.renderPassId
  engine.beginFrame()
  engine.bindFramebuffer(target)
  engine.bindAttachments(masks.all)
  engine.setDepthFunctionToLessOrEqual()
  draw(Matrix.Identity(), 0)
  engine.unBindFramebuffer(target)
  engine.endFrame()
  await data.mapAsync(GPUMapMode.READ)
  const restoredArgs = [...new Uint32Array(data.getMappedRange(), 0, 5)]
  data.destroy()
  const restoredPixel = [...await opening()]
  batch.dispose()
  prior.destroy()
  target.dispose()
  return { checks, args, pixel, restoredArgs, restoredPixel }
}
