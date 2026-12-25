import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { skyProbe } from './irradiance'
import type { Scene } from '@babylonjs/core/scene'
import { Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector'
import type { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import type { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'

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

type Maps = { terrain: BaseTexture; clouds: BaseTexture; lights: BaseTexture }
type Radiance = {
  gravityRadiance?: BaseTexture
  gravityRadianceTarget?: 'vessel' | 'none'
}
const stationSurfaces = new WeakSet<ShaderMaterial>()
const assigned = new WeakMap<ShaderMaterial, BaseTexture>()

/** The ship is excluded from its own probe. A station can appear in
 * those six faces and must never bind the cube being rendered. */
function bindRadiance(material: ShaderMaterial, options: Radiance | undefined) {
  if (stationSurfaces.has(material)) return
  const enabled = (options?.gravityRadianceTarget ?? 'vessel') === 'vessel'
  const map = enabled ? options?.gravityRadiance : undefined
  const previous = assigned.get(material)
  if (!map?.isCube || !map.isReady()) {
    if (previous) {
      material.removeTexture('gravityRadiance')
      material.setDefine('HARDWARE_RADIANCE', false)
      assigned.delete(material)
    }
    return
  }
  if (map !== previous) {
    if (!previous) material.setDefine('HARDWARE_RADIANCE', true)
    material.setTexture('gravityRadiance', map)
    material.setFloat('maxRadianceMip', Math.log2(Math.max(1, map.getSize().width)))
    assigned.set(material, map)
  }
}
const frames = new WeakMap<Scene, Vector4>()
const probes = new WeakMap<Scene, number[]>()
const bindings = new WeakMap<ShaderMaterial, Maps>()
function bindMaps(material: ShaderMaterial, maps: Maps | undefined) {
  if (!maps?.terrain || !maps.clouds || !maps.lights) return
  const previous = bindings.get(material)
  if (
    previous?.terrain === maps.terrain &&
    previous.clouds === maps.clouds &&
    previous.lights === maps.lights
  )
    return
  if (!previous) material.setDefine('EARTH_TEXTURES', true)
  material
    .setTexture('land', maps.terrain)
    .setTexture('weather', maps.clouds)
    .setTexture('cities', maps.lights)
  // The horizon can replace its albedo instance in place on a system jump.
  bindings.set(material, { ...maps })
}
const surfaces = new WeakMap<Scene, Set<ShaderMaterial>>()

/** Share the horizon's fixed-frame map coordinates and camera-relative Earth
 * position. Texture ownership stays with the sky. No cubemap render passes. */
export function captureHorizon(
  scene: Scene,
  center: Vector3,
  sun: Vector3,
  meridian: number,
  elapsed: number,
  mode: number,
  latitude: number,
) {
  const group = surfaces.get(scene)
  if (!group?.size) return
  const probe = skyProbe(probes.get(scene)!, center, sun, mode > 1.5)
  const frame = frames
    .get(scene)!
    .set(Math.cos(latitude), Math.sin(latitude), meridian, (elapsed * 0.0000008) % 1)
  const maps = scene.getMaterialByName('Horizon')?.metadata as Maps | undefined
  for (const material of group) {
    bindMaps(material, maps)
    bindRadiance(material, scene.metadata)
    material.setArray3('skyIrradiance', probe)
    material
      .setVector3('earthCenter', center)
      .setVector3('daylight', sun)
      .setVector4('earthFrame', frame)
      .setFloat('studio', mode > 1.5 ? 1 : 0)
  }
}

export const environmentUniforms = [
  'skyIrradiance',
  'maxRadianceMip',
  'world',
  'worldViewProjection',
  'cameraPosition',
  'earthCenter',
  'earthFrame',
  'daylight',
  'studio',
  'key',
  'rim',
  'keyTint',
  'rimTint',
  'fill',
  'time',
]
export function environment(scene: Scene, material: ShaderMaterial, station: boolean) {
  if (station) stationSurfaces.add(material)
  bindRadiance(material, scene.metadata)
  const group = surfaces.get(scene) ?? new Set<ShaderMaterial>()
  surfaces.set(scene, group)
  group.add(material)
  if (!frames.has(scene)) {
    frames.set(scene, new Vector4(1, 0, 0, 0))
    probes.set(
      scene,
      skyProbe(new Array(27), new Vector3(0, -1.043, 0), new Vector3(0.28, 0.35, -0.9), false),
    )
  }
  material.setArray3('skyIrradiance', probes.get(scene)!)
  material.onDisposeObservable.addOnce(() => group.delete(material))
  material
    .setVector3('earthCenter', new Vector3(0, -1.043, 0))
    .setVector3('daylight', new Vector3(0.28, 0.35, -0.9))
    .setVector4('earthFrame', frames.get(scene)!)
    .setFloat('studio', 0)
  const maps = scene.getMaterialByName('Horizon')?.metadata as Maps | undefined
  bindMaps(material, maps)
  const key = new Vector3(),
    rim = new Vector3()
  const keyTint = new Color3(),
    rimTint = new Color3()
  return (time: number) => {
    let count = 0,
      fill = 0.58
    for (const light of scene.lights) {
      if (!light.isEnabled()) continue
      if (light.getTypeID() === 3) fill = light.intensity
      if (light.getTypeID() !== 1 || count > 1 || light.intensity === 0) continue
      const direct = light as DirectionalLight
      direct.direction.negateToRef(count ? rim : key)
      direct.diffuse.scaleToRef(direct.intensity, count++ ? rimTint : keyTint)
    }
    if (!count) {
      key.set(0.4, 0.74, -0.5)
      keyTint.set(1.65, 1.58, 1.47)
    }
    if (count < 2) {
      rim.set(-0.5, 0.2, 0.9)
      rimTint.set(0.32, 0.48, 0.65)
    }
    material.setColor3('keyTint', keyTint).setColor3('rimTint', rimTint)
    material.setVector3('key', key).setVector3('rim', rim).setFloat('fill', fill).setFloat('time', time)
  }
}

// A named feature in both hardware shaders. Recompilation on attach/detach
// keeps hot reload and a surviving vessel independent of the depth source.
export function receiveSun(material: ShaderMaterial, generator: ShadowGenerator) {
  if (!generator.usePercentageCloserFiltering) return
  material.setDefine('HARDWARE_PCF', true)
  material.options.samplers.push('hardwareDepth')
  material.options.uniforms.push('hardwareLight', 'hardwareTexel')
  const bind = material.onBindObservable.add((mesh) => {
    const effect = mesh.subMeshes[0]?.effect
    const map = generator.getShadowMap()
    if (!effect || !map) return
    effect.setDepthStencilTexture('hardwareDepth', map)
    effect.setMatrix('hardwareLight', generator.getTransformMatrix())
    effect.setFloat('hardwareTexel', 1 / map.getRenderWidth())
  })
  return () => {
    bind.remove()
    material.options.samplers = material.options.samplers.filter((x) => x !== 'hardwareDepth')
    material.options.uniforms = material.options.uniforms.filter(
      (x) => x !== 'hardwareLight' && x !== 'hardwareTexel',
    )
    material.setDefine('HARDWARE_PCF', false)
  }
}
