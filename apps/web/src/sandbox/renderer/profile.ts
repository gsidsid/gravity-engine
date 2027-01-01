import { bays, type Face } from '../light/rooms.ts'

/** Street profiles are only translated and turned around Y. A vertical
 * window therefore needs its horizontal edge, rise and room seed. Reject
 * sloped, swinging or partially tagged sheets instead of approximating them.
 * Keep the original Face records for the lighting and window survey. */
export function verticalPanes(
  uv: ArrayLike<number>, faces: readonly Face[], edges: Float32Array, rises: Float32Array,
) {
  if (!faces.length || !faces.every(({ across, up }) =>
    !across[1] && (across[0] !== 0 || across[2] !== 0) && !up[0] && up[1] > 0 && !up[2],
  )) return false
  for (let i = 0; i < uv.length; i += 2) {
    const u = uv[i], v = uv[i + 1]
    if (v < -1.87 && v > -3.45) return false
    if (u >= 0 && v >= 0 && !edges[i * 2 + 3] && bays[Math.floor(u * 4) + 4 * Math.floor(v * 8)])
      return false
  }
  for (let i = 0, j = 0; i < edges.length; i += 4, j += 3) edges[i + 1] = rises[j + 1]
  return true
}

// Only surveyed windows have a positive seed. Skip the room address
// and span transforms for every other vertex in a glazed building.
const paneAddress = /* wgsl */ `
    // The room uses the same address as the CPU lights, including negative
    // coordinates. In WGSL % is signed remainder, so wrap before hashing.
    let address = floor(vec2f(parcel[3].x,parcel[3].y+parcel[3].z)+.5);
    let period = vec2f(211.,199.);
    let key = dot(address-period*floor(address/period),vec2f(13.,29.))%401.;
`

export const compactPane = /* wgsl */ `
  let pane = input.profilePane;
  if (pane.w>0.) {
${paneAddress}
    vertexOutputs.paneDirection = normalize(mat2x2f(frame[0].xz,frame[2].xz)*pane.xz);
    vertexOutputs.paneFace = vec3f(pane.w+key,length(mat2x2f(basis[0].xz,basis[2].xz)*pane.xz),pane.y);
  } else {
    vertexOutputs.paneDirection = vec2f(0.);
    vertexOutputs.paneFace = vec3f(0.);
  }
`

export const completePane = /* wgsl */ `
  let pane = input.pane;
  if (pane.w>0.) {
${paneAddress}
    let rise = input.paneRise;
    vertexOutputs.paneAxes = vec4f(paneAxis(frame*pane.xyz),paneAxis(frame*rise));
    vertexOutputs.paneFace = vec3f(pane.w+key,length(basis*pane.xyz),length(basis*rise));
  } else {
    vertexOutputs.paneAxes = vec4f(0.);
    vertexOutputs.paneFace = vec3f(0.);
  }
`
