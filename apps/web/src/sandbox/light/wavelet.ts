import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine'
import type { RenderTargetWrapper } from '@babylonjs/core/Engines/renderTargetWrapper'
import type { InternalTexture } from '@babylonjs/core/Materials/Textures/internalTexture'
import type { Matrix } from '@babylonjs/core/Maths/math.vector'
import type { WebGPUHardwareTexture } from '@babylonjs/core/Engines/WebGPU/webgpuHardwareTexture'

/**
 * Same four à trous filters as smoothShader. Adjacent threads process pixels
 * separated by the current tap stride. Splitting into stride × stride phases
 * makes the entire neighbourhood of 16 × 8 outputs fit in 18 × 10 samples at
 * every level, even with taps eight pixels apart. A workgroup reads and decodes
 * each guide once, then shares it along with both radiances and the material.
 * Intermediate textures stay RGBA16F so each level rounds exactly as before.
 */
const shader = /* wgsl */ `
struct Camera {
  observer: mat4x4f,
  lens: vec4f,
  tile: vec4f, // x,y path corner, z tap spacing
}
@group(0) @binding(0) var<uniform> camera: Camera;
@group(0) @binding(1) var bounceMap: texture_2d<f32>;
@group(0) @binding(2) var mirrorMap: texture_2d<f32>;
@group(0) @binding(3) var guideMap: texture_2d<f32>;
@group(0) @binding(4) var countMap: texture_2d<f32>;
@group(0) @binding(5) var surfaceBase: texture_2d<f32>;
@group(0) @binding(6) var bounceOut: texture_storage_2d<rgba16float,write>;
@group(0) @binding(7) var mirrorOut: texture_storage_2d<rgba16float,write>;

var<workgroup> plane: array<vec4f,180>;     // normal, signed view depth
var<workgroup> position: array<vec4f,180>;  // view position, roughness
var<workgroup> bounce: array<vec4f,180>;
var<workgroup> mirror: array<vec4f,180>;
var<workgroup> light: array<vec2f,180>;

fn octDecode(e: vec2f) -> vec3f {
  let n = vec3f(e, 1.0 - abs(e.x) - abs(e.y));
  let t = vec2f(max(0.0, -n.z));
  return normalize(vec3f(n.xy + select(t, -t, n.xy >= vec2f(0.0)), n.z));
}
fn lum(rgb: vec3f) -> f32 {
  return dot(rgb, vec3f(.2126, .7152, .0722));
}

@compute @workgroup_size(16,8)
fn denoise(@builtin(workgroup_id) group: vec3u,
           @builtin(local_invocation_id) local: vec3u,
           @builtin(local_invocation_index) lane: u32) {
  let jump = u32(camera.tile.z);
  let phase = vec2u(group.z % jump, group.z / jump);
  let origin = group.xy * vec2u(16,8) * jump + phase;
  let dims = textureDimensions(guideMap);
  let lens = camera.lens;
  for (var i = lane; i < 180u; i += 128u) {
    let delta = vec2i(vec2u(i % 18u, i / 18u)) - vec2i(1);
    let q = vec2i(origin) + delta * i32(jump);
    if (all(q >= vec2i(0)) && all(q < vec2i(dims))) {
      let g = textureLoad(guideMap, q, 0);
      let b = textureLoad(bounceMap, q, 0);
      let m = textureLoad(mirrorMap, q, 0);
      bounce[i] = vec4f(b.rgb, select(b.a, g.w, jump == 1u));
      mirror[i] = m;
      if (g.z != 0.0) {
        let ndc = ((vec2f(q) + .5) / vec2f(dims)) * 2.0 - 1.0;
        let ray = vec3f((ndc + lens.zw) * lens.xy, -1.0);
        let rough = textureLoad(surfaceBase, q * 2 + vec2i(camera.tile.xy), 0).a;
        position[i] = vec4f(ray * abs(g.z), rough);
        plane[i] = vec4f(octDecode(g.xy), g.z);
        light[i] = vec2f(lum(b.rgb), lum(m.rgb));
      }
    }
    // Outside the picture and on sky, plane[i].w retains WGSL's initial zero.
  }
  workgroupBarrier();

  let p = origin + local.xy * jump;
  if (any(p >= dims)) { return; }
  let c = i32(local.y * 18u + local.x + 19u);
  let g = plane[c];
  let b = bounce[c];
  let m = mirror[c];
  if (g.w == 0.0) {
    textureStore(bounceOut, p, b);
    textureStore(mirrorOut, p, m);
    return;
  }
  let count = textureLoad(countMap, p, 0).a;
  let surface = position[c];
  let rough = surface.w;
  let depth = abs(g.w);
  let pixel = depth * lens.y * 4.0 / f32(dims.y * 2u);
  let loose = mix(4.0, 1.1, min(1.0, count / 24.0));
  let glossy = smoothstep(.03, .45, rough) * min(1.0, .25 + m.a * .08);
  let strength = mix(400.0, 24.0, glossy);
  let l = light[c];
  let view = camera.observer;
  let n = g.xyz * mat3x3f(view[0].xyz, view[1].xyz, view[2].xyz);
  var sumB = b.rgb * .14;
  var sumM = m * .14;
  var sun = b.a * .14;
  var wb = .14f;
  var wm = .14f;
  var ws = .14f;
  for (var y = -1; y <= 1; y++) {
    for (var x = -1; x <= 1; x++) {
      if (x == 0 && y == 0) { continue; }
      let i = c + y * 18 + x;
      let h = plane[i];
      if (h.w == 0.0 || (h.w < 0.0) != (g.w < 0.0)) { continue; }
      let cosine = clamp(dot(g.xyz, h.xyz), 0.0, 1.0);
      let other = position[i];
      let off = abs(dot(other.xyz - surface.xyz, n));
      let edge = pow(cosine, 24.0) * exp(-off / (pixel * 1.5 + .0025 * depth));
      let k = select(.075f, .12f, x == 0 || y == 0);
      let diff = abs(light[i] - l);
      let value = bounce[i];
      let w = k * edge * exp(-diff.x / (loose * (.06 + l.x)));
      sumB += value.rgb * w;
      wb += w;
      if (jump < 8u) {
        let u = k * edge * exp(-abs(value.a - b.a) * select(3.0, 1.0, jump == 1u));
        sun += value.a * u;
        ws += u;
      }
      var v = k * pow(cosine, strength) * edge * glossy * exp(-diff.y / (2.5 * (.1 + l.y)));
      if (rough < .3 && v > 0.0) {
        v *= 1.0 - smoothstep(.1, .3, other.w - rough);
      }
      sumM += mirror[i] * v;
      wm += v;
    }
  }
  textureStore(bounceOut, p, vec4f(sumB / wb, sun / ws));
  textureStore(mirrorOut, p, sumM / wm);
}`

