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
