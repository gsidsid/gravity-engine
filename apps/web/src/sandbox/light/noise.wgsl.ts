/** Cell IDs are stable across procedural paint, weather and street markings. */
export const cellHash = /* wgsl */ `
fn hash(p: vec2f) -> f32 {
  var a = fract(p.xyx*.1031);
  a += dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
`

export const surfaceNoise = /* wgsl */ `
${cellHash}
fn noise(p: vec2f) -> f32 {
  let i = floor(p);
  let t = fract(p);
  let f = t*t*(3.-2.*t);
  let a = mix(hash(i),hash(i+vec2f(1.,0.)),f.x);
  let b = mix(hash(i+vec2f(0.,1.)),hash(i+1.),f.x);
  return mix(a,b,f.y);
}
`

/** Smooth value and gradient noise use a quintic fade for weather. */
export const weatherNoise = /* wgsl */ `
${cellHash}
fn fade(f: vec2f) -> vec2f { return f*f*f*(f*(f*6.-15.)+10.); }
fn value(p: vec2f) -> f32 {
  let i = floor(p);
  let f = fade(fract(p));
  return mix(mix(hash(i),hash(i+vec2f(1.,0.)),f.x),mix(hash(i+vec2f(0.,1.)),hash(i+1.),f.x),f.y);
}
fn tilt(i: vec2f) -> vec2f {
  let a = 6.2831853*hash(i);
  return vec2f(cos(a),sin(a));
}
fn smoothed(p: vec2f) -> f32 {
  let i = floor(p);
  let f = p-i;
  let u = fade(f);
  let a = dot(tilt(i),f);
  let b = dot(tilt(i+vec2f(1.,0.)),f-vec2f(1.,0.));
  let c = dot(tilt(i+vec2f(0.,1.)),f-vec2f(0.,1.));
  let d = dot(tilt(i+1.),f-1.);
  return .5+.78*mix(mix(a,b,u.x),mix(c,d,u.x),u.y);
}
`
