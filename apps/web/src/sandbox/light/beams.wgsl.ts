import { lampLimit } from './lamps.ts'

// Shared angular response for wet surfaces and precipitation. A paired
// headlamp occupies one light slot, with two lobes near the lenses and a
// common hotspot beyond their convergence. Only road pairs use this path.
export const beams = /* wgsl */ `
uniform lamps: f32;
uniform lampFrom: array<vec4f,${lampLimit}>;
uniform lampTo: array<vec4f,${lampLimit}>;
uniform lampColor: array<vec3f,${lampLimit}>;
uniform lampPair: array<vec4f,${lampLimit}>;
fn beamResponse(start: vec3f, axis: vec3f, mount: vec4f) -> f32 {
  let along = axis*inverseSqrt(max(1.e-6,dot(axis,axis)));
  let outside = mount.xyz*inverseSqrt(max(1.e-6,dot(mount.xyz,mount.xyz)));
  let brake = mount.w<0.;
  let z = max(0.,mount.w-1.)-dot(start,along);
  if (z<=0.) { return 0.; }
  let height = dot(start,cross(along,outside))*select(-1.,1.,brake);
  let width = abs(abs(dot(start,outside))-length(mount.xyz));
  let aperture = smoothstep(.009,select(.405,.24,brake),z+.08*height);
  if (brake) {
    return aperture*(1.-smoothstep(.179+.55*z,.318+1.39*z,width))
                   *(1.-smoothstep(.11+.19*z,.31+.69*z,height));
  }
  let uv = vec2f(width,height)/max(z,.23);
  let cutoff = 1.-smoothstep(.044,.096,uv.y);
  let hotspot = exp2(-dot(uv*uv,vec2f(17.,53.)));
  let wash = (1.-smoothstep(.108,.63,uv.x))*(1.-smoothstep(.246,.79,-uv.y));
  return aperture*cutoff*(8.42*wash+10.7*hotspot);
}

fn hoodResponse(point: vec3f, start: vec3f, axis: vec3f, split: bool) -> f32 {
  let down = smoothstep(0.,.93,point.y);
  if (!split || down==0.) { return down; }
  let delta = point-start-.5*axis;
  let gap = max(0.,1.975-length(delta));
  return down*(1.-smoothstep(.0,1.,gap/max(.001,point.y)));
}
`
