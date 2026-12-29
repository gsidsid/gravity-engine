import { compute } from '../../gpu/commands.ts'
import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine'
import type { RenderTargetWrapper } from '@babylonjs/core/Engines/renderTargetWrapper'
import { DispatchSlots, lightView, type DispatchSlot } from './dispatch'
import { glareLevels, type glarePyramid } from './images.ts'

/**
 * The camera goes straight to quarter size. Adjacent outputs share the
 * same bilinear glints and lamp cores: 34 × 18 reads for 16 × 8 outputs.
 * Later 2:1 stages reuse the same scratch for two overlapping lattices
 * (18 × 10 + 17 × 9). Odd ratios keep their continuous UVs.
 */
const shader = /* wgsl */ `
@group(0) @binding(0) var<uniform> mode: vec4f; // filter, first, 0, exact | meter, scaleX, open, scaleY
@group(0) @binding(1) var image: texture_2d<f32>;
@group(0) @binding(2) var other: texture_2d<f32>; // lamp cores or lower pyramid level
@group(0) @binding(3) var linearClamp: sampler;
@group(0) @binding(4) var outputMap: texture_storage_2d<rgba16float,write>;
var<workgroup> points: array<vec3f,612>;

fn lum(v: vec3f) -> f32 {
  return dot(v, vec3f(.2126, .7152, .0722));
}
fn sampleLight(uv: vec2f) -> vec3f {
  return textureSampleLevel(image, linearClamp, uv, 0.).rgb;
}
fn glare(uv: vec2f) -> vec3f {
  var c = pow(max(sampleLight(uv), vec3f(0.)), vec3f(2.2));
  c /= 1. + .12 * lum(c);
  if (mode.y > 1.5) {
    let lamps = textureSampleLevel(other, linearClamp, uv, 0.).rgb;
    if (all((bitcast<vec3u>(lamps) & vec3u(0x7f800000u)) != vec3u(0x7f800000u))) {
      let k = .12 * lum(lamps);
      c += lamps * k / (1. + k);
    }
  }
  return c;
}
fn band(i: u32) -> vec3f {
  return points[i] + points[i+3u] + 3. * (points[i+1u] + points[i+2u]);
}
fn tent(uv: vec2f) -> vec3f {
  return textureSampleLevel(other, linearClamp, uv, 0.).rgb;
}
fn reduceDirect(uv: vec2f) -> vec3f {
  let d = vec2f(1.) / vec2f(textureDimensions(image));
  let center = sampleLight(uv);
  let inner = sampleLight(uv - d) + sampleLight(uv + vec2f(d.x,-d.y))
            + sampleLight(uv + vec2f(-d.x,d.y)) + sampleLight(uv + d);
  let dx = vec2f(2.*d.x,0.);
  let dy = vec2f(0.,2.*d.y);
  let axes = sampleLight(uv-dx) + sampleLight(uv+dx) + sampleLight(uv-dy) + sampleLight(uv+dy);
  let outer = sampleLight(uv - 2.*d) + sampleLight(uv + vec2f(d.x,-d.y)*2.)
            + sampleLight(uv + vec2f(-d.x,d.y)*2.) + sampleLight(uv + 2.*d);
  return center*.125 + inner*.125 + axes*.0625 + outer*.03125;
}
fn growDirect(uv: vec2f) -> vec3f {
  let d = vec2f(.5) / vec2f(textureDimensions(other));
  return tent(uv - d) + tent(uv + vec2f(d.x,-d.y)) + tent(uv + vec2f(-d.x,d.y)) + tent(uv + d);
}
fn readMeter() -> f32 {
  var sum = 0.0f;
  if (mode.z > .001) {
    for (var y = 0; y < 4; y++) {
      for (var x = 0; x < 4; x++) {
        let uv = (vec2f(vec2i(x,y)) + .5) * .25 * mode.yw;
        let c = textureSampleLevel(image, linearClamp, uv, 0.).rgb;
        sum += log(max(.004, lum(c) + .004));
      }
    }
  }
  let gain = mix(1., clamp(pow(.14 / exp(sum*.0625), .65), 1., 2.9), mode.z);
  return select(gain, 1., (bitcast<u32>(gain) & 0x7f800000u) == 0x7f800000u);
}

@compute @workgroup_size(16,8)
fn bloom(@builtin(global_invocation_id) id: vec3u,
         @builtin(local_invocation_id) local: vec3u,
         @builtin(local_invocation_index) lane: u32) {
  let p = id.xy;
  if (mode.x > 1.5) {
    if (all(p == vec2u(0))) { textureStore(outputMap, p, vec4f(readMeter(), 0., 0., 1.)); }
    return;
  }
  let size = textureDimensions(outputMap);
  let uv = (vec2f(p) + .5) / vec2f(size);
  let grow = mode.x > .5;
  var color: vec3f;
  if (mode.y > .5) {
    // Stay on half-texel pairs, even at odd display sizes. With a 1:3:3:1
    // kernel in both axes, every interior source pixel has equal weight.
    let base = vec2f(p - local.xy) * 4. - 1.;
    let pitch = 1. / vec2f(textureDimensions(image));
    for (var i = lane; i < 612u; i += 128u) {
      let q = base + 2. * vec2f(vec2u(i % 34u, i / 34u));
      points[i] = glare(q * pitch);
    }
    workgroupBarrier();
    if (any(p >= size)) { return; }
    let j = 2u * (local.x + local.y * 34u);
    color = (band(j) + band(j+102u) + 3. * (band(j+34u) + band(j+68u))) / 64.;
  } else if (mode.w > .5) {
    let base = vec2f(p - local.xy);
    for (var i = lane; i < 180u; i += 128u) {
      let q = base + vec2f(vec2u(i % 18u, i / 18u)) - .5;
      if (grow) { points[i] = tent(q / vec2f(size)); }
      else { points[i] = sampleLight(q / vec2f(size)); }
    }
    if (!grow) {
      for (var i = lane; i < 153u; i += 128u) {
        let corner = base + vec2f(vec2u(i % 17u,i / 17u));
        points[i + 180u] = sampleLight(corner / vec2f(size));
      }
    }
    workgroupBarrier();
    if (any(p >= size)) { return; }
    let c = 19u + local.x + local.y * 18u;
    let outer = points[c-19u] + points[c-17u] + points[c+17u] + points[c+19u];
    if (grow) { color = outer; }
    else {
      let k = 180u + local.x + local.y * 17u;
      let inner = points[k] + points[k+1u] + points[k+17u] + points[k+18u];
      let axes = points[c-1u] + points[c+1u] + points[c-18u] + points[c+18u];
      color = points[c]*.125 + inner*.125 + axes*.0625 + outer*.03125;
    }
  } else {
    if (any(p >= size)) { return; }
    if (grow) { color = growDirect(uv); }
    else { color = reduceDirect(uv); }
  }
  if (grow) {
    let source = textureSampleLevel(image, linearClamp, uv, 0.).rgb;
    color = mix(source, color*.25, .62);
  }
  textureStore(outputMap, p, vec4f(color,1.));
}`

