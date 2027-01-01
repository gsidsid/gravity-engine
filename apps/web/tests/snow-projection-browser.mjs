import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Frustum } from '@babylonjs/core/Maths/math.frustum.js'
import { surfaceTarget } from '../src/gpu/surfaces.ts'
import { Drifts } from '../src/sandbox/light/drifts.ts'
import { deposits } from '../src/sandbox/light/matter.ts'
import { bankCount } from '../src/sandbox/light/rings.ts'
import { grain, look } from '../src/sandbox/view/detail.ts'

export async function banks({ scene, engine, RawTexture, Constants, FreeCamera, Vector3, read }) {
  const size = 256
  scene.useRightHandedSystem = true
  const camera = (scene.activeCamera = new FreeCamera('slope', Vector3.Zero(), scene))
  const target = engine.createMultipleRenderTarget({ width: size, height: size }, {
    textureCount: 4, types: [2, 0, 0, 0], formats: [5, 5, 5, 5],
    samplingModes: [1, 1, 1, 1], generateDepthBuffer: true, generateMipMaps: false,
  }, true)
  const masks = surfaceTarget(engine, target)
  engine.asynchronousPipelineCreation = false
  const root = new TransformNode('snow field', scene)
  const sun = new Vector3(.4, .8, -.2).normalize()
  const data = new Uint8Array(size * size * 4)
  for (let z = 0; z < size; ++z)
    for (let x = 0; x < size; ++x) {
      const p = (z * size + x) * 4
      data[p + 1] = 100 + 40 * Math.sin(.37 * x)
      data[p + 2] = 128
      data[p + 3] = 198 + 22 * Math.cos(.34 * z) + 32 * Math.sin(.44 * x)
    }
  const bed = new RawTexture(data, size, size, Constants.TEXTUREFORMAT_RGBA, scene, false, false, 2)
  const banks = new Drifts(scene, () => ({
    lend(effect) {
      effect.setFloat('detailGrain', grain())
      effect.setFloat2('snowShare', 1, 1)
      effect.setFloat4('nearTiles', -3, -3, 262143, 262143)
      effect.setFloat4('wideTiles', -3, -3, 262143, 262143)
      for (const name of ['wideBed','nearBed','snowGrain']) effect.setTexture(name, bed)
    },
  }))
  const { mesh } = banks, material = mesh.material
  const part = mesh.subMeshes[0]
  async function shot(height, fov, full, offset = 0) {
    root.position.x = offset
    camera.fov = fov
    look(fov, size)
    camera.position.set(offset - .3, height, .1)
    camera.setTarget(new Vector3(offset, 0, height * .16))
    scene.setTransformMatrix(camera.getViewMatrix(), camera.getProjectionMatrix())
    mesh.computeWorldMatrix(true)
    scene.incrementRenderId()
    scene.resetCachedMaterial()
    banks.update(root, .4, deposits.snow, sun, camera.position, 2 * Math.tan(fov / 2) / size, 1)
    mesh.computeWorldMatrix(true)
    if (!mesh.isEnabled() || !mesh.isInFrustum(Frustum.GetPlanes(scene.getTransformMatrix())))
      throw Error('Camera lost visible snow')
    const count = part.indexCount
    banks.reflect(new Vector3(offset, 340, 5), 64)
    if (part.indexCount >= count) throw Error('Reflection did not select a cheaper bank')
    banks.endReflection()
    if (count !== part.indexCount) throw Error('Reflection changed the camera range')
    if (full) {
      part.indexCount = bankCount(0)
      material.setInt('firstBank', 0).setFloat('bankMerge', 0)
    }
    material.isReadyForSubMesh(mesh, part, false)
    await part.effect.whenCompiledAsync()
    engine.beginFrame()
    engine.bindFramebuffer(target)
    engine.clearAttachments({ r: 0, g: 0, b: 0, a: 0 }, masks.all, true, true)
    engine.setDepthFunctionToLessOrEqual()
    mesh.render(part, false)
    engine.unBindFramebuffer(target)
    engine.endFrame()
    const [normal, base, meta] = await Promise.all(target.textures.slice(1, 4).map(image => read(image)))
    return { normal, base, meta, indices: part.indexCount }
  }
  const results = []
  for (const [height, fov, offset] of [[12,.75,0], [54,.75,0], [70,.75,8000], [88,.75,0], [88,.32,0], [12,.75,0]]) {
    const a = await shot(height, fov, true, offset), b = await shot(height, fov, false, offset)
    let visible = 0, mismatches = 0, value = 0, normals = 0
    for (let i = 0; i < a.meta.length; i += 4) {
      if (a.meta[i+3] !== b.meta[i+3]) mismatches++
      if (!a.meta[i+3]) continue
      visible++
      for (let k = i; k < i+3; k++) {
        value += Math.abs(a.base[k] - b.base[k])
        normals += Math.abs(a.normal[k] - b.normal[k])
      }
    }
    results.push({ height, fov, visible, mismatches, value: value/(3*visible), normals: normals/(3*visible),
      before: a.indices / 3, after: b.indices / 3 })
  }
  camera.position.set(0, 180, 0)
  camera.setTarget(new Vector3(0, 315, 50))
  banks.update(root, .4, deposits.snow, sun, camera.position, 1/256, 1)
  scene.setTransformMatrix(camera.getViewMatrix(), camera.getProjectionMatrix())
  const away = mesh.isInFrustum(Frustum.GetPlanes(scene.getTransformMatrix()))
  target.dispose()
  banks.dispose()
  return { results, away }
}
