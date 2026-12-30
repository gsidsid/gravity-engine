import type { FieldKernel } from '../../../gpu/fields.ts'
import { reach } from '../../citykit/nightfall/windows.ts'

export const width = 768
export const steps = [3, 16, 72] as const
export const tileSize = 8
export const stampSize = 1 + 4 + 16
const strip = tileSize + 2 * reach

// Each record is an oriented, unbent footprint in page texels, followed
// by its yaw and the two exact decimetre codes. Ties keep the first
// underside in survey order, including open streets beneath suspended slabs.
export const lightWellKernel: FieldKernel = {
  label: 'City • Light wells',
  stages: ['project', 'sightlines'],
  inputs: 3,
  scratch: true,
  pages: steps.length + 1,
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
@group(0) @binding(3) var<storage, read> stamps: array<u32>;
@group(0) @binding(4) var<storage, read_write> walls: array<u32>;
const width = ${width}u;
const night = ${width * steps.length}u;
const solid = 0x80000000u;

@compute @workgroup_size(${tileSize}, ${tileSize})
fn project(@builtin(global_invocation_id) id: vec3u, @builtin(workgroup_id) group: vec3u) {
  let bin = group.y * ${width / tileSize}u + group.x;
  let end = tiles[bin + 1u];
  var top = 0.;
  var bottom = 0.;
  var selected = 0u;
  var point = vec2f(0.);
  for (var i = tiles[bin]; i < end; i++) {
    let shape = volumes[tiles[i]];
    if (shape.top <= top) { continue; }
    let d = vec2f(id.xy) - shape.center;
    let local = d * shape.axis.x + vec2f(-d.y, d.x) * shape.axis.y;
    if (all(abs(local) <= shape.radius)) {
      top = shape.top;
      bottom = shape.bottom;
      selected = tiles[i];
      point = local;
    }
  }
  let roof = u32(top);
  let base = u32(bottom);
  textureStore(image, vec2u(id.x, id.y + stamps[0]),
    vec4f(vec4u(roof >> 8u, roof & 255u, base >> 8u, base & 255u)) / 255.);
  if (stamps[0] != 0u) { return; }
  if (stamps[1] == 0u) {
    textureStore(image, id.xy + vec2u(0, night), vec4f(0.));
    return;
  }
  // Four square bands along each face, registered to the whole lease.
  var record = 0u;
  if (roof != 0u) {
    let k = 2u + ${stampSize}u * selected;
    record = stamps[k];
    if (record > solid) {
      let shift = bitcast<vec2f>(vec2u(stamps[k+1u],stamps[k+2u]));
      let scale = bitcast<vec2f>(vec2u(stamps[k+3u],stamps[k+4u]));
      let cell = vec2u(clamp(shift + point * scale,vec2f(0.),vec2f(3.)));
      record |= stamps[k + 5u + cell.x + 4u * cell.y];
    }
  }
  walls[id.y * width + id.x] = record;
}

fn opening(p: vec2i, lane: u32) -> bool {
  if (any(p < vec2i(0)) || any(p >= vec2i(i32(width)))) { return false; }
  return ((walls[u32(p.y) * width + u32(p.x)] >> (6u * lane)) & 63u) != 0u;
}

// Fetch each row and column plus its reach once per tile. No work in
// daylight, on the distant pages or where no building has lit windows.
const strip = ${strip}u;
const count = ${strip * tileSize}u;
const limit = ${reach}u;
var<workgroup> lines: array<u32, ${2 * strip * tileSize}>;
@compute @workgroup_size(${tileSize}, ${tileSize})
fn sightlines(@builtin(global_invocation_id) id: vec3u, @builtin(local_invocation_id) cell: vec3u,
              @builtin(local_invocation_index) index: u32) {
  if (stamps[1] == 0u) { return; }
  let start = id.xy - cell.xy;
  for (var j = index; j < count; j += ${tileSize * tileSize}u) {
    let along = j % strip - limit;
    let row = j / strip;
    let x = start.x + along;
    let y = start.y + along;
    if (x < width) { lines[j] = walls[(start.y + row)*width + x]; }
    if (y < width) { lines[j+count] = walls[y*width + start.x + row]; }
  }
  workgroupBarrier();
  let first = cell.y*strip + cell.x + limit;
  let next = count + cell.x*strip + cell.y + limit;
  let mark = lines[first];
  var result = vec4u(0);
  if (mark >= solid) {
    result = (vec4u(mark) >> vec4u(24,16,8,0)) & vec4u(255);
  } else {
    for (var i = 0u; i < 4u; i++) {
      let sign = select(1,-1,(i & 1u) != 0u);
      let axis = select(vec2i(1,0),vec2i(0,1),i >= 2u);
      let origin = select(first,next,i >= 2u);
      for (var d = 1u; d <= limit; d++) {
        let hit = lines[origin + u32(sign)*d];
        if (hit < solid) { continue; }
        if (((hit >> (6u * i)) & 63u) != 0u) {
          let p = vec2i(id.xy) + axis * sign * i32(d);
          let crossAxis = axis.yx;
          var size = u32(opening(p - 2*crossAxis,i)) + u32(opening(p + 2*crossAxis,i));
          if (size == 2u && opening(p - 5*crossAxis,i) && opening(p + 5*crossAxis,i)) { size++; }
          result[i] = d + 32u * size;
        }
        break;
      }
    }
  }
  textureStore(image, id.xy + vec2u(0, night), vec4f(result) / 255.);
}
`,
}
