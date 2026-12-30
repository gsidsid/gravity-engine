import { type Air, type Make, type Weather } from './skin.ts'

// skin.ts for a graphics card (GLSL ES 3.00). Same names, same order.
// tools/genesis/skin_gpu.mjs compares the two and times this one.
//
// A shader has 32-bit numbers only, so a position comes in two parts: whole
// metres (`at.o`, integers) and the rest (`at.p`, kept below a few hundred
// metres). Lattices finer than 20 cm add the whole metres as integers and stay
// sharp anywhere on a planet. Keep `at.o` the same for a whole draw call.

/** Declarations and functions. Call `form`, then `paint`. */
export const skin_glsl = /* glsl */ `
precision highp float;
precision highp int;
struct Make { vec4 toneShare[4]; vec3 ironHardShine[4]; float grain_m, flatness, layer_m, layers, folded, gas, gas_m, veins, breaks; };
struct Weather { float rind, worn, rust, coat, seep, lime, film, space, dust, life, flakes; vec3 coat_tone, dust_tone; };
struct Place { ivec3 o; vec3 p; float bed; vec3 n; float open, drop, edge, age, wet, dust_m, coarse, fine; };
struct Lichen { uint id; float inside, r, thick, patchy; uint plate; float rim, plates; };
struct Form { float h, band; uint pick; float seen, old, pit, vein; Lichen lichen; float dusty, pool; };
float whole(float x) { return floor(x + 0.5); }
float sat(float x) { return clamp(x, 0., 1.); }
float rise(float x, float a, float b) { float t = sat((x - a) / (b - a)); return t * t * (3. - 2. * t); }
uint stir(uint h) { h = (h ^ (h >> 16)) * 0x85ebca6bu; h = (h ^ (h >> 13)) * 0xc2b2ae35u; return h ^ (h >> 16); }
uint sub(uint k, uint n) { return stir(k + n * 0x9e3779b1u); }
uint row(uint k, int i, int j) { return stir(k + uint(i) * 0x9e3779b1u + uint(j) * 0x85ebca77u); }
uint site(uint r, int l) { return stir(r + uint(l) * 0xc2b2ae3du); }
float draw(uint id, uint n) { return float(sub(id, n) >> 8) / 16777216.; }
float slope(uint h, vec3 d) {
  uint g = h & 15u;
  float u = g < 8u ? d.x : d.y, v = g < 4u ? d.y : (g == 12u || g == 14u ? d.x : d.z);
  return ((g & 1u) != 0u ? -u : u) + ((g & 2u) != 0u ? -v : v);
}
/** Noise at q cells, on a lattice moved by s whole cells. */
float noise(uint k, vec3 q, ivec3 s) {
  vec3 f = floor(q), d = q - f, e = d * d * d * (d * (d * 6. - 15.) + 10.);
  ivec3 i = ivec3(f) + s;
  uint a = row(k, i.x, i.y), b = row(k, i.x + 1, i.y), c = row(k, i.x, i.y + 1), g = row(k, i.x + 1, i.y + 1);
  vec4 lo = vec4(slope(site(a, i.z), d), slope(site(b, i.z), d - vec3(1, 0, 0)), slope(site(c, i.z), d - vec3(0, 1, 0)), slope(site(g, i.z), d - vec3(1, 1, 0)));
  vec4 hi = vec4(slope(site(a, i.z + 1), d - vec3(0, 0, 1)), slope(site(b, i.z + 1), d - vec3(1, 0, 1)), slope(site(c, i.z + 1), d - vec3(0, 1, 1)), slope(site(g, i.z + 1), d - vec3(1)));
  vec4 m = mix(lo, hi, e.z);
  return mix(mix(m.x, m.y, e.x), mix(m.z, m.w, e.x), e.y);
}
float noise(uint k, vec3 q) { return noise(k, q, ivec3(0)); }
vec3 turn(vec3 p) { return vec3(2. * p.x - p.y + 2. * p.z, 2. * p.x + 2. * p.y - p.z, -p.x + 2. * p.y + 2. * p.z); }
ivec3 turn(ivec3 p) { return ivec3(2 * p.x - p.y + 2 * p.z, 2 * p.x + 2 * p.y - p.z, -p.x + 2 * p.y + 2 * p.z); }
float seen(float size, float fine) { return rise(size / fine, 1.2, 4.); }
struct Grain { uint id; vec3 off; float rim; };
Grain grain(uint k, vec3 q, ivec3 s) {
  vec3 b = floor(q - 0.5);
  ivec3 c = ivec3(b) + s;
  float one = 9., two = 9.;
  Grain g = Grain(0u, vec3(0), 0.);
  for (int i = 0; i < 2; i++) for (int j = 0; j < 2; j++) {
    uint r = row(k, c.x + i, c.y + j);
    for (int l = 0; l < 2; l++) {
      uint h = site(r, c.z + l);
      vec3 o = q - b - vec3(i, j, l) - 0.1 - vec3(h & 1023u, (h >> 10) & 1023u, (h >> 20) & 1023u) * 0.00078125;
      float d = dot(o, o) * (0.45 + 0.35 * float(h >> 30));
      if (d < one) { two = one; one = d; g.id = h; g.off = o; } else if (d < two) two = d;
    }
  }
  g.rim = sqrt(two) - sqrt(one);
  return g;
}
struct Ball { uint id; float deep, r; };
Ball ball(uint k, vec3 q, ivec3 s, float share, float low) {
  vec3 b = floor(q - 0.5);
  ivec3 c = ivec3(b) + s;
  Ball best = Ball(0u, 0., 1.);
  for (int i = 0; i < 2; i++) for (int j = 0; j < 2; j++) {
    uint w = row(k, c.x + i, c.y + j);
    for (int l = 0; l < 2; l++) {
      uint h = site(w, c.z + l);
      if (draw(h, 0u) >= share) continue;
      float u = draw(h, 1u), r = mix(low, 0.5, u * u);
      vec3 o = q - b - vec3(i, j, l) - vec3(h & 1023u, (h >> 10) & 1023u, (h >> 20) & 1023u) * 0.0009765625;
      float deep = 1. - length(o) / r;
      if (deep > best.deep) best = Ball(h, deep, r);
    }
  }
  return best;
}
struct Layer { uint id; float rim; };
float cut_(uint k, int i) { return float(i) + 0.8 * (draw(k, uint(i)) - 0.5); }
Layer layer(uint k, float x) {
  int i = int(floor(x));
  if (x < cut_(k, i)) i--; else if (x >= cut_(k, i + 1)) i++;
  return Layer(sub(k, uint(i) ^ 0x5bd1e995u), min(x - cut_(k, i), cut_(k, i + 1) - x));
}
float bound(Make m, float band, int n) {
  float c = 0.;
  for (int i = 0; i <= n; i++) c += m.toneShare[i].w;
  float b = -clamp(band, -0.95, 0.95), a = 1. + b;
  c = min(c, 1.);
  return sat(2. * c / (a + sqrt(max(a * a - 4. * b * c, 0.))));
}
int pick(Make m, float band, float u) { for (int n = 0; n < 3; n++) if (u < bound(m, band, n)) return n; return 3; }
float scar(Ball b, float size) { float cut = b.deep * b.r * size; return min(cut * 0.5, 0.05 * size * b.r + 0.12 * cut); }
float age(Ball b) { if (!(b.deep > 0.)) return 1.; float u = draw(b.id, 2u); return mix(1., 0.02 + 0.98 * u * (2. - u), rise(b.deep, 0., 0.05)); }

Lichen lichen(uint k, Weather w, Place at, float old, float bend, float ragged) {
  Lichen best = Lichen(0u, -1., 1., 0., 0., 0u, 0., 0.);
  if (w.life <= 0.) return best;
  vec3 p = at.p; ivec3 o = at.o; float fine = at.fine; vec3 far = p + vec3(o);
  float likes = w.life * w.seep * rise(at.open, 0.12, 0.55) * sat(0.35 + 2.8 * bend + 1.6 * noise(sub(k, 67u), p * 7., o * 7) + 0.4 * at.n.y) * rise(noise(sub(k, 65u), far * 1.1), -0.28, 0.1);
  if (likes <= 0.02) return best;
  float lobes = 0.8 * noise(sub(k, 64u), p * 27., o * 27);
  if (fine < 0.0116) lobes += noise(sub(k, 61u), turn(p) * 24., turn(o) * 24) * seen(0.0139, fine);
  if (fine < 0.0036) lobes += 0.55 * noise(sub(k, 62u), p * 231., o * 231) * seen(0.0043, fine);
  int per[4] = int[4](4, 11, 33, 90);
  vec4 least = vec4(0.32, 0.2, 0.14, 0.12), much = vec4(0.75, 0.8, 0.9, 1.);
  for (int n = 0; n < 4; n++) {
    float per_m = float(per[n]);
    if (0.6 / per_m < fine) break;
    Ball b = ball(sub(k, uint(68 + n)), p * per_m + vec3(0.7, 0.5, -0.6) * (0.16 * ragged), o * per[n], sat(likes * much[n]), least[n]);
    if (b.deep <= 0.) continue;
    float r = b.r / per_m;
    if (draw(b.id, 3u) > old) continue;
    float inside = b.deep * r + min(0.009, 0.3 * r) * lobes;
    if (inside > 0. && b.deep * r > best.inside) { best.id = b.id; best.inside = inside; best.r = r; }
  }
  if (best.inside <= 0.) return best;
  float gone = best.r > 0.03 ? rise(best.inside / best.r + 0.35 * lobes + 0.5 * ragged, 0.62, 0.72) : 0.;
  bool leafy = draw(best.id, 4u) > 0.55 && best.r > 0.012;
  float s = seen(leafy ? 0.0067 : 0.0019, fine);
  Grain g = Grain(0u, vec3(0), 0.);
  if (s > 0.) { int c = leafy ? 150 : 520; g = grain(sub(k, 66u), p * float(c) + vec3(0.8, -0.6, 0.9) * (leafy ? 0.5 * lobes : 0.), o * c); }
  float plates = leafy ? mix(0.6, 0.12 + 0.88 * rise(g.rim, 0., 0.45), s) : 1. - 0.4 * s * (1. - rise(g.rim, 0.04, 0.3));
  if (leafy) best.inside += 0.0045 * s * (g.rim - 0.3);
  best.plate = g.id; best.rim = g.rim; best.plates = s;
  float edge = rise(best.inside, 0., max(0.0011, fine));
  best.thick = (leafy ? 0.0045 : 0.0011) * edge * plates * (1. - gone);
  best.patchy = edge * (1. - gone);
  return best;
}

/** Whole metres for \`at.o\` that give a loose stone its place inside the rock. The second one is also its bed. */
ivec3 piece(uint key) { return ivec3(floor(vec3(draw(key, 1u), draw(key, 2u), draw(key, 3u)) * 1024.)); }
/** \`at.age\` for the side of a loose stone that faces n, in the stone's own frame. */
float bare(uint key, vec3 n) {
  float u = draw(key, 4u), age = u * u;
  for (int i = 0; i < 6; i++) { u = draw(key, uint(5 + i)); age = max(age, u * (2. - u) * rise(i < 3 ? n[i] : -n[i - 3], 0.55, 0.8)); }
  return age;
}
Form form(uint k, Make m, Weather w, Place at) {
  vec3 p = at.p; ivec3 o = at.o; float fine = at.fine, up = at.n.y; vec3 far = p + vec3(o);
  float bend = noise(sub(k, 1u), p * 2., o * 2), fold = noise(sub(k, 6u), far * 0.7);
  float bed = at.bed + m.folded * (0.34 * fold + 0.1 * bend), v;
  // Test the size before the noise: what is under a pixel costs nothing.
  if ((v = seen(0.14, fine)) > 0.) bed += m.folded * 0.012 * noise(sub(k, 2u), p * 7., o * 7) * v;
  // This one stays at any size: it shapes outlines, which would jump if it faded.
  float ragged = noise(sub(k, 3u), p * 33., o * 33), show = seen(0.06, fine);
  vec3 f = p + vec3(1, 0.6, -0.8) * (0.012 * ragged);
  float share = w.flakes * mix(0.35, 1., at.edge), few = seen(0.05, fine);
  Ball big = ball(sub(k, 4u), f * 3., o * 3, share, 0.16), small = Ball(0u, 0., 1.);
  if (few > 0.) small = ball(sub(k, 5u), f * 13., o * 13, share, 0.12);
  float chip = max(scar(big, 0.333), scar(small, 0.077) * few);
  float old = at.age * min(age(big), mix(1., age(small), few));
  float h = -chip, wave = 0., deep = 0.;
  int per[10] = int[10](1, 1, 7, 5, 33, 24, 160, 117, 770, 560);
  float high[10] = float[10](1., 0.4635, 0.17, 0.075, 0.05, 0.0501, 0.02865, 0.01653, 0.00954, 0.00552);
  for (int n = 0; n < 10; n++) {
    bool turned = (n & 1) == 1 ;
    float size = 1. / (float(per[n]) * (turned ? 3. : 1.));
    if (size > at.coarse) continue;
    if (size < fine * 1.2) continue;
    float v = noise(sub(k, uint(10 + n)), (turned ? turn(p) : p) * float(per[n]), (turned ? turn(o) : o) * per[n]) * high[n] * seen(size, fine);
    wave += v * (v < 0. ? 1.35 : 0.8);
    if (size < 0.2) deep += v / high[n];
  }
  float facet = 0.;
  for (int n = 0; n < 3; n++) {
    float size = n == 0 ? 0.125 : n == 1 ? 0.04 : 0.0125;
    if (size > at.coarse * 2.5 || size < fine * 1.2) continue;
    int c = n == 0 ? 8 : n == 1 ? 25 : 80;
    Grain g = grain(sub(k, uint(25 + n)), vec3(p.x, bed * mix(1., 1.6, m.layers), p.z) * float(c) + vec3(0.9, 0.7, -0.8) * (0.35 * ragged), ivec3(o.x, 0, o.z) * c);
    vec3 tilt = vec3(draw(g.id, 2u), draw(g.id, 3u), draw(g.id, 4u)) - 0.5;
    facet += size * seen(size, fine) * (0.42 * dot(tilt, g.off) + 0.1 * (draw(g.id, 5u) - 0.5)) * rise(g.rim, 0., 0.06 + 0.3 * w.worn * old);
  }
  facet *= m.breaks * mix(1., 0.6, w.worn * old);
  h += facet + 0.055 * m.breaks * wave;
  float band = 0., stepped = 0.;
  if (m.layers > 0.) {
    Layer thin = layer(sub(k, 21u), bed / m.layer_m + 0.12 * ragged), fat = layer(sub(k, 22u), bed / (m.layer_m * 6.3) + 0.05 * bend);
    float s = seen(m.layer_m, fine), a = draw(thin.id, 1u) - 0.5, b = draw(fat.id, 1u) - 0.5, bed_m = m.layer_m * 41.;
    Layer wide = layer(sub(k, 23u), bed / bed_m + 0.02 * bend);
    float c = (draw(wide.id, 1u) - 0.5) * seen(bed_m, fine), pale = draw(fat.id, 2u) < 0.13 ? 1.1 : 0., broad = mix(1., seen(m.layer_m * 6.3, fine), 0.8);
    band = m.layers * (1.1 * c + 0.8 * a * s * (1. - 0.7 * pale) + (1.2 * b + pale) * broad);
    float gap = min(0.22 * m.layer_m, 0.004) * (0.6 + 1.6 * abs(ragged));
    float seam = (1. - rise(thin.rim * m.layer_m, 0., 1.6 * gap + fine)) * rise(ragged + 1.4 * draw(thin.id, 4u), 0.35, 0.75);
    stepped = m.layers * (0.45 * min(m.layer_m, 0.02) * (a * s * rise(thin.rim, 0., 0.2) + 1.4 * b * rise(fat.rim, 0., 0.05)) - 0.8 * gap * seam * s);
    h += stepped * mix(0.35, 1., old * w.rind);
  }
  float near = whole(1. / m.grain_m), along = max(whole(near / m.flatness), 1.), c1 = whole(0.23 * near), c2 = whole(0.071 * near);
  float s1 = seen(4.3 * m.grain_m, fine), s2 = seen(14. * m.grain_m, fine);
  if (s1 > 0.) band += 0.9 * noise(sub(k, 32u), p * c1, o * int(c1)) * s1;
  if (s2 > 0.) band += 0.45 * noise(sub(k, 33u), p * c2, o * int(c2)) * s2;
  float sharp = rise(m.grain_m / fine, 1.6, 6.), lumps = 0.;
  Grain g = Grain(0u, vec3(0), 0.);
  if (sharp > 0.) {
    float jag = 0.3 * noise(sub(k, 34u), p * (3. * near), o * int(3. * near)), worn = w.worn * old;
    g = grain(sub(k, 31u), vec3(p.x * along, bed * near, p.z * along) + vec3(1, -0.8, 0.7) * jag, ivec3(o.x, 0, o.z) * int(along));
    float hard = m.ironHardShine[pick(m, band, draw(g.id, 1u))].y;
    vec3 face = vec3(draw(g.id, 2u), draw(g.id, 3u), draw(g.id, 4u)) - 0.5;
    lumps = min(m.grain_m, 0.012) * sharp * (mix(0.75, 0.25, worn) * dot(face, g.off) + mix(0.1, 0.42, worn) * (hard - 0.6) - 0.1 * worn * (1. - rise(g.rim, 0., 0.14)));
    h += lumps * max(m.breaks, 0.4);
  }
  float pit = 0.;
  if (m.gas > 0.) for (int n = 0; n < 3; n++) {
    float s = m.gas_m * (n == 0 ? 1. : n == 1 ? 0.37 : 0.14);
    if (s < fine) break;
    float per_m = whole(1. / s), v = seen(s * 0.5, fine);
    if (v <= 0.) break;
    Ball b = ball(sub(k, uint(41 + n)), vec3(p.x, bed * 1.35, p.z) * per_m + vec3(1, 0.7, -0.9) * (0.11 * noise(sub(k, 48u), p * (2. * per_m), o * int(2. * per_m))), ivec3(o.x, 0, o.z) * int(per_m), sat(m.gas * (1.1 + 1.6 * bend + 0.5 * float(n))), 0.27);
    float low = sat(b.deep * 1.7);
    h -= 0.62 * s * b.r * sqrt(low * (2. - low)) * v;
    pit = max(pit, rise(b.deep, 0., 0.35) * v);
  }
  if (w.lime > 0. && (v = seen(0.03, fine)) > 0.) {
    Ball b = ball(sub(k, 44u), (p + 0.006 * ragged) * 31., o * 31, 0.75 * w.lime * sat(0.6 + 1.6 * bend), 0.15);
    h -= 0.012 * b.r * rise(b.deep, 0., 0.8) * old * v;
    pit = max(pit, 0.7 * rise(b.deep, 0.1, 0.6) * old * v);
    float run = noise(sub(k, 45u), vec3(p.x * 24., far.y * 1.6, p.z * 24.), ivec3(o.x, 0, o.z) * 24);
    h -= 0.012 * w.lime * old * (1. - rise(abs(run), 0., 0.28)) * rise(up, -0.1, 0.5) * v;
  }
  if (w.space > 0.) for (int n = 0; n < 2; n++) {
    int c = n == 0 ? 41 : 190; float per_m = float(c);
    if (0.5 / per_m < fine) break;
    Ball b = ball(sub(k, uint(46 + n)), p * per_m, o * c, 0.5 * w.space, 0.06);
    float s = seen(0.4 / per_m, fine);
    h -= 0.3 * b.r / per_m * rise(b.deep, 0., 0.7) * s;
    pit = max(pit, 0.5 * rise(b.deep, 0.1, 0.5) * s);
  }
  float vein = 0.;
  if (m.veins > 0. && show > 0.) {
    for (int n = 0; n < 2; n++) {
      Layer v = layer(sub(k, uint(51 + n)), (dot(far, n == 0 ? vec3(0.83, 0.42, 0.37) : vec3(-0.31, 0.55, 0.78)) + 0.012 * bend + 0.0025 * ragged) * 3.);
      if (draw(v.id, 2u) >= m.veins) continue;
      float u = draw(v.id, 1u), wide = 0.0006 + 0.011 * u * u * u;
      vein = max(vein, (1. - rise(v.rim * 0.33, 0.6 * wide, wide + fine)) * sat(2. * wide / fine));
    }
    vein *= show;
    h += 0.0022 * vein * old * w.rind;
  }
  float torn = rise(bend, -0.05, 0.3) * seen(0.004, fine);
  if (torn > 0.) {
    float line = abs(noise(sub(k, 53u), p * 2. + vec3(1, 0.4, 0.8) * (0.09 * ragged), o * 2));
    h -= 0.005 * torn * (1. - rise(line, 0., 0.012));
    pit = max(pit, torn * (1. - rise(line, 0.002, 0.014)));
  }
  pit = max(pit, rise(-deep, 0.1, 1.1) * 0.8);
  Lichen crust = lichen(k, w, at, old, bend, ragged);
  h += crust.thick;
  float level = at.dust_m * rise(up, 0.45, 0.9) + 0.0006 * w.dust * rise(up, 0., 0.7);
  float low = facet + 0.055 * m.breaks * wave + lumps + stepped - 0.35 * chip - 0.3 * crust.thick, fill = level * 2.4 - 0.012;
  float dusty = rise(fill - low, -0.0012, 0.0012) * rise(level, 0., 0.0004);
  if (fill > low) h += min(fill - low, level * 2.) * 0.85 * dusty;
  float brim = -0.01 + 0.0075 * at.wet * rise(up, 0.75, 0.99), pool = rise(at.wet, 0.5, 0.8) * rise(brim - low, 0., 0.0008);
  h += pool * max(brim - low, 0.);
  return Form(h, band, g.id, sharp, old, pit, vein, crust, dusty, pool);
}

/** Linear colour, and roughness from 0 mirror to 1 chalk. */
vec4 paint(uint k, Make m, Weather w, Place at, Form f) {
  vec3 p = at.p; ivec3 o = at.o; float fine = at.fine, up = at.n.y, old = f.old; vec3 far = p + vec3(o);
  vec3 tone = vec3(0); float iron = 0., last = 0.;
  for (int n = 0; n < 4; n++) {
    float next = n == 3 ? 1. : bound(m, f.band, n);
    tone += m.toneShare[n].rgb * (next - last); iron += m.ironHardShine[n].x * (next - last); last = next;
  }
  float mean_iron = iron, rough = 0.9;
  if (f.seen > 0.) {
    int one = pick(m, f.band, draw(f.pick, 1u));
    tone = mix(tone, m.toneShare[one].rgb * (0.78 + 0.44 * draw(f.pick, 5u)), f.seen);
    iron = mix(iron, m.ironHardShine[one].x, f.seen);
    rough = mix(0.9, mix(0.85, 0.22, m.ironHardShine[one].z * draw(f.pick, 6u)), f.seen * (1. - old * w.rind));
  }
  float clump = 0., v;
  if ((v = seen(0.055, fine)) > 0.) clump += noise(sub(k, 58u), turn(p) * 6., turn(o) * 6) * v;
  if ((v = seen(0.021, fine)) > 0.) clump += 0.6 * noise(sub(k, 72u), p * 47., o * 47) * v;
  tone *= 1. + 0.3 * clump;
  tone = mix(tone, vec3(0.62, 0.6, 0.55), 0.85 * f.vein);
  float grey = (tone.r + tone.g + tone.b) / 3.;
  float broad = 1.1 * noise(sub(k, 79u), far * vec3(0.13, 0.07, 0.13));
  if ((v = seen(2.2, fine)) > 0.) broad += 0.6 * noise(sub(k, 80u), far * vec3(0.45, 0.22, 0.45)) * v;
  if ((v = seen(0.6, fine)) > 0.) broad += 0.4 * noise(sub(k, 73u), far * vec3(1.7, 0.8, 1.7)) * v;
  if ((v = seen(0.17, fine)) > 0.) broad += 0.3 * noise(sub(k, 74u), vec3(p.x * 6., far.y * 2.5, p.z * 6.), ivec3(o.x, 0, o.z) * 6) * v;
  float patches = noise(sub(k, 7u), p * 3., o * 3) + 0.3 * clump;
  if ((v = seen(0.09, fine)) > 0.) patches += 0.5 * noise(sub(k, 8u), p * 11., o * 11) * v;
  float crust = w.rind * old * rise(patches, -0.3, 0.3), chalk = grey * 0.86 + 0.09 * crust;
  tone = mix(tone, chalk * vec3(0.99, 0.985, 0.96), 0.25 * w.rind * old + 0.5 * crust);
  float stain = w.rust * old * sat(iron * mix(0.55, 0.25, f.seen) + mean_iron * (0.25 + 2.6 * broad) + 0.5 * f.pit * mean_iron);
  vec3 rust = mix(vec3(0.3, 0.115, 0.032), vec3(0.42, 0.23, 0.085), sat(0.5 + 1.4 * clump));
  tone = mix(tone, rust * (0.22 + 1.5 * grey), 0.8 * sat(stain));
  tone *= 1. - w.space * old * 0.42 * sat(1. + broad);

  float steep = 1. - rise(abs(up), 0.45, 0.88), coat = 0., gone = 1. / (1. + at.drop / 3.);
  if (w.seep > 0. || w.coat > 0.) {
    float spring = 0., lane = 0., left = gone;
    if (steep > 0.) {
      spring = rise(noise(sub(k, 59u), far * vec3(0.12, 0.012, 0.12)) + 0.6 * noise(sub(k, 60u), far * vec3(0.37, 0.02, 0.37)), 0.02, 0.5);
      left = 1. / (1. + at.drop / (3. + 22. * spring));
      float sway = 0.05 * noise(sub(k, 75u), p * 2., o * 2);
      vec3 q = vec3(p.x + sway, far.y, p.z + sway); ivec3 s = ivec3(o.x, 0, o.z);
      lane = 0.75 * noise(sub(k, 55u), far * vec3(0.31, 0.011, 0.31));
      if ((v = seen(0.9, fine)) > 0.) lane += 0.8 * noise(sub(k, 56u), vec3(far.x + sway, far.y, far.z + sway) * vec3(1.1, 0.035, 1.1)) * v;
      if ((v = seen(0.25, fine)) > 0.) lane += 0.8 * noise(sub(k, 76u), q * vec3(4, 0.11, 4), s * 4) * v;
      if ((v = seen(0.077, fine)) > 0.) lane += 0.6 * noise(sub(k, 77u), q * vec3(13, 0.35, 13), s * 13) * v;
      if ((v = seen(0.021, fine)) > 0.) lane += 0.35 * noise(sub(k, 78u), vec3(p.x, far.y, p.z) * vec3(47, 1.3, 47), s * 47) * v;
    }
    float run = w.seep * steep * rise(lane + 1.1 * spring * left - 0.17, 0., 0.5) * left * old;
    if (w.coat > 0.) {
      float gate = noise(sub(k, 57u), far * vec3(0.047, 0.06, 0.047));
      float film = w.coat * (0.62 + 2.3 * gate + 0.45 * broad + (0.35 + 1.3 * spring) * lane * steep + 0.6 * spring * left * steep + 0.25 * clump - 0.7 * at.edge) * rise(at.open, 0.05, 0.4) + 0.5 * w.coat * run;
      coat = old * rise(film, 0., 1.05);
    }
    tone = mix(tone, w.coat_tone * (0.8 + 0.5 * sat(0.5 + clump)), 0.93 * coat);
    rough = mix(rough, 0.5, coat * 0.8);
    tone = mix(tone, vec3(0.035, 0.036, 0.031), 0.9 * run * w.film);
    tone = mix(tone, vec3(0.52, 0.5, 0.45), 0.6 * w.seep * w.lime * steep * (1. - rise(lane, -0.42, -0.1)) * old);
  }
  vec3 dirt = mix(w.dust_tone * 0.3, vec3(0.05, 0.042, 0.03), w.film);
  tone = mix(tone, dirt, 0.55 * f.pit * (0.25 + 0.75 * old) * sat(w.rind + w.dust));

  Lichen l = f.lichen;
  if (l.patchy > 0.) {
    float u = draw(l.id, 5u), lime = sat(w.lime * 1.4), sun = at.open;
    float a = 0.04 + 0.12 * lime, b = 0.05 + 0.12 * lime + 0.2 * (1. - lime) * sun, c = 0.42 + 0.06 * sun;
    vec3 pigment = u < a ? vec3(0.33, 0.155, 0.045) : u < b ? vec3(0.225, 0.235, 0.13) : u < c ? vec3(0.055, 0.053, 0.047) : u < 0.8 ? vec3(0.17, 0.185, 0.15) : vec3(0.33, 0.345, 0.31);
    vec3 skin = pigment * ((0.75 + 0.5 * draw(l.id, 6u)) * (1. + 0.3 * clump));
    float rim = 1. - rise(l.inside, 0.0008, 0.0035), s = l.plates;
    skin = draw(l.id, 7u) < 0.3 ? mix(skin, vec3(0.05, 0.05, 0.045), 0.7 * rim) : mix(skin, (skin + vec3(0.35, 0.36, 0.3)) * 0.75, 0.55 * rim);
    float fruit = s * rise(l.inside, 0.004, 0.012) * (draw(l.plate, 9u) < 0.16 ? rise(l.rim, 0.05, 0.3) : 0.);
    skin = mix(skin, pigment * 0.35, 0.8 * fruit) * (1. - 0.35 * s * (1. - rise(l.rim, 0.02, 0.25)));
    tone = mix(tone, skin, 0.95 * l.patchy);
    rough = mix(rough, 0.95, l.patchy);
  }
  vec3 dust = w.dust_tone * (0.9 + 0.3 * clump);
  tone = mix(tone, dust, 0.94 * f.dusty);
  tone = mix(tone, dust, 0.35 * w.dust * rise(up, 0.1, 0.9) * (0.6 + 0.4 * f.pit));
  rough = mix(rough, 1., f.dusty);
  float soak = at.wet * mix(0.35, 1., sat(w.rind + f.dusty + l.patchy));
  tone = max(tone * mix(vec3(1), 0.36 + 0.42 * tone, soak), 0.004);
  rough = mix(mix(rough, 0.3, 0.85 * rise(at.wet, 0.2, 0.9)), 0.03, f.pool);
  return vec4(tone, rough);
}
`
/** A side covers only a few thousand texels. Changing the uniforms is much
 * cheaper than making the driver compile a pipeline per rock and climate.
 * Keep the rows grouped like the two GLSL structs, with explicit padding. */
