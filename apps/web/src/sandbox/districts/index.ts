import type { LandData } from '../land/field'
import { registerRoadbed } from './roadbed'
import { Constants } from '@babylonjs/core/Engines/constants'
import '@babylonjs/core/Meshes/thinInstanceMesh'
import '@babylonjs/core/Shaders/ShadersInclude/instancesDeclaration'
import '@babylonjs/core/Shaders/ShadersInclude/instancesVertex'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Vector2, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import type { Scene } from '@babylonjs/core/scene'
import type { District } from '../simulation/sites'
import type { WorldKey } from '../simulation/worlds'
import { orders, occlusion, place, tileSize, type Batch } from './survey'
import { radius, shape } from './works'
import { routeMapName } from './streets'
import { vertex, fragment } from './cladding'
import { pipelineOf } from '../light/pipeline'
import { settlements } from '../light/settlements'
import { wallsOf } from '../light/facades'
import { finish, type Slices } from '../view/slices'

type Position = [east: number, altitude: number, south: number]
type Refresh = (time: number, eye: Position) => void

// All copies of a manufactured part share a mesh, visibility bake and
// material. Repack the fittings only when a building crosses the LOD limit.
// Freezing the full batch bounds also avoids a spatial scan per moving part.
function* assemble(
  root: TransformNode,
  material: ShaderMaterial,
  side: number,
  batch: Batch,
): Slices<Refresh | undefined> {
  const { family, alt, stage, lots } = batch
  const mobile = stage === 'motion'
  const close = stage === 'services'
  const fine = stage === 'fittings' || close
  const shell = shape(family, alt, stage)
  const mesh = yield* shell.build(
    'District ' + family + ' ' + alt + ' ' + stage,
    root,
    root.getScene(),
    material,
  )
  if (pipelineOf(root.getScene())) {
    const walls = wallsOf(shell, radius / 10)
    mesh.setVerticesData('wallSpan', walls.span, false, 3)
    mesh.setVerticesData('wallAt', walls.at, false, 2)
  }
  mesh.isPickable = false
  mesh.metadata = { skipRadiance: true }
  const matrices = new Float32Array(lots.length * 16),
    marks = new Float32Array(lots.length * 4)
  function stamp(i: number, slot: number) {
    const lot = lots[i]
    marks[slot * 4] = ((lot.tile % side) + 0.5) / side
    marks[slot * 4 + 1] = (Math.floor(lot.tile / side) + 0.5) / side
    marks[slot * 4 + 2] = lot.tint
    marks[slot * 4 + 3] =
      family === 'apron'
        ? (tileSize - 2) / (tileSize * (radius * 2) * side)
        : family === 'habitat'
          ? -1
          : family === 'cargo' || family === 'yards'
            ? -2
            : -3
  }
  for (let i = 0; i < lots.length; i++) {
    place(matrices, i * 16, lots[i], mobile ? family : undefined, 0)
    stamp(i, i)
  }
  mesh.thinInstanceSetBuffer('matrix', matrices, 16, !fine && !mobile)
  mesh.thinInstanceSetBuffer('stamp', marks, 4, !fine)
  if (mobile) {
    mesh.alwaysSelectAsActiveMesh = true
    return (time) => {
      for (let i = 0; i < lots.length; i++) place(matrices, i * 16, lots[i], family, time)
      mesh.thinInstanceBufferUpdated('matrix')
    }
  }
  if (!fine) return
  const visible = new Uint8Array(lots.length).fill(1)
  return (_, eye) => {
    let changed = false
    for (let i = 0; i < lots.length; i++) {
      const {
        block: [x, z, u, v, h],
        base,
      } = lots[i]
      const dx = x - eye[0],
        dz = z - eye[2],
        dy = base + h * 0.5 - eye[1]
      const range = close
        ? 427 + Math.min(667, Math.max(u, v) * 4.18)
        : 1660 + Math.min(2500, Math.max(u, v, h) * 7.62)
      const active = Number(dx * dx + dz * dz + dy * dy < range * range)
      if (visible[i] !== active) {
        visible[i] = active
        changed = true
      }
    }
    if (!changed) return
    let j = 0
    for (let i = 0; i < lots.length; i++)
      if (visible[i]) {
        place(matrices, j * 16, lots[i], undefined, 0)
        stamp(i, j++)
      }
    mesh.setEnabled(j > 0)
    mesh.thinInstanceCount = j
    if (j) {
      mesh.thinInstanceBufferUpdated('matrix')
      mesh.thinInstanceBufferUpdated('stamp')
    }
  }
}

