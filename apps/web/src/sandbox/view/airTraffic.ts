import { bakeShell, shellMesh } from '../vessel/upload'
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage.js'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { surfaceMaterial } from '../../gpu/surfaces.ts'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import { Vector3, Quaternion, Vector4 } from '@babylonjs/core/Maths/math.vector'
import type { Motion } from '../port/fabrication'
import { airborne, type AirLane } from '../simulation/aviation'
import type { Theme } from '../simulation/worlds'
import { liftCraft } from './liftCraft'
import { pipelineOf } from '../light/pipeline'
import type { Built, Slices } from './slices'
import { coarsen, gather } from '../light/coarse'
import { substances } from '../light/substance'
import {
  craft as lit,
  craftAttributes,
  craftPaint,
  craftSamplers,
  craftUniforms,
  dress,
  stencils,
  plates,
} from '../light/craft'

export type Flying = Motion & { lane: AirLane; scale: number }
const scaleOf = (lane: AirLane) =>
  (lane.fleet === 'lighter' ? 1.98 : lane.fleet === 'tender' ? 1.31 : 1.79) *
  (0.89 + (0.17 * ((lane.seed >>> 0) % 31)) / 30)
const issueOf = (lane: AirLane, i: number) => (Math.abs(lane.seed) + i) % 3
// Local X is the nose. Bank around the pitched longitudinal axis.
const bank = Quaternion.Identity()
function fly(node: TransformNode, lane: AirLane, seconds: number, base: number) {
  const q = airborne(lane, seconds)
  node.position.set(q.x, q.y - base, q.z)
  Quaternion.RotationYawPitchRollToRef(q.yaw, 0, q.pitch, node.rotationQuaternion!)
  Quaternion.RotationYawPitchRollToRef(0, q.roll, 0, bank)
  node.rotationQuaternion!.multiplyInPlace(bank)
}
const routeOf = (lane: AirLane, scale: number, base: number): Flying =>
  Object.assign(
    ((seconds: number) => {
      const q = airborne(lane, seconds)
      return [q.x, q.y - base, q.z, 1 + (q.yaw * 2) / Math.PI]
    }) as Motion,
    { lane, scale },
  )

/** A lighter model with cells of the given size, in the craft's own units. */
function reduced(mesh: Mesh, cell: number) {
  const position = mesh.getVerticesData('position')!,
    normal = mesh.getVerticesData('normal')!
  const color = mesh.getVerticesData('color')!,
    finish = mesh.getVerticesData('uv2')!
  const { index, source } = coarsen(
    position,
    normal,
    mesh.getIndices()!,
    cell,
    (i) =>
      Math.round(finish[i * 2 + 1] * 500) * 4096 +
      Math.round(color[i * 4] * 15) * 256 +
      Math.round(color[i * 4 + 1] * 15) * 16 +
      Math.round(color[i * 4 + 2] * 15),
  )
  const far = new Mesh(mesh.name + ' • ' + cell, mesh.getScene())
  for (const [kind, size] of [
    ['position', 3],
    ['normal', 3],
    ['uv', 2],
    ['uv2', 2],
    ['color', 4],
  ] as const) {
    const data = mesh.getVerticesData(kind)
    if (!data) continue
    const kept = gather(data, size, source)
    // Merged corners no longer mark the edge of a panel.
    if (kind === 'uv') kept.fill(-1)
    far.setVerticesData(kind, kept, false, size)
  }
  far.setIndices(index)
  return far
}
// Cell size of each model, and the height on screen in pixels that needs it.
// The first two are built, the others are reduced from the second.
const steps = [
  [0, 250],
  [0, 75],
  [0.45, 24],
  [1.1, 0],
] as const

/** Craft for the light stage: a livery and a history each, four levels of
 * detail, shadows for the rays, and a place of their own in its memory. */
