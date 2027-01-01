// Both the RaySynapse camera and the spatial comparison fixtures track
// the nearest surface of the same planetary cloud bank, in metres.
export const flightDepth = /* wgsl */ `
fn broken(v: vec4f) -> bool {
  let exponent = vec4u(0x7f800000u);
  return any((bitcast<vec4u>(v) & exponent) == exponent);
}

fn metres(z: f32) -> f32 {
  let clip = camera.clip;
  return clip.x / (max(0., 1. - z) + z * (clip.x / clip.y));
}

// Distance in metres to the planet or dominant cloud, and cloud coverage.
// The first and mean cloud depths are stored in kilometres times opacity.
fn skyDepth(ray: vec3f) -> vec2f {
  var away = 1e9f;
  let planet = camera.planet;
  if (planet.w > 0.) {
    let b = dot(ray, planet.xyz);
    let r = length(planet.xyz) - planet.w;
    let c = planet.w * (2. * r + planet.w);
    let disc = b * b - c;
    if (b > 0. && disc > 0.) { away = c / (b + sqrt(disc)); }
  }
  if (camera.cloudy > .5) {
    let there = camera.cloudView * vec4f(ray, 0.);
    let spot = there.xy / max(1e-6, there.w) * .5 + .5;
    if (there.w > 0. && all(abs(spot - .5) < vec2f(.5))) {
      let bank = textureSampleLevel(cloudAway, linearClamp, spot, 0.).rgb;
      let body = 1. - textureSampleLevel(cloudLight, linearClamp, spot, 0.).a - bank.g;
      if (body > .12) {
        let front = bank.b / body;
        let face = max(.001, front + .7 * min(max(0., bank.r / body - front), .3 + .05 * front));
        return vec2f(min(away, 1000. * face), body);
      }
    }
  }
  return vec2f(away, 0.);
}

fn drift(p: vec3f, q: vec3f) -> f32 {
  let a = camera.siteBefore * vec4f(p, 1.);
  let b = camera.siteBefore * vec4f(q, 1.);
  if (a.w <= 1e-5 || b.w <= 1e-5) { return 8.; }
  return length((a.xy / a.w - b.xy / b.w) * .5 * camera.display);
}

`
