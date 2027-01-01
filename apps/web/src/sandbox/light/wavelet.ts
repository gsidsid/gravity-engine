import { pathCamera } from './pathBindings.ts'
import { readTiles } from '../../gpu/activeTiles.ts'
import { compute } from '../../gpu/commands.ts'
import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine'
import type { RenderTargetWrapper } from '@babylonjs/core/Engines/renderTargetWrapper'
import type { InternalTexture } from '@babylonjs/core/Materials/Textures/internalTexture'
import type { Matrix } from '@babylonjs/core/Maths/math.vector'
import { DispatchSlots, lightView, type DispatchSlot } from './dispatch'

/**
 * Same four à trous filters as smoothShader. Adjacent threads process pixels
 * separated by the current tap stride. Splitting into stride × stride phases
 * makes the entire neighbourhood of 16 × 8 outputs fit in 18 × 10 samples at
 * every level, even with taps eight pixels apart. A workgroup reads and decodes
 * each guide once, then shares it along with both radiances and the material.
 * Intermediate textures retain the fragment path's RGBA16F precision.
 */
const denseCamera = /* wgsl */ `
struct Camera {
  observer: mat4x4f,
  lens: vec4f,
  tile: vec4f, // x,y path corner
}
@group(0) @binding(0) var<uniform> camera: Camera;
`

export function waveletShader(tiled: boolean) {
  const origin = tiled ? 'tileAt(group, groups, level)' : 'group.xy'
  // The final tiled destination aliases the raw radiances. Traversal
  // has cleared sky there. Scratch outside the guide is never read.
  const skipSky = tiled ? 'if (g.z == 0.) { continue; }' : ''
  const sky = tiled ? '' : 'textureStore(bounceOut, p, b); textureStore(mirrorOut, p, m);'
  return (tiled ? pathCamera + readTiles : denseCamera) + /* wgsl */ `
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
           @builtin(num_workgroups) groups: vec3u,
           @builtin(local_invocation_id) local: vec3u,
           @builtin(local_invocation_index) lane: u32) {
  // z enumerates the 1, 4, 16 or 64 phases. Read the power-of-two
  // spacing directly from the dispatch, sharing one camera across levels.
  let level = firstLeadingBit(groups.z) >> 1u;
  let jump = 1u << level;
  let phase = vec2u(group.z & (jump - 1u), group.z >> level);
  let origin = ${origin} * vec2u(16,8) * jump + phase;
  let dims = textureDimensions(guideMap);
  let full = textureDimensions(surfaceBase);
  let lens = camera.lens;
  for (var i = lane; i < 180u; i += 128u) {
    let delta = vec2i(vec2u(i % 18u, i / 18u)) - vec2i(1);
    let q = vec2i(origin) + delta * i32(jump);
    if (all(q >= vec2i(0)) && all(q < vec2i(dims))) {
      let g = textureLoad(guideMap, q, 0);
      ${skipSky}
      let b = textureLoad(bounceMap, q, 0);
      let m = textureLoad(mirrorMap, q, 0);
      bounce[i] = vec4f(b.rgb, select(b.a, g.w, jump == 1u));
      mirror[i] = m;
      if (g.z != 0.0) {
        let ndc = ((vec2f(q) + .5) / vec2f(dims)) * 2.0 - 1.0;
        let ray = vec3f((ndc + lens.zw) * lens.xy, -1.0);
        let source = min(q * 2 + vec2i(camera.${tiled ? 'pathGrid' : 'tile'}.xy), vec2i(full) - 1);
        let rough = textureLoad(surfaceBase, source, 0).a;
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
  if (g.w == 0.0) { ${sky} return; }
  let count = textureLoad(countMap, p, 0).a;
  let surface = position[c];
  let rough = surface.w;
  let depth = abs(g.w);
  let pixel = depth * lens.y * 4.0 / f32(full.y);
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
      let angle = pow(cosine, 24.0);
      let edge = angle * exp(-off / (pixel * 1.5 + .0025 * depth));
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
      if (glossy == 0.) { continue; }
      var affinity = angle;
      if (strength != 24.) { affinity = pow(cosine, strength); }
      var v = k * affinity * edge * glossy * exp(-diff.y / (2.5 * (.1 + l.y)));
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
}

const stages = [1, 2, 4, 8] as const
const floats = 24
export class Wavelet {
  private readonly program: GPUComputePipeline
  private readonly layout: GPUBindGroupLayout
  private readonly slots: DispatchSlots<GPUBindGroup[]>
  private readonly engine: WebGPUEngine

  constructor(engine: WebGPUEngine) {
    this.engine = engine
    const device = engine._device
    this.slots = new DispatchSlots(engine, 'Light • filter camera', floats, 1)
    const module = device.createShaderModule({ label: 'Light • wavelet', code: waveletShader(false) })
    this.program = device.createComputePipeline({
      label: 'Light • wavelet', layout: 'auto', compute: { module, entryPoint: 'denoise' },
    })
    this.layout = this.program.getBindGroupLayout(0)
  }

  private bindings(slot: DispatchSlot<GPUBindGroup[]>, history: RenderTargetWrapper, base: InternalTexture, wave: RenderTargetWrapper[]) {
    return this.slots.find(slot, history, base, () => {
      const maps = history.textures!
      const pair = (input: InternalTexture[], output: InternalTexture[]) => {
        const images = [input[0], input[1], maps[2], maps[0], base, output[0], output[1]]
        return this.engine._device.createBindGroup({
          label: 'Light • wavelet inputs', layout: this.layout,
          entries: [
            { binding: 0, resource: { buffer: slot.uniforms } },
            ...images.map((image, index) => ({ binding: index + 1, resource: lightView(image) })),
          ],
        })
      }
      const a = wave[0].textures!, b = wave[1].textures!
      const forward = pair(a, b)
      return [pair(maps, a), forward, pair(b, a), forward]
    })
  }

  run(history: RenderTargetWrapper, base: InternalTexture, wave: RenderTargetWrapper[],
      observer: Matrix, lens: number[], cornerX: number, cornerY: number) {
    const slot = this.slots.next(), { engine } = this
    const groups = this.bindings(slot, history, base, wave)
    slot.data.set(observer.m)
    slot.data.set(lens, 16)
    slot.data[20] = cornerX
    slot.data[21] = cornerY
    engine._device.queue.writeBuffer(slot.uniforms, 0, slot.data.buffer)
    // History must be stored before it becomes a compute input. Each
    // dispatch has its own WebGPU usage scope, so the next can read the
    // preceding dispatch's storage writes without a render pass boundary.
    compute(engine, { label: 'Light • denoise paths' }, pass => {
      pass.setPipeline(this.program)
      for (let i = 0; i < stages.length; i++) {
        const stride = stages[i]
        pass.setBindGroup(0, groups[i])
        pass.dispatchWorkgroups(Math.ceil(history.width / (16 * stride)), Math.ceil(history.height / (8 * stride)), stride * stride)
      }
    })
    return wave[1]
  }

  dispose() {
    this.slots.dispose()
  }
}
