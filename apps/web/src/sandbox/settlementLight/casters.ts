import type { District } from '../simulation/sites'
import type { Batch } from '../districts/survey'
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture'
import type { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { bins, takeSheet, type Direction, type Tile } from './atlas.ts'
import { type Caster, bake, lightSurvey } from './raster.ts'

type Collect = (batch: Batch, mesh: Mesh, matrices: Float32Array) => void
const skip = Object.assign((_sun: Direction) => {}, {
  collect: (() => {}) as Collect,
  focus(_position: readonly number[]) {},
})

export function castBuildings(guide: BaseTexture | undefined, plan: District[]) {
  if (!guide || guide.metadata?.districts !== plan) return skip
  const sheet = takeSheet(plan)
  if (!sheet || guide.getSize().height * bins * 4 !== sheet.pixels.length) return skip
  const { pixels, tiles, detail } = sheet
  const main = plan.map((): Caster[] => []),
    fittings = plan.map((): Caster[] => [])
  // Borrow the same meshes the scene renders. Record transforms before
  // the view compacts the per-instance detail buffers. Moving machinery
  // must never leave a stationary imprint as it changes pose.
  const collect: Collect = ({ stage, family, alt, lots }, mesh, matrices) => {
    if (stage === 'motion' || stage === 'services' || (family === 'apron' && !alt)) return
    const pos = mesh.getVerticesData('position'),
      idx = mesh.getIndices()
    if (!pos?.length || !idx?.length) return
    const geometry = stage === 'mass' ? main : fittings
    for (let i = 0; i < lots.length; i++) {
      const lot = lots[i]
      if (lot.block[4] < 0.25) continue
      const matrix = matrices.slice(i * 16, i * 16 + 16)
      geometry[lot.tile].push({ pos, idx, matrix })
    }
  }
  const texture = guide as RawTexture
  const saved = new Float32Array(24)
  let sun: Direction | undefined
  let active: Tile | undefined

  // The near tile borrows only the active district's projection record.
  // Switching cameras restores the previous record byte for byte, leaving
  // roads, neighbouring shadows and the hemispheric field untouched.
  function focus([x, y, z]: readonly number[]) {
    if (!sun || !sheet || !detail) return
    let next: Tile | undefined
    let best = 1375 * 1375
    for (const tile of tiles) {
      const d = tile.district
      const dx = Math.max(0, Math.abs(x - d.x) - d.halfX)
      const dz = Math.max(0, Math.abs(z - d.z) - d.halfZ)
      const dy = Math.max(0, d.base - y, y - d.base - tile.height)
      const distance = dx * dx + dy * dy + dz * dz
      if (distance < best && tile.edge < detail) {
        next = tile
        best = distance
      }
    }
    if (active === next) return
    if (active) pixels.set(saved, active.frame * 4)
    active = next
    if (next) {
      saved.set(pixels.subarray(next.frame * 4, next.frame * 4 + 24))
      bake(sheet, next, main[next.index].concat(fittings[next.index]), sun, false, true)
    } else pixels.fill(0, sheet.end * 4)
    texture.update(pixels)
  }
  return Object.assign(
    (direction: Direction) => {
      if (active) pixels.fill(0, sheet.end * 4)
      sun = lightSurvey(sheet, main, direction, !sun)
      active = undefined
      texture.update(pixels)
    },
    { collect, focus },
  )
}