type Pass = {
  kind: 'shrink' | 'grow' | 'meter'
  group: GPUBindGroup
  offset: number
  x: number
  y: number
  exact: boolean
}

type Pyramid = ReturnType<typeof glarePyramid> & {
  core: RenderTargetWrapper
}

export class Bloom {
  private readonly engine: WebGPUEngine
  private readonly program: GPUComputePipeline
  private readonly layout: GPUBindGroupLayout
  private readonly sampler: GPUSampler
  private readonly slots: DispatchSlots<Pass[]>

  constructor(engine: WebGPUEngine) {
    this.engine = engine
    const device = engine._device
    this.slots = new DispatchSlots(engine, 'Light • glare parameters', 4, glareLevels * 2)
    const module = device.createShaderModule({ label: 'Light • bloom', code: shader })
    this.program = device.createComputePipeline({
      label: 'Light • bloom', layout: 'auto', compute: { module, entryPoint: 'bloom' },
    })
    this.layout = this.program.getBindGroupLayout(0)
    this.sampler = device.createSampler({ minFilter: 'linear', magFilter: 'linear' })
  }

  private chain(slot: DispatchSlot<Pass[]>, image: RenderTargetWrapper, t: Pyramid, lights: RenderTargetWrapper): Pass[] {
    const bind = (index: number, kind: Pass['kind'], src: RenderTargetWrapper, aux: RenderTargetWrapper, out: RenderTargetWrapper) => {
      const offset = index * this.slots.pitch
      const group = this.engine._device.createBindGroup({
        layout: this.layout, label: 'Light • ' + kind,
        entries: [
          { binding: 0, resource: { buffer: slot.uniforms, size: 16, offset } },
          { binding: 1, resource: lightView(src.texture!) },
          { binding: 2, resource: lightView(aux.texture!) },
          { binding: 3, resource: this.sampler },
          { binding: 4, resource: lightView(out.texture!) },
        ],
      })
      const exact = kind === 'grow'
        ? aux.width * 2 === out.width && aux.height * 2 === out.height
        : out.width * 2 === src.width && out.height * 2 === src.height
      return { kind, group, offset: offset / 4, x: Math.ceil(out.width / 16), y: Math.ceil(out.height / 8), exact }
    }
    // Only the first stage reads the alternating history and the lamps.
    // Keep all display-size bindings even if the inner size changes.
    const tail = this.slots.find(slot, t.glow, t.meter, () => {
      const passes: Pass[] = []
      let source = t.glow[0]
      for (let i = 1; i < t.glow.length; i++) {
        passes.push(bind(passes.length + 2, 'shrink', source, source, t.glow[i]))
        source = t.glow[i]
      }
      const last = source
      for (let i = t.wide.length - 1; i >= 0; i--) {
        passes.push(bind(passes.length + 2, 'grow', t.glow[i], source, t.wide[i]))
        source = t.wide[i]
      }
      passes.push(bind(0, 'meter', last, last, t.meter))
      return passes
    })
    return [bind(1, 'shrink', image, lights, t.glow[0]), ...tail]
  }

