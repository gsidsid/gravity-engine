import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage.js'
import { maneuver } from './display.wgsl.ts'
import { wire, unplug } from './spill'
import type { Camera } from '@babylonjs/core/Cameras/camera'
import type { Scene } from '@babylonjs/core/scene'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Constants } from '@babylonjs/core/Engines/constants'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Matrix, Vector2, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { centerFace, plot } from './face'

export { centerFace }

const clamp = (x: number) => Math.min(1, Math.max(0, Number.isFinite(x) ? x : 0))

/**
 * Project an existing canvas in the center bay. The caller owns all drawing
 * and input. Both transforms use normalized coordinates, origin upper left.
 * Update after the cockpit pose and the source canvas draw, before render.
 */
export function createManeuverScreen(
  scene: Scene,
  camera: Camera,
  root: TransformNode,
  canvas: HTMLCanvasElement,
) {
  const engine = scene.getEngine()
  const material = new ShaderMaterial(
    'Maneuver · bonded display',
    scene,
    maneuver,
    {
      shaderLanguage: ShaderLanguage.WGSL,
      attributes: ['position', 'uv'],
      samplers: ['chart'],
      needAlphaBlending: true,
      uniforms: [
        'eyeTransform',
        'projection',
        'steady',
        'atDisplay',
        'anchor',
        'across',
        'down',
        'light',
        'ambientLight', 'sky',
        'normal',
        'expansion',
        'reveal',
      ],
    },
  )
  material.backFaceCulling = false
  material.alphaMode = Constants.ALPHA_COMBINE
  // Glass covers the scene depth used by atmospheric scattering. The
  // fragment shader discards empty mask pixels before this depth is written.
  material.forceDepthWrite = true
  const mesh = new Mesh('Maneuver · active face', scene)
  mesh.parent = root
  mesh.isPickable = false
  mesh.isVisible = false
  mesh.alwaysSelectAsActiveMesh = true
  const normal = new Vector3(0, 1, plot.slope).normalize()
  const height = normal.scale(0.00058)
  const corners = [centerFace.TL, centerFace.TR, centerFace.BL, centerFace.BR].map((p) => p.add(height))
  mesh.setVerticesData('position', new Float32Array(corners.flatMap((c) => c.asArray())))
  mesh.setVerticesData('uv', new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]))
  mesh.setIndices([0, 1, 2, 1, 3, 2])
  mesh.material = material

  const steady = new Vector2()
  const anchor = new Vector4(-1, 1, 0, 1),
    across = new Vector4(2, 0, 0, 0),
    down = new Vector4(0, -2, 0, 0)
  const eyeTransform = Matrix.Identity(),
    projection = Matrix.Identity()
  const facing = new Vector3(),
    light = new Vector3(),
    sky = new Vector3(),
    up = Vector3.Up()
  let texture: DynamicTexture | undefined
  let width = 0,
    heightPx = 0,
    stale = true,
    disposed = false
  const restored = engine.onContextRestoredObservable.add(() => {
    stale = true
  })
  function refresh() {
    if (!texture || width !== canvas.width || heightPx !== canvas.height) {
      width = canvas.width
      heightPx = canvas.height
      // Never resize the caller's backing canvas to power-of-two dimensions.
      const replacement = new DynamicTexture(
        'Maneuver · live plot',
        canvas,
        scene,
        true,
        Constants.TEXTURE_TRILINEAR_SAMPLINGMODE,
        Constants.TEXTUREFORMAT_RGBA,
        false,
      )
      replacement.wrapU = replacement.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE
      material.setTexture('chart', replacement)
      wire(root, 'maneuverLight', replacement)
      texture?.dispose()
      texture = replacement
      stale = true
    }
    if (stale) {
      // Canvas row zero corresponds to the top edge in both transforms.
      texture.update(false, false, true)
      stale = false
    }
  }

  function update(expansion: number, reveal: number, sun: Vector3, dirty = true, daylight = 1) {
    if (disposed) return
    stale = stale || dirty
    const amount = clamp(expansion),
      coverage = clamp(reveal)
    mesh.isVisible = coverage > 0 && canvas.width > 0 && canvas.height > 0
    if (!mesh.isVisible || !root.isEnabled()) return
    refresh()
    const view = camera.getViewMatrix()
    root.computeWorldMatrix(true).multiplyToRef(view, eyeTransform)
    const unshifted = camera.getProjectionMatrix()
    steady.set(unshifted.m[8], unshifted.m[9])
    eyeTransform.multiplyToRef(unshifted, projection)
    Vector3.TransformNormalToRef(sun, view, light).normalize()
    Vector3.TransformNormalToRef(up, view, sky).normalize()
    Vector3.TransformNormalToRef(normal, eyeTransform, facing).normalize()
    Vector4.TransformCoordinatesToRef(corners[0], projection, anchor)
    Vector4.TransformCoordinatesToRef(corners[1], projection, across)
    Vector4.TransformCoordinatesToRef(corners[2], projection, down)
    // Use a common final homogeneous depth so the last frame is affine
    // and each source texel lands exactly at its normal full-view location.
    const w = 0.5 * (down.w + across.w)
    const mix = 1 - amount
    const near = engine.useReverseDepthBuffer ? 0.97 : -0.03
    const lift = amount * w
    across.subtractInPlace(anchor).scaleInPlace(mix)
    down.subtractInPlace(anchor).scaleInPlace(mix)
    across.x += 2 * lift
    down.y -= 2 * lift
    anchor.scaleInPlace(mix)
    anchor.x -= lift
    anchor.y += lift
    anchor.z += near * lift
    anchor.w += lift
    material
      .setMatrix('eyeTransform', eyeTransform)
      .setVector2('steady', steady)
      .setVector4('anchor', anchor)
      .setVector4('across', across)
      .setVector4('down', down)
      .setVector3('light', light)
      .setFloat('ambientLight',daylight * .35).setVector3('sky', sky)
      .setVector3('normal', facing)
      .setFloat('expansion', amount)
      .setFloat('reveal', coverage)
      // A mirror image over the map would hide faint traces.
  }

  function project(u: number, v: number) {
    const w = anchor.w + across.w * u + down.w * v
    return {
      x: 0.5 + (0.5 * (anchor.x + across.x * u + down.x * v)) / w,
      y: 0.5 - (0.5 * (anchor.y + across.y * u + down.y * v)) / w,
    }
  }
  function uv(x: number, y: number) {
    const dx = 2 * x - 1,
      dy = 1 - 2 * y
    const a = across.x - dx * across.w,
      b = down.x - dx * down.w,
      c = across.y - dy * across.w,
      d = down.y - dy * down.w
    const tx = dx * anchor.w - anchor.x,
      ty = dy * anchor.w - anchor.y
    const det = a * d - b * c
    return { u: (tx * d - ty * b) / det, v: (ty * a - tx * c) / det }
  }
  return {
    update,
    project,
    uv,
    dispose() {
      if (disposed) return
      disposed = true
      engine.onContextRestoredObservable.remove(restored)
      unplug(root, 'maneuverLight', texture)
      mesh.dispose()
      texture?.dispose()
      material.dispose()
    },
  }
}
