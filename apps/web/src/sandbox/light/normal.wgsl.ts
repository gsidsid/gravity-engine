// Octahedral normals, high bytes in RG and low bytes in BA on every surface.
export const encodeNormal = /* wgsl */ `
fn encodeNormal(n: vec3f) -> vec4f {
  let oct = n.xy / max(1e-8, dot(abs(n), vec3f(1.)));
  let signs = select(vec2f(-1.), vec2f(1.), oct >= vec2f(0.));
  let projected = select((1. - abs(oct.yx)) * signs,oct,n.z >= 0.);
  let bits = vec2u(saturate(.5 + .5 * projected) * 65535.);
  return vec4f(vec4u(bits >> vec2u(8), bits & vec2u(255))) / 255.;
}
`

export const decodeNormal = /* wgsl */ `
fn octDecode(e: vec2f) -> vec3f {
  let n = vec3f(e, 1. - abs(e.x) - abs(e.y));
  let t = vec2f(max(0., -n.z));
  return normalize(vec3f(n.xy + select(t, -t, n.xy >= vec2f(0.)), n.z));
}
fn normalOf(packed: vec4f) -> vec3f {
  let bytes = floor(packed * 255. + .5);
  return octDecode((bytes.xy * 256. + bytes.zw) / 65535. * 2. - 1.);
}
`
