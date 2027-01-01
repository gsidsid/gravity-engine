import { maxExhaust } from './propulsion.ts'

// One analytic ray/finite plume intersection per active exit. Only rays
// through hot gas sample the wind volume. Test the second depth after all
// exits so a refracted sample never pulls the foreground across the hull.
export const refraction = /* wgsl */ `
uniform jetStart: array<vec4f,${maxExhaust}>;
uniform jetSpan: array<vec4f,${maxExhaust}>;
uniform jetInfo: vec4f;
uniform jetWind: vec3f;
uniform jetCenter: vec3f;
uniform jetHalf: vec3f;
fn refractUV(uv: vec2f, ray: vec3f, range: f32) -> vec2f {
  let jets = uniforms.jetInfo;
  if (jets.x < .5 || jets.z < .006) { return uv; }
  let eye = uniforms.cameraWorld[3].xyz;
  let closest = eye+ray*clamp(-dot(eye,ray),0.,range);
  if (dot(closest,closest) > 42.*42.) { return uv; }
  // At any possible hit, cross(eye-centre,ray) == cross(hit-centre,ray).
  // Bound each component by the box, including parallel and grazing rays.
  let halfSize = uniforms.jetHalf;
  let side = abs(cross(eye-uniforms.jetCenter,ray));
  let limit = halfSize.yzx*abs(ray.zxy) + halfSize.zxy*abs(ray.yzx);
  if (halfSize.x>0. && dot(eye,eye)<4096.*4096. && any(side>limit+vec3f(.0001))) { return uv; }
  let wind = vec3f(uniforms.jetWind.x,0.,uniforms.jetWind.y);
  var offset = vec2f(0.);
  var front = range;
  let count = min(i32(jets.x),${maxExhaust});
  for (var i = 0; i < count; i++) {
    let nozzle = uniforms.jetStart[i];
    let column = uniforms.jetSpan[i];
    let span = length(column.xyz);
    if (span < .015) { continue; }
    let delta = nozzle.xyz-eye;
    let radius = nozzle.w;
    let gas = column.xyz+wind*min(.067,span*.005);
    let perp = delta-ray*dot(ray,delta);
    let slope = gas-ray*dot(ray,gas);
    let f = saturate((.34*radius*radius-dot(perp,slope))/(dot(slope,slope)+radius*radius));
    let gap = perp+slope*f;
    let depth = dot(delta+f*gas,ray);
    let width = 1.09*radius+span*.118*f;
    let d2 = dot(gap,gap);
    if (depth < .07 || depth >= range || d2 > width*width) { continue; }
    let envelope = 1.-d2/(width*width);
    let strength = envelope*envelope*column.w*(1.-smoothstep(.62,1.,f))*
      smoothstep(0.,width*.86,range-depth)*min(1.,width*55./depth);
    // Independent phase speeds along the jet and across the shear layer.
    let p = (gap+f*gas)*(.21/(.46+width))+.061*nozzle.xyz - (gas*(.54*jets.y/span)+wind*(.012*jets.y));
    let shear = vec2f(densityAt(p),densityAt(p.zxy*1.57+vec3f(.32,.22,jets.y*.21)));
    offset += strength*(shear-.5);
    front = min(front,depth-.16*width);
  }
  if (dot(offset,offset) < 1e-9) { return uv; }
  let bend = clamp(offset*jets.z*(.011+.004*uniforms.jetWind.z),vec2f(-.004),vec2f(.004));
  let projection = uniforms.projection;
  let sampleAt = clamp(uv+bend*vec2f(projection.x/projection.y,1.),vec2f(.001),vec2f(.999));
  let sight = vec3f((sampleAt-projection.zw)/projection.xy,-1.);
  return select(sampleAt,uv,linearDepth(sampleAt)*length(sight)<front);
}
`
