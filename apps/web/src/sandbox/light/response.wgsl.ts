// Materials authored in display values join the linear lighting pipeline
// through the inverse of the final response. Preserve overbright emitters.
export const inverseResponse = /* wgsl */ `
fn adopted(c: vec3f) -> vec3f {
  let y = pow(clamp(c,vec3f(0.),vec3f(.97)),vec3f(2.2));
  let a = 2.51-2.43*y;
  let b = .03-.59*y;
  return (-b+sqrt(max(vec3f(0.),b*b+.56*a*y)))/max(.001*vec3f(1.),2.*a)+3.4*max(vec3f(0.),c-.97);
}
`

export const sceneResponse = /* wgsl */ `
${inverseResponse}
fn luminance(c: vec3f) -> f32 { return dot(c,vec3f(.2126,.7152,.0722)); }
fn toneCurve(x: vec3f) -> vec3f {
  return saturate(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14));
}
fn encode(light: vec3f) -> vec3f { return pow(max(light,vec3f(0.)),vec3f(1./2.2)); }
fn decode(value: vec3f) -> vec3f { return pow(max(value,vec3f(0.)),vec3f(2.2)); }
fn adopt(shown: vec3f) -> vec3f { return encode(adopted(shown)); }
`

// Catmull-Rom history can undershoot near bright limbs. Clip only for
// display and use the same response over the last row of local terrain.
export const planetResponse = /* wgsl */ `
${sceneResponse}
fn film(light: vec3f) -> vec3f {
  let v = encode(1.-exp(-5.6*max(light,vec3f(0.))));
  return mix(v,v*v*(3.-2.*v),.8);
}
`
