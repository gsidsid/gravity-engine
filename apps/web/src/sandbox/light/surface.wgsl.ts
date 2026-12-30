// Port paint and natural ground use one measured spectrum and two finishes.
// Specialise by library at pipeline creation. The recipe and strip vary per draw.
export const surfaceRecipe = /* wgsl */ `
override ground: bool;
struct Material {
  strip: vec4f,                 // first row, exclusive end, layer, size
  layer: f32, size: f32, seed: f32, range: f32,
  bands: array<vec4f, 9>,        // gain, skew, slope, hue
  pigments: array<vec4f, 12>,   // RGB ramp, gloss
  rough: vec3f, follow: f32,
  axis: vec3f,
  cracks: vec4f, pebbles: vec4f, plates: vec4f, blades: vec4f,
}
struct Surface {
  height: f32, tint: vec3f, rough: f32, metal: f32,
  relief: f32, displacement: f32,
}
@group(0) @binding(0) var<uniform> m: Material;

// Four independent seeds at one lattice point. The mixing order is part of
// the surface definition, including unsigned wrap and the upper 24 bits.
fn random4(p: vec2i, keys: vec4i) -> vec4f {
  var x = vec4u(u32(p.x + 4096) * 1664525u + 1013904223u);
  var y = vec4u(u32(p.y + 4096) * 1664525u + 1013904223u);
  var z = (vec4u(keys) + 77u) * 1664525u + 1013904223u;
  x += y * z;
  y += z * x;
  z += x * y;
  x ^= x >> vec4u(16);
  y ^= y >> vec4u(16);
  z ^= z >> vec4u(16);
  x += y * z;
  y += z * x;
  z += x * y;
  return vec4f((x ^ z) >> vec4u(8)) / 16777216.;
}
fn seeds(k: i32) -> vec4i { return vec4i(k) + vec4i(0, 1, 2, 3); }
fn wrap(p: vec2i, period: vec2i) -> vec2i {
  let r = p % period;
  return select(r, r + period, r < vec2i(0));
}
fn noise4(p: vec2f, n: i32, keys: vec4i) -> vec4f {
  let q = p * f32(n);
  let cell = vec2i(floor(q));
  let f = fract(q);
  let w = f * f * f * (f * (f * 6. - 15.) + 10.);
  let a = wrap(cell, vec2i(n));
  let b = wrap(cell + vec2i(1), vec2i(n));
  return mix(mix(random4(a, keys), random4(vec2i(b.x, a.y), keys), w.x),
             mix(random4(vec2i(a.x, b.y), keys), random4(b, keys), w.x), w.y);
}
fn noise(p: vec2f, n: i32, k: i32) -> f32 { return noise4(p, n, vec4i(k)).x; }
fn cloud(p: vec2f, n: i32, k: i32, octaves: i32, fall: f32) -> f32 {
  var weight = 1.f;
  var sum = 0.f;
  var total = 0.f;
  for (var i = 0; i < octaves; i++) {
    sum += weight * noise(p, n << u32(i), k + i * 13);
    total += weight;
    weight *= fall;
  }
  return sum / total;
}

// Distances to the nearest centre and boundary, two values belonging to
// that cell and the first value belonging to the runner-up.
struct Neighbours { cell: vec4f, other: f32 }
fn neighbours(p: vec2f, n: vec2i, k: i32, loose: f32) -> Neighbours {
  let q = p * vec2f(n);
  let cell = vec2i(floor(q));
  let f = fract(q);
  var first = 9.f;
  var second = 9.f;
  var id = vec2f(0.);
  var other = 0.f;
  for (var y = -1; y <= 1; y++) {
    for (var x = -1; x <= 1; x++) {
      let offset = vec2i(x, y);
      let r = random4(wrap(cell + offset, n), seeds(k));
      let d = length(vec2f(offset) + .5 + loose * (r.xy - .5) - f);
      if (d < first) {
        second = first;
        other = id.x;
        first = d;
        id = r.zw;
      } else if (d < second) {
        second = d;
        other = r.z;
      }
    }
  }
  return Neighbours(vec4f(first, second - first, id), other);
}
fn cells(p: vec2f, n: vec2i, k: i32, loose: f32) -> vec4f {
  return neighbours(p, n, k, loose).cell;
}

// A texel can straddle two stones. Average the two contributions at
// their bisector and recover a single stone within half a texel. Blend
// after deciding whether each coarse stone exists, so a small rounding
// difference cannot switch a whole stone on and invert the surface normal.
fn gravel(p: vec2f, n: i32, k: i32, scale: f32) -> vec2f {
  let pair = neighbours(p, vec2i(n), k, .95);
  let cell = pair.cell;
  let w = .5 * (1. - smoothstep(0., f32(n) / m.size, cell.y));
  let ids = vec2f(cell.z, pair.other);
  var lift = scale;
  if (scale == 1.) {
    let heights = step(vec2f(.35), ids) * (.6 + .4 * ids);
    lift = mix(heights.x, heights.y, w);
  }
  return vec2f(lift * sqrt(max(0., 1. - cell.x * cell.x * 1.9)), mix(ids.x, ids.y, w));
}

// A falling Hermite ramp expressed with a positive width. Avoid relying on
// the result of smoothstep with its two edges reversed.
fn fade(high: f32, low: f32, value: f32) -> f32 {
  let t = clamp((high - value) / (high - low), 0., 1.);
  return t * t * (3. - 2. * t);
}

// A measured octave needs tone, independent relief, hue and gloss. Evaluate
// their lattice together. The skewed part needs just the nearest distance,
// so carry squared distances through the search and take one square root.
fn octave(p: vec2f, i: i32, seed: i32) -> vec4f {
  let n = 2 << u32(i);
  let keys = vec4i(seed + i * 31) + vec4i(0, 400, 1300, 1700);
  let soft = (noise4(p, n, keys) * .6 + noise4(p + .37, n, keys + 5) * .4 - .5) / .155;
  let skew = m.bands[i].y;
  let a = clamp(abs(skew) * 1.1, 0., 1.);
  if (a < .08 || i < 2) { return soft; }
  let q = p * f32(n);
  let cell = vec2i(floor(q));
  let f = fract(q);
  var nearest = vec4f(81.);
  for (var y = -1; y <= 1; y++) {
    for (var x = -1; x <= 1; x++) {
      let w = (cell + vec2i(x, y)) & vec2i(n - 1);
      let dx = f32(x) + .5 + .95 * (random4(w, keys + 9) - .5) - f.x;
      let dy = f32(y) + .5 + .95 * (random4(w, keys + 10) - .5) - f.y;
      nearest = min(nearest, dx * dx + dy * dy);
    }
  }
  let bump = (.42 - sqrt(nearest)) / .17;
  return mix(soft, sign(skew) * bump, a) / sqrt(a * a + (1. - a) * (1. - a));
}

fn strokes(p: vec2f, n: i32, k: i32, width: f32) -> vec2f {
  let q = p * f32(n);
  let cell = vec2i(floor(q));
  var best = vec2f(0.);
  for (var y = -1; y <= 1; y++) {
    for (var x = -1; x <= 1; x++) {
      let offset = vec2i(x, y);
      let w = wrap(cell + offset, vec2i(n));
      let a = random4(w, seeds(k));
      let b = random4(w, seeds(k + 4));
      let delta = fract(q) - vec2f(offset) - a.xy;
      let angle = 6.2832 * a.z;
      let u = vec2f(cos(angle), sin(angle));
      let along = dot(delta, u);
      let across = dot(delta, vec2f(-u.y, u.x)) + .5 * along * along * (b.y - .5);
      let taper = 1. - smoothstep(.5, 1., abs(along) / (1.1 * (.5 + .5 * a.w)));
      let h = fade(width, 0., abs(across)) * taper * (.4 + .6 * b.x);
      if (h > best.x) { best = vec2f(h, b.z); }
    }
  }
  return best;
}

// Unmeasured shapes affect the ground's tone and elevation. Apply them
// before the colour ramp so their pigment still comes from the scan.
fn forms(p: vec2f, k: i32, base: vec2f) -> vec2f {
  var tone = base.x;
  var z = base.y;
  if (m.plates.x > 0. || m.cracks.x > 0. || m.pebbles.x > 0.) {
    let bend = vec2f(cloud(p, 5, k + 601, 4, .55), cloud(p, 5, k + 631, 4, .55)) - .5;
    if (m.plates.x > 0.) {
      let plate = m.plates;
      let c = cells(p + .22 * bend / plate.xy * 4., vec2i(plate.xy), k + 700, .9);
      let gap = 1. - smoothstep(0., plate.z, c.y);
      tone += .9 * (c.z - .5) - 1.5 * gap;
      z += plate.w * (.35 * c.z - gap);
    }
    if (m.cracks.x > 0.) {
      let crack = m.cracks;
      let q = p + .16 * bend;
      let a = cells(q, vec2i(i32(crack.x)), k + 740, 1.);
      let b = cells(q + .05 * bend.yx, vec2i(i32(crack.x * 3.)), k + 780, 1.);
      let live = smoothstep(.42, .58, cloud(p, 4, k + 820, 3, .5));
      let gap = min(1., (1. - smoothstep(0., crack.y, a.y)) + .6 * live * (1. - smoothstep(0., crack.y * 1.6, b.y)));
      let lean = dot(a.zw - .5, fract(q * crack.x) - .5);
      tone += 1.1 * (a.z - .5) + .5 * (b.z - .5) - crack.z * gap;
      z += crack.w * (.5 * lean + .15 * live * b.z - gap * .35);
    }
    if (m.pebbles.x > 0.) {
      var n = m.pebbles.x;
      for (var i = 0; i < 3; i++) {
        let c = cells(p + .4 * bend / n, vec2i(i32(n)), k + 850 + i * 20, .95);
        let r = .18 + .27 * c.w;
        let present = step(1. - m.pebbles.y, c.z);
        let dome = sqrt(max(0., 1. - c.x * c.x / (r * r))) * present;
        // Cover the pigment rim over one texel. The displacement is
        // already continuous, so retain the measured dome profile.
        let halfPixel = .5 * floor(n) / m.size;
        let rim = smoothstep(r - halfPixel, r + halfPixel, c.x);
        tone += present * mix(.5 + 1.3 * (c.w - .4), -.35 * fade(r * 1.5, r, c.x), rim);
        z = max(z, z * .3 + m.pebbles.z * dome * r / n);
        n *= 2.3;
      }
    }
  }
  if (m.blades.x > 0.) {
    var top = vec2f(0.);
    for (var i = 0; i < 4; i++) {
      let blade = strokes(p, i32(m.blades.x) + i * 11, k + 930 + i * 30, m.blades.y);
      if (blade.x > top.x) { top = blade; }
    }
    tone += m.blades.z * (top.x * (.6 + 1.3 * (top.y - .4)) - .35);
    z += m.blades.w * top.x / m.blades.x;
  }
  return vec2f(tone, z);
}

fn measured(p: vec2f) -> Surface {
  var s: Surface;
  let k = i32(m.seed);
  let independent = sqrt(1. - m.follow * m.follow);
  var tone = 0.f;
  var energy = 0.f;
  var hue = 0.f;
  var gloss: array<f32, 9>;
  for (var i = 0; i < 9; i++) {
    let signal = octave(p, i, k);
    let band = m.bands[i];
    let gain = band.x * select(1., .35, i < 2);
    tone += gain * signal.x;
    energy += gain * gain;
    s.displacement += (m.follow * signal.x + independent * signal.y) * band.z / (6.2832 * f32(1 << u32(i))) * 1.2;
    hue += band.w * signal.z;
    gloss[i] = m.pigments[i].w * signal.w;
  }
  tone /= sqrt(energy);
  if (ground) {
    let shaped = forms(p, k, vec2f(tone, s.displacement));
    tone = shaped.x;
    s.displacement = shaped.y;
  }
  let t = clamp((tone + 2.2) / 4.4 * 11., 0., 10.999);
  let j = i32(t);
  s.tint = mix(m.pigments[j].rgb, m.pigments[j + 1].rgb, fract(t)) * exp(m.axis * clamp(hue, -1.5, 1.5));
  s.rough = m.rough.x + m.rough.y * clamp(tone, -2.5, 2.5);
  for (var i = 1; i < 9; i++) { s.rough += gloss[i]; }
  s.height = clamp(.55 + .12 * tone, 0., 1.);
  return s;
}

fn scratches(p: vec2f, k: i32) -> f32 {
  var result = 0.f;
  for (var i = 0; i < 5; i++) {
    let phase = random4(vec2i(i, 3), vec4i(k)).x;
    let amplitude = random4(vec2i(i, 4), vec4i(k)).x;
    let y = p.y + .04 * sin(6.2831853 * (p.x + phase)) * (amplitude - .5) * 2.;
    let row = fract(y) * f32(90 + i * 37);
    let r = random4(vec2i(i32(floor(row)), i), seeds(k + 5));
    let len = .05 + .3 * r.z;
    let x = fract(p.x - r.y);
    let line = step(.86, r.x) * fade(len, len * .8, x) * smoothstep(0., .02, x);
    result = max(result, line * fade(.32, .05, abs(fract(row) - .5)) * (.4 + .6 * r.w));
  }
  return result;
}

fn surface(p: vec2f) -> Surface {
  var s: Surface;
  if (ground || m.bands[8].x > 0.) {
    s = measured(p);
    if (ground) { return s; }
    // Concrete and asphalt retain the tint chosen by the paint.
    s.tint /= .5 * (m.pigments[5].rgb + m.pigments[6].rgb);
    if (m.layer > 3.5) {
      let w = p + .03 * vec2f(noise(p, 9, 71) + .4 * noise(p, 40, 73), noise(p, 9, 72) + .4 * noise(p, 40, 74));
      let plate = cells(w, vec2i(2), 73, .9);
      let crack = fade(.011, .002, plate.y) * smoothstep(.5, .6, cloud(p, 4, 75, 3, .5));
      s.tint *= 1. - .72 * crack;
      s.displacement -= .0016 * crack;
      s.height *= 1. - .8 * crack;
    } else {
      let w = p + .03 * vec2f(noise(p, 8, 21), noise(p, 8, 22));
      let crack = fade(.005, 0., cells(w, vec2i(3), 24, .8).y) * smoothstep(.55, .66, cloud(p, 5, 26, 3, .5));
      let pore = cells(p, vec2i(150), 6, .95);
      let hole = fade(.3, .1, pore.x) * step(.93, pore.z);
      s.tint *= 1. - .35 * crack - .3 * hole;
      s.displacement -= .0008 * crack + .0004 * hole;
      s.rough += .16;
    }
    return s;
  }
  switch i32(m.layer) {
    case 1: { // enamel
      let peel = cloud(p, 150, 11, 2, .5);
      let grime = cloud(p, 4, 12, 5, .6);
      let edge = cloud(p, 26, 13, 5, .62) + .16 * (noise(p, 120, 14) - .5);
      let chip = smoothstep(.785, .795, edge);
      let under = smoothstep(.765, .785, edge);
      let scratch = scratches(p, 31) * smoothstep(.42, .6, cloud(p, 5, 16, 3, .5));
      let run = cloud(vec2f(p.x, p.y * .125), 24, 17, 3, .6) * cloud(p, 3, 18, 3, .5);
      s.height = .6 + .018 * (peel - .5) - .16 * under - .1 * chip - .07 * scratch;
      s.tint = vec3f(1. + .12 * (grime - .5)) * mix(vec3f(1.), vec3f(.74, .69, .62), smoothstep(.36, .6, run) * .6);
      s.tint = mix(s.tint, vec3f(.62, .6, .58), under * .6);
      s.tint = mix(s.tint, vec3f(.5, .4, .33), chip * .8);
      s.tint = mix(s.tint, vec3f(1.2), scratch * .35);
      s.rough = .36 + .2 * (grime - .4) + .18 * smoothstep(.36, .6, run) + .3 * under + .06 * (peel - .5);
      s.metal = chip * .5 + scratch * .3;
      s.relief = .8;
    }
    case 2: { // rolled steel
      let brushed = noise(vec2f(p.x, p.y * .03125), 320, 44) * .6 + noise(vec2f(p.x, p.y * .0625), 640, 45) * .4;
      let dull = cloud(p, 9, 46, 6, .7);
      let film = cloud(p, 11, 48, 6, .66);
      let scratch = scratches(p.yx, 47);
      let run = cloud(vec2f(p.x, p.y * .125), 24, 49, 4, .6);
      s.height = .6 + .02 * (brushed - .5) - .04 * scratch + .03 * (film - .5);
      s.tint = vec3f(.95 + .1 * (brushed - .5) + .3 * (dull - .5) + .16 * (film - .5));
      s.tint *= mix(vec3f(1.), vec3f(.86, .83, .78), smoothstep(.5, .72, run) * .45);
      s.rough = .46 + .34 * (dull - .5) + .24 * (film - .5) + .08 * (brushed - .5) - .1 * scratch;
      s.metal = 1. - .25 * smoothstep(.5, .7, film);
      s.relief = .6;
    }
    case 3: { // rust
      let flake = cloud(p, 18, 51, 6, .62);
      let broad = cloud(p, 4, 52, 5, .6);
      let pit = cells(p, vec2i(60), 53, 1.);
      s.height = .5 + .34 * (flake - .5) - .12 * fade(.3, .1, pit.x) * step(.5, pit.z);
      s.tint = mix(vec3f(.62, .44, .32), vec3f(1.32, .93, .62), smoothstep(.3, .7, flake * .6 + broad * .4));
      s.tint = mix(s.tint, vec3f(.36, .28, .25), smoothstep(.55, .7, broad) * .7);
      s.rough = .86 - .1 * broad;
      s.metal = .1 * fade(.6, .4, flake);
      s.relief = 1.6;
    }
    case 5: { // rubber
      let g = cloud(p, 220, 81, 2, .5);
      let dust = cloud(p, 6, 82, 5, .6);
      s.height = .5 + .05 * (g - .5);
      s.tint = mix(vec3f(1.), vec3f(1.5, 1.42, 1.3), smoothstep(.45, .8, dust) * .45);
      s.rough = .62 + .24 * dust + .05 * (g - .5);
      s.relief = .7;
    }
    case 6: { // alternating tread studs
      let q = p * 12.;
      let cell = vec2i(floor(q));
      let f = fract(q) - .5;
      let bar = select(-1., 1., ((cell.x + cell.y) & 1) == 0);
      let r = vec2f(f.x + bar * f.y, f.y - bar * f.x) * .7071;
      let stud = fade(1., .45, length(r * vec2f(2.5, 8.5)));
      let wear = cloud(p, 5, 91, 5, .6);
      let fine = cloud(p, 90, 92, 3, .6);
      s.height = .35 + .4 * stud + .04 * (fine - .5);
      s.tint = vec3f(.9 + .3 * (wear - .5) + .22 * stud * wear);
      s.tint *= mix(vec3f(1.), vec3f(.7, .62, .52), (1. - stud) * smoothstep(.4, .7, cloud(p, 7, 93, 4, .6)));
      s.rough = .52 - .2 * stud * wear + .2 * (fine - .5) + .14 * (1. - stud);
      s.metal = .55 + .45 * stud * wear;
      s.relief = 2.;
    }
    default: { // gravel
      let a = gravel(p, 30, 101, 1.);
      let b = gravel(p, 64, 104, .62);
      let c = gravel(p, 130, 107, .36);
      s.height = max(a.x, max(b.x, c.x));
      // Keep the top envelope for relief. At a crossing blend pigments by
      // the exposed share of each dome, with fine grit covering bare ground.
      let width = vec3f(30., 64. * .62, 130. * .36) * (.5 / m.size);
      let visible = 1. - smoothstep(vec3f(0.), width, s.height - vec3f(a.x, b.x, c.x));
      let pigment = dot(visible, vec3f(a.y, b.y, c.y)) / dot(visible, vec3f(1.));
      let id = mix(c.y, pigment, smoothstep(0., width.x, s.height));
      s.tint = mix(vec3f(.62, .6, .57), vec3f(1.4, 1.33, 1.22), id) * (.35 + .75 * s.height);
      s.rough = .88;
      s.relief = 3.2;
    }
  }
  return s;
}

`

