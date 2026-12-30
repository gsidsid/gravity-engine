/** Re-entry heating tracks the same four temperatures and incidence curve
 * as flight dynamics. Sample Planck radiance at 610, 550 and 465 nm. */
export const hotSkin = /* wgsl */ `
uniform toShip: mat4x4f;
uniform skinK: vec4f;
uniform stream: vec4f;
fn skinHeat(p: vec3f, n: vec3f, grain: f32) -> f32 {
  let skin = uniforms.skinK;
  let drive = mix(skin.w,skin.z,smoothstep(-9.,-6.5,p.x));
  let cabin = mix(drive,skin.y,smoothstep(3.5,6.5,p.x));
  let k = mix(cabin,skin.x,smoothstep(8.5,11.5,p.x));
  let c = dot(n,uniforms.stream.xyz);
  let flux = .05+select(.04*c,.95*pow(max(c,0.),1.5),c>0.);
  let hot = k*pow(max(0.,flux/.52),.25);
  return mix(k,hot,smoothstep(650.,900.,k))*(1.+.05*(grain-.5));
}
fn embers(t: f32) -> vec3f {
  let e = vec3f(1.,1.68,3.9)*exp(-vec3f(23587.,26160.,30942.)/max(t,300.)+23587./1350.);
  return e*min(1.,pow(max(dot(e,vec3f(.2126,.7152,.0722)),1e-9),-.36))*.75;
}
`
