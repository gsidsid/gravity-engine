// Each workgroup published a mask in source order. Count the bits before
// each block and write indexed indirect commands. Stable order keeps
// coincident instance depth ties independent of GPU workgroup scheduling.
// The vegetation survey has two disjoint masks per block. Scan those in
// parallel in the same workgroup, without doubling the number of passes.
export function compactDraws(paired = false) {
  const type = paired ? 'vec2u' : 'u32'
  return /* wgsl */ `
var<workgroup> totals: array<${type}, 128>;
@compute @workgroup_size(128)
fn scan(@builtin(local_invocation_index) lane: u32) {
  let count = (view.count + 31u) >> 5u;
  let width = (count + 127u) >> 7u;
  let begin = lane * width;
  let end = min(begin + width, count);
  var sum = ${type}(0u);
  for (var i = begin; i < end; i++) { sum += countOneBits(blocks[i].bits); }
  totals[lane] = sum;
  workgroupBarrier();
  var first = ${type}(0u);
  for (var i = 0u; i < lane; i++) { first += totals[i]; }
  for (var i = begin; i < end; i++) {
    blocks[i].start = first;
    first += countOneBits(blocks[i].bits);
  }
  if (lane == 127u) {
    args[0] = view.indices;
    args[1] = ${paired ? 'first.x' : 'first'};
    args[2] = 0u;
    args[3] = 0u;
    args[4] = 0u;${paired ? `
    args[5] = view.indices;
    args[6] = first.y;
    args[7] = 0u;
    args[8] = 0u;
    args[9] = 0u;` : ''}
  }
}
`
}

export const compact = compactDraws()
