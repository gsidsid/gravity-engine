// Each workgroup published a mask in source order. Count the bits before
// each block and write a single indexed indirect command. Stable order keeps
// coincident instance depth ties independent of GPU workgroup scheduling.
export const compact = /* wgsl */ `
var<workgroup> totals: array<u32, 128>;
@compute @workgroup_size(128)
fn scan(@builtin(local_invocation_index) lane: u32) {
  let count = (view.count + 31u) >> 5u;
  let width = (count + 127u) >> 7u;
  let begin = lane * width;
  let end = min(begin + width, count);
  var sum = 0u;
  for (var i = begin; i < end; i++) { sum += countOneBits(blocks[i].bits); }
  totals[lane] = sum;
  workgroupBarrier();
  var first = 0u;
  for (var i = 0u; i < lane; i++) { first += totals[i]; }
  for (var i = begin; i < end; i++) {
    blocks[i].start = first;
    first += countOneBits(blocks[i].bits);
  }
  if (lane == 127u) {
    args[0] = view.indices;
    args[1] = first;
    args[2] = 0u;
    args[3] = 0u;
    args[4] = 0u;
  }
}
`
