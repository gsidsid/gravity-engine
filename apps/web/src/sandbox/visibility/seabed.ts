import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { Vector4 } from '@babylonjs/core/Maths/math.vector'
import type { GroundBounds } from '../land/bounds.ts'
import type { Elevations } from '../simulation/relief.ts'
import type { OceanFrame } from '../ocean/waves.ts'
import { deepSections } from './shallows.ts'
import { belowCoast, type HighCoast, type Offshore, type Sounding } from './coast.ts'
import { heightRange, patches } from '../ocean/cascades.ts'

// Only the main camera's terrain pass looks here. Keep every slot, shadow,
// collision sample, cube face and subsurface view at its ordinary resolution.
const extent = 800, inset = 8, depth = 10

export type Seabed = {
  root: TransformNode
  level: number
  showing(mesh: Mesh): boolean
  showingDetail(mesh: Mesh, survey: Elevations): boolean
  bottom?(tile: Mesh, ceiling: number, pass?: Sounding): number
  offshore?: Offshore
  below(x: number, z: number, reach: number, ceiling: number): number
}
type Sections = { hidden?: number }
const sheets = new WeakMap<object, (tile: Mesh, box?: GroundBounds, cut?: Sections) => boolean>()
// Regular tiles provide their expanded stitch bounds. The moving contact
// grid instead has a physical position buffer and a matching survey.
export function submerged(mesh: Mesh, box?: GroundBounds, cut?: Sections) {
  return mesh.parent && sheets.get(mesh.parent)?.(mesh, box, cut)
}

// The fragment shader consults both the measured shelf and the height atlas,
// with a separate contact grid around the craft. A single shallow sample can
// open a hole. Include both cells touching it and a whole inverse-axis bin.
function shelfRadius({ east, south, vertices }: Elevations, x: number, z: number, ceiling: number) {
  const n = east.length, span = east[n - 1] - east[0]
  if (n < 2 || n !== south.length || south[n - 1] - south[0] !== span) return 0
  let radius = Math.min(960, x - east[0], z - south[0], east[n - 1] - x, south[n - 1] - z)
  for (let j = 0; j < n; j++) {
    const dz = Math.max(j ? south[j - 1] - z : 0, j + 1 < n ? z - south[j + 1] : 0)
    if (dz >= radius) continue
    for (let i = 0; i < n; i++) {
      if (vertices[4 * (j * n + i)] < ceiling) continue
      radius = Math.min(radius, Math.max(dz, i ? east[i - 1] - x : 0, i + 1 < n ? x - east[i + 1] : 0))
      if (radius <= 0) return 0
    }
  }
  return radius - span / 4096
}

// Each sample of patchwork is a unit-length blend of three copies of
// the same blue channel. Allow a byte of rounding per mip and filter.
function lift(data: Uint8Array, metres: number, both: boolean) {
  let low = 128, high = 128
  for (let i = 2; i < data.length; i += 4) {
    low = Math.min(low, data[i])
    if (both) high = Math.max(high, data[i])
  }
  return (Math.max(128 - low, high - 128) + 9) * Math.sqrt(3) * heightRange * metres / 127
}

