import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine.js'
import type { InternalTexture } from '@babylonjs/core/Materials/Textures/internalTexture.js'
import { compute } from '../../gpu/commands.ts'
import { DispatchSlots, lightView } from './dispatch.ts'
import { pathCamera, pathMath, pathFloats, writePathCamera, type PathCamera } from './pathBindings.ts'

/** Direct lighting uses one guide for translucent intersections, contact
 * and roof shade. The material shader evaluates the sky and the specular
 * lobe at the actual pixel normal. No radiance history or ray traversal. */
const visibility = pathCamera + pathMath + /* wgsl */ `
@group(0) @binding(1) var sceneDepth: texture_depth_2d;
@group(0) @binding(2) var emission: texture_2d<f32>;
@group(0) @binding(3) var surfaceNormal: texture_2d<f32>;
@group(0) @binding(4) var surfaceMeta: texture_2d<f32>;
@group(0) @binding(5) var sunMap: texture_2d<f32>;
@group(0) @binding(6) var roof: texture_2d<f32>;
@group(0) @binding(7) var guide: texture_storage_2d<rgba16float,write>;

fn metres(z: f32) -> f32 {
  return camera.clip.x / (max(0., 1. - z) + z * camera.clip.x / camera.clip.y);
}

// Heights are measured in the plane perpendicular to the sun. Evaluate
// each tap at the receiver's own height before filtering visibility.
fn sunlight(site: vec3f, normal: vec3f) -> f32 {
  if (camera.sunMapped == 0.) { return 1.; }
  let n = select(normal, vec3f(0.,sign(normal.y),0.), abs(normal.y) > .92);
  let facing = max(.1, dot(n, camera.sunToward));
  let size = vec2f(textureDimensions(sunMap));
  let step = camera.sunBox.zw / size;
  let plane = vec2f(dot(site, camera.sunAcross), dot(site, camera.sunUp));
  let q = (plane - camera.sunBox.xy) / step - .5;
  if (any(q < vec2f(0.)) || any(q >= size - 1.)) { return 1.; }
  let pitch = camera.sunUp.y / max(.001, camera.sunToward.y);
  let height = dot(site, camera.sunToward) + pitch * plane.y;
  let slope = clamp(vec2f(0., pitch) - vec2f(dot(n, camera.sunAcross), dot(n, camera.sunUp)) / facing,
                    vec2f(-12.), vec2f(12.)) * step;
  let bias = .12 + .38 * (abs(slope.x) + abs(slope.y));
  let f = fract(q);
  var sun = 0.f;
  for (var j = 0; j < 4; j++) {
    let offset = vec2i(j & 1, j >> 1);
    let delta = textureLoad(sunMap, vec2i(q) + offset, 0).r - height - dot(slope, vec2f(offset) - f);
    let w = select(1. - f, f, offset == vec2i(1));
    sun += w.x * w.y * (1. - smoothstep(bias, bias + .32, delta));
  }
  return mix(1., sun, camera.portShare);
}

fn shelter(site: vec3f) -> f32 {
  let size = vec2f(textureDimensions(roof));
  let uv = (site.xz - camera.plan.xy) / camera.plan.zw;
  if (size.x < 2. || any(uv < vec2f(0.)) || any(uv >= vec2f(1.))) { return 1.; }
  let cover = textureLoad(roof, vec2u(uv * size), 0).r - site.y;
  return 1. - .63 * camera.portShare * smoothstep(.6, 4., cover);
}

// Small nearby occluders darken their surroundings. Use a fixed footprint
// in the current lens and reject unrelated foreground silhouettes. No
// stochastic phase, disocclusion debt or per-object visibility queries.
fn contact(q: vec2i, depth: f32, pixel: f32) -> f32 {
  if (pixel >= .65) { return 1.; }
  let scale = clamp(.32 / max(pixel, .001), 2., 8.);
  let radius = scale * pixel;
  var shade = 0.f;
  for (var axis = 0; axis < 2; axis++) {
    let v = vec2i(select(vec2f(1., .375), vec2f(-.375, 1.), axis == 1) * scale);
    let limit = vec2i(camera.full) - 1;
    let a = metres(textureLoad(sceneDepth, clamp(q + v, vec2i(0), limit), 0));
    let b = metres(textureLoad(sceneDepth, clamp(q - v, vec2i(0), limit), 0));
    // The two offsets cancel on a plane. Only concave edges darken.
    let gap = vec2f(depth - a, depth - b) / max(radius, .003);
    let weight = 1. - smoothstep(vec2f(2.), vec2f(5.), abs(gap));
    shade += smoothstep(.08, 1.4, dot(gap, weight));
  }
  return 1. - .16 * shade * (1. - smoothstep(.24, .65, pixel));
}

@compute @workgroup_size(16,8)
fn visibility(@builtin(global_invocation_id) id: vec3u) {
  let p = id.xy;
  if (any(p >= textureDimensions(guide))) { return; }
  let q = min(vec2i(p * 2u + vec2u(camera.pathGrid.xy)), vec2i(camera.full) - 1);
  let z = textureLoad(sceneDepth, q, 0);
  let code = i32(textureLoad(surfaceMeta, q, 0).a * 255. + .5);
  let mark = textureLoad(emission, q, 0).a;
  if (z >= 1. || (code & 7) == 0 || mark > .5) {
    textureStore(guide, p, vec4f(1.,1.,0.,1.));
    return;
  }
  let depth = select(metres(z), -16. * mark, mark < 0.);
  let pixel = depth * abs(camera.lens.y) * 2. / camera.full.y;
  let ship = code / 8 == 1;
  var sun = 1.f;
  var light = 1.f;
  if (camera.portShare > 0. && (camera.sunMapped > 0. || textureDimensions(roof).x > 1u)) {
    let point = worldAt((vec2f(q) + .5) / camera.full, depth);
    var site = (camera.toSite * vec4f(point, 1.)).xyz;
    if (code < 8) { site.y += dot(point.xz, point.xz) * camera.chartBend; }
    let bytes = floor(textureLoad(surfaceNormal, q, 0) * 255. + .5);
    let n = octDecode((bytes.xy * 256. + bytes.zw) / 65535. * 2. - 1.);
    let local = (camera.toSite * vec4f(n, 0.)).xyz;
    sun = sunlight(site, local);
    light = shelter(site + local * .55);
  }
  let signedDepth = select(1., -1., ship) * min(65000., depth);
  textureStore(guide, p, vec4f(contact(q, depth, pixel), light, signedDepth, sun));
}
`

