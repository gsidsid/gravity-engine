// RaySynapse v0.1.0-alpha.14, engine/assets/simpler.mjs. See LICENSE.
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { reorder } from './triangle-order.mjs';

export const LEVEL_LIMIT = 6; // Simpler versions of one draw.
const FEWEST = 64; // Triangles worth keeping apart.
const MOST = 0.05; // The largest error of one step, in parts of the size of the mesh.

// Each version normally targets half the triangles of the one before. `error` bounds how far its surface
// strays from the original in mesh units. Normals, UVs and colours count as distance too, so a crease
// or a seam lasts longer than a flat part. `vertex` is interleaved as in geometry.mjs.
// skinned.mjs also gives `moves`, more numbers a vertex that count as distance, `held`, a flag for each vertex that has
// to stay, and `judge`, which measures how far some triangles stray where the simplifier cannot tell.
// Gravity tunes surface weights and the first step independently on the flight chassis.
export function simplerLevels(vertex, indices, first = 0, {
  moves = null, held = null, judge = null, flags = [], ratio = .5, firstRatio = ratio, weight = .5,
} = {}) {
  if (indices.length < 6 * FEWEST) return [];
  const wide = 9 + (moves?.wide ?? 0), count = vertex.length / 16, positions = new Float32Array(count * 3), extra = new Float32Array(count * wide);
  for (let i = 0; i < count; ++i) {
    const v = vertex.subarray(i * 16, i * 16 + 16);
    positions.set(v.subarray(0, 3), i * 3);
    extra.set(v.subarray(3, 8), i * wide);
    extra.set(v.subarray(12, 16), i * wide + 5);
    if (moves) extra.set(moves.values.subarray(i * moves.wide, (i + 1) * moves.wide), i * wide + 9);
  }
  const scale = MeshoptSimplifier.getScale(positions, 3), levels = [], weights = Array(9).fill(weight);
  if (moves) weights.push(...Array(moves.wide).fill(moves.weight / scale));
  let from = Uint32Array.from(indices, (i) => i - first), error = 0;
  while (levels.length < LEVEL_LIMIT && from.length >= 6 * FEWEST) {
    const fraction = levels.length ? ratio : firstRatio;
    const [next, stray] = MeshoptSimplifier.simplifyWithAttributes(
      from, positions, 3, extra, wide, weights, held, Math.floor(from.length / 3 * fraction) * 3, judge ? 1e30 : MOST, flags);
    if (!next.length || next.length > 0.85 * from.length) break;
    error += stray * scale; // Each step measures from the version before it.
    if (judge) error = Math.max(error, judge(next));
    if (judge && error > MOST * scale) break;
    from = next;
    levels.push({ index: Uint32Array.from(reorder(next), (i) => i + first), error });
  }
  return levels;
}

export const simplifierReady = Promise.all([MeshoptSimplifier.ready, MeshoptEncoder.ready]); // `reorder` needs the second one.