export function* airTraffic(
  scene: Scene,
  root: TransformNode,
  theme: Theme,
  lanes: AirLane[],
  base: number,
) {
  const pipeline = pipelineOf(scene)
  if (!pipeline) throw new Error('Lift craft require an active flight pipeline')
  const { grain, finish } = substances(scene),
    labels = stencils(scene, theme, lanes)
  const paint = new ShaderMaterial('Port • lift craft', scene, lit, {
    shaderLanguage: ShaderLanguage.WGSL,
    attributes: craftAttributes,
    samplers: [...craftSamplers],
    uniforms: craftUniforms,
  })
  surfaceMaterial(paint, 'solid')
  paint
    .setTexture('inkMap', labels.map)
    .setTexture('inkFar', labels.small)
    .setVector4('inkGrid', Vector4.FromArray(labels.grid))
    .setVector4('inkPlace', Vector4.FromArray(labels.place))
  paint.setTexture('grainMap', grain).setTexture('finishMap', finish)
  paint.setFloat('rows', Math.max(1, lanes.length))
  const models = new Map<string, Mesh[]>()
  const model = function* (lane: AirLane, issue: number): Slices<Mesh[]> {
    // Only the heavy lifter carries different loads.
    if (lane.fleet !== 'lighter') issue = 0
    const key = lane.fleet + issue
    let set = models.get(key)
    if (!set) {
      // Both bakes run on other threads while the page draws.
      const shells = []
      for (const fine of [true, false]) {
        const shell = yield* liftCraft(lane.fleet, issue, fine)
        bakeShell(shell)
        shells.push(shell)
        yield
      }
      set = []
      for (const [i, shell] of shells.entries()) {
        const mesh = yield* shellMesh(shell, 'Port • ' + key + (i ? ' light' : ''), root, scene, paint)
        mesh.setEnabled(false)
        set.push(mesh)
        yield
      }
      for (const [cell] of steps.slice(2)) {
        const mesh = reduced(set[1], cell)
        mesh.setEnabled(false)
        set.push(mesh)
        yield
      }
      models.set(key, set)
    }
    return set
  }

  const build = function* (lane: AirLane, i: number) {
    const scale = scaleOf(lane),
      look = dress(theme, lane.fleet, lane.seed, i),
      body = pipeline.motion.claim()
    const node = new TransformNode('Port • ' + lane.fleet + ' ' + i, scene)
    node.parent = root
    node.scaling.setAll(scale)
    node.rotationQuaternion = Quaternion.Identity()
    const levels = (yield* model(lane, issueOf(lane, i))).map((source, j) => {
      const mesh = source.clone(node.name + ' • ' + j, node, true)
      mesh.material = paint
      mesh.metadata = { registration: i, skipRadiance: true }
      mesh.isPickable = false
      mesh.setEnabled(false)
      return mesh
    })
    const pose = new Float32Array(16)
    const drop = pipeline.web.follow(levels[2], pose, () => 1, craftPaint(levels[2], look))
    return { node, lane, levels, look, body, scale, pose, drop, track: routeOf(lane, scale, base) }
  }
  const craft: Built<typeof build>[] = []
  for (const [i, lane] of lanes.entries()) {
    craft.push(yield* build(lane, i))
    yield
  }
  paint.onBindObservable.add((mesh) => {
    const effect = paint.getEffect(),
      i: number = mesh?.metadata?.registration ?? 0,
      { look, lane, scale, body } = craft[i]
    effect
      ?.setFloat('serial', i)
      .setFloat('size', scale)
      .setFloat('body', body)
      .setFloat3('plate', ...plates[lane.fleet])
      .setFloat4('wear', ...look.wear)
      .setFloatArray3('coats', look.coats)
      .setFloatArray3('fans', look.fans)
  })
  return {
    routes: craft.map((c) => c.track),
    update(seconds: number) {
      const camera = scene.activeCamera
      if (!camera) return
      paint.setFloat('seconds', seconds % 3600)
      const focal = camera.getProjectionMatrix().m[5] * scene.getEngine().getRenderHeight() * 0.5
      for (const c of craft) {
        fly(c.node, c.lane, seconds, base)
        const world = c.node.computeWorldMatrix(true)
        c.node._localMatrix.copyToArray(c.pose)
        pipeline.motion.move(c.body, world)
        const pixels =
          (10 * c.scale * focal) /
          Math.max(1, Vector3.Distance(camera.globalPosition, c.node.absolutePosition))
        const level = steps.findIndex(([, least]) => pixels >= least)
        c.levels.forEach((mesh, j) => mesh.setEnabled(j === level))
      }
    },
    dispose() {
      for (const c of craft) {
        c.drop()
        pipeline.motion.release(c.body)
        c.node.dispose(false, false)
      }
      for (const set of models.values()) for (const mesh of set) mesh.dispose(false, false)
      paint.dispose()
      labels.map.dispose()
      labels.small.dispose()
    },
  }
}
