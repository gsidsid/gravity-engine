import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector'
import type { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Color3 } from '@babylonjs/core/Maths/math.color'

// External fittings can use the same surface model without owning the
// vessel's textures or depending on the name of any rendered mesh.
const coatings = new WeakMap<TransformNode, ShaderMaterial>()
export function attachCoating(root: TransformNode, material: ShaderMaterial) {
  coatings.set(root, material)
  root.onDisposeObservable.addOnce(() => coatings.delete(root))
}
export function vesselCoating(root: TransformNode) {
  return coatings.get(root)
}

// The station's authored grazing light uses the horizon maps. It may itself
// be in a probe, so it never binds the live reflection target.
type Maps = { land: BaseTexture; sky: BaseTexture }
const stations = new WeakMap<Scene, Set<ShaderMaterial>>()
const frames = new WeakMap<Scene, Vector4>()
const bindings = new WeakMap<ShaderMaterial, Maps>()
function bindMaps(material: ShaderMaterial, maps: Maps | undefined) {
  if (!maps?.land || !maps.sky) return
  const previous = bindings.get(material)
  if (previous?.land === maps.land && previous.sky === maps.sky) return
  if (!previous) material.setDefine('EARTH_TEXTURES', true)
  material.setTexture('land', maps.land).setTexture('weather', maps.sky)
  // The horizon can replace a map when a finer one is there.
  bindings.set(material, { ...maps })
}
/** Share the horizon's fixed-frame map coordinates and camera-relative Earth
 * position. Texture ownership stays with the sky. No cubemap render passes. */
export function captureHorizon(
  scene: Scene,
  center: Vector3,
  sun: Vector3,
  meridian: number,
  mode: number,
  latitude: number,
) {
  const group = stations.get(scene)
  if (!group?.size) return
  const maps = scene.getMaterialByName('Horizon')?.metadata as Maps | undefined
  const frame = frames.get(scene)!.set(Math.cos(latitude), Math.sin(latitude), meridian / (2 * Math.PI) + 0.5, 0)
  for (const material of group) {
    bindMaps(material, maps)
    material
      .setVector3('earthCenter', center)
      .setVector3('daylight', sun)
      .setVector4('earthFrame', frame)
      .setFloat('studio', mode > 1.5 ? 1 : 0)
  }
}

export function stationLight(scene: Scene, material: ShaderMaterial) {
  const group = stations.get(scene) ?? new Set<ShaderMaterial>()
  stations.set(scene, group)
  group.add(material)
  if (!frames.has(scene)) frames.set(scene, new Vector4(1, 0, 0, 0))
  material.onDisposeObservable.addOnce(() => group.delete(material))
  material
    .setVector3('earthCenter', new Vector3(0, -1.043, 0))
    .setVector3('daylight', new Vector3(0.28, 0.35, -0.9))
    .setVector4('earthFrame', frames.get(scene)!)
    .setFloat('studio', 0)
  bindMaps(material, scene.getMaterialByName('Horizon')?.metadata)
  const key = new Vector3(), tint = new Color3()
  return () => {
    const light = scene.lights.find(l => l.isEnabled() && l.getTypeID() === 1 && l.intensity !== 0)
    if (light) {
      ;(light as DirectionalLight).direction.negateToRef(key)
      light.diffuse.scaleToRef(light.intensity, tint)
    } else {
      key.set(0.4, 0.74, -0.5)
      tint.set(1.65, 1.58, 1.47)
    }
    material.setColor3('keyTint', tint).setVector3('key', key)
  }
}
