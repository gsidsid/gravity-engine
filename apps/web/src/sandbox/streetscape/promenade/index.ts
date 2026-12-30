import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Fronts } from '../../districts'
import { routeMapName } from '../../districts/streets'
import type { LandData } from '../../land/field'
import type { V } from '../../vessel/geometry'
import { busiest, grade, survey, type Neighbourhood } from './survey'
import { rooms } from './rooms'
import { lay } from './paving'
import { reach, stays } from '../../view/detail'
import { arrival, drawStreet, streetMaterial } from './dissolve'
import { kerbVertex, kerbFragment } from './finish'

/** Metres. A footway is about as wide as this, and it ends when that is small. */
const footway = 3

type Task = { block: Neighbourhood; work?: ReturnType<typeof lay>; mesh?: Mesh; away: number }

export function createPromenade(root: TransformNode, data: LandData, fronts: Fronts) {
  const scene = root.getScene()
  const guide = scene.textures.find(
    (t) => t.name === routeMapName && t.metadata?.districts === data.districts,
  )
  const ground = grade(data)
  const tasks: Task[] = survey(data, fronts, ground).map((block) => ({ block, away: Infinity }))
  const defines: string[] = []
  if (guide) defines.push('#define STREETS')
  if (data.theme === 'ice') defines.push('#define ICE')
  if (data.theme === 'badlands') defines.push('#define COPPER')
  const host = data.theme === 'alpine' ? busiest(tasks.map((t) => t.block)) : undefined
  if (host) defines.push('#define SUMMIT')
  const garden = rooms(root, data.theme, guide, defines, host)
  let asphalt: ShaderMaterial | undefined
  function sidewalk() {
    if (asphalt) return asphalt
    asphalt = new ShaderMaterial(
      'Aggregate surface',
      scene,
      {
        vertexSource: kerbVertex,
        fragmentSource: kerbFragment,
      },
      {
        shaderLanguage: ShaderLanguage.WGSL,
        attributes: ['position', 'normal', 'color'],
        uniforms: [
          'world',
          'viewProjection',
          'projection',
          'cameraPosition',
          'sun',
          'streetCut',
          'chartEye',
          'mist',
          'density',
          'centre',
          'axes',
          'slope',
        ],
        samplers: ['guideways', 'castPage'],
        defines,
      },
    )
    streetMaterial(asphalt)
    if (guide) asphalt.setTexture('guideways', guide)
    return asphalt
  }

  // Stream at the outskirts. Time-slice tessellation so an approach at
  // flight speed never builds an entire street network in one frame.
  function updateSurface(t: Task) {
    const { block } = t
    const cursor = (t.work ??= lay(block, ground))
    const last = performance.now() + 3.7
    do {
      const state = cursor.next()
      if (state.done) {
        const { site } = block
        const { positions, normals, attributes, indices } = state.value
        const m = new Mesh('Street • Footways ' + block.tile, scene)
        m.parent = root
        m.position.copyFromFloats(site.x, site.base - 3, site.z)
        m.setVerticesData('position', new Float32Array(positions))
        m.setVerticesData('normal', new Float32Array(normals))
        m.setVerticesData('color', new Float32Array(attributes))
        m.setIndices(indices)
        m.material = sidewalk()
        m.metadata = { skipRadiance: true }
        m.isPickable = false
        m.setEnabled(false)
        t.mesh = m
        t.work = undefined
        break
      }
    } while (performance.now() < last)
  }
  const chart = new Vector3()
  return {
    update(eye: V, sun: Vector3, time: number, wind: readonly number[]) {
      const end = reach(footway)
      let nearest = 1.14 * end,
        work: Task | undefined
      for (const task of tasks) {
        const d = task.block.site
        const x = Math.max(0, Math.abs(eye[0] - d.x) - d.halfX)
        const z = Math.max(0, Math.abs(eye[2] - d.z) - d.halfZ)
        const distance = Math.hypot(x, eye[1] - d.base + 3, z)
        task.away = distance
        if (distance > 1.53 * end) {
          task.mesh?.dispose()
          task.mesh = undefined
          task.work = undefined
        }
        if (task.mesh) {
          const up = arrival(task.mesh)
          drawStreet(task.mesh, 0, up * stays(footway, distance))
        }
        else if (distance < nearest) {
          work = task
          nearest = distance
        }
      }
      if (work) {
        updateSurface(work)
      }
      // Nearby, furniture waits for the pavement that it stands on.
      for (const task of tasks)
        if (task.mesh || task.away > end)
          for (const feature of task.block.features) garden.hit(feature, eye)
      garden.update(eye, sun, wind, time, asphalt)
      if (asphalt)
        asphalt
          .setVector3('chartEye', chart.copyFromFloats(...eye))
          .setVector3('sun', sun)
          .setColor3('mist', scene.fogColor)
          .setFloat('density', scene.fogDensity)
    },
    dispose() {
      for (const task of tasks) task.mesh?.dispose()
      garden.dispose()
      asphalt?.dispose()
    },
  }
}
