// Recorder only. Re-run the camera's choice of receiver on demand. The
// native motion image stores compressed metres for history, and cannot
// answer whether that receiver was the ship or a cloud in front of land.
// Feed the recorder true signed metres, including the pre-cloud tap on
// --cover runs. No extra work or attachments during cadence measurements.
import { flightSurface } from '../src/raysynapse/surface.wgsl.ts'
import { lightView } from '../src/sandbox/light/dispatch.ts'

function computeSource() {
  // Keep the original classification and skyDepth(), strip colour work.
  const end = flightSurface.indexOf('  var clip: vec4f;')
  if (end < 0) throw Error('Missing planetary depth boundary')
  const receiver = flightSurface.slice(0, end)
    .replace('@fragment fn surface(@builtin(position) xy: vec4f) -> CameraSample', 'fn receiver(xy: vec4f) -> vec3f')
    .replace('return CameraSample(vec4f(0.,0.,0.,1.), vec4f(0.), 1.);', 'return vec3f(0.);')
    .replace('var distant = z >= 1.;', `var distant = z >= 1.;
  let tag = select(select(1., -1., ship) * min(depth, 65000.), 0., distant);`)
  return receiver + `
  return vec3f(f32(code & 7), tag, select(tag, 0., cloud));
}
@group(1) @binding(0) var shownImage: texture_storage_2d<rgba16float, write>;
@group(1) @binding(1) var surfaceImage: texture_storage_2d<rgba16float, write>;
@compute @workgroup_size(16,8)
fn inspect(@builtin(global_invocation_id) id: vec3u) {
  let size = vec2u(camera.display);
  if (any(id.xy >= size)) { return; }
  let hit = receiver(vec4f(vec2f(id.xy) + .5, 0., 1.));
  let p = vec2u(id.x, size.y - 1u - id.y);
  textureStore(shownImage, p, vec4f(hit.x, 0., 0., hit.z));
  textureStore(surfaceImage, p, vec4f(hit.x, 0., 0., hit.y));
}`
}

export function inspectDepth(surfaces) {
  const { engine } = surfaces, device = engine._device
  const label = 'Flight • inspect RaySynapse receivers'
  let compute, targets, last, source, pair
  function record() {
    if (pair) return pair
    if (!compute) {
      const output = device.createBindGroupLayout({ label, entries: [0,1].map(binding => ({
        binding, visibility: GPUShaderStage.COMPUTE, storageTexture: { format: 'rgba16float' },
      })) })
      compute = device.createComputePipeline({
        label, layout: device.createPipelineLayout({bindGroupLayouts:[surfaces.layout, output]}),
        compute: { module: device.createShaderModule({label, code:computeSource()}), entryPoint:'inspect' },
      })
    }
    const { signed, audit, w, h } = last
    targets ??= device.createBindGroup({ label, layout: compute.getBindGroupLayout(1),
      entries: [signed, audit].map((target, binding) => ({ binding, resource: lightView(target.texture) })) })
    engine._endCurrentRenderPass()
    const pass = engine._renderEncoder.beginComputePass({label})
    pass.setPipeline(compute)
    pass.setBindGroup(0, surfaces.bindings(source))
    pass.setBindGroup(1, targets)
    pass.dispatchWorkgroups(Math.ceil(w/16), Math.ceil(h/8))
    pass.end()
    // Only one buffer is needed. Like the native camera, the capture
    // tool encodes its read in this frame before the next write.
    return pair = [signed,signed]
  }
  return (t, fields) => {
    if (last !== t) {
      last = t
      targets = undefined
      Object.defineProperty(t,'image',{get: record})
    }
    source = fields
    pair = undefined
  }
}
