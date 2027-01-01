/** Shared projection of a moving solid and its illuminated contours. */
export const figure = /* wgsl */ `
fn radiant(rgb: f32) -> vec3f {
  let code = vec3f((vec3u(u32(rgb)) >> vec3u(16,8,0)) & vec3u(255)) / 255.;
  return code*code;
}
fn rotation(a: f32) -> mat2x2f {
  return mat2x2f(cos(a),sin(a),-sin(a),cos(a));
}
fn yaw(turn: mat2x2f, p: vec3f) -> vec3f {
  let q = turn*p.xz;
  return vec3f(q.x,p.y,q.y);
}
`

export const ribbon = /* wgsl */ `
uniform pixel: f32;
varying across: f32;
fn perpendicular(p: vec4f, tangent: vec3f) -> vec2f {
  let d = (uniforms.worldView*vec4f(tangent,0.)).xyz;
  let segment = d.xy-p.xy*d.z/select(p.z,-.01,abs(p.z)<.01);
  return vec2f(segment.y,-segment.x)/max(.0001,length(segment));
}
`

export const stroke = /* wgsl */ `
fn line(d: f32, width: f32, pixels: f32) -> f32 {
  return saturate(.5+(width-abs(d))/pixels)*min(1.,2.*width/pixels);
}
`
