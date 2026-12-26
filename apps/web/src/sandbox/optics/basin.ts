import type { Region } from '../simulation/survey'

// Keep the 24 m lattice fixed in site space when a survey is replaced.
// Each survey can have a different origin on each of its two axes.
export const basinWidth = 512
export const basinStep = 24

function samples(axis: Float64Array, n: number) {
  const middle = Math.round(axis[axis.length >> 1] / basinStep) * basinStep
  const cell = new Uint16Array(n),
    weight = new Float32Array(n)
  for (let i = 0, j = 0; i < n; ++i) {
    const at = middle + (i + 0.5 - n / 2) * basinStep
    while (j < axis.length - 2 && axis[j + 1] < at) ++j
    cell[i] = j
    weight[i] = Math.max(0, Math.min(1, (at - axis[j]) / (axis[j + 1] - axis[j])))
  }
  return { middle, cell, weight }
}

/** Resample the two triangles in each survey cell for the fog integral.
 * Reuse one address per row/column, with no searches in the inner loop. */
export function basinFloor(
  { east, south, sea, vertices }: Pick<Region, 'east' | 'south' | 'vertices' | 'sea'>,
  n = basinWidth,
) {
  const floor = new Float32Array(n * n)
  const w = east.length
  if (w < 2 || south.length < 2) return { floor: floor.fill(sea), east: 0, south: 0 }
  const col = samples(east, n),
    row = samples(south, n)
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const k = 4 * (row.cell[y] * w + col.cell[x])
      const b = vertices[k + 4],
        c = vertices[k + w * 4]
      let a = vertices[k],
        u = col.weight[x],
        v = row.weight[y]
      if (u + v > 1) {
        a = vertices[k + 4 * (w + 1)]
        const right = 1 - v
        v = 1 - u
        u = right
      }
      floor[y * n + x] = Math.max(sea, a + u * (b - a) + v * (c - a))
    }
  return { floor, east: col.middle, south: row.middle }
}

export const basinGLSL = `
uniform vec2 surveyCenter;
// Stop the clamped last ridge from extending beyond the survey.
vec2 basinAt(vec2 worldXZ,float lod){
  vec2 local=worldXZ-surveyCenter;
  vec3 m=textureLod(bottom,local/${(basinWidth * basinStep).toFixed(1)}+.5,lod).rgb;
  float rim=smoothstep(5140.,6144.,max(abs(local.x),abs(local.y)));
  return vec2(mix(dot(m.rg,vec2(4080.,15.9375)),grid.w,rim),m.b*(1.-rim));
}
`
