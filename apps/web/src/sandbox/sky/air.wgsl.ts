// Keep the ground's distance even when the cloud wins motion reprojection.
// Only the inner disc has enough depth precision to resolve the two.
export const terrainClip = /* wgsl */ `
fn groundSeat(groundHit: bool, km: f32, b: f32, distanceKm: f32) -> f32 {
  if (!groundHit) { return 0.; }
  return select(1.,1.+distanceKm,km<50. && b>.42);
}
fn terrainLimit(visibleKm: f32, seat: f32) -> f32 { return max(visibleKm,seat-1.); }
`

// Meter a rain bank from above without changing optical depth or
// brightening a trace left over when transmission rounds to one.
export const cloudExposure = /* wgsl */ `
fn stormExposure(rain: f32) -> f32 { return smoothstep(.25,.75,rain); }
fn cloudTop(bank: vec4f, altitude: f32, roof: f32, up: f32, rain: f32) -> vec4f {
  let above = altitude-max(12.,roof);
  let open = .7*rain*stormExposure(rain)*smoothstep(0.,18.,above)*smoothstep(0.,.3,up);
  if (open<=0.) { return bank; }
  let body = 1.-bank.a;
  let value = saturate(bank.rgb/max(.001,body));
  let loss = open*smoothstep(.001,.004,body)*(1.-value);
  return vec4f(bank.rgb/(1.-loss),bank.a);
}
fn betweenSkies(globe: vec3f, local: vec3f, share: f32, rain: f32) -> vec3f {
  let color = mix(globe,local,share);
  if (share>=1. || rain<=.25) { return color; }
  let exposed = sqrt(mix(globe*globe,local*local,share));
  return mix(color,exposed,stormExposure(rain));
}
`

export const iceLight = /* wgsl */ `
const iceFrom = 8.8;
const iceStep = .35;
const iceTop = iceFrom+4.*iceStep;
fn iceLight(up: f32) -> vec3f {
  let dusk = exp(-abs(up+.031)*14.)*smoothstep(-.16,-.04,up);
  return vec3f(.724,.812,.929)*smoothstep(-.14,.15,up)+vec3f(.25,.058,.016)*dusk;
}
`

// Distances in km are premultiplied by cloud coverage. Clip the ice
// column against the same curved ray used to place its four samples.
export const cloudOnto = /* wgsl */ `
fn cloudBefore(far: vec3f, body: f32, at: f32) -> f32 {
  let front = far.b/body;
  return 1.-exp(-1.3*max(0.,at-front)/max(.04+.01*front,far.r/body-front));
}
fn iceBefore(eye: f32, up: f32, at: f32, radius: f32) -> f32 {
  let turn = -up*radius;
  let t = min(at,turn);
  let top = min(eye,iceTop);
  let bottom = max(iceFrom,eye+.5*up*turn);
  let hit = eye+t*(up+.5*t/radius);
  return max(0.,top-max(hit,bottom))/max(.001,top-bottom);
}
fn cloudOnto(bank: vec4f, far: vec3f, ice: vec3f, up: f32, eye: f32, at: f32, radius: f32) -> vec4f {
  let much = far.g;
  let body = 1.-bank.a-much;
  var low = vec4f(0.);
  if (body>.002) {
    low = vec4f(max(bank.rgb-much*ice,vec3f(0.)),body)*cloudBefore(far,body,at);
  }
  if (up<0. && much>0.) { low+=vec4f(ice,1.)*(much*iceBefore(eye,up,at,radius)); }
  low *= smoothstep(.08,.6,at);
  return vec4f(low.rgb,1.-low.a);
}
`

// A half-texel footprint shared by the sky and its continuation over geometry.
export const softView = /* wgsl */ `
fn softView(picture: texture_2d<f32>, linear: sampler, at: vec2f) -> vec4f {
  let rim = .5/vec2f(textureDimensions(picture));
  let side = vec2f(rim.x,-rim.y);
  return .25*(textureSampleLevel(picture,linear,at+rim,0.)+textureSampleLevel(picture,linear,at-rim,0.)
             +textureSampleLevel(picture,linear,at+side,0.)+textureSampleLevel(picture,linear,at-side,0.));
}
`
