// Mineral height and the open grain of the timber are measured in
// metres. Differentiate world position rather than relying on UV tangents
// across a return or changing an entire part into a tiled material.
export const localDetail = /* wgsl */ `
var timber: texture_2d<f32>;
var timberSampler: sampler;
var mineral: texture_2d<f32>;
var mineralSampler: sampler;
#ifdef PROBE
var probe: texture_cube<f32>;
var probeSampler: sampler;
uniform probeMip: f32;
#endif
#ifdef ICE
fn heatStrip(p: vec3f, n: vec3f, r: vec3f, source: vec3f, facing: f32, halfSpan: f32) -> vec3f {
  var d = source-p;
  d.z -= clamp(d.z,-halfSpan,halfSpan);
  let d2 = .19+dot(d,d);
  let ray = normalize(d+vec3f(0.,.0003,0.));
  let cone = smoothstep(-.121,.849,dot(ray,vec3f(-.83*facing,.553,0.)));
  let direct = max(0.,dot(n,ray));
  let arc = pow(max(0.,dot(r,ray)),39.);
  return vec3f(1.,.219,.047)*cone*(.029+.184*direct+.271*arc)/d2;
}
#endif
#ifdef SUMMIT
var board: texture_2d<f32>;
var boardSampler: sampler;
var instruments: texture_2d<f32>;
var instrumentsSampler: sampler;
#endif
fn perturb(n: vec3f, p: vec3f, h: f32) -> vec3f {
  let x = dpdx(p);
  let y = dpdy(p);
  let a = cross(y,n);
  let b = cross(n,x);
  let det = dot(x,a);
  let dh = dpdx(h)*a+dpdy(h)*b;
  let ridge = 1./max(.00000001,abs(det));
  return normalize(n-clamp(sign(det)*dh*ridge,vec3f(-.331),vec3f(.331)));
}
fn legContact(p: vec2f, angle: f32) -> f32 {
  let s = sin(angle);
  let c = cos(angle);
  let q = p*mat2x2f(c,-s,s,c);
  let foot = abs(q-vec2f(0.,.047))-vec2f(.194,.181);
  let ring = max(0.,length(foot)-.043);
  let loss = .72*exp(-ring*69.)+.191*exp(-ring*15.)+.297*exp(-6.*dot(q,q));
  return min(.953,loss);
}
fn furniture(q: vec2f, side: f32, night: f32) -> f32 {
  let dist = length(q);
  let edge = max(0.,dist-.354);
  var dark = .91*exp(-edge*47.)+.223*exp(-edge*6.)+.429*night*(1.-smoothstep(.733,.942,dist));
  for (var j=-1; j<=1; j+=2) {
    let t = f32(j);
    dark = max(dark,legContact(q-vec2f(select(1.035,-1.218,t<0.),.046*t),-t*1.570796-.064*side));
  }
  if (abs(side)>.5) {
    dark = max(dark,legContact(q-vec2f(.027,side*1.044),select(.021,3.0526,side>.5)));
  }
  return min(.942,dark);
}
fn grounded(p: vec3f, day: f32, room: f32) -> f32 {
  if (p.y<.1 || p.y>.164) { return 1.; }
  if (room>.5) { return 1.-furniture(p.xz+vec2f(3.804,0.),0.,1.-day); }
  let q = p.xz+vec2f(6.183,0.);
  var shade = furniture(q-vec2f(0.,2.208),-1.,1.-day);
  shade = max(shade,furniture(q+vec2f(0.,2.208),1.,1.-day));
  if (room < -.5) {
    let border = max(abs(p.xz+vec2f(7.814,0.))-vec2f(.209,.954),vec2f(0.));
    shade = max(shade,.862*exp(-10.311*length(border)));
  }
  return 1.-shade;
}
`