type Image = InternalTexture
type Inputs = { depth: Image; emission: Image; normal: Image; meta: Image; sun: Image; roof: Image }
type Binding = { sun?: Image; roof?: Image; group?: GPUBindGroup }

export class Visibility {
  readonly prepared: Promise<void>
  private readonly engine: WebGPUEngine
  private readonly slots: DispatchSlots<Binding>
  private program?: GPUComputePipeline
  private layout?: GPUBindGroupLayout
  private failure?: Error

  constructor(engine: WebGPUEngine) {
    this.engine = engine
    const label = 'Light • contact and sunlight'
    this.slots = new DispatchSlots(engine, label, pathFloats, 1)
    const device = engine._device
    const module = device.createShaderModule({ label, code: visibility })
    this.prepared = device.createComputePipelineAsync({
      label, layout: 'auto', compute: { module, entryPoint: 'visibility' },
    }).then(program => {
      this.program = program
      this.layout = program.getBindGroupLayout(0)
    })
    void this.prepared.catch(error => { this.failure = new Error(label + ': ' + String(error)) })
  }

  ready() {
    if (this.failure) throw this.failure
    return !!this.program
  }

  run(camera: PathCamera, inputs: Inputs, guide: Image) {
    if (!this.ready()) throw Error('Visibility pipeline is not ready')
    const slot = this.slots.next()
    writePathCamera(slot.data, camera)
    const device = this.engine._device
    device.queue.writeBuffer(slot.uniforms, 0, slot.data.buffer)
    const { depth, emission, normal, meta, sun, roof } = inputs
    const cache = this.slots.find(slot, guide, meta, () => ({}))
    if (!cache.group || cache.sun !== sun || cache.roof !== roof) {
      cache.group = device.createBindGroup({
        label: 'Light • visible surfaces', layout: this.layout!,
        entries: [
          { binding: 0, resource: { buffer: slot.uniforms } },
          ...[depth, emission, normal, meta, sun, roof, guide].map((map, i) => ({ binding: i + 1, resource: lightView(map) })),
        ],
      })
      cache.sun = sun
      cache.roof = roof
    }
    compute(this.engine, { label: 'Light • visibility' }, pass => {
      pass.setPipeline(this.program!)
      pass.setBindGroup(0, cache.group!)
      pass.dispatchWorkgroups(Math.ceil(guide.width / 16), Math.ceil(guide.height / 8))
    })
  }

  dispose() {
    this.slots.dispose()
  }
}
