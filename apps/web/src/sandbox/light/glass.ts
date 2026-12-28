import type { Material } from '@babylonjs/core/Materials/material'
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase'
import { RegisterMaterialPlugin } from '@babylonjs/core/Materials/materialPluginManager'
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer'
import type { MaterialDefines } from '@babylonjs/core/Materials/materialDefines'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import { pipelineOf } from './pipeline'
import { facesOf, gatherLights, glassGLSL, roomLights, type Face, type WindowLight } from './rooms'
import { paneInputs, paneVertex, paneFragment, verticalPanes } from '../renderer/profile'

const known = new WeakMap<object, Face[]>()
/** The walls of windows of a mesh, tagged for the shader on the first call. */
export function glaze(mesh: AbstractMesh) {
  const key = (mesh as { geometry?: object | null }).geometry ?? mesh
  let faces = known.get(key)
  if (faces) return faces
  const position = mesh.getVerticesData('position'),
    uv = mesh.getVerticesData('uv')
  if (!position || !uv) return []
  const found = facesOf(position, uv)
  faces = found.faces
  known.set(key, faces)
  if (found.edges && found.rises) {
    const shell = mesh as Mesh
    const profile = !!mesh.metadata?.streetInstances && mesh.name.startsWith('Urban • profile ')
    const wall = mesh.metadata?.streetWall === true && mesh.name.startsWith('Urban • street wall ')
    if (mesh.metadata?.streetInstances && (profile || wall) &&
        !mesh.isVerticesDataPresent('motorPhase') && verticalPanes(uv, faces, found.edges, found.rises)) {
      shell.setVerticesData(profile ? 'profilePane' : 'wallPane', found.edges, false, 4)
    } else {
      shell.setVerticesData('pane', found.edges, false, 4)
      shell.setVerticesData('paneRise', found.rises, false, 3)
    }
  }
  return faces
}

/** All lit windows of the port on show, joined in cubes of `size` metres. */
export function windowLights(meshes: readonly AbstractMesh[], size = 12) {
  const lights: WindowLight[] = []
  for (const mesh of meshes) {
    if (mesh.material?.name !== glazed) continue
    const faces = glaze(mesh)
    if (!faces.length) continue
    const copies = (mesh as Mesh).thinInstanceCount
      ? (mesh as Mesh).thinInstanceGetWorldMatrices()
      : [undefined]
    for (const copy of copies) {
      const m = copy?.m
      const turn = (v: readonly number[], w: number) =>
        m
          ? ([0, 1, 2].map(
              (i) => v[0] * m[i] + v[1] * m[4 + i] + v[2] * m[8 + i] + w * m[12 + i],
            ) as Face['up'])
          : ([...v] as Face['up'])
      const offset = m ? instanceSeed(m[12], m[13], m[14]) : 0
      for (const face of faces)
        lights.push(
          ...roomLights(
            {
              ...face,
              corner: turn(face.corner, 1),
              across: turn(face.across, 0),
              up: turn(face.up, 0),
            },
            offset,
          ),
        )
    }
  }
  return gatherLights(lights, size)
}
const instanceSeed = (x: number, y: number, z: number) => {
  const a = ((Math.floor(x + 0.5) % 211) + 211) % 211,
    b = ((Math.floor(y + z + 0.5) % 199) + 199) % 199
  return (a * 13 + b * 29) % 401
}
const glazed = 'Terminal • shell and glazing'

/** Gives a port material the sun, the weather and the size of its windows. */
class Glazing extends MaterialPluginBase {
  constructor(material: Material) {
    super(material, 'Glazing', 130, { PANES: false, PROFILE_PANES: false, WALL_PANES: false }, true, true)
  }
  override prepareDefinesBeforeAttributes(defines: MaterialDefines, _scene: Scene, mesh: AbstractMesh) {
    defines.PANES = glaze(mesh).length > 0
    defines.PROFILE_PANES = mesh.isVerticesDataPresent('profilePane')
    defines.WALL_PANES = mesh.isVerticesDataPresent('wallPane')
  }
  override getAttributes(attributes: string[], _scene: Scene, mesh: AbstractMesh) {
    if (mesh.isVerticesDataPresent('pane')) attributes.push('pane', 'paneRise')
    if (mesh.isVerticesDataPresent('profilePane')) attributes.push('profilePane')
    if (mesh.isVerticesDataPresent('wallPane')) attributes.push('wallPane')
  }
  override getUniforms() {
    return {
      ubo: [
        { name: 'paneSun', type: 'vec4', size: 4 },
        { name: 'paneFall', type: 'vec4', size: 4 },
      ],
      fragment: 'uniform vec4 paneSun,paneFall;',
    }
  }
  override bindForSubMesh(ubo: UniformBuffer, scene: Scene) {
    const frame = pipelineOf(scene)?.frame
    if (!frame) return
    const { sunward: s, sun, weather: w } = frame
    // A white wall in the sun returns this much.
    ubo.updateFloat4('paneSun', s.x, s.y, s.z, 0.3183 * (0.21 * sun.r + 0.72 * sun.g + 0.07 * sun.b))
    ubo.updateFloat4('paneFall', w.wet, w.rain, 0, w.time % 3600)
  }
  override getCustomCode(stage: string): Record<string, string> {
    if (stage === 'vertex')
      return {
        CUSTOM_VERTEX_DEFINITIONS: paneInputs,
        CUSTOM_VERTEX_MAIN_END: paneVertex,
      }
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: `
        #ifdef PANES
        ${paneFragment}
        ${glassGLSL}
        #endif`,
    }
  }
}
RegisterMaterialPlugin('Glazing', (material) =>
  material.name === glazed && pipelineOf(material.getScene()) ? new Glazing(material) : null,
)
