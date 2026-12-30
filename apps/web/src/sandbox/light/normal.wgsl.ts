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