  run(image: RenderTargetWrapper, t: Pyramid, lamps: boolean, open: number, extra: { stage: string; times: number }) {
    const slot = this.slots.next()
    // No lamp image is allocated on a view without lamps. The shader's
    // auxiliary binding then points at its ordinary read-only source.
    const lights = lamps ? t.core : image
    const passes = this.slots.find(slot, image, lamps ? lights : t.meter, () => this.chain(slot, image, t, lights))
    // The first two aligned records are exposure and lamp response. Once
    // initialized the remaining records only change on display resize.
    let words = 0
    const { data } = slot
    for (let i = 0; i < passes.length; i++) {
      const { offset, kind, exact } = passes[i]
      const mode = kind === 'shrink' ? 0 : kind === 'grow' ? 1 : 2
      const y = kind === 'meter' ? Math.fround(t.glareScale[0]) : i ? 0 : lamps ? 2 : 1
      const gain = kind === 'meter' ? Math.fround(open) : 0
      const w = kind === 'meter' ? Math.fround(t.glareScale[1]) : Number(exact)
      if (data[offset] === mode && data[offset + 1] === y &&
          data[offset + 2] === gain && data[offset + 3] === w) continue
      data[offset] = mode
      data[offset + 1] = y
      data[offset + 2] = gain
      data[offset + 3] = w
      words = Math.max(words, offset + 4)
    }
    const { engine } = this
    if (words) engine._device.queue.writeBuffer(slot.uniforms, 0, data.buffer, 0, words * 4)
    compute(engine, { label: 'Light • bloom and exposure' }, pass => {
      pass.setPipeline(this.program)
      for (const { group, kind, x, y } of passes) {
        pass.setBindGroup(0, group)
        const draws = extra.stage === kind ? 1 + extra.times : 1
        for (let i = 0; i < draws; i++) pass.dispatchWorkgroups(x, y)
      }
    })
    return t.wide[0]
  }

  dispose() {
    this.slots.dispose()
  }
}