export function seaCover(mesh: Mesh, water: ShaderMaterial, long: Uint8Array, middle: Uint8Array) {
  const scene = mesh.getScene(), indices = mesh.getTotalIndices()
  let ground: Seabed | undefined, shelf: Elevations | undefined, level = NaN
  let cx = Infinity, cz = Infinity, known = 0, uniform = NaN
  let contact: { data: Elevations; level: number; deep?: boolean } | undefined
  let x = 0, z = 0, swell = Infinity, checked = -1, radius = 0
  let innerOnly = false, high = false, wide = false
  const coast: HighCoast = { x: 0, z: 0, surface: 0, near: 0, ceiling: 0, surveyed: Infinity }
  let sections: HighCoast | undefined
  let floor = 0, highest = 0, eyeX = 0, eyeY = 0, eyeZ = 0, margin = 0

  function reset() {
    swell = Infinity
    coast.band = undefined
    checked = -1
  }
  function bind(next?: Seabed) {
    reset()
    if (ground && sheets.get(ground.root) === hides) sheets.delete(ground.root)
    ground = next
    if (next) sheets.set(next.root, hides)
  }
  function survey(data: Elevations | undefined, mean: number, detail: boolean) {
    reset()
    uniform = mean
    if (detail) {
      contact = data && { data, level: mean }
      return
    }
    bind()
    shelf = data
    level = mean
    known = 0
    cx = Infinity
  }

  function update(frame: OceanFrame, surf: number, roller: number, ice: Vector4, wash: number) {
    reset()
    high = frame.clearance >= 1200 && frame.clearance < 12500 && !contact && !!ground?.offshore
    // The ordinary chase lens gains little outside the existing 800 m
    // square. Only pay for the longer crossing test once the camera has
    // pulled back enough to use a near plane of at least one metre.
    wide = frame.clearance < 1200 && (scene.activeCamera?.minZ ?? 0) >= 1 && !!ground?.offshore && !!ground.bottom
    if (!ground || !shelf || level !== ground.level || level !== uniform || frame.contact ||
      wash || ice.x || ice.y || ice.z || frame.ice?.[3] ||
      !(frame.clearance > 10 && (high || frame.clearance < 1200) && Math.hypot(surf, roller) <= 1.5)) return
    x = frame.offset[0]
    z = frame.offset[1]
    // max((1-.72 f)(1+.85 f)) < 1.01. The crest and run-up only add
    // height, at most 3.12 * hypot(surf, roller). No wash, impact or ice.
    swell = 0
    for (const wave of frame.waves) swell += 1.01 * Math.abs(wave[2])
  }

  function measure() {
    sections = undefined
    coast.band = undefined
    const camera = scene.activeCamera, part = mesh.subMeshes?.[0]
    if (!ground || !shelf || !camera || !part || mesh.material !== water || !(mesh.layerMask & camera.layerMask) ||
      !mesh.isEnabled() || !mesh.isVisible || mesh.visibility !== 1 || !indices ||
      part.indexCount !== indices || mesh.getTotalIndices() !== indices ||
      !scene.getActiveMeshes().contains(mesh) || water.backFaceCulling || water.disableDepthWrite ||
      scene.clipPlane || scene.clipPlane2 || scene.clipPlane3 || scene.clipPlane4 || scene.clipPlane5 || scene.clipPlane6 ||
      water.clipPlane || water.clipPlane2 || water.clipPlane3 || water.clipPlane4 || water.clipPlane5 || water.clipPlane6 ||
      scene.metadata?.portCapture || scene.getEngine().currentRenderPassId !== camera.renderPassId ||
      !part.effect?.isReady() || !water.isReadyForSubMesh(mesh, part, false)) return 0
    const sea = mesh.getWorldMatrix().m, land = ground.root.getWorldMatrix().m
    if (sea[0] !== 1 || sea[5] !== 1 || sea[10] !== 1 || sea[12] || sea[14] ||
      sea[1] || sea[2] || sea[4] || sea[6] || sea[8] || sea[9] ||
      !(Math.abs(land[12] + x) + Math.abs(land[14] + z) + Math.abs(land[13] + level - sea[13]) < .05)) return 0
    const p = scene.getProjectionMatrix().m, eye = camera.globalPosition, up = eye.y - sea[13]
    // Right-handed WebGPU perspective maps positive eye distance d to
    // -p[10] + p[14] / d in [0,1]. The depth slope and physical near
    // distance differ for a finite far plane.
    const slope = -p[14], near = p[14] / p[10]
    // The chase camera can pass 400 m while the ship is still below
    // it. Keep testing the measured inner square until the high coast
    // takes over. The actual depth reserve below limits every tile.
    if (!(up > 20 && (high || wide || up < 1200) && p[11] === -1 && !p[15] && !p[2] && !p[3] && !p[6] && !p[7] &&
      p[0] > .5 && p[5] > .5 && p[10] <= -1 &&
      slope >= (wide ? 1 : .1) && slope < (wide ? 2 : 1) && Math.abs(p[8]) + Math.abs(p[9]) < .1)) return 0
    if (high || wide) {
      if (land[0] !== 1 || land[5] !== 1 || land[10] !== 1 ||
        land[1] || land[2] || land[4] || land[6] || land[8] || land[9] ||
        water.zOffset || water.zOffsetUnits || water.disableColorWrite ||
        !(up > (high ? 1200 : 48) && up < 12500 && swell < 3.2 && p[1] === 0 && p[4] === 0 &&
          p[12] === 0 && p[13] === 0 && Math.hypot(eye.x, eye.z) < (high ? 512 : 2400))) return 0
      coast.x = x
      coast.z = z
      coast.surface = sea[13]
      coast.near = slope
      coast.ceiling = level - depth
      // Outside the atlas the positive-datum fallback is deep only
      // if the entire bathymetric survey also lies inside it.
      const { east, south } = shelf
      const width = east[east.length - 1] - east[0]
      coast.surveyed = width > 0 && level > depth ? 4 +
        Math.max(-east[0], -south[0], east[0] + width, south[0] + width) : Infinity
      // Beyond 1.2 km every vertex has gap >30: no FFT and the worst
      // trough is 3.2 m of swell plus 3 m of chord. Closer, measure the
      // actual trough once. The chord then costs <.2 m. At 128 m the
      // triangles are clear of the chop ending at 86 m. Even a 32 m crest
      // stays below every near-plane corner (eye >48 m, near <2 m).
      const measured = swell + lift(long, patches[0].metres, false) + 1.4 * lift(middle, patches[1].metres, false)
      let from = measured < 9 ? 128 : 1200
      // An independent contact survey can override even deep atlas
      // samples. Exclude its entire square and interpolation apron.
      if (contact) {
        const { east, south } = contact.data
        const side = east[east.length - 1] - east[0]
        if (contact.level !== level || !(side > 0)) return 0
        from = Math.max(from, 4 + Math.max(x - east[0], z - south[0], east[0] + side - x, south[0] + side - z))
      }
      const band = { from, trough: from >= 1200 ? 6.2 : Math.max(6.2, measured + .2),
        peak: coast.ceiling, ceiling: coast.ceiling }
      // At altitude keep the cheaper distant proof for whole tiles.
      // Only the individual sections may cross the near wave field.
      if (high) sections = { ...coast, band }
      else coast.band = band
      return 48000
    }
    // A cached dry or shallow coast can rule out a whole frame without
    // looking at any live tiles. Shrink by the distance travelled.
    let moved = Math.max(Math.abs(x - cx), Math.abs(z - cz))
    if (moved > 128) {
      known = shelfRadius(shelf, x, z, level - depth)
      cx = x
      cz = z
      moved = 0
    }
    const possible = Math.min(extent, known - moved)
    const required = Math.max(128, Math.abs(eye.x), Math.abs(eye.z))
    if (!(possible - inset > required)) return 0
    const inside = Math.min(possible, ground.below(x, z, possible, level - depth)) - inset
    if (!(inside > required)) return 0
    // Only inspect a new contact grid once, and only near deep water.
    if (contact) {
      if (contact.level !== level) return 0
      if (contact.deep === undefined) {
        const heights = contact.data.vertices
        let i = 0
        while (i < heights.length && heights[i] < level - depth) i += 4
        contact.deep = i === heights.length
      }
      if (!contact.deep) return 0
    }
    // All patchwork weights are positive. A high crest cannot lower a
    // trough. Only include crests when they could reach the eye. Even
    // with every blue byte at 255 the two layers add < 17.5 m, plus
    // < 9 m of swell and 3.12 * 1.5 m of run-up.
    const both = up < 32
    const trough = swell + lift(long, patches[0].metres, both) + 1.4 * lift(middle, patches[1].metres, both)
    if (!(trough < 9)) return 0
    innerOnly = trough >= 8.5
    if (innerOnly) {
      // Even the farthest corner of the jittered near plane must stay
      // above every crest. Account for a tilted camera and a wide lens.
      if (p[1] !== 0 || p[4] !== 0 || p[12] !== 0 || p[13] !== 0) return 0
      const reach = near * Math.hypot(1, (1 + Math.abs(p[8])) / p[0], (1 + Math.abs(p[9])) / p[5])
      const crest = trough + (both ? 0 : 17.5) + 3.12 * 1.5
      if (!(up - crest > reach + .05)) return 0
    }

    // A complete ring of the continuous, two-sided sheet encloses this
    // 800 m half-square between 1.2 and 1.4 km. There is no lateral chop
    // beyond 86 m. At 1,000 km radius it bends by <1 m. Even the lowest
    // outer trough leaves > .4 m above the 10 m bed. In the inner
    // ring, 9 m trough plus .2 m bend leaves > .8 m. Discard ends at .06 m
    // of water. Check projected depth precision separately per tile.
    floor = sea[13] - trough - 1.1
    highest = sea[13] - depth + .1
    eyeX = eye.x
    eyeY = eye.y
    eyeZ = eye.z
    margin = 1e-6 * (eyeY - floor) / slope
    return inside
  }

  function hides(tile: Mesh, box?: GroundBounds, cut?: Sections) {
    if (!Number.isFinite(swell)) return false
    if (!box && (!contact || !ground?.showingDetail(tile, contact.data))) return false
    const { minimumWorld: a, maximumWorld: b } = (box ?? tile.getBoundingInfo()).boundingBox
    const far = Math.max(-a.x, b.x, -a.z, b.z)
    if (high || wide) {
      if (!box || tile.material?.zOffset || tile.material?.zOffsetUnits ||
        (high && !cut && !(box.boundingBox.maximum.y < level - depth))) return false
    } else if (far >= extent - inset) return false
    const id = scene.getRenderId()
    if (checked !== id) {
      checked = id
      radius = measure()
    }
    if (high || wide) {
      if (!(far < radius && far > (coast.band?.from ?? 0)) || !box ||
        !ground?.offshore || !ground.bottom || !ground.showing(tile)) return false
      const eye = scene.activeCamera!.globalPosition
      if (!high || box.boundingBox.maximum.y < coast.ceiling) {
        if (coast.band) coast.band.peak = coast.ceiling
        const low = ground.bottom(tile, coast.ceiling, coast.band)
        if (belowCoast(box, eye, coast, level - low, ground.offshore)) return true
      }
      const h = tile.metadata?.relief?.drawn?.heights
      if (!cut || !sections || !(h instanceof Float32Array)) return false
      cut.hidden = deepSections(h, a.x, a.z, b.x - a.x, eye, sections, ground.offshore)
      return cut.hidden === 0xffff
    }
    // Every ray stays in the proved square, from above the highest crest
    // through the entire depth of the bed. For any given horizontal
    // distance a shallower bed has the smallest projected separation.
    // Bound that distance by the farthest corner and reserve 1e-6 in z.
    if (!(far < radius)) return false
    // below() also proved the submitted vertices of any whole tile in
    // this square, even when its conservative stitch bounds were wider.
    if (box && !ground?.showing(tile)) return false
    // At the contact rim the shader blends measured heights with the
    // live atlas. Both fall below highest but the atlas can rise above
    // the contact mesh's raw bounds. Reserve another 1e-6 in D32F depth
    // for its two units of polygon offset towards the eye.
    if (!box && !(b.y <= highest)) return false
    const top = box ? Math.min(b.y + .05, highest) : highest
    const reserve = box ? margin : 2 * margin
    // The eye and the contact grid usually fit in the 256 m half-square.
    // A complete sheet ring at 366 m encloses it, beyond all lateral chop.
    // Its bend is < .08 m. Allow .2 m here instead of 1.1 m, retaining
    // the larger distance when calculating the depth precision reserve.
    const inner = !box && Math.max(far, Math.abs(eyeX), Math.abs(eyeZ)) < 256
    if (innerOnly && !inner) return false
    const lower = inner ? floor + .9 : floor
    const dx = Math.max(eyeX - a.x, b.x - eyeX), dz = Math.max(eyeZ - a.z, b.z - eyeZ)
    const dy = eyeY - top
    return lower > top && (lower - top) ** 2 > reserve ** 2 * (dx * dx + dy * dy + dz * dz)
  }
  return { bind, survey, update, reset }
}
