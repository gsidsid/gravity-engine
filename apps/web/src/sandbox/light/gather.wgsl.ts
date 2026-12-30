// Each active 16×8 tile reads its three signals once, including the
// one-pixel border. The previous view is sampled at reprojected positions.
export const gatherPaths = /* wgsl */ `
@group(0) @binding(1) var bounceNow: texture_2d<f32>;
@group(0) @binding(2) var mirrorNow: texture_2d<f32>;
@group(0) @binding(3) var guideNow: texture_2d<f32>;
@group(0) @binding(4) var bouncePast: texture_2d<f32>;
@group(0) @binding(5) var mirrorPast: texture_2d<f32>;
@group(0) @binding(6) var guidePast: texture_2d<f32>;
@group(0) @binding(7) var surfaceBase: texture_2d<f32>;

var<workgroup> guides: array<vec4f,180>;
var<workgroup> bounces: array<vec4f,180>;
var<workgroup> mirrors: array<vec4f,180>;

fn gatherTile(origin: vec2u, lane: vec2u, index: u32) {
  let size = textureDimensions(guideNow);
  for (var i = index; i < 180u; i += 128u) {
    let offset = vec2i(vec2u(i % 18u, i / 18u)) - 1;
    let t = clamp(vec2i(origin) + offset, vec2i(0), vec2i(size) - 1);
    let g = textureLoad(guideNow, t, 0);
    guides[i] = g;
    if (g.z != 0.) {
      bounces[i] = textureLoad(bounceNow, t, 0);
      mirrors[i] = textureLoad(mirrorNow, t, 0);
    }
  }
  workgroupBarrier();

  let p = origin + lane;
  if (any(p >= size)) { return; }
  let center = i32(lane.y * 18u + lane.x + 19u);
  var g = guides[center];
  let b = bounces[center];
  var m = mirrors[center];
  var bounce = vec4f(b.rgb, 1.);
  if (g.z == 0.) {
    storePath(p, bounce, m, g);
    return;
  }

  // Borrow from nearby paths on this surface when a sample rested. Also
  // bound old reflections and sunlight to the current neighbourhood.
  let rest = b.a < 0.;
  let dull = m.a < 0.;
  var lentB = vec4f(0.);
  var lentM = vec4f(0.);
  var lo = m.rgb;
  var hi = m.rgb;
  var sunLo = g.w;
  var sunHi = g.w;
  for (var y = -1; y <= 1; y++) {
    for (var x = -1; x <= 1; x++) {
      let i = center + y * 18 + x;
      let h = guides[i];
      if (h.z == 0. || abs(h.z - g.z) > .04 * abs(g.z)) { continue; }
      let e = bounces[i];
      let v = mirrors[i];
      if (e.a >= 0.) { lentB += vec4f(e.rgb, 1.); }
      if (v.a >= 0.) {
        if (dull && lentM.a == 0.) { lo = v.rgb; hi = v.rgb; }
        lentM += vec4f(v.rgb, 1.);
        lo = min(lo, v.rgb);
        hi = max(hi, v.rgb);
      }
      sunLo = min(sunLo, h.w);
      sunHi = max(sunHi, h.w);
    }
  }

  let q = min(p * 2u + vec2u(camera.pathGrid.xy), vec2u(camera.full) - 1u);
  let point = worldAt((vec2f(q) + .5) / camera.full, abs(g.z));
  let c = before(point, g.z < 0.);
  var sumB = vec4f(0.);
  var sumM = vec4f(0.);
  var sumS = 0.f;
  var weight = 0.f;
  // A subpixel coordinate inside the clip volume can still round to the
  // texture boundary. Reject that history after the perspective divide.
  let uv = c.xy / max(c.w, 1.e-30) * .5 + .5;
  if (camera.reset < .5 && c.w > 0. && all(uv > vec2f(0.)) && all(uv < vec2f(1.))) {
    let normal = octDecode(g.xy);
    let at = uv * (.5 * camera.full) + camera.pathGrid.zw - .5;
    let f = fract(at);
    for (var j = 0; j < 4; j++) {
      let s = vec2i(j & 1, j >> 1);
      let t = clamp(vec2i(floor(at)) + s, vec2i(0), vec2i(size) - 1);
      let old = textureLoad(guidePast, t, 0);
      if (old.z == 0. || (old.z < 0.) != (g.z < 0.)) { continue; }
      if (abs(abs(old.z) - c.w) > .03 * c.w + .05 || dot(octDecode(old.xy), normal) < .86) { continue; }
      let prevB = textureLoad(bouncePast, t, 0);
      let prevM = textureLoad(mirrorPast, t, 0);
      if (broken(prevB) || broken(prevM)) { continue; }
      let a = select(1. - f, f, s == vec2i(1));
      let w = a.x * a.y + .001;
      sumB += w * prevB;
      sumM += w * prevM;
      sumS += w * old.w;
      weight += w;
    }
  }

  if (dull) { m = vec4f(lentM.rgb / max(1., lentM.a), 60.); }
  if (weight > .01) {
    sumB /= weight;
    sumM /= weight;
    sumS /= weight;
    let moving = camera.moving > .5;
    var n = min(sumB.a + 1., select(256., 28., moving));
    if (rest) {
      n = sumB.a;
      bounce = sumB;
    } else {
      bounce = vec4f(mix(sumB.rgb, b.rgb, 1. / n), n);
    }
    let rough = textureLoad(surfaceBase, q, 0).a;
    let gloss = select(0., mix(.34, .09, smoothstep(.02, .4, rough)), moving);
    let pad = (hi - lo) * .25;
    let oldMirror = select(sumM.rgb, clamp(sumM.rgb, lo - pad, hi + pad), moving);
    let gain = select(max(1. / n, gloss), 0., dull && lentM.a < .5);
    m = vec4f(mix(oldMirror, m.rgb, gain), mix(sumM.a, m.a, .2));
    let oldSun = select(sumS, clamp(sumS, sunLo, sunHi), moving);
    g.w = mix(oldSun, g.w, max(1. / n, select(0., .12, moving)));
  } else if (rest) {
    bounce = vec4f(lentB.rgb / max(1., lentB.a), 1.);
  }
  storePath(p, bounce, m, g);
}
`