export const surfaceShader = /* wgsl */ `${surfaceRecipe}
@group(0) @binding(1) var grainMap: texture_storage_2d_array<rgba8unorm, write>;
@group(0) @binding(2) var finishMap: texture_storage_2d_array<rgba8unorm, write>;

// Each 16 x 16 group shares the right and lower neighbours used to
// estimate slope. Preserve the outside tap across strip and tile seams.
var<workgroup> taps: array<vec2f, 289>;
@compute @workgroup_size(16, 16)
fn paint(@builtin(workgroup_id) group: vec3u,
         @builtin(local_invocation_id) local: vec3u,
         @builtin(local_invocation_index) lane: u32) {
  let own = vec2i(local.xy);
  let start = vec2i(group.xy) * 16 + vec2i(0, i32(m.strip.x));
  let end = vec2i(i32(m.size), i32(m.strip.y));
  var s: Surface;
  // Evaluate the 32 border taps first, then every centre at one call site.
  for (var i = i32(lane) + select(0, 256, lane < 32u); i >= 0; i -= 256) {
    var q = own;
    if (i >= 272) { q = vec2i(i - 272, 16); }
    else if (i >= 256) { q = vec2i(16, i - 256); }
    if (any(start + q > end)) { continue; }
    s = surface((vec2f(start + q) + .5) / m.size);
    taps[q.y * 17 + q.x] = vec2f(s.height, s.displacement);
  }
  workgroupBarrier();
  let pixel = start + own;
  if (any(pixel >= end)) { return; }
  let c = own.y * 17 + own.x;
  let h = vec2f(taps[c + 1].x, taps[c + 17].x);
  let z = vec2f(taps[c + 1].y, taps[c + 17].y);
  let tilt = -(h - s.height) * s.relief * 14. - (z - s.displacement) * m.size;
  let tint = select(s.tint * .5, sqrt(s.tint), ground);
  let grain = vec4f(clamp(tint, vec3f(0.), vec3f(1.)), clamp(s.height, 0., 1.));
  let finish = vec4f(clamp(tilt / m.range * .5 + .5, vec2f(0.), vec2f(1.)),
                     clamp(s.rough, .02, 1.), clamp(s.metal, 0., 1.));
  textureStore(grainMap, pixel, i32(m.strip.z), grain);
  textureStore(finishMap, pixel, i32(m.strip.z), finish);
}
`
