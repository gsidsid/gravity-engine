import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine'
import '@babylonjs/core/Engines/WebGPU/Extensions/engine.multiRender'
import '@babylonjs/core/Engines/WebGPU/Extensions/engine.renderTarget'
import { Constants } from '@babylonjs/core/Engines/constants'
import { Matrix, type Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import { device } from '../../../apps/web/src/gpu/device'
import { lightView } from '../../../apps/web/src/sandbox/light/dispatch'
import { leafLight } from '../../../apps/web/src/sandbox/light/leaf.wgsl'
import { decodeNormal } from '../../../apps/web/src/sandbox/light/normal.wgsl'

// Keep the flight surface outputs, including coverage and depth. Only the
// light is a studio setup, fixed for every form. Accumulate linear samples
// on the GPU so a shot only needs one readback, independent of jitter count.
const light = /* wgsl */ `
${decodeNormal}
${leafLight}

struct Lens { inverse: mat4x4f, eye: vec4f, sun: vec4f }
@group(0) @binding(0) var<uniform> lens: Lens;
@group(0) @binding(1) var normalMap: texture_2d<f32>;
@group(0) @binding(2) var pigment: texture_2d<f32>;
@group(0) @binding(3) var material: texture_2d<f32>;
@group(0) @binding(4) var depth: texture_depth_2d;
@group(0) @binding(5) var<storage,read_write> samples: array<vec4f>;

const SUN = vec3f(3.1,2.8,2.35);
const SKY = vec3f(.30,.40,.56);

fn lighting(at: vec2i, uv: vec2f) -> vec4f {
  let m = textureLoad(material,at,0);
  if (m.a == 0.) {
    let sky = vec3f(.5,.62,.78)*(1.1 - .55*max(0.,uv.y - .45)*vec3f(1.5,1.,.45));
    return vec4f(sky*lens.eye.w,0.);
  }
  let q = lens.inverse*vec4f(uv*2. - 1.,textureLoad(depth,at,0),1.);
  let toEye = lens.eye.xyz - q.xyz/q.w;
  let n = normalOf(textureLoad(normalMap,at,0));
  let base = textureLoad(pigment,at,0);
  let body = base.rgb*base.rgb;
  let sun = lens.sun.xyz;
  var direct = body*max(0.,dot(n,sun));
  var sky = body*SKY*m.b*(.62 + .38*n.y);
  if (m.a > 2.5/255.) {
    direct = leafSun(n,normalize(toEye),sun,body,base.a)*3.14159;
    sky += body*leafThin(body)*.6*SKY*m.b*(.62 - .38*n.y)
      + leafDeep(body)*3.1416*(SUN*(1. - m.g)*max(.15,sun.y + .2) + SKY*(1. - m.b));
  }
  let color = SUN*direct*m.g + sky + .05*m.b*body;
  return vec4f(mix(color,vec3f(.50,.62,.78),1. - exp(-length(toEye)*.00016)),1.);
}

@compute @workgroup_size(8,8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let size = textureDimensions(material);
  if (any(id.xy >= size)) { return; }
  let uv = (vec2f(id.xy) + .5)/vec2f(size);
  let i = (size.y - 1u - id.y)*size.x + id.x;
  samples[i] += lighting(vec2i(id.xy),uv);
}
`

export async function studio(scene: Scene, engine: WebGPUEngine, sun: Vector3) {
  const gpu = device(engine)
  const width = engine.getRenderWidth(), height = engine.getRenderHeight()
  const byte = Constants.TEXTURETYPE_UNSIGNED_BYTE
  const types = [Constants.TEXTURETYPE_HALF_FLOAT, byte, byte, byte]
  const target = engine.createMultipleRenderTarget({ width, height }, {
    label: 'Tree study', textureCount: 4, types,
    formats: types.map(() => Constants.TEXTUREFORMAT_RGBA),
    samplingModes: types.map(() => Constants.TEXTURE_NEAREST_SAMPLINGMODE),
    generateDepthBuffer: true, generateDepthTexture: true,
    depthTextureFormat: Constants.TEXTUREFORMAT_DEPTH32_FLOAT, generateMipMaps: false,
  }, true)
  const all = engine.buildTextureLayout([true,true,true,true])
  scene.onBeforeDrawPhaseObservable.add(() => {
    engine.bindFramebuffer(target)
    engine.bindAttachments(all)
    engine.setColorWrite(true)
    engine.setDepthWrite(true)
    engine.clear(scene.clearColor, true, true, false)
    engine.wipeCaches(true)
  })
  scene.onAfterDrawPhaseObservable.add(() => engine.restoreDefaultFramebuffer())

  const pipeline = await gpu.createComputePipelineAsync({
    label: 'Tree studio', layout: 'auto', compute: { module: gpu.createShaderModule({ code: light }) },
  })
  const data = new Float32Array(24)
  sun.toArray(data,20)
  const view = gpu.createBuffer({size:data.byteLength, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST})
  const size = width * height * 16
  const sum = gpu.createBuffer({size, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST})
  const output = gpu.createBuffer({size, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST})
  const group = gpu.createBindGroup({layout:pipeline.getBindGroupLayout(0), entries:[
    { binding:0, resource:{buffer:view} },
    ...[1,2,3].map(binding => ({ binding, resource:lightView(target.textures![binding]) })),
    { binding:4, resource:lightView(target.depthStencilTexture!) },
    { binding:5, resource:{buffer:sum} },
  ]})
  return {
    sample(first: boolean, bare: boolean) {
      Matrix.Invert(scene.getTransformMatrix()).copyToArray(data)
      scene.activeCamera!.globalPosition.toArray(data,16)
      data[19] = bare ? 0 : 1
      gpu.queue.writeBuffer(view,0,data)
      const encoder = gpu.createCommandEncoder()
      if (first) encoder.clearBuffer(sum)
      const pass = encoder.beginComputePass()
      pass.setPipeline(pipeline)
      pass.setBindGroup(0,group)
      pass.dispatchWorkgroups(Math.ceil(width/8),Math.ceil(height/8))
      pass.end()
      gpu.queue.submit([encoder.finish()])
    },
    async read() {
      const encoder = gpu.createCommandEncoder()
      encoder.copyBufferToBuffer(sum,0,output,0,size)
      gpu.queue.submit([encoder.finish()])
      await output.mapAsync(GPUMapMode.READ)
      const pixels = new Float32Array(output.getMappedRange().slice(0))
      output.unmap()
      return pixels
    },
  }
}