export function skinValues(m: Make, w: Weather) {
  const { air } = w
  return new Float32Array([
    ...m.minerals.flatMap(x => [...x.tone, x.share]),
    ...m.minerals.flatMap(x => [x.iron, x.hard, x.shine, 0]),
    m.grain_m, m.flat, m.layer_m, 0,
    m.layers, m.folded, m.gas, 0,
    m.gas_m, m.veins, m.breaks, 0,
    w.rind, w.worn, w.rust, w.coat,
    w.seep, w.lime, w.film, w.space,
    air.dust, air.life, air.flakes, 0,
    ...w.coat_tone, 0,
    ...air.dust_tone, 0,
  ])
}

export const skinUniforms = `
uniform highp vec4 strata[16];
Make stoneType(){
  return Make(vec4[4](strata[0], strata[1], strata[2], strata[3]),
    vec3[4](strata[4].xyz, strata[5].xyz, strata[6].xyz, strata[7].xyz),
    strata[8].x, strata[8].y, strata[8].z,
    strata[9].x, strata[9].y, strata[9].z,
    strata[10].x, strata[10].y, strata[10].z);
}
Weather stoneWeather(){
  return Weather(strata[11].x, strata[11].y, strata[11].z, strata[11].w,
    strata[12].x, strata[12].y, strata[12].z, strata[12].w,
    strata[13].x, strata[13].y, strata[13].z, strata[14].xyz, strata[15].xyz);
}
`

const number = (x: number) => (Number.isInteger(x) ? x.toFixed(1) : String(x))
const vec = (v: readonly number[]) => `vec${v.length}(${v.map(number).join(', ')})`
/** One rock in one air as constants. A shader made for a single rock lets the
 * compiler drop what that rock does not have. */
export function constants(m: Make, w: Weather) {
  const a: Air = w.air
  return `
const Make rock = Make(vec4[4](${m.minerals.map((x) => vec([...x.tone, x.share])).join(', ')}), vec3[4](${m.minerals.map((x) => vec([x.iron, x.hard, x.shine])).join(', ')}),
  ${[m.grain_m, m.flat, m.layer_m, m.layers, m.folded, m.gas, m.gas_m, m.veins, m.breaks].map(number).join(', ')});
const Weather weather = Weather(${[w.rind, w.worn, w.rust, w.coat, w.seep, w.lime, w.film, w.space, a.dust, a.life, a.flakes].map(number).join(', ')}, ${vec(w.coat_tone)}, ${vec(a.dust_tone)});
`
}
