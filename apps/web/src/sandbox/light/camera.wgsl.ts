/** Reconstruct a ray from the jittered projection that drew this depth.
 * A direction never passes through translated world coordinates. */
export const cameraLens = /* wgsl */ `
uniform lens: vec4f;
uniform clip: vec2f;
uniform observer: mat4x4f;
fn metres(z: f32) -> f32 {
  let clip = uniforms.clip;
  return clip.x/(max(0.,1.-z)+z*(clip.x/clip.y));
}
fn viewRay(uv: vec2f) -> vec3f {
  return vec3f((uv*2.-1.+uniforms.lens.zw)*uniforms.lens.xy,-1.);
}
fn eyeRay(uv: vec2f, depth: f32) -> vec3f {
  return (uniforms.observer*vec4f(viewRay(uv)*depth,0.)).xyz;
}
fn worldAt(uv: vec2f, depth: f32) -> vec3f {
  return eyeRay(uv,depth)+uniforms.observer[3].xyz;
}
`

/** Haze per km at ground level, wetness, sight in km, ground height.
 * Keep nearby ground legible from tracking cameras while retaining
 * the full column on the horizon and across every onboard view. */
export const aerialDepth = /* wgsl */ `
uniform airMass: vec4f;
uniform overview: f32;
fn detailThroughAir(up: f32, km: f32) -> f32 {
  return uniforms.overview*smoothstep(.04,.42,-up)*(1.-smoothstep(10.,34.,km));
}
fn murk() -> f32 {
  let sight = max(.0001,uniforms.airMass.z);
  return mix(3.9,1.35,smoothstep(4.,20.,sight))/sight;
}
fn skyPath(up: f32) -> f32 {
  let height = max(0.,uniforms.observer[3].y-uniforms.airMass.w);
  return 1.35*exp(-height*.00074)/max(.03,up);
}
`
