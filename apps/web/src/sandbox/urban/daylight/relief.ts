import type { Works } from '../../port/kit'
import { familyLimit } from '../estates/ledger'
import type { Study } from './roofs'
import { size, pages, mapElevations, chartWalls } from './elevations'

// The top views use the first page. Four elevations occupy pages two
// and three. The final page is an unlit height and shelter field, in the
// same physical coordinates as the first. It never contains a sun angle.
export const side = 64, count = 16, margin = 4, n = side - 2 * margin
export const heightOffset = (pages - 1) * size * size * 4

export function roofStudy(family:number, variant:number, width:number, depth:number, height:number): Study {
  // Only the numbered legacy houses have multiple fixed floor counts.
  // New commissions share a lease, but each has its own footprint.
  const slot = family < 9 ? family * 4 + variant :
    family >= 82 && family < 90 && variant ? 27 + familyLimit + (family - 82) * 3 + variant - 1 :
    27 + family
  if (slot >= count * count || slot < 0) throw Error('No elevation cell for family ' + family)
  return { width, depth, height, slot }
}

/** Retain the ordinary material coordinates, including those of steep
 * folds and inset details. A second map on a broad roof lets its finer
 * drawing shelter and weather that surface all the way down to eye level.
 * Only planar polygons with independent vertices may carry it, so there
 * is no interpolation across a roof edge onto a fascia or pane. */
export function mapRoofs(works:Works, study:Study, lod:number) {
  // All street models, on the worker and on the display thread, arrive
  // here with the same survey cell. The first nine families have four
  // consecutive slots each. Five and six are tall drums with their own skin.
  const family=Math.floor(study.slot/4)
  if(!lod && (family<5 || family===7 || family===8))mapElevations(works,study)
  const {width, depth, slot} = study
  const x0 = ((slot % count + .5) * side) / size
  const y0 = ((Math.floor(slot / count) + .5) * side) / (size * pages)
  const dx = n / (2 * width * size), dz = n / (2 * depth * size * pages)
  // Preserve the shelter map from the tenancies before charting the roof.
  // A shop floor is not a second outside roof under the same footprint.
  const prior=works.chartStock
  works.chartStock = (pos, stock, paint) => {
    prior?.(pos,stock,paint)
    if (paint) chartWalls(works,study,pos,stock,paint)
    const {flats, norm} = works.g
    for (const [at,length] of flats) {
      // Architectural metal, masonry, ceramics, weatherproofing. A sign,
      // de-iced surface, lit lens or negative UV parameter stays intact.
      const j = 4 * at, m = stock[j + 2]
      if (m < 64 || m > 74 || m === 67 || m === 70 || m === 71 || m === 73 ||
          stock[j] !== 0 || stock[j+1] !== 0 || norm[3 * at + 1] < .84) continue
      let area = 0, good = true, prev = at + length - 1
      const x = pos[3 * at], z = pos[3 * at + 2]
      for (let k = at; k < at + length; ++k) {
        if (stock[4*k] || stock[4*k+1] || stock[4*k+2] !== m || norm[3*k+1] < .84) {
          good = false
          break
        }
        const px = pos[3*k], pz = pos[3*k + 2]
        if (Math.abs(px) > width + .14 || Math.abs(pz) > depth + .14) {
          good = false
          break
        }
        area += (pos[3*prev] - x) * (pz - z) - (pos[3*prev+2] - z) * (px - x)
        prev = k
      }
      if (!good || Math.abs(area) < 5.2) continue
      for (let k = at; k < at + length; ++k) {
        stock[4*k] = x0 + dx * pos[3*k]
        stock[4*k+1] = -2 - lod - (y0 + dz * pos[3*k+2])
      }
    }
  }
}
