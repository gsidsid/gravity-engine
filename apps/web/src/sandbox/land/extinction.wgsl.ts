// The visibility test uses the same view ray as the material. The
// perspective interpolation has already applied camera roll and jitter.
export const extinction = /* wgsl */ `
#ifdef TERRAIN_AIR
uniform airScreen: vec4f;
uniform airColumn: vec4f;
uniform airLimits: vec4f;

fn airMetres(z: f32) -> f32 {
  let clip = uniforms.airScreen.zw;
  return clip.x / (max(0., 1. - z) + z * (clip.x / clip.y));
}

// Bound the optical depth even for a nearby water sample looking
// back at the tile. Keep the original receiver and its depth mark.
fn airShare(p: vec3f, n: vec3f, pooled: f32, range: f32) -> f32 {
  if (uniforms.airScreen.x <= 0. || uniforms.glimpse.a > 0. ||
      range <= 420. || n.y <= .24 || pooled > -.09 ||
      fragmentInputs.biome.z < 274.25 || fragmentInputs.history.x >= .29 ||
      fragmentInputs.dry.z > .018 * (1. - .65 * fragmentInputs.dry.w) ||
      fragmentInputs.history.z >= .019 || fragmentInputs.history.w >= .009) { return 0.; }
#ifdef SHORE
  if (p.y <= uniforms.shoreLevel + 18.) { return 0.; }
#endif
  let depth = fragmentInputs.position.z;
  let w = max(fragmentInputs.position.w, 1.e-6);
  let ray = fragmentInputs.sight * w;
  let d = length(ray);
  let lo = min(airMetres(max(0.,depth - 2.4e-7)),.998 / w);
  let hi = max(airMetres(min(1.,depth + 2.4e-7)),1.002 / w);
  if (!(lo > 0. && hi * d < 160000.)) { return 0.; }
  let eye = uniforms.cameraPosition;
  let limits = uniforms.airLimits;
  let a = eye + ray * lo;
  let b = eye + ray * hi;
  let cap = max(a.y + dot(a.xz,a.xz) * limits.y, b.y + dot(b.xz,b.xz) * limits.y);
  if (cap + 4. >= limits.x || min(a.y,b.y) <= limits.z + 4.) { return 0.; }
  // Reflection distance, depth tolerance, normal lift and half a pixel.
  let pad = 147. + 28. * d + (hi + 28.) * (.001 + limits.w);
  let metres = lo * d - pad;
  let width = metres * uniforms.detailGrain;
  if (metres <= 420. || width < .65) { return 0.; }
  let column = uniforms.airColumn;
  let foot = max(0.,(max(a.y,b.y) + pad - column.y) * .00074);
  let top = column.z;
  var thin = exp(-.5 * (top + foot));
  if (abs(foot - top) >= .01) { thin = (exp(-top) - exp(-foot)) / (foot - top); }
  let extinction = .995 * metres * .001 * (.022 + column.x * thin)
    * smoothstep(420.,620.,metres) * smoothstep(.65,.85,width);
  return column.w * smoothstep(10.4,11.4,extinction);
}
#endif
`
