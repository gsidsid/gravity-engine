import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine'
import type { WebGPUHardwareTexture } from '@babylonjs/core/Engines/WebGPU/webgpuHardwareTexture'
import type { InternalTexture } from '@babylonjs/core/Materials/Textures/internalTexture'
import { compile } from '../../gpu/shader.ts'
import { DispatchSlots } from './dispatch'
import type { Recipe } from './recipes'

// All 256 texels share the height and displacement of their two neighbours.
// Only the right column and lower row need samples outside the tile. Keep
// these taps outside [0,1] at the outer border, just as in the fragment path.
function kernel(surface: string, encode: string, ground: boolean) {
  return `#version 450
${ground ? '#define FORMS' : ''}
layout(local_size_x=16,local_size_y=16) in;
layout(std140,set=0,binding=0) uniform Material {
  float layer,size,seed,range;
  vec4 bands[9];
  vec4 pigments[12];
  vec3 rough; float follow;
  vec3 axis; float sheet;
  vec4 cracks,pebbles,plates,blades;
  vec4 strip;
};
layout(set=0,binding=1,rgba8) writeonly uniform image2DArray grainMap;
layout(set=0,binding=2,rgba8) writeonly uniform image2DArray finishMap;
float gainAt(int i){return bands[i].x;}
float skewAt(int i){return bands[i].y;}
float slopeAt(int i){return bands[i].z;}
float hueAt(int i){return bands[i].w;}
float glossAt(int i){return pigments[i].w;}
vec3 rampAt(int i){return pigments[i].xyz;}
${surface}
shared vec2 taps[289];
void main(){
  ivec2 own=ivec2(gl_LocalInvocationID.xy);
  ivec2 start=ivec2(gl_WorkGroupID.xy)*16+ivec2(0,int(strip.x));
  int lane=int(gl_LocalInvocationIndex);
  S s;
  // A single call site avoids inlining the large procedural material twice.
  // The first 32 lanes evaluate the border first. All lanes end at their centre.
  for(int i=lane+(lane<32?256:0);i>=0;i-=256){
    ivec2 q=i<256?own:(i<272?ivec2(16,i-256):ivec2(i-272,16));
    s=surface((vec2(start+q)+.5)/size);
    taps[q.y*17+q.x]=vec2(s.h,s.z);
  }
  barrier();
  ivec2 pixel=start+own;
  if(pixel.x>=int(size)||pixel.y>=int(strip.x+strip.y))return;
  int c=own.y*17+own.x;
  vec2 h=vec2(taps[c+1].x,taps[c+17].x),z=vec2(taps[c+1].y,taps[c+17].y);
  vec4 grain,finish;
  ${encode}
  imageStore(grainMap,ivec3(pixel,int(sheet)),grain);
  imageStore(finishMap,ivec3(pixel,int(sheet)),finish);
}`
}

// Downsample every layer of both maps at once. Each dispatch reads a single
// mip and writes the next, retaining the original unorm rounding per level.
const mipShader = /* wgsl */ `
@group(0) @binding(0) var linearClamp: sampler;
@group(0) @binding(1) var grain: texture_2d_array<f32>;
@group(0) @binding(2) var finish: texture_2d_array<f32>;
@group(0) @binding(3) var outGrain: texture_storage_2d_array<rgba8unorm, write>;
@group(0) @binding(4) var outFinish: texture_storage_2d_array<rgba8unorm, write>;

@compute @workgroup_size(8,8)
fn reduce(@builtin(global_invocation_id) id: vec3u) {
  let size = textureDimensions(outGrain);
  if (any(id.xy >= size)) { return; }
  let uv = (vec2f(id.xy) + .5) / vec2f(size);
  let sheet = i32(id.z);
  textureStore(outGrain, id.xy, sheet, textureSampleLevel(grain, linearClamp, uv, sheet, 0.));
  textureStore(outFinish, id.xy, sheet, textureSampleLevel(finish, linearClamp, uv, sheet, 0.));
}`

type Layer = { recipe: Recipe | undefined; range: number; forms: (number[] | undefined)[] }

/** Match the Material block above. Scalar arrays would cost four words per
 * entry with std140, so pack wavelengths together and share colour's alpha. */
