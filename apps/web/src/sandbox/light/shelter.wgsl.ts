// Static geometry, roof surveys and secondary rays use the same full-resolution
// coverage test. A growing port should never shelter the previous survey.
export const roofCoverage = /* wgsl */ `
fn portAt(pixel: vec2f, share: f32) -> bool {
  return share >= 1. ||
    fract(52.982 * fract(dot(floor(pixel), vec2f(.06711056, .00583715)))) < share;
}
fn roofSpread(f: f32) -> vec3f {
  let a = f - .5;
  return vec3f(.5 * (.5 - a) * (.5 - a), .75 - a * a, .5 * (.5 + a) * (.5 + a));
}
fn exposure(site: vec3f, plan: vec4f) -> f32 {
  let size = vec2f(textureDimensions(roof));
  let q = (site.xz - plan.xy) / plan.zw * size;
  let i = floor(q);
  if (any(i < vec2f(1)) || any(i >= size - 2.)) { return 1.; }
  let a = roofSpread(q.x - i.x);
  let b = roofSpread(q.y - i.y);
  var sum = 0.;
  for (var y = 0; y < 3; y++) {
    for (var x = 0; x < 3; x++) {
      let h = textureLoad(roof, vec2i(i) + vec2i(x - 1, y - 1), 0).r;
      sum += a[x] * b[y] * (1. - smoothstep(.25, .9, h - site.y));
    }
  }
  return sum;
}
`
