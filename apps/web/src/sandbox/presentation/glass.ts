import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { Camera } from '@babylonjs/core/Cameras/camera'
import { Constants } from '@babylonjs/core/Engines/constants.js'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { Scene } from '@babylonjs/core/scene'

/** Resolve the live instrument faces on the output pixel grid. The cabin
 * pass already supplied the light on the housing, glazing and reflections.
 * During entry, exit and chart expansion the normal depth-tested draw wins. */
export function nativeGlass(scene: Scene, camera: Camera) {
  const engine = scene.getEngine()
  let sides: AbstractMesh | null = null
  let chart: AbstractMesh | null = null
  let disposed = false

  function paint(mesh: AbstractMesh | null) {
    if (!mesh?.isVisible || !mesh.isEnabled() || !mesh.material || mesh.visibility !== 1) return
    // The last draw goes straight to the display. Undoing the film here
    // would dim the type a second time. Leave normal scene and reflection
    // passes in the light pipeline's colour space.
    const material = mesh.material as ShaderMaterial
    material.setFloat('atDisplay', 1)
    try {
      for (const part of mesh.subMeshes) part.render(false)
    } finally {
      material.setFloat('atDisplay', 0)
    }
  }

  return {
    draw() {
      if (disposed || scene.activeCamera !== camera || camera.outputRenderTarget) return
      if (!sides || sides.isDisposed()) sides = scene.getMeshByName('Flight computers · active glass')
      if (!chart || chart.isDisposed()) chart = scene.getMeshByName('Maneuver · active face')
      if (!sides && !chart) return

      // Both faces are opaque at the seated stop. Their own perspective
      // geometry and fragment masks clip the corners. The output buffer
      // has no usable cabin depth once the film has been applied.
      const test = engine.getDepthBuffer()
      const write = engine.getDepthWrite()
      const alpha = engine.getAlphaMode()
      scene.resetCachedMaterial()
      try {
        engine.setDepthBuffer(false)
        engine.setDepthWrite(false)
        engine.setAlphaMode(Constants.ALPHA_DISABLE, true)
        paint(sides)
        paint(chart)
      } finally {
        engine.setAlphaMode(alpha, true)
        engine.setDepthWrite(write)
        engine.setDepthBuffer(test)
        scene.resetCachedMaterial()
      }
    },
    dispose() {
      disposed = true
      sides = chart = null
    },
  }
}
