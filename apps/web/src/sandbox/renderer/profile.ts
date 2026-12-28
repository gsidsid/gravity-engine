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

export const paneInputs = `
  #ifdef PANES
    #ifdef PROFILE_PANES
      attribute vec4 profilePane;
      flat varying vec3 paneFace;
      flat varying vec2 paneDirection;
    #else
      #ifdef WALL_PANES
        attribute vec4 wallPane;
      #else
        attribute vec4 pane;
        attribute vec3 paneRise;
      #endif
      flat varying vec3 paneFace,paneAcross,paneUp;
    #endif
  #endif`

const instanceRoom = `
  #ifdef THIN_INSTANCES
    paneFace.x+=mod(mod(floor(world3.x+.5),211.)*13.+mod(floor(world3.y+world3.z+.5),199.)*29.,401.);
  #endif`

export const paneVertex = `
  #ifdef PANES
    #ifdef PROFILE_PANES
      paneFace=vec3(0.);
      paneDirection=vec2(0.);
      // Most vertices belong to walls, ledges, masts or roofs.
      if(profilePane.w>0.){
        paneDirection=normalize(mat2(finalWorld[0].xz,finalWorld[2].xz)*profilePane.xz);
        vec2 edge=profilePane.xz;
        #ifdef THIN_INSTANCES
          edge=mat2(world0.xz,world2.xz)*edge;
        #endif
        paneFace=vec3(profilePane.w,length(edge),profilePane.y);
        ${instanceRoom}
      }
    #else
      #ifdef WALL_PANES
        // Restore the two original vectors before any lengths or transforms.
        // Keep full component lighting, including non-unit Float32 yaw.
        vec4 pane=vec4(wallPane.x,0.,wallPane.zw);
        vec3 paneRise=vec3(0.,wallPane.y,0.);
      #endif
      paneFace=vec3(pane.w,length(pane.xyz),length(paneRise));
      // A helper lane beside a wall can sample the neighbouring atlas
      // sheet. Never feed normalize(0) into the roughness derivatives.
      paneAcross=pane.w>0.?normalize(mat3(finalWorld)*pane.xyz):vec3(0.);
      paneUp=pane.w>0.?normalize(mat3(finalWorld)*paneRise):vec3(0.,1.,0.);
      #ifdef THIN_INSTANCES
        paneFace.yz=vec2(length(mat3(world0.xyz,world1.xyz,world2.xyz)*pane.xyz),length(mat3(world0.xyz,world1.xyz,world2.xyz)*paneRise));
      #endif
      ${instanceRoom}
    #endif
  #endif`

export const paneFragment = `
  #ifdef PROFILE_PANES
    flat varying vec3 paneFace;
    flat varying vec2 paneDirection;
    #define paneAcross vec3(paneDirection.x,0.,paneDirection.y)
    #define paneUp vec3(0.,1.,0.)
  #else
    flat varying vec3 paneFace,paneAcross,paneUp;
  #endif
`
