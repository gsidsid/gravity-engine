import { Constants } from '@babylonjs/core/Engines/constants.js'
import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine.js'
import type { RenderTargetWrapper as Target } from '@babylonjs/core/Engines/renderTargetWrapper.js'

const half = Constants.TEXTURETYPE_HALF_FLOAT
const byte = Constants.TEXTURETYPE_UNSIGNED_BYTE
const storage = Constants.TEXTURE_CREATIONFLAG_STORAGE
type Size = { width: number; height: number }
type Lighting = 'probe' | 'paths'

/** A set of images that are invalidated together. Only the owner releases
 * them, including targets requested for the first time mid-flight. */
class Images {
  private readonly engine: WebGPUEngine
  private readonly owned: Target[] = []

  constructor(engine: WebGPUEngine) { this.engine = engine }

  single(label: string, size: Size, writable = false, samplingMode = 2) {
    const t = this.engine.createRenderTargetTexture(size, {
      label, type: half, format: Constants.TEXTUREFORMAT_RGBA, samplingMode,
      creationFlags: writable ? storage : 0, generateDepthBuffer: false, generateMipMaps: false,
    })
    this.owned.push(t)
    return t
  }

  group(label: string, size: Size, types: number[], depth = false, writable = false) {
    const t = this.engine.createMultipleRenderTarget(size, {
      label, types, textureCount: types.length,
      samplingModes: types.map(() => Constants.TEXTURE_NEAREST_SAMPLINGMODE),
      creationFlags: writable ? types.map(() => storage) : undefined,
      formats: types.map(() => Constants.TEXTUREFORMAT_RGBA),
      generateDepthBuffer: depth, generateDepthTexture: depth,
      depthTextureFormat: Constants.TEXTUREFORMAT_DEPTH32_FLOAT, generateMipMaps: false,
    }, true)
    this.owned.push(t)
    return t
  }

  dispose() {
    for (const target of this.owned) target.dispose()
    this.owned.length = 0
  }
}

export const glareLevels = 5

// The first pass covers complete four-pixel blocks. The meter and film
// crop the clamped padding at the two far edges of an odd display.
export function glarePyramid(size: Size, target: (label: string, extent: Size) => Target) {
  const glow: Target[] = [], wide: Target[] = []
  let width = Math.max(2, Math.ceil(size.width / 4))
  let height = Math.max(2, Math.ceil(size.height / 4))
  const glareScale = [size.width / (4 * width), size.height / (4 * height)] as const
  for (let i = 0; i < glareLevels; i++) {
    glow.push(target('glare', { width, height }))
    if (i + 1 < glareLevels) wide.push(target('glare spread', { width, height }))
    width = Math.max(2, width >> 1)
    height = Math.max(2, height >> 1)
  }
  return { glow, wide, glareScale, meter: target('exposure', { width: 1, height: 1 }) }
}

// The output lens, exposure and temporal history do not follow the dynamic
// internal resolution. Both histories must remain intact across a size step.
function display(bank: Images, size: Size) {
  return {
    ...size,
    ...glarePyramid(size, (label, extent) => bank.single(label, extent, true)),
    image: [0, 1].map(() => bank.single('supersampled', size, true)),
  }
}

function surfaces(bank: Images, size: Size, coarse: number, lighting: Lighting) {
  const { width: w, height: h } = size
  // The visibility / path kernels clamp the final 2x2 footprint.
  // Round only the guide. Rounding the whole G-buffer forces a second
  // colour interpolation on odd native and 67% reconstruction grids.
  const halfSize = { width: Math.ceil(w / 2), height: Math.ceil(h / 2) }
  const low = { width: Math.ceil(w / coarse), height: Math.ceil(h / coarse) }
  const main = bank.group('surfaces', size, [half, byte, byte, byte], true)
  const lit = bank.single('lit', size)
  // Once gathering has read the raw radiances, those two planes become
  // the second filter destination. Only the separate guide remains live.
  const paths = lighting === 'probe'
    ? bank.single('visibility', halfSize, true)
    : bank.group('paths', halfSize, [half, half, half], false, true)
  const wave = () => bank.group('wavelet', halfSize, [half, half], false, true)
  let air: Target | undefined, other: Target | undefined, wet: Target | undefined
  let pool: Target | undefined, halo: Target | undefined, lamps: Target | undefined, columns: Target | undefined
  return {
    w, h, main, lit, depth: main.depthStencilTexture!,
    paths,
    get guide() { return lighting === 'probe' ? paths.texture! : paths.textures![2] },
    past: lighting === 'probe' ? [] : [0, 1].map(() => bank.group('path history', halfSize, [half, half, half], false, true)),
    wave: lighting === 'probe' ? [] : [wave(), paths],
    // Optional producers allocate on first use. Never bind a texture that
    // is still the destination of the current pass.
    weather: () => wet ??= bank.group('weathered surfaces', size, [byte, byte, byte]),
    hasWeather: () => !!wet,
    pools: () => pool ??= bank.group('lamp light', low, [half, half]),
    halos: () => halo ??= bank.single('halos', low),
    get core() { return lamps ??= bank.single('lamps', size) },
    columns: () => columns ??= bank.single('haze columns', halfSize),
    shroud: () => air ??= bank.single('hot air', size, false, 1),
    after: (source: Target) => source === lit ? (other ??= bank.single('hazy', size)) : lit,
  }
}

/** One display and one internal view per camera. Invalidating the latter
 * retires path histories. Invalidating the former retires film history. */
export class ViewImages {
  private readonly scene: Images
  private readonly output: Images
  private readonly lighting: Lighting
  private readonly coarse: number
  private screen?: Size
  private readonly owner: 'raysynapse' | 'reference'
  current?: Size & ReturnType<typeof surfaces>

  constructor(engine: WebGPUEngine, lighting: Lighting, coarse: number, owner: 'raysynapse' | 'reference' = 'reference') {
    this.owner = owner
    this.scene = new Images(engine)
    this.output = new Images(engine)
    this.lighting = lighting
    this.coarse = coarse
  }

  resize(width: number, height: number, internal: Size) {
    const native = this.owner === 'raysynapse'
    const w = native ? internal.width : Math.max(2, Math.round(internal.width / 2) * 2)
    const h = native ? internal.height : Math.max(2, Math.round(internal.height / 2) * 2)
    if (this.current?.width === width && this.current.height === height &&
        this.current.w === w && this.current.h === h) return this.current
    if (!this.screen || this.screen.width !== width || this.screen.height !== height) {
      this.output.dispose()
      this.screen = this.owner === 'raysynapse' ? { width, height } : display(this.output, { width, height })
    }
    this.scene.dispose()
    const view = surfaces(this.scene, { width: w, height: h }, this.coarse, this.lighting)
    return this.current = Object.assign(view, this.screen)
  }

  dispose() {
    this.scene.dispose()
    this.output.dispose()
    this.current = this.screen = undefined
  }
}
