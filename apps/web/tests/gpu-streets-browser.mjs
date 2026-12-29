import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js'
import { kerbVertex, kerbFragment } from '../src/sandbox/streetscape/promenade/finish.ts'
import { rooms } from '../src/sandbox/streetscape/promenade/rooms.ts'
import { project } from '../src/sandbox/streetscape/promenade/raster.ts'

// A shader that links still fails at draw time if its worker has not
// supplied a resource. Keep the pavement visible before any venue exists.
export async function exercise({ scene, engine, FreeCamera, Vector3, RawTexture, RawCubeTexture, Constants }) {
  const eye = [0, 3, 4], sun = new Vector3(0, 1, 0)
  scene.useRightHandedSystem = true
  scene.activeCamera = new FreeCamera('observer', new Vector3(...eye), scene)
  scene.activeCamera.setTarget(Vector3.Zero())
  scene.clearColor.set(0, 0, 0, 1)
  const guide = new RawTexture(null, 256, 256, Constants.TEXTUREFORMAT_RGBA, scene,
    false, false, 1, Constants.TEXTURETYPE_FLOAT)
  const faces = Array.from({ length: 6 }, () => new Uint8Array([32, 42, 52, 255]))
  const probe = new RawCubeTexture(scene, faces, 1, Constants.TEXTUREFORMAT_RGBA, 0, false, false, 1)
  scene.metadata = { gravityRadianceTarget: 'vessel', gravityRadiance: probe }
  const host = { use: 'garden', position: [0, 0, 0], tile: 0, turn: 0, c: 1, s: 0 }
  const street = rooms(new TransformNode('block', scene), 'alpine', guide, ['#define STREETS', '#define SUMMIT'], host)
  const update = () => street.update(eye, sun, [0, 0, 0], 0, receiver)
  const pavement = new Mesh('footway', scene)
  const repeat = (...values) => new Float32Array([...values, ...values, ...values])
  const parts = {
    venue: 'garden', pos: new Float32Array([-4, 0, -4, 4, 0, -4, 0, 0, 4]), idx: new Uint32Array([0, 1, 2]),
    norm: repeat(0, 1, 0), color: repeat(.5, .5, .5, 1), uv: repeat(.5, .5), uv2: repeat(.6, 0),
  }
  pavement.setVerticesData('position', parts.pos)
  pavement.setVerticesData('normal', parts.norm)
  pavement.setVerticesData('color', parts.color)
  pavement.setIndices(parts.idx)
  const receiver = pavement.material = new ShaderMaterial('pavement', scene, {
    vertexSource: kerbVertex, fragmentSource: kerbFragment,
  }, {
    attributes: ['position', 'normal', 'color'], defines: ['#define STREETS'],
    uniforms: ['world', 'viewProjection', 'projection', 'cameraPosition', 'sun', 'chartEye', 'mist', 'density', 'streetCut'],
    samplers: ['guideways', 'castPage'],
  })
  receiver.setTexture('guideways', guide).setVector3('chartEye', new Vector3(...eye)).setVector3('sun', sun)
  receiver.backFaceCulling = false
  let pavilion
  async function draw(footway) {
    pavement.setEnabled(footway)
    pavilion?.setEnabled(!footway)
    await scene.whenReadyAsync()
    engine.beginFrame()
    scene.render()
    const pixels = engine.readPixels(16, 16, 1, 1)
    engine.endFrame()
    return Array.from(await pixels).slice(0, 3)
  }

  update()
  const before = await draw(true)
  // Deliver one simple mesh through the production material and clone
  // path. Hold its shadow until both receivers have actually been drawn.
  let studio, request
  const original = window.Worker
  try {
    window.Worker = class {
      constructor() { studio = this }
      postMessage(job) { if ('dx' in job) request = job }
      terminate() {}
    }
    street.hit(host, eye)
    update()
  } finally { window.Worker = original }
  studio.onmessage({ data: { parts, form: 0 } })
  const until = performance.now() + 30000
  while (!request) {
    if (performance.now() > until) throw Error('No projection requested')
    update()
    await new Promise(done => setTimeout(done, 10))
  }
  for (let i = 0; i < 8; i++) update()
  pavilion = scene.meshes.find(m => m !== pavement && m.isEnabled())
  if (!pavilion) throw Error('No active seating mesh')
  const pending = [await draw(true), await draw(false)]
  const bindings = Object.keys(pavilion.subMeshes[0].effect.getPipelineContext().shaderProcessingContext.availableTextures)
  const roof = { ...parts, pos: parts.pos.map((v, i) => i % 3 === 1 ? 1 : v) }
  studio.onmessage({ data: { request, pixels: project([roof], request.dx, request.dz, false) } })
  update()
  const shaded = [await draw(true), await draw(false)]
  street.dispose()
  return { before, pending, shaded, bindings }
}
