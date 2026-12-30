import { compute } from '../../gpu/commands.ts'
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine.js'
import { Constants } from '@babylonjs/core/Engines/constants.js'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture.js'
import type { Scene } from '@babylonjs/core/scene.js'
import { gpu } from '../../gpu/device.ts'
import { createCascade, patches, type Cascade } from './cascades.ts'
import type { Sea } from './liquids.ts'
import { tileSize } from './waves.ts'

// Three equal-sized bands, all at the same instant. Filter each level from
// the preceding rounded RGBA8 texels so displacement and distant whitecap
// coverage keep the exact footprint of the old per-texture mip renderer.
const reduce = /* wgsl */ `
@group(0) @binding(0) var linearClamp: sampler;
@group(0) @binding(1) var longWave: texture_2d<f32>;
@group(0) @binding(2) var middleWave: texture_2d<f32>;
@group(0) @binding(3) var fineWave: texture_2d<f32>;
@group(0) @binding(4) var longOut: texture_storage_2d<rgba8unorm, write>;
@group(0) @binding(5) var middleOut: texture_storage_2d<rgba8unorm, write>;
@group(0) @binding(6) var fineOut: texture_storage_2d<rgba8unorm, write>;

@compute @workgroup_size(8, 8)
fn reduce(@builtin(global_invocation_id) id: vec3u) {
  let size = textureDimensions(longOut);
  if (any(id.xy >= size)) { return; }
  let uv = (vec2f(id.xy) + .5) / vec2f(size);
  textureStore(longOut, id.xy, textureSampleLevel(longWave, linearClamp, uv, 0.));
  textureStore(middleOut, id.xy, textureSampleLevel(middleWave, linearClamp, uv, 0.));
  textureStore(fineOut, id.xy, textureSampleLevel(fineWave, linearClamp, uv, 0.));
}`

type Band = { name: string; texture: RawTexture; cascade: Cascade }
const pipelines = new WeakMap<GPUDevice, GPUComputePipeline>()

function descriptor(device: GPUDevice): GPUComputePipelineDescriptor {
  return {
    label: 'Wind sea mips', layout: 'auto',
    compute: { module: device.createShaderModule({ code: reduce }), entryPoint: 'reduce' },
  }
}

/** A dry departure only needs the program. Keep the views, uploads and
 * reductions lazy until real wave data is going to be sampled. */
export async function prepareWaveMips(device: GPUDevice) {
  if (!pipelines.has(device))
    pipelines.set(device, await device.createComputePipelineAsync(descriptor(device)))
}

function waveUpload(base: AbstractEngine, layers: Band[]) {
  const engine = gpu(base), device = engine._device
  // Fits the WebGPU minima. Keep one view per level, never all seven
  // write targets live in the shader at once.
  const { limits } = device
  if (limits.maxStorageTexturesPerShaderStage < 3 || limits.maxSampledTexturesPerShaderStage < 3 ||
      limits.maxComputeInvocationsPerWorkgroup < 64 || limits.maxComputeWorkgroupSizeX < 8 ||
      limits.maxComputeWorkgroupSizeY < 8 || limits.maxComputeWorkgroupsPerDimension < Math.ceil(tileSize / 16))
    throw Error('Insufficient WebGPU limits for wind sea reduction')
  const maps = layers.map(({ texture }) => texture.getInternalTexture()!)
  const fields = maps.map(map => map._hardwareTexture?.underlyingResource as GPUTexture)
  if (fields.length !== 3 || fields.some(t => !t || t.width !== tileSize || t.height !== tileSize ||
      !(t.usage & GPUTextureUsage.STORAGE_BINDING) || t.format !== 'rgba8unorm' ||
      t.mipLevelCount !== 1 + Math.log2(tileSize)))
    throw Error('Expected three complete wind sea pyramids')
  const pipeline = pipelines.get(device) ?? device.createComputePipeline(descriptor(device))
  pipelines.set(device, pipeline)
  const layout = pipeline.getBindGroupLayout(0)
  const sampler = device.createSampler({ minFilter: 'linear', magFilter: 'linear' })
  const views = (baseMipLevel: number) => fields.map(t => t.createView({ baseMipLevel, mipLevelCount: 1 }))
  const levels: { group: GPUBindGroup; width: number }[] = []
  let prior = views(0)
  for (let level = 1; level < fields[0].mipLevelCount; level++) {
    const next = views(level)
    const entries = [sampler, ...prior, ...next].map((resource, binding) => ({ resource, binding }))
    const group = device.createBindGroup({ layout, entries })
    levels.push({ group, width: Math.ceil((tileSize >> level) / 8) })
    prior = next
  }
  return () => {
    // Babylon submits this encoder ahead of all render targets and the main
    // draw. The base level stays on the CPU for conservative seabed tests.
    for (let i = 0; i < maps.length; i++)
      engine.updateTextureData(maps[i], layers[i].cascade.pixels, 0, 0, tileSize, tileSize)
    compute(engine, { label: 'Wind sea mips' }, pass => {
      pass.setPipeline(pipeline)
      for (const { group, width } of levels) {
        pass.setBindGroup(0, group)
        pass.dispatchWorkgroups(width, width)
      }
    }, 'upload')
  }
}

/** Keep all three simulation buffers and their sampled maps for the sea's
 * lifetime. A hidden sea needs no bind groups or upload commands. */
export class WaveMaps {
  readonly layers: Band[]
  private engine: AbstractEngine
  private encode?: () => void

  constructor(scene: Scene, sea: Sea) {
    this.engine = scene.getEngine()
    this.layers = patches.map((_, i) => {
      const texture = new RawTexture(null, tileSize, tileSize, Constants.TEXTUREFORMAT_RGBA, scene,
        true, false, Constants.TEXTURE_TRILINEAR_SAMPLINGMODE, Constants.TEXTURETYPE_UNSIGNED_BYTE,
        Constants.TEXTURE_CREATIONFLAG_STORAGE)
      texture.wrapU = texture.wrapV = Constants.TEXTURE_WRAP_ADDRESSMODE
      texture.anisotropicFilteringLevel = 4
      return { name: ['long_', 'middle_', 'fine_'][i], texture, cascade: createCascade(sea, i) }
    })
  }

  upload() {
    if (!this.layers.length) throw Error('Cannot update a disposed wind sea')
    this.encode ??= waveUpload(this.engine, this.layers)
    this.encode()
  }

  dispose() {
    this.encode = undefined
    for (const { texture } of this.layers) texture.dispose()
    this.layers.length = 0
  }
}
