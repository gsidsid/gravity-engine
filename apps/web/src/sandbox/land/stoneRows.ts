import { Constants } from '@babylonjs/core/Engines/constants'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import type { Scene } from '@babylonjs/core/scene'
import { gpu } from '../../gpu/device.ts'
import { row } from './rubble.ts'

// Babylon caches a bind group for each combination of texture IDs, even
// after a tile retires. Keep the IDs with the scene instead of the tile.
// Six texels are the original worker record. The seventh is the address
// of its painted faces, written by rockCache once a side is ready.
type Gap = { first: number; count: number }
type Page = { texture: RawTexture; free: Gap[]; written: number; retired: Gap[]; frame: number }
const pages = new WeakMap<Scene, Page[]>()
const columns = row / 4
const height = 2048 // 224 KiB at seven RGBA32F texels per row
const clear = new Float32Array(height * 4)

function release({ free }: Page, first: number, count: number) {
  let i = 0
  while (i < free.length && free[i].first < first) i++
  if (free[i]?.first === first + count) count += free.splice(i, 1)[0].count
  const before = free[i - 1]
  if (before && before.first + before.count === first) before.count += count
  else free.splice(i, 0, { first, count })
}

// Queue writes precede pending draws on the same encoder. Babylon advances
// frameId after submitting it. Collect on both acquire and retire, since an
// eviction can be the first activity on a page after a long pause.
function collect(page: Page, frame: number) {
  if (frame === page.frame) return
  for (const old of page.retired) release(page, old.first, old.count)
  page.retired.length = 0
  page.frame = frame
}

export function stoneRows(scene: Scene, stones: Float32Array) {
  const engine = scene.getEngine()
  const count = stones.length / row
  let tables = pages.get(scene)
  if (!tables) pages.set(scene, tables = [])
  // Best fit. The number of gaps cannot exceed the number of resident
  // tiles plus the number of pages, and neighbours coalesce on release.
  let page: Page | undefined, index = 0
  for (const t of tables) {
    collect(t, engine.frameId)
    for (let i = 0; i < t.free.length; ++i) {
      const size = t.free[i].count
      if (size >= count && (!page || size < page.free[index].count)) {
        page = t
        index = i
      }
    }
  }
  if (!page) {
    const capacity = Math.max(height, count)
    const texture = new RawTexture(null, columns + 1, capacity, Constants.TEXTUREFORMAT_RGBA, scene,
      false, false, Constants.TEXTURE_NEAREST_SAMPLINGMODE, Constants.TEXTURETYPE_FLOAT,
      Constants.TEXTURE_CREATIONFLAG_SAMPLED_DATA_ONLY)
    texture.name = 'Stone rows'
    page = { texture, free: [{ first: 0, count: capacity }], written: 0, retired: [], frame: engine.frameId }
    tables.push(page)
  }
  const slot = page.free[index], { first } = slot
  slot.first += count
  slot.count -= count
  if (!slot.count) page.free.splice(index, 1)

  if (engine.isWebGPU) {
    const renderer = gpu(engine)
    const map = page.texture.getInternalTexture()!
    renderer.updateTextureData(map, stones, 0, first, columns, count)
    // New textures read as zero. On reuse a previously painted stone
    // must never lend its appearance to an unrelated arriving tile.
    const used = Math.min(count, page.written - first)
    if (used > 0) renderer.updateTextureData(map, used > height ? new Float32Array(used * 4) :
      clear.subarray(0, used * 4), columns, first, 1, used)
    page.written = Math.max(page.written, first + count)
  }
  let live = true
  const owner = page
  return {
    texture: page.texture, first,
    dispose() {
      if (!live) return
      live = false
      collect(owner, engine.frameId)
      owner.retired.push({ first, count })
    },
  }
}
export type StoneRows = ReturnType<typeof stoneRows>