/** Everything remains in the chart's local metres. The land parent owns
 * camera rebasing. Position selects visual detail only. */
export function createDistricts(...input: Parameters<typeof buildDistricts>) {
  return finish(buildDistricts(...input))
}
/** The same in pieces. */
export function* buildDistricts(
  scene: Scene,
  world: WorldKey,
  plan: District[],
  data?: LandData,
  parent: TransformNode | null = null,
) {
  const batches = orders(world, plan)
  const root = new TransformNode('Industrial belt', scene)
  root.parent = parent
  if (!plan.length)
    return {
      root,
      update(_time: number, _eye: Position) {},
      dispose() {
        root.dispose()
      },
    }
  const ice = world.theme === 'ice',
    rust = world.theme === 'badlands'
  const main = scene.getLightByName('Sun') as DirectionalLight | null
  const source = ice
    ? new Vector3(0.31, 0.27, -0.89)
    : rust
      ? new Vector3(-0.72, 0.225, -0.63)
      : new Vector3(-0.29, 0.34, -0.91)
  const sun = main?.direction?.negate().normalize() ?? source.normalize()
  const incoming = new Vector3()
  const side = Math.ceil(Math.sqrt(plan.length)),
    width = tileSize * side
  yield
  const atlas = RawTexture.CreateRTexture(
    occlusion(plan, side, sun),
    width,
    width,
    scene,
    true,
    false,
    Texture.TRILINEAR_SAMPLINGMODE,
    Constants.TEXTURETYPE_UNSIGNED_BYTE,
  )
  atlas.name = 'District insolation'
  atlas.wrapU = atlas.wrapV = Texture.CLAMP_ADDRESSMODE
  // Borrow the route survey bound to this chart only. The land renderer
  // retains ownership and the district still works as a standalone module.
  const guide = scene.textures.find((t) => t.name === routeMapName && t.metadata?.districts === plan)
  const material = new ShaderMaterial(
    'Industrial finishes',
    scene,
    pipelineOf(scene)
      ? settlements({ vertexSource: vertex, fragmentSource: fragment })
      : { vertexSource: vertex, fragmentSource: fragment },
    {
      defines: ['#define PROTOTYPE_RADIUS ' + radius.toFixed(4), ...(guide ? ['#define STREETS'] : [])],
      attributes: [
        'position',
        'normal',
        'color',
        'uv2',
        'stamp',
        ...(pipelineOf(scene) ? ['wallSpan', 'wallAt'] : []),
      ],
      uniforms: [
        'world',
        'viewProjection',
        'cameraPosition',
        'mist',
        'visibility',
        'sun',
        'clockSeconds',
        'signalPaint',
        'season',
      ],
      samplers: ['contact', ...(guide ? ['guideways'] : [])],
    },
  )
  const unregister =
    guide && data?.districts === plan && data.theme === world.theme
      ? registerRoadbed(guide, data)
      : undefined
  if (guide) material.setTexture('guideways', guide)
  material
    .setTexture('contact', atlas)
    .setVector3('sun', sun)
    .setVector3(
      'signalPaint',
      ice
        ? new Vector3(0.869, 0.377, 0.163)
        : rust
          ? new Vector3(0.689, 0.279, 0.124)
          : new Vector3(0.874, 0.581, 0.191),
    )
    .setVector2('season', new Vector2(+ice, +rust))
  const refresh: Refresh[] = []
  for (const batch of batches) {
    const update = yield* assemble(root, material, side, batch)
    yield
    if (update) refresh.push(update)
  }
  return {
    root,
    update(time: number, position: Position) {
      // The asynchronous survey may complete in a different lighting mode.
      // Advancing time never requires rebuilding a static foundation map.
      if (main?.direction) {
        incoming.copyFrom(main.direction).normalize().negateInPlace()
        if (Vector3.DistanceSquared(incoming, sun) > 0.0004) {
          sun.copyFrom(incoming)
          atlas.update(occlusion(plan, side, sun))
          material.setVector3('sun', sun)
        }
      }
      material
        .setFloat('clockSeconds', time)
        .setColor3('mist', scene.fogColor)
        .setFloat('visibility', Math.min(0.85, Math.max(0.04, scene.fogDensity * 964)))
      for (const step of refresh) step(time, position)
    },
    dispose() {
      root.dispose()
      unregister?.()
      material.dispose()
      atlas.dispose()
    },
  }
}
