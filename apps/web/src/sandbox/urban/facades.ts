import { pairedWalls, wallIndices, wallMiddle } from '../renderer/walls'
import { Constants } from '@babylonjs/core/Engines/constants'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import type { ShellMaterial } from '../port/upload'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Prepared } from '../port/prepared'
import { readyAsCopies } from '../view/rehearse'
import { pipelineOf } from '../light/pipeline'
import { districtBatches } from '../visibility/districts'
import type { Prototype } from './batches'
import { Placements, type Source } from './placements'

type Group = { first: Prepared, model: Prototype, placements: Placements }
function same(a: ArrayLike<number>, b: ArrayLike<number>) {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false
  return true
}

/** The surveyed skyline is built from one, two or three terraced boxes.
 * The shared draw keeps their common winding, normals and finishes. Two
 * texels per vertex supply the exact positions, roof/wall coordinates and
 * baked paint. Secondary UVs occupy their own strip for materials using it.
 * The daylight survey keeps every footprint, independently of the draw. */
export function facades(
  root: TransformNode, material: ShellMaterial, templates: Uint16Array,
  stakes: Source, slots: Uint32Array, horizon: (Placements | undefined)[],
) {
  const scene = root.getScene(), engine = scene.getEngine(), caps = engine.getCaps()
  if (!caps.textureFloat || !caps.maxVertexTextureImageUnits ||
      !(material && ('terminalSurface' in material || material.pluginManager?.getPlugin('PortMetal')))) return
  const groups = new Map<number, Group>()
  const parts: Prepared[] = [], rows: number[] = []
  const drawing = (address: number) => rows[templates[address]]
  const columns = 60
  function collect(model: Prototype, type: number, part: Prepared) {
    const { data, panel } = part
    const n = data.position.length / 3
    if (n < 20 || n > columns || n % 20 || !panel || part.optical || part.lamps.length ||
        part.relief || data.light || data.plate || parts.length >= caps.maxTextureSize) return false
    for (let i = 0; i < n; i++) {
      // Only the surveyed roof and elevation UV bands use the dedicated
      // enamel and grit finish. Other stock keeps the full terminal shader.
      const v = data.uv[i * 2 + 1], stock = panel[i * 4 + 2]
      if (panel[i * 4] || panel[i * 4 + 1] || data.uv[i * 2] >= -.5 || data.color[i * 4 + 3] !== 1 ||
          !(stock === 72 && v < -33.99 && v > -35.01 || stock === 74 && v < -31.99 && v > -33.01)) return false
    }
    const group = groups.get(n)
    // If a future design changes its topology or finish it simply keeps
    // its own mesh, just like a landmark or a foreground building.
    if (group && (!same(data.indices, group.first.data.indices) ||
        !same(data.normal, group.first.data.normal) || !same(panel, group.first.panel!))) return false
    rows[type] = parts.length
    parts.push(part)
    if (group) horizon[type] = group.placements
    else {
      const placements = horizon[type] = new Placements(model, stakes, slots, drawing)
      groups.set(n, { first: part, model, placements })
    }
    return !!group
  }
  function publish() {
    if (!parts.length || root.isDisposed()) return
    const width = 3 * columns
    const atlas = new Float32Array(width * parts.length * 4)
    const bounds = new Float32Array(8 * parts.length)
    for (let row = 0; row < parts.length; row++) {
      const { position, uv, uv2, color } = parts[row].data
      // The canonical mesh represents many designs of different sizes.
      // Bound the actual vertex atlas row, including every setback.
      for (let axis = 0; axis < 3; axis++) {
        let lo = Infinity, hi = -Infinity
        for (let i = axis; i < position.length; i += 3) {
          lo = Math.min(lo, position[i])
          hi = Math.max(hi, position[i])
        }
        bounds[8 * row + axis] = (hi + lo) / 2
        bounds[8 * row + axis + 4] = (hi - lo) / 2
      }
      const start = row * 4 * width
      for (let i = 0; i < position.length / 3; i++) {
        const at = start + i * 8
        for (let k = 0; k < 3; k++) {
          atlas[at + k] = position[3 * i + k]
          atlas[at + 4 + k] = color[4 * i + k]
        }
        atlas[at + 3] = uv[2 * i]
        atlas[at + 7] = uv[2 * i + 1]
        atlas[start + 8 * columns + 4 * i] = uv2[2 * i]
        atlas[start + 8 * columns + 4 * i + 1] = uv2[2 * i + 1]
        atlas[start + 8 * columns + 4 * i + 2] = wallMiddle(parts[row].data,i)
      }
    }
    const texture = RawTexture.CreateRGBATexture(atlas, width, parts.length, scene, false, false,
      Texture.NEAREST_SAMPLINGMODE, Constants.TEXTURETYPE_FLOAT)
    texture.name = 'City • Surveyed silhouettes'
    const paired = material.backFaceCulling && material.cullBackFaces && parts.every(pairedWalls)
    for (const { model, first } of groups.values()) {
      const mesh = model.mesh!
      mesh.metadata.cityShapes = texture
      if (paired) {
        mesh.setIndices(wallIndices(first.data.indices))
        mesh.metadata.pairedWalls = true
      }
    }
    const light = pipelineOf(scene)
    const batches = light && districtBatches(Array.from(groups.values(), g => g.model.mesh!), bounds, light)
    root.onDisposeObservable.addOnce(() => {
      batches?.dispose()
      texture.dispose()
    })
    // Only now does the material know these use a vertex atlas. Start its
    // one shared program while the other city work is still in flight.
    const first = groups.values().next().value
    if (first) readyAsCopies(first.model.mesh!)
    groups.clear()
    parts.length = 0
  }
  return { collect, publish }
}
