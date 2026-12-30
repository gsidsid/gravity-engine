import { surfaceNoise } from './noise.wgsl.ts'

// Hull markings and wear stay in physical coordinates through rotation,
// damage and changes of scale. Discard detail above the pixel bandwidth.
export const wear = /* wgsl */ `
${surfaceNoise}
fn grain(p: vec3f) -> f32 {
  var a = fract(p*.1031);
  a += dot(a,a.zyx+31.32);
  return fract((a.x+a.y)*a.z);
}
fn mottling(p: vec3f) -> f32 {
  let i = floor(p);
  let t = fract(p);
  let f = t*t*(3.-2.*t);
  let e = vec2f(0.,1.);
  let a = mix(grain(i),grain(i+e.yxx),f.x);
  let b = mix(grain(i+e.xyx),grain(i+e.yyx),f.x);
  let c = mix(grain(i+e.xxy),grain(i+e.yxy),f.x);
  let d = mix(grain(i+e.xyy),grain(i+e.yyy),f.x);
  return mix(mix(a,b,f.y),mix(c,d,f.y),f.z);
}
fn weathered(at: vec3f, footprint: f32) -> f32 {
  let turn = mat3x3f(0.,1.61,1.21,-1.61,.73,-.97,-1.21,-.97,1.29);
  var p = at;
  var px = footprint;
  var value = 0.f;
  var weight = .5f;
  for (var i=0; i<4 && px<1.1; i++) {
    value += weight*(mottling(p)-.5)*(1.-smoothstep(.35,1.1,px));
    p = turn*p+7.3;
    px *= 2.02;
    weight *= .52;
  }
  return .5 + value/(.5*(1.+.52+.52*.52+.52*.52*.52));
}
fn temper(t: f32) -> vec3f {
  var c = mix(vec3f(1.),vec3f(1.,.8,.47),smoothstep(.04,.26,t));
  c = mix(c,vec3f(.72,.42,.36),smoothstep(.26,.44,t));
  c = mix(c,vec3f(.34,.33,.58),smoothstep(.44,.6,t));
  c = mix(c,vec3f(.42,.52,.66),smoothstep(.6,.76,t));
  return mix(c,vec3f(.36,.34,.33),smoothstep(.76,1.,t));
}
`