const stages = [1, 2, 4, 8] as const
const floats = 24
type Slot = {
  uniforms: GPUBuffer
  data: Float32Array<ArrayBuffer>
  bindings: WeakMap<RenderTargetWrapper, WeakMap<InternalTexture, GPUBindGroup[]>>
}

export function waveView(texture: InternalTexture) {
  return (texture._hardwareTexture as WebGPUHardwareTexture).view!
}

export class Wavelet {
  private readonly program: GPUComputePipeline
  private readonly pitch: number
  private readonly slots: Slot[] = []
  private readonly engine: WebGPUEngine
  private frame = -1
  private invocation = 0

  constructor(engine: WebGPUEngine) {
    this.engine = engine
    const device = engine._device
    const alignment = device.limits.minUniformBufferOffsetAlignment
    this.pitch = Math.ceil(floats * 4 / alignment) * alignment
    const module = device.createShaderModule({ label: 'Light • wavelet', code: shader })
    this.program = device.createComputePipeline({
      label: 'Light • wavelet', layout: 'auto', compute: { module, entryPoint: 'denoise' },
    })
  }

  private slot() {
    // A second camera in the same submission must not overwrite the first
    // camera's constants. Only reuse a slot after Babylon submitted its frame.
    if (this.frame !== this.engine.frameId) {
      this.frame = this.engine.frameId
      this.invocation = 0
    }
    const at = this.invocation++
    if (!this.slots[at]) {
      const size = this.pitch * stages.length
      this.slots[at] = {
        uniforms: this.engine._device.createBuffer({
          label: 'Light • filter camera', size, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
        }),
        data: new Float32Array(size / 4),
        bindings: new WeakMap(),
      }
    }
    return this.slots[at]
  }

  private bindings(slot: Slot, history: RenderTargetWrapper, base: InternalTexture, wave: RenderTargetWrapper[]) {
    let found = slot.bindings.get(history)
    if (!found) slot.bindings.set(history, found = new WeakMap())
    let groups = found.get(base)
    if (!groups) {
      const layout = this.program.getBindGroupLayout(0), maps = history.textures!
      groups = stages.map((stride, level) => {
        const input = level ? wave[(level - 1) & 1].textures! : maps
        const output = wave[level & 1].textures!
        const images = [input[0], input[1], maps[2], maps[0], base, output[0], output[1]]
        return this.engine._device.createBindGroup({
          label: 'Light • stride ' + stride, layout,
          entries: [
            { binding: 0, resource: { buffer: slot.uniforms, offset: level * this.pitch, size: floats * 4 } },
            ...images.map((image, index) => ({ binding: index + 1, resource: waveView(image) })),
          ],
        })
      })
      found.set(base, groups)
    }
    return groups
  }

  run(history: RenderTargetWrapper, base: InternalTexture, wave: RenderTargetWrapper[],
      observer: Matrix, lens: number[], cornerX: number, cornerY: number) {
    const slot = this.slot(), { engine } = this
    const groups = this.bindings(slot, history, base, wave)
    for (let i = 0; i < stages.length; i++) {
      const offset = i * this.pitch / 4
      slot.data.set(observer.m, offset)
      slot.data.set(lens, offset + 16)
      slot.data[offset + 20] = cornerX
      slot.data[offset + 21] = cornerY
      slot.data[offset + 22] = stages[i]
    }
    engine._device.queue.writeBuffer(slot.uniforms, 0, slot.data.buffer)
    // History must be stored before it becomes a compute input. Each
    // dispatch has its own WebGPU usage scope, so the next can read the
    // preceding dispatch's storage writes without a render pass boundary.
    engine._endCurrentRenderPass()
    const pass = engine._renderEncoder.beginComputePass({ label: 'Light • denoise paths' })
    pass.setPipeline(this.program)
    for (let i = 0; i < stages.length; i++) {
      const stride = stages[i]
      pass.setBindGroup(0, groups[i])
      pass.dispatchWorkgroups(Math.ceil(history.width / (16 * stride)), Math.ceil(history.height / (8 * stride)), stride * stride)
    }
    pass.end()
    return wave[1]
  }

  dispose() {
    for (const slot of this.slots) slot.uniforms.destroy()
    this.slots.length = 0
  }
}