function material(size: number, ground: number, i: number, { recipe, range, forms }: Layer) {
  const data = new Float32Array(29 * 4)
  data.set([ground ? -1 : i, size, 100 + i * 977 + ground * 131, range])
  if (recipe) {
    const { gain, skew, slope, hue, ramp, gloss, rough, follow, axis } = recipe
    for (let j = 0; j < 9; ++j) data.set([gain[j], skew[j], slope[j], hue[j]], (1 + j) * 4)
    for (let j = 0; j < 12; ++j) data.set([...ramp[j], gloss[j] ?? 0], (10 + j) * 4)
    data.set([...rough, follow], 22 * 4)
    data.set(axis, 23 * 4)
  }
  data[23 * 4 + 3] = i
  forms.forEach((form, j) => { if (form) data.set(form, (24 + j) * 4) })
  return data
}

export function computeSurfaces(engine: WebGPUEngine, maps: InternalTexture[], size: number,
  ground: number, layers: Layer[], surface: string, encode: string) {
  const device = engine._device
  const data = layers.map((layer, i) => material(size, ground, i, layer))
  const slots = new DispatchSlots<GPUBindGroup>(engine, 'Surface recipe', data[0].length, 1)
  const [grain, finish] = maps.map(t => t._hardwareTexture as WebGPUHardwareTexture)
  const build = (label: string, code: string) => device.createComputePipelineAsync({
    label, layout: 'auto', compute: { module: device.createShaderModule({ label, code }) },
  })
  let pipelines: [GPUComputePipeline, GPUComputePipeline] | undefined
  let failure: unknown
  Promise.all([
    compile(engine, kernel(surface, encode, !!ground), 'compute').then(code => build('Surface recipes', code)),
    build('Surface mips', mipShader),
  ]).then(result => { pipelines = result }, error => { failure = error })

  function mips(pass: GPUComputePassEncoder, pipeline: GPUComputePipeline) {
    const sampler = device.createSampler({ minFilter: 'linear', magFilter: 'linear' })
    const layout = pipeline.getBindGroupLayout(0)
    const view = (map: WebGPUHardwareTexture, baseMipLevel: number) =>
      map.underlyingResource!.createView({ dimension: '2d-array', baseMipLevel, mipLevelCount: 1 })
    let a = grain.viewForWriting!, b = finish.viewForWriting!
    pass.setPipeline(pipeline)
    for (let level = 1; level < grain.underlyingResource!.mipLevelCount; level++) {
      const nextA = view(grain, level), nextB = view(finish, level)
      pass.setBindGroup(0, device.createBindGroup({
        layout,
        entries: [sampler, a, b, nextA, nextB].map((resource, binding) => ({ binding, resource })),
      }))
      const groups = Math.ceil((size >> level) / 8)
      pass.dispatchWorkgroups(groups, groups, layers.length)
      a = nextA
      b = nextB
    }
  }

  return {
    ready() {
      if (failure) throw failure
      return !!pipelines
    },
    draw(i: number, from: number, rows: number, last: boolean) {
      const [paint, reduce] = pipelines!
      const slot = slots.next()
      const bindings = slots.find(slot, grain, finish, () => device.createBindGroup({
        layout: paint.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: { buffer: slot.uniforms } },
          { binding: 1, resource: grain.viewForWriting! },
          { binding: 2, resource: finish.viewForWriting! },
        ],
      }))
      slot.data.set(data[i])
      slot.data[28 * 4] = from
      slot.data[28 * 4 + 1] = rows
      device.queue.writeBuffer(slot.uniforms, 0, slot.data)
      engine._endCurrentRenderPass()
      const pass = engine._renderEncoder.beginComputePass({ label: 'Surfaces • generator' })
      pass.setPipeline(paint)
      pass.setBindGroup(0, bindings)
      pass.dispatchWorkgroups(Math.ceil(size / 16), Math.ceil(rows / 16))
      if (last) mips(pass, reduce)
      pass.end()
    },
    dispose() {
      // The last dispatch may still be waiting for endFrame's submission.
      engine.onEndFrameObservable.addOnce(() => slots.dispose())
    },
  }
}
