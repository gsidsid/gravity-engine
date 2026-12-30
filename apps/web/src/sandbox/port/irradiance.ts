import { finish } from '../view/slices'
import type { PracticalLight } from './practicals'
import { RawTexture3D } from '@babylonjs/core/Materials/Textures/rawTexture3D'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { Constants } from '@babylonjs/core/Engines/constants'
import type { Scene } from '@babylonjs/core/scene'
import type { Lamp } from './kit'
import { districts, footprints, type Footprint } from './layout'

// Site-local irradiance from fixed work lights. Warm and cool values are
// integrated separately. This is a broad diffuse term. Direct point-source
// optics and the moving task beams remain distinct. One filtered 3D sample
// per fragment, independent of the number of fixtures or active cameras.
export type Site = {
  name: string
  code: string
  extent: [halfX: number, halfZ: number, top: number]
  obstacles: readonly Footprint[]
  workshop?: readonly [string, string, string, string]
  artwork?: (slot: number, canvas: CanvasRenderingContext2D) => void
}
export type Flux = { lock?:ReturnType<typeof import('../berths/operations').access>; local?:PracticalLight; texture?: RawTexture3D; time: number; climate: number; site?: Site }

const width = 266,
  height = 40,
  depth = 212
const index = (x: number, y: number, z: number) => 4 * (x + width * (y + height * z))
function grid(site?: Site) {
  if (!site) return { base: 0, step: 22, west: -2926, north: -2332 }
  const [x, z, h] = site.extent
  const step = Math.ceil(Math.max(site.name==='FROST'?36:35, (2 * x) / (width - 10), (2 * z) / (depth - 10), h / (height - 6)))
  return { base: -5 * step, step, west: -step * (width >> 1), north: -step * (depth >> 1) }
}
/** Sample the centre of each physical cell, including off-centre sites. */
export function lampGrid(site?: Site) {
  const { base, step, west, north } = grid(site)
  return {
    origin: [west - step * .5, base - step * .5, north - step * .5] as const,
    scale: [1 / (step * width), 1 / (step * height), 1 / (step * depth)] as const,
  }
}
export function bakeSite(...input: Parameters<typeof bakingSite>) {
  return finish(bakingSite(...input))
}
/** The same, piece by piece. */
export function* bakingSite(scene: Scene, lamps: readonly Lamp[], site?: Site) {
  let count = 0
  const { base, step, west, north } = grid(site)
  const cells = new Uint8ClampedArray(width * height * depth * 4)
  for (const {
    at: [x, y, z],
    size,
    color,
    mode,
  } of lamps) {
    if (mode === 1 || size < 1.99) continue
    if (++count % 128 === 0) yield
    const a = (x - west) / step,
      b = (y - base) / step,
      c = (z - north) / step
    const radius = Math.min(3.9, 1 + size * 4.61 / step)
    const channel = (color & 255) > color >> 16 ? 1 : 0
    const level = Math.min(235, 8.6 * size * size * Math.min(1, 15 / step)) * (channel ? 0.83 : 1)
    for (let k = Math.floor(c - radius); k <= c + radius; k++)
      for (let j = Math.max(0, Math.floor(b - radius)); j <= b + radius; j++)
        for (let i = Math.floor(a - radius); i <= a + radius; i++) {
          const d2 = ((a - i) ** 2 + (b - j) ** 2 + (c - k) ** 2) / (radius * radius)
          if (d2 > 1 || i < 0 || i >= width || j >= height || k < 0 || k >= depth) continue
          const r = index(i, j, k) + channel
          cells[r] += (level * (1 - d2) ** 2) / (1 + 5 * d2)
        }
  }
  // Coarse ambient occlusion near retaining walls and neighbouring buildings.
  // The giant assembly bay and launch complexes are hollow at grade.
  const hollow = new Set([districts.gate[0], ...districts.launch, ...districts.links])
  for (const envelope of site?.obstacles ?? footprints) {
    if (hollow.has(envelope)) continue
    const [x, z, u, v, h] = envelope
    if (h < 5) continue
    yield
    const a = (x - west) / step,
      c = (z - north) / step
    const reach = Math.min(37, 6 + 0.47 * h)
    for (let k = Math.floor(c - (v + reach) / step); k <= c + (v + reach) / step; k++)
      for (let i = Math.floor(a - (u + reach) / step); i <= a + (u + reach) / step; i++) {
        const dx = Math.max(0, step * Math.abs(i - a) - u)
        const dz = Math.max(0, step * Math.abs(k - c) - v)
        const d = dx * dx + dz * dz
        if (d >= reach * reach || i < 0 || i >= width || k < 0 || k >= depth) continue
        for (let j = 0; j < height && base + j * step < h + reach; j++) {
          const dy = Math.max(0, base + j * step - h, -base - j * step)
          const f = Math.max(0, 1 - (d + dy * dy) / (reach * reach))
          const id = index(i, j, k)
          cells[id + 2] = Math.max(cells[id + 2], (127 * f) / (1 + dy * 0.24))
          cells[id + 3] += 61 * f * f
        }
      }
  }
  yield
  const volume = new RawTexture3D(
    new Uint8Array(cells.buffer),
    width,
    height,
    depth,
    Constants.TEXTUREFORMAT_RGBA,
    scene,
    false,
    false,
    Texture.BILINEAR_SAMPLINGMODE,
  )
  volume.name = 'Terminal • work lights and structural proximity'
  volume.wrapU = volume.wrapV = volume.wrapR = Texture.CLAMP_ADDRESSMODE
  return volume
}
