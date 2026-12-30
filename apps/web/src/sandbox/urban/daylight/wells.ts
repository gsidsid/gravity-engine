import type { FieldKernel } from '../../../gpu/fields.ts'

export const width = 768
export const steps = [3, 16, 72] as const
export const tileSize = 8

// Each record is an oriented, unbent footprint in page texels, followed
// by its yaw and the two exact decimetre codes. Ties keep the first
// underside in survey order, including open streets beneath suspended slabs.
export const lightWellKernel: FieldKernel = {
  label: 'City • Light wells',
  stages: ['project'],
  inputs: 3,
  pages: steps.length,
  code: /* wgsl */ `
struct Volume {
  center: vec2f,
  radius: vec2f,
  axis: vec2f,
  bottom: f32,
  top: f32,
}
@group(0) @binding(0) var image: texture_storage_2d<rgba8unorm, write>;
@group(0) @binding(1) var<storage, read> volumes: array<Volume>;
@group(0) @binding(2) var<storage, read> tiles: array<u32>;
@group(0) @binding(3) var<storage, read> offset: u32;

@compute @workgroup_size(${tileSize}, ${tileSize})
fn project(@builtin(global_invocation_id) id: vec3u, @builtin(workgroup_id) group: vec3u) {
  let bin = group.y * ${width / tileSize}u + group.x;
  let end = tiles[bin + 1u];
  var top = 0.;
  var bottom = 0.;
  for (var i = tiles[bin]; i < end; i++) {
    let shape = volumes[tiles[i]];
    if (shape.top <= top) { continue; }
    let d = vec2f(id.xy) - shape.center;
    let local = d * shape.axis.x + vec2f(-d.y, d.x) * shape.axis.y;
    if (all(abs(local) <= shape.radius)) {
      top = shape.top;
      bottom = shape.bottom;
    }
  }
  let roof = u32(top);
  let base = u32(bottom);
  textureStore(image, vec2u(id.x, id.y + offset),
    vec4f(vec4u(roof >> 8u, roof & 255u, base >> 8u, base & 255u)) / 255.);
}
`,
}
