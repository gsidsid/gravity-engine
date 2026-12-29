import { startGPU } from '../../src/gpu/device.ts'
import { Scene } from '@babylonjs/core/scene'
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
import '@babylonjs/core/Culling/ray'
import { Vector3, Matrix, Quaternion } from '@babylonjs/core/Maths/math.vector'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { AssetLibrary } from '../../src/presentation/library.ts'
import { toAsset, toAssetRotation, type Quat, type Vec3 } from '../../src/presentation/space.ts'
import fixture from '../../content/presentation.json'
// Profile the upstream large-world option separately. Its engine-wide
// precision switch must not alter the explicit-rebase fixture above.
export async function nativeOrigin() {
  const manifest = new URL(
    document.querySelector<HTMLMetaElement>('meta[name=assets]')!.content,
    location.href,
  )
  const positionM = fixture.position_m as unknown as Vec3
  const c = document.createElement('canvas')
  c.width = fixture.canvas[0]
  c.height = fixture.canvas[1]
  const engine = await startGPU(c, { largeWorld: true })
  try {
    const scene = new Scene(engine)
    scene.useRightHandedSystem = true
    const target = new Vector3(...toAsset(positionM))
    const camera = new ArcRotateCamera(
      'origin',
      fixture.camera.alpha,
      fixture.camera.beta,
      fixture.camera.radius,
      target,
      scene,
    )
    camera.minZ = 0.02
    camera.maxZ = 250
    new HemisphericLight('sun', new Vector3(0.4, 1, 0.55), scene)
    const lib = await AssetLibrary.open(scene, manifest)
    const model = await lib.acquire(fixture.asset, fixture.entity)
    model.root.position.copyFrom(target)
    model.root.rotationQuaternion = new Quaternion(
      ...toAssetRotation(fixture.attitude_xyzw as unknown as Quat),
    )
    engine.runRenderLoop(() => scene.render())
    await scene.whenReadyAsync()
    await new Promise(requestAnimationFrame)
    engine.stopRenderLoop()
    const metric = []
    let picks = 0
    for (let i = 0; i < fixture.rebases; i++) {
      const point = target.add(new Vector3(i * 29.75, -i * 11.625, -i * 17.5))
      model.root.position.copyFrom(point)
      camera.setTarget(point.clone(), false, true, true)
      engine.beginFrame()
      scene.render()
      engine.endFrame()
      const p = Vector3.Project(
        point,
        Matrix.IdentityReadOnly,
        scene.getTransformMatrix(),
        camera.viewport.toGlobal(c.width, c.height),
      )
      metric.push(Math.hypot(p.x - c.width / 2, p.y - c.height / 2))
      if (scene.pick(c.width / 2, c.height / 2).pickedMesh?.metadata?.stableId === fixture.entity)
        picks++
    }
    model.release()
    lib.dispose()
    return {
      owner: 'Babylon useLargeWorldRendering',
      enabled: scene.floatingOriginMode,
      picks,
      max_drift_px: Math.max(...metric),
    }
  } finally {
    engine.dispose()
  }
}
