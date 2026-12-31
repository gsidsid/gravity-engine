/** Worker records may use constant planes or three bands. The chart's six
 * coarse bands are resident. The separate position stream and heightfield
 * remain the CPU's exact contact and planting surfaces. */
export const contactShader = /* wgsl */ `
struct Axis {
  cell: f32, weight: f32, uv: f32, span: f32, amount: f32,
}
struct Grid {
  size: f32, width: f32, biomes: f32, soils: f32, axes: array<Axis>,
}
@group(0) @binding(0) var<storage, read> chart: array<vec4f>;
@group(0) @binding(1) var<storage, read> survey: array<u32>;
@group(0) @binding(2) var<storage, read> grid: Grid;
@group(0) @binding(3) var<storage, read> height: array<f32>;
@group(0) @binding(4) var<storage, read_write> attributes: array<vec4f>;
@group(0) @binding(5) var<storage, read> splits: array<vec4f>;

fn four(i: u32) -> vec4f {
  return bitcast<vec4f>(vec4u(survey[i],survey[i+1],survey[i+2],survey[i+3]));
}

// Packed contacts use a table of word offsets. Constant planes keep
// their one word in the header. Varying planes are contiguous in k.
fn lane(slot: u32, k: u32) -> u32 {
  let start = survey[slot];
  return survey[select(start + k,start,start < 32u)];
}

@compute @workgroup_size(64)
fn surface(@builtin(global_invocation_id) thread: vec3u) {
  let k = thread.x;
  let n = u32(grid.size);
  let count = n * n;
  if (k >= count) { return; }
  let i = k % n;
  let j = k / n;
  let x = grid.axes[i];
  let z = grid.axes[n + j];
  let a = (height[select(k-1,k,i == 0)] - height[select(k+1,k,i+1 == n)]) / x.span;
  let b = (height[select(k-n,k,j == 0)] - height[select(k+n,k,j+1 == n)]) / z.span;
  let dst = 8 * k;
  attributes[dst] = vec4f(normalize(vec3f(a,1.,b)),0.);
  attributes[dst+1] = vec4f(x.uv,z.uv,0.,0.);

  // Same NE-SW diagonal as the survey, including the woodland channel
  // which always comes from the chart even in the centre of the patch.
  let width = u32(grid.width);
  let cell = u32(x.cell) + u32(z.cell) * width;
  let u = x.weight;
  let v = z.weight;
  let first = u + v <= 1.;
  let corners = select(vec3u(cell+width+1,cell+width,cell+1),vec3u(cell,cell+1,cell+width),first);
  let weights = select(vec3f(u+v-1.,1.-u,1.-v),vec3f(1.-u-v,u,v),first);
  let amount = min(x.amount,z.amount);
  let area = arrayLength(&chart) / 6;
  for (var band = 0u; band < 6; band++) {
    let direct = select(grid.soils,grid.biomes,band < 3) > 0.;
    var coarse = vec4f(0.);
    if (band == 0 || !direct || amount < 1.) {
      let r = corners + vec3u(area * band);
      coarse = chart[r.x]*weights.x + chart[r.y]*weights.y + chart[r.z]*weights.z;
    }
    var value = coarse;
    if (grid.biomes == 2.) {
      if (band == 0) {
        value = vec4f(bitcast<vec3f>(vec3u(lane(1,k),lane(2,k),lane(3,k))),coarse.w);
      } else if (band < 3) {
        let base = 4u * band;
        value = bitcast<vec4f>(vec4u(lane(base,k),lane(base+1,k),lane(base+2,k),lane(base+3,k)));
      } else {
        value = unpack4x8unorm(lane(9u+band,k));
      }
    } else if (band == 0) {
      value = vec4f(four(4*k).yzw,coarse.w);
    } else if (band < 3 && direct) {
      value = four(4*count + 8*k + 4*(band-1));
    } else if (direct) {
      value = unpack4x8unorm(survey[12*count + 3*k + band-3]);
    }
    if (amount < 1.) { value = mix(coarse,value,amount); }
    attributes[dst + 2 + band] = value;
  }
}

// Each dispatch contains one independent set of new edge intersections.
// A later excavation may reference the results of the preceding dispatch.
@compute @workgroup_size(64)
fn interpolate(@builtin(global_invocation_id) thread: vec3u) {
  if (thread.x >= arrayLength(&splits)) { return; }
  let edge = splits[thread.x];
  let at = 8u * vec3u(edge.xyz);
  for (var j = 0u; j < 8; j++) {
    attributes[at.x+j] = mix(attributes[at.y+j],attributes[at.z+j],edge.w);
  }
}
`
