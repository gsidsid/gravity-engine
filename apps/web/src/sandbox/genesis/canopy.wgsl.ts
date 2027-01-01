import { standDetail } from '../../raysynapse/foliage.wgsl.ts'
import { forms } from '../view/forms.ts'
import { compactDraws } from '../visibility/compact.wgsl.ts'
import { closedCrown, crownFar, firstReed, pageSize } from './order.ts'

// Only the current lens moves. Roots are the resident RGBA pairs sampled
// by the crown vertex shader. A page contains up to 256 consecutive IDs.
// Both layers retain source order within every stand, even at depth ties.
export const canopySelection = /* wgsl */ `
struct View {
  eye: vec3f, pixels: f32,
  edges: array<vec4f,4>,
  count: u32, indices: u32, travel: f32, swing: f32,
  pages: array<vec2u>,
}
struct Block { bits: vec2u, start: vec2u }
@group(0) @binding(0) var<storage, read> view: View;
@group(0) @binding(1) var records: texture_2d<f32>;
@group(0) @binding(2) var<storage, read> ranges: array<u32>;
@group(0) @binding(3) var<storage, read_write> blocks: array<Block>;
@group(0) @binding(4) var<storage, read_write> args: array<u32>;
@group(0) @binding(5) var<storage, read_write> picks: array<f32>;

${standDetail}
fn visible(i: u32) -> bool {
  let width = textureDimensions(records).x / 2u;
  let tree = textureLoad(records,vec2u(i % width * 2u,i / width),0);
  let p = tree.xyz + vec3f(0.,.5*tree.w,0.) - view.eye;
  // Clipping to the terrain may move the foot in Y. Shrubs only yield
  // when even the horizontal lower bound exceeds their screen-space limit.
  let code = (ranges[i / 4u] >> ((i & 3u) * 8u)) & 255u;
  if (code > 0u) {
    let shrub = max(47.,f32(code)*view.pixels*${1/(8*forms.shrub.forms[1].until)});
    let reed = 64.*(f32(code)-${firstReed - 1}.);
    let limit = select(select(shrub,reed,code >= ${firstReed}u),
      standEnd(tree.w*view.pixels,view.edges[0].w),code == ${closedCrown}u);
    let radius = limit + view.travel + 1.;
    if (dot(p.xz,p.xz) > radius*radius) { return false; }
    if (code >= ${firstReed}u) {
      // This list can outlive the current pose. Bound the largest
      // possible projected height across that travel and zoom first.
      let end = tree.w*view.pixels/reedLimit + view.travel + 1.;
      if (dot(p.xz,p.xz) > end*end) {
        let seed = textureLoad(records,vec2u(i % width * 2u + 1u,i / width),0).z;
        if (!reedGroup(seed)) { return false; }
      }
    }
  }
  let d = length(p);
  if (d > ${crownFar}. + view.travel) { return false; }
  // Keep the swaying crown, heightfield correction and all motion allowed
  // while this list is reusable. Missing edge planes are all zeros.
  let pad = view.swing*d + view.travel + 2.5*tree.w + 48.;
  for (var j = 0u; j < 4u; j++) {
    if (dot(p,view.edges[j].xyz) < -pad) { return false; }
  }
  return true;
}

var<workgroup> mask: array<atomic<u32>,${pageSize / 16}>;
@compute @workgroup_size(${pageSize})
fn classify(@builtin(workgroup_id) group: vec3u, @builtin(local_invocation_index) lane: u32) {
  let page = view.pages[group.x];
  let i = page.x + lane;
  if (i < page.y && visible(i)) {
    // One immutable bit per plant follows the range bytes. A zero
    // offset keeps a mixed material on the first command.
    let kinds = u32(view.edges[1].w);
    let low = kinds != 0u && (ranges[kinds+i/32u] & (1u << (i & 31u))) != 0u;
    let slot = 2u*(lane/32u) + u32(low);
    atomicOr(&mask[slot],1u << (lane & 31u));
  }
  workgroupBarrier();
  if (lane < ${pageSize / 32}u) {
    blocks[group.x*${pageSize / 32}u+lane].bits =
      vec2u(atomicLoad(&mask[2u*lane]),atomicLoad(&mask[2u*lane+1u]));
  }
}

${compactDraws(true)}

@compute @workgroup_size(${pageSize})
fn scatter(@builtin(global_invocation_id) id: vec3u) {
  let block = blocks[id.x/32u];
  let bit = 1u << (id.x & 31u);
  if (((block.bits.x | block.bits.y) & bit) == 0u) { return; }
  let low = (block.bits.y & bit) != 0u;
  let start = select(block.start.x, block.start.y + u32(view.edges[2].w), low);
  let bits = select(block.bits.x, block.bits.y, low);
  let at = start + countOneBits(bits & (bit-1u));
  picks[at] = f32(view.pages[id.x/${pageSize}u].x + id.x%${pageSize}u);
}
`
