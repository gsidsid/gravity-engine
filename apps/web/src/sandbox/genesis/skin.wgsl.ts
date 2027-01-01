import { patternTable } from './pattern.ts'
import { type Air, type Make, sub, weather } from './skin.ts'

export type RockPattern = { make: Make; air: Air }

// Fifteen 16-byte rows. Keep the 32-bit seed out of the float path, even
// when its bits represent a NaN. Array elements always start on a new row.
export const rockBytes = 15 * 16

export function rockPatterns(device: GPUDevice, rocks: readonly RockPattern[], seed: number) {
  return patternTable(device, 'Rock recipes', rockBytes, rocks, (bytes, offset, { make: m, air }, i) => {
    const values = new Float32Array(bytes, offset, rockBytes / 4)
    const w = weather(air, m)
    let limit = 0
    m.minerals.forEach(({ tone, share, iron, hard, shine }, n) => {
      // Accumulate the mineral boundaries once, in shader precision.
      limit = Math.fround(limit + Math.fround(share))
      values.set([...tone, Math.min(limit, 1)], 4 * n)
      values.set([iron, hard, shine], 16 + 4 * n)
    })
    values.set([
      m.grain_m, m.flat, m.layer_m, m.layers, m.folded, m.gas, m.gas_m, m.veins, m.breaks,
      w.rind, w.worn, w.rust, w.coat, w.seep, w.lime, w.film, w.space, air.dust, air.life, air.flakes,
      ...w.coat_tone,
    ], 32)
    new Uint32Array(bytes, offset, rockBytes / 4)[55] = sub(seed, i)
    values.set(air.dust_tone, 56)
  })
}

// The same physical model as skin.ts. Keep whole metres in the integer
// lattice until hashing. A submillimetre edge stays sharp far from origin.
export const stoneSkin = /* wgsl */ `
struct Recipe {
  toneLimit: array<vec4f, 4>,
  ironHardShine: array<vec3f, 4>,
  grainM: f32, flatness: f32, layerM: f32, layers: f32,
  folded: f32, gas: f32, gasM: f32, veins: f32,
  breaks: f32, rind: f32, worn: f32, rust: f32,
  coat: f32, seep: f32, lime: f32, film: f32,
  space: f32, dust: f32, life: f32, flakes: f32,
  coatTone: vec3f, key: u32,
  dustTone: vec3f,
}
@group(0) @binding(2) var<uniform> rock: Recipe;

struct Place {
  o: vec3i, p: vec3f, bed: f32, n: vec3f, open: f32, drop: f32, edge: f32,
  age: f32, wet: f32, dustM: f32, coarse: f32, fine: f32,
}
struct Lichen {
  id: u32, inside: f32, radius: f32, thick: f32, patchy: f32,
  plate: u32, rim: f32, plates: f32,
}
struct Form {
  h: f32, band: f32, pick: u32, seen: f32, old: f32, pit: f32,
  vein: f32, lichen: Lichen, dusty: f32, pool: f32,
}
fn whole(x: f32) -> f32 { return floor(x + .5); }
fn rise(x: f32, a: f32, b: f32) -> f32 { return smoothstep(a, b, x); }
fn seen(size: f32, fine: f32) -> f32 { return rise(size / fine, 1.2, 4.); }
fn stir(x: u32) -> u32 {
  let a = (x ^ (x >> 16u)) * 0x85ebca6bu;
  let b = (a ^ (a >> 13u)) * 0xc2b2ae35u;
  return b ^ (b >> 16u);
}
fn sub(k: u32, n: u32) -> u32 { return stir(k + n * 0x9e3779b1u); }
fn row(k: u32, i: i32, j: i32) -> u32 { return stir(k + u32(i) * 0x9e3779b1u + u32(j) * 0x85ebca77u); }
fn site(r: u32, z: i32) -> u32 { return stir(r + u32(z) * 0xc2b2ae3du); }
fn draw(id: u32, n: u32) -> f32 { return f32(sub(id, n) >> 8u) / 16777216.; }
fn slope(h: u32, d: vec3f) -> f32 {
  let g = h & 15u;
  let u = select(d.y, d.x, g < 8u);
  let v = select(select(d.z, d.x, g == 12u || g == 14u), d.y, g < 4u);
  return select(u, -u, (g & 1u) != 0u) + select(v, -v, (g & 2u) != 0u);
}
fn noise(k: u32, q: vec3f, shift: vec3i) -> f32 {
  let cell = floor(q);
  let d = q - cell;
  let e = d * d * d * (d * (d * 6. - vec3f(15.)) + vec3f(10.));
  let i = vec3i(cell) + shift;
  let a = row(k, i.x, i.y);
  let b = row(k, i.x + 1, i.y);
  let c = row(k, i.x, i.y + 1);
  let g = row(k, i.x + 1, i.y + 1);
  let lo = vec4f(slope(site(a, i.z), d), slope(site(b, i.z), d - vec3f(1, 0, 0)),
    slope(site(c, i.z), d - vec3f(0, 1, 0)), slope(site(g, i.z), d - vec3f(1, 1, 0)));
  let hi = vec4f(slope(site(a, i.z + 1), d - vec3f(0, 0, 1)), slope(site(b, i.z + 1), d - vec3f(1, 0, 1)),
    slope(site(c, i.z + 1), d - vec3f(0, 1, 1)), slope(site(g, i.z + 1), d - vec3f(1)));
  let m = mix(lo, hi, e.z);
  return mix(mix(m.x, m.y, e.x), mix(m.z, m.w, e.x), e.y);
}
fn broadNoise(k: u32, q: vec3f) -> f32 { return noise(k, q, vec3i(0)); }
fn turn(p: vec3f) -> vec3f {
  return vec3f(2. * p.x - p.y + 2. * p.z, 2. * p.x + 2. * p.y - p.z, -p.x + 2. * p.y + 2. * p.z);
}
fn turnCell(p: vec3i) -> vec3i {
  return vec3i(2 * p.x - p.y + 2 * p.z, 2 * p.x + 2 * p.y - p.z, -p.x + 2 * p.y + 2 * p.z);
}
fn jitter(h: u32) -> vec3f {
  return vec3f(vec3u(h, h >> 10u, h >> 20u) & vec3u(1023));
}

// Search eight neighbouring cell centres. The second closest supplies
// the grain rim, while a bubble uses the deepest intersection.
struct Grain { id: u32, off: vec3f, rim: f32 }
fn grain(k: u32, q: vec3f, shift: vec3i) -> Grain {
  let base = floor(q - vec3f(.5));
  let c = vec3i(base) + shift;
  var one = 9.;
  var two = 9.;
  var g: Grain;
  for (var i = 0; i < 2; i++) {
    for (var j = 0; j < 2; j++) {
      let r = row(k, c.x + i, c.y + j);
      for (var z = 0; z < 2; z++) {
        let h = site(r, c.z + z);
        let off = q - base - vec3f(vec3i(i, j, z)) - vec3f(.1) - jitter(h) * .00078125;
        let d = dot(off, off) * (.45 + .35 * f32(h >> 30u));
        if (d < one) { two = one; one = d; g.id = h; g.off = off; }
        else if (d < two) { two = d; }
      }
    }
  }
  g.rim = sqrt(two) - sqrt(one);
  return g;
}
struct Ball { id: u32, deep: f32, radius: f32 }
fn ball(k: u32, q: vec3f, shift: vec3i, share: f32, low: f32) -> Ball {
  let base = floor(q - vec3f(.5));
  let c = vec3i(base) + shift;
  var best = Ball(0u, 0., 1.);
  for (var i = 0; i < 2; i++) {
    for (var j = 0; j < 2; j++) {
      let w = row(k, c.x + i, c.y + j);
      for (var z = 0; z < 2; z++) {
        let h = site(w, c.z + z);
        if (draw(h, 0u) >= share) { continue; }
        let u = draw(h, 1u);
        let radius = mix(low, .5, u * u);
        let off = q - base - vec3f(vec3i(i, j, z)) - jitter(h) * .0009765625;
        let depth = 1. - length(off) / radius;
        if (depth > best.deep) { best = Ball(h, depth, radius); }
      }
    }
  }
  return best;
}
struct Layer { id: u32, rim: f32 }
fn cut(k: u32, i: i32) -> f32 { return f32(i) + .8 * (draw(k, u32(i)) - .5); }
fn layer(k: u32, x: f32) -> Layer {
  var i = i32(floor(x));
  if (x < cut(k, i)) { i--; } else if (x >= cut(k, i + 1)) { i++; }
  return Layer(sub(k, u32(i) ^ 0x5bd1e995u), min(x - cut(k, i), cut(k, i + 1) - x));
}
fn bound(band: f32, n: i32) -> f32 {
  let c = rock.toneLimit[n].w;
  let b = -clamp(band, -.95, .95);
  let a = 1. + b;
  return saturate(2. * c / (a + sqrt(max(a * a - 4. * b * c, 0.))));
}
fn pick(band: f32, u: f32) -> i32 {
  for (var n = 0; n < 3; n++) {
    if (u < bound(band, n)) { return n; }
  }
  return 3;
}
fn scar(b: Ball, size: f32) -> f32 {
  let depth = b.deep * b.radius * size;
  return min(depth * .5, .05 * size * b.radius + .12 * depth);
}
fn age(b: Ball) -> f32 {
  if (b.deep <= 0.) { return 1.; }
  let u = draw(b.id, 2u);
  return mix(1., .02 + .98 * u * (2. - u), rise(b.deep, 0., .05));
}

// Whole metres give each loose stone its own patch of the parent bed.
fn piece(key: u32) -> vec3i {
  return vec3i(floor(vec3f(draw(key, 1u), draw(key, 2u), draw(key, 3u)) * 1024.));
}
fn bare(key: u32, n: vec3f) -> f32 {
  let fell = draw(key, 4u);
  var oldest = fell * fell;
  for (var i = 0; i < 6; i++) {
    let u = draw(key, u32(5 + i));
    let facing = n[i % 3] * select(-1., 1., i < 3);
    oldest = max(oldest, u * (2. - u) * rise(facing, .55, .8));
  }
  return oldest;
}

fn lichen(at: Place, old: f32, bend: f32, ragged: f32) -> Lichen {
  var best = Lichen(0u, -1., 1., 0., 0., 0u, 0., 0.);
  if (rock.life <= 0.) { return best; }
  let k = rock.key;
  let p = at.p;
  let o = at.o;
  let fine = at.fine;
  let likes = rock.life * rock.seep * rise(at.open, .12, .55) *
    saturate(.35 + 2.8 * bend + 1.6 * noise(sub(k, 67u), p * 7., o * 7) + .4 * at.n.y) *
    rise(broadNoise(sub(k, 65u), (p + vec3f(o)) * 1.1), -.28, .1);
  if (likes <= .02) { return best; }
  var lobes = .8 * noise(sub(k, 64u), p * 27., o * 27);
  if (fine < .0116) { lobes += noise(sub(k, 61u), turn(p) * 24., turnCell(o) * 24) * seen(.0139, fine); }
  if (fine < .0036) { lobes += .55 * noise(sub(k, 62u), p * 231., o * 231) * seen(.0043, fine); }
  let per = vec4i(4, 11, 33, 90);
  let least = vec4f(.32, .2, .14, .12);
  let much = vec4f(.75, .8, .9, 1.);
  for (var n = 0; n < 4; n++) {
    let frequency = f32(per[n]);
    if (.6 / frequency < fine) { break; }
    let b = ball(sub(k, u32(68 + n)), p * frequency + vec3f(.7, .5, -.6) * (.16 * ragged),
      o * per[n], saturate(likes * much[n]), least[n]);
    if (b.deep <= 0. || draw(b.id, 3u) > old) { continue; }
    let r = b.radius / frequency;
    let inside = b.deep * r + min(.009, .3 * r) * lobes;
    if (inside > 0. && b.deep * r > best.inside) { best.id = b.id; best.inside = inside; best.radius = r; }
  }
  if (best.inside <= 0.) { return best; }
  let gone = select(0., rise(best.inside / best.radius + .35 * lobes + .5 * ragged, .62, .72), best.radius > .03);
  let leafy = draw(best.id, 4u) > .55 && best.radius > .012;
  let s = seen(select(.0019, .0067, leafy), fine);
  var g: Grain;
  if (s > 0.) {
    let c = select(520, 150, leafy);
    g = grain(sub(k, 66u), p * f32(c) + vec3f(.8, -.6, .9) * select(0., .5 * lobes, leafy), o * c);
  }
  let plates = select(1. - .4 * s * (1. - rise(g.rim, .04, .3)), mix(.6, .12 + .88 * rise(g.rim, 0., .45), s), leafy);
  if (leafy) { best.inside += .0045 * s * (g.rim - .3); }
  best.plate = g.id;
  best.rim = g.rim;
  best.plates = s;
  let edge = rise(best.inside, 0., max(.0011, fine));
  best.thick = select(.0011, .0045, leafy) * edge * plates * (1. - gone);
  best.patchy = edge * (1. - gone);
  return best;
}

// The shape owns long waves. Only resolve relief between that scale and
// the current texel size. The integer lattice stays fixed across levels.
fn form(at: Place) -> Form {
  let k = rock.key;
  let p = at.p;
  let o = at.o;
  let fine = at.fine;
  let up = at.n.y;
  let far = p + vec3f(o);
  let bend = noise(sub(k, 1u), p * 2., o * 2);
  let fold = broadNoise(sub(k, 6u), far * .7);
  var bed = at.bed + rock.folded * (.34 * fold + .1 * bend);
  let beds = seen(.14, fine);
  if (beds > 0.) { bed += rock.folded * .012 * noise(sub(k, 2u), p * 7., o * 7) * beds; }
  let ragged = noise(sub(k, 3u), p * 33., o * 33);
  let flake = p + vec3f(1, .6, -.8) * (.012 * ragged);
  let share = rock.flakes * mix(.35, 1., at.edge);
  let few = seen(.05, fine);
  let big = ball(sub(k, 4u), flake * 3., o * 3, share, .16);
  var small = Ball(0u, 0., 1.);
  if (few > 0.) { small = ball(sub(k, 5u), flake * 13., o * 13, share, .12); }
  let chip = max(scar(big, .333), scar(small, .077) * few);
  let old = at.age * min(age(big), mix(1., age(small), few));
  var h = -chip;
  var wave = 0.;
  var deep = 0.;
  let per = array<i32, 10>(1, 1, 7, 5, 33, 24, 160, 117, 770, 560);
  let high = array<f32, 10>(1., .4635, .17, .075, .05, .0501, .02865, .01653, .00954, .00552);
  for (var n = 0; n < 10; n++) {
    let turned = (n & 1) == 1;
    let size = 1. / (f32(per[n]) * select(1., 3., turned));
    if (size > at.coarse || size < fine * 1.2) { continue; }
    let v = noise(sub(k, u32(10 + n)), select(p, turn(p), turned) * f32(per[n]),
      select(o, turnCell(o), turned) * per[n]) * high[n] * seen(size, fine);
    wave += v * select(.8, 1.35, v < 0.);
    if (size < .2) { deep += v / high[n]; }
  }
  var facet = 0.;
  for (var n = 0; n < 3; n++) {
    let size = vec3f(.125, .04, .0125)[n];
    if (size > at.coarse * 2.5 || size < fine * 1.2) { continue; }
    let c = vec3i(8, 25, 80)[n];
    let g = grain(sub(k, u32(25 + n)), vec3f(p.x, bed * mix(1., 1.6, rock.layers), p.z) * f32(c)
      + vec3f(.9, .7, -.8) * (.35 * ragged), vec3i(o.x, 0, o.z) * c);
    let tilt = vec3f(draw(g.id, 2u), draw(g.id, 3u), draw(g.id, 4u)) - vec3f(.5);
    facet += size * seen(size, fine) * (.42 * dot(tilt, g.off) + .1 * (draw(g.id, 5u) - .5))
      * rise(g.rim, 0., .06 + .3 * rock.worn * old);
  }
  facet *= rock.breaks * mix(1., .6, rock.worn * old);
  h += facet + .055 * rock.breaks * wave;

  // Beds and grains affect both displacement and colour.
  var band = 0.;
  var stepped = 0.;
  if (rock.layers > 0.) {
    let thin = layer(sub(k, 21u), bed / rock.layerM + .12 * ragged);
    let fat = layer(sub(k, 22u), bed / (rock.layerM * 6.3) + .05 * bend);
    let s = seen(rock.layerM, fine);
    let a = draw(thin.id, 1u) - .5;
    let b = draw(fat.id, 1u) - .5;
    let bedM = rock.layerM * 41.;
    let wide = layer(sub(k, 23u), bed / bedM + .02 * bend);
    let c = (draw(wide.id, 1u) - .5) * seen(bedM, fine);
    let pale = select(0., 1.1, draw(fat.id, 2u) < .13);
    let broad = mix(1., seen(rock.layerM * 6.3, fine), .8);
    band = rock.layers * (1.1 * c + .8 * a * s * (1. - .7 * pale) + (1.2 * b + pale) * broad);
    let gap = min(.22 * rock.layerM, .004) * (.6 + 1.6 * abs(ragged));
    let seam = (1. - rise(thin.rim * rock.layerM, 0., 1.6 * gap + fine)) * rise(ragged + 1.4 * draw(thin.id, 4u), .35, .75);
    stepped = rock.layers * (.45 * min(rock.layerM, .02) * (a * s * rise(thin.rim, 0., .2)
      + 1.4 * b * rise(fat.rim, 0., .05)) - .8 * gap * seam * s);
    h += stepped * mix(.35, 1., old * rock.rind);
  }
  let near = whole(1. / rock.grainM);
  let along = max(whole(near / rock.flatness), 1.);
  let c1 = whole(.23 * near);
  let c2 = whole(.071 * near);
  let s1 = seen(4.3 * rock.grainM, fine);
  let s2 = seen(14. * rock.grainM, fine);
  if (s1 > 0.) { band += .9 * noise(sub(k, 32u), p * c1, o * i32(c1)) * s1; }
  if (s2 > 0.) { band += .45 * noise(sub(k, 33u), p * c2, o * i32(c2)) * s2; }
  let sharp = rise(rock.grainM / fine, 1.6, 6.);
  var lumps = 0.;
  var g: Grain;
  if (sharp > 0.) {
    let jag = .3 * noise(sub(k, 34u), p * (3. * near), o * i32(3. * near));
    let worn = rock.worn * old;
    g = grain(sub(k, 31u), vec3f(p.x * along, bed * near, p.z * along) + vec3f(1, -.8, .7) * jag,
      vec3i(o.x, 0, o.z) * i32(along));
    let hard = rock.ironHardShine[pick(band, draw(g.id, 1u))].y;
    let face = vec3f(draw(g.id, 2u), draw(g.id, 3u), draw(g.id, 4u)) - vec3f(.5);
    lumps = min(rock.grainM, .012) * sharp * (mix(.75, .25, worn) * dot(face, g.off)
      + mix(.1, .42, worn) * (hard - .6) - .1 * worn * (1. - rise(g.rim, 0., .14)));
    h += lumps * max(rock.breaks, .4);
  }

  // Gas bubbles, dissolved rock and impacts. Every branch that depends
  // only on the recipe is coherent across a whole stone side.
  var pit = 0.;
  if (rock.gas > 0.) {
    for (var n = 0; n < 3; n++) {
      let s = rock.gasM * vec3f(1., .37, .14)[n];
      let v = seen(s * .5, fine);
      if (s < fine || v <= 0.) { break; }
      let c = whole(1. / s);
      let jitterM = .11 * noise(sub(k, 48u), p * (2. * c), o * i32(2. * c));
      let b = ball(sub(k, u32(41 + n)), vec3f(p.x, bed * 1.35, p.z) * c + vec3f(1, .7, -.9) * jitterM,
        vec3i(o.x, 0, o.z) * i32(c), saturate(rock.gas * (1.1 + 1.6 * bend + .5 * f32(n))), .27);
      let low = saturate(b.deep * 1.7);
      h -= .62 * s * b.radius * sqrt(low * (2. - low)) * v;
      pit = max(pit, rise(b.deep, 0., .35) * v);
    }
  }
  let lime = seen(.03, fine);
  if (rock.lime > 0. && lime > 0.) {
    let b = ball(sub(k, 44u), (p + vec3f(.006 * ragged)) * 31., o * 31, .75 * rock.lime * saturate(.6 + 1.6 * bend), .15);
    h -= .012 * b.radius * rise(b.deep, 0., .8) * old * lime;
    pit = max(pit, .7 * rise(b.deep, .1, .6) * old * lime);
    let run = noise(sub(k, 45u), vec3f(p.x * 24., far.y * 1.6, p.z * 24.), vec3i(o.x, 0, o.z) * 24);
    h -= .012 * rock.lime * old * (1. - rise(abs(run), 0., .28)) * rise(up, -.1, .5) * lime;
  }
  if (rock.space > 0.) {
    for (var n = 0; n < 2; n++) {
      let c = select(41, 190, n == 1);
      if (.5 / f32(c) < fine) { break; }
      let b = ball(sub(k, u32(46 + n)), p * f32(c), o * c, .5 * rock.space, .06);
      let s = seen(.4 / f32(c), fine);
      h -= .3 * b.radius / f32(c) * rise(b.deep, 0., .7) * s;
      pit = max(pit, .5 * rise(b.deep, .1, .5) * s);
    }
  }
  var vein = 0.;
  let show = seen(.06, fine);
  if (rock.veins > 0. && show > 0.) {
    for (var n = 0; n < 2; n++) {
      let axis = select(vec3f(.83, .42, .37), vec3f(-.31, .55, .78), n == 1);
      let v = layer(sub(k, u32(51 + n)), (dot(far, axis) + .012 * bend + .0025 * ragged) * 3.);
      if (draw(v.id, 2u) >= rock.veins) { continue; }
      let u = draw(v.id, 1u);
      let wide = .0006 + .011 * u * u * u;
      vein = max(vein, (1. - rise(v.rim * .33, .6 * wide, wide + fine)) * saturate(2. * wide / fine));
    }
    vein *= show;
    h += .0022 * vein * old * rock.rind;
  }
  let torn = rise(bend, -.05, .3) * seen(.004, fine);
  if (torn > 0.) {
    let line = abs(noise(sub(k, 53u), p * 2. + vec3f(1, .4, .8) * (.09 * ragged), o * 2));
    h -= .005 * torn * (1. - rise(line, 0., .012));
    pit = max(pit, torn * (1. - rise(line, .002, .014)));
  }
  pit = max(pit, rise(-deep, .1, 1.1) * .8);
  let crust = lichen(at, old, bend, ragged);
  h += crust.thick;
  let level = at.dustM * rise(up, .45, .9) + .0006 * rock.dust * rise(up, 0., .7);
  let low = facet + .055 * rock.breaks * wave + lumps + stepped - .35 * chip - .3 * crust.thick;
  let fill = level * 2.4 - .012;
  let dusty = rise(fill - low, -.0012, .0012) * rise(level, 0., .0004);
  if (fill > low) { h += min(fill - low, level * 2.) * .85 * dusty; }
  let brim = -.01 + .0075 * at.wet * rise(up, .75, .99);
  let pool = rise(at.wet, .5, .8) * rise(brim - low, 0., .0008);
  h += pool * max(brim - low, 0.);
  return Form(h, band, g.id, sharp, old, pit, vein, crust, dusty, pool);
}

// Linear RGB and roughness. Use the mean mineral mix beyond the scale
// where a texel can resolve an individual grain.
fn paint(at: Place, f: Form) -> vec4f {
  let k = rock.key;
  let p = at.p;
  let o = at.o;
  let fine = at.fine;
  let up = at.n.y;
  let old = f.old;
  let far = p + vec3f(o);
  var tone = vec3f(0);
  var iron = 0.;
  var last = 0.;
  for (var n = 0; n < 4; n++) {
    let limit = select(bound(f.band, n), 1., n == 3);
    tone += rock.toneLimit[n].rgb * (limit - last);
    iron += rock.ironHardShine[n].x * (limit - last);
    last = limit;
  }
  let meanIron = iron;
  var rough = .9;
  if (f.seen > 0.) {
    let one = pick(f.band, draw(f.pick, 1u));
    tone = mix(tone, rock.toneLimit[one].rgb * (.78 + .44 * draw(f.pick, 5u)), f.seen);
    iron = mix(iron, rock.ironHardShine[one].x, f.seen);
    rough = mix(.9, mix(.85, .22, rock.ironHardShine[one].z * draw(f.pick, 6u)), f.seen * (1. - old * rock.rind));
  }
  var clump = 0.;
  var v = seen(.055, fine);
  if (v > 0.) { clump += noise(sub(k, 58u), turn(p) * 6., turnCell(o) * 6) * v; }
  v = seen(.021, fine);
  if (v > 0.) { clump += .6 * noise(sub(k, 72u), p * 47., o * 47) * v; }
  tone *= 1. + .3 * clump;
  tone = mix(tone, vec3f(.62, .6, .55), .85 * f.vein);
  let grey = (tone.r + tone.g + tone.b) / 3.;
  var broad = 1.1 * broadNoise(sub(k, 79u), far * vec3f(.13, .07, .13));
  v = seen(2.2, fine);
  if (v > 0.) { broad += .6 * broadNoise(sub(k, 80u), far * vec3f(.45, .22, .45)) * v; }
  v = seen(.6, fine);
  if (v > 0.) { broad += .4 * broadNoise(sub(k, 73u), far * vec3f(1.7, .8, 1.7)) * v; }
  v = seen(.17, fine);
  if (v > 0.) { broad += .3 * noise(sub(k, 74u), vec3f(p.x * 6., far.y * 2.5, p.z * 6.), vec3i(o.x, 0, o.z) * 6) * v; }
  var patches = noise(sub(k, 7u), p * 3., o * 3) + .3 * clump;
  v = seen(.09, fine);
  if (v > 0.) { patches += .5 * noise(sub(k, 8u), p * 11., o * 11) * v; }
  let crust = rock.rind * old * rise(patches, -.3, .3);
  let chalk = grey * .86 + .09 * crust;
  tone = mix(tone, chalk * vec3f(.99, .985, .96), .25 * rock.rind * old + .5 * crust);
  let stain = rock.rust * old * saturate(iron * mix(.55, .25, f.seen)
    + meanIron * (.25 + 2.6 * broad) + .5 * f.pit * meanIron);
  let rust = mix(vec3f(.3, .115, .032), vec3f(.42, .23, .085), saturate(.5 + 1.4 * clump));
  tone = mix(tone, rust * (.22 + 1.5 * grey), .8 * saturate(stain));
  tone *= 1. - rock.space * old * .42 * saturate(1. + broad);

  let steep = 1. - rise(abs(up), .45, .88);
  if (rock.seep > 0. || rock.coat > 0.) {
    var spring = 0.;
    var lane = 0.;
    var left = 1. / (1. + at.drop / 3.);
    if (steep > 0.) {
      spring = rise(broadNoise(sub(k, 59u), far * vec3f(.12, .012, .12)) +
        .6 * broadNoise(sub(k, 60u), far * vec3f(.37, .02, .37)), .02, .5);
      left = 1. / (1. + at.drop / (3. + 22. * spring));
      let sway = .05 * noise(sub(k, 75u), p * 2., o * 2);
      let q = vec3f(p.x + sway, far.y, p.z + sway);
      let shift = vec3i(o.x, 0, o.z);
      lane = .75 * broadNoise(sub(k, 55u), far * vec3f(.31, .011, .31));
      v = seen(.9, fine);
      if (v > 0.) { lane += .8 * broadNoise(sub(k, 56u), vec3f(far.x + sway, far.y, far.z + sway) * vec3f(1.1, .035, 1.1)) * v; }
      v = seen(.25, fine);
      if (v > 0.) { lane += .8 * noise(sub(k, 76u), q * vec3f(4, .11, 4), shift * 4) * v; }
      v = seen(.077, fine);
      if (v > 0.) { lane += .6 * noise(sub(k, 77u), q * vec3f(13, .35, 13), shift * 13) * v; }
      v = seen(.021, fine);
      if (v > 0.) { lane += .35 * noise(sub(k, 78u), vec3f(p.x, far.y, p.z) * vec3f(47, 1.3, 47), shift * 47) * v; }
    }
    let run = rock.seep * steep * rise(lane + 1.1 * spring * left - .17, 0., .5) * left * old;
    var coat = 0.;
    if (rock.coat > 0.) {
      let gate = broadNoise(sub(k, 57u), far * vec3f(.047, .06, .047));
      let film = rock.coat * (.62 + 2.3 * gate + .45 * broad + (.35 + 1.3 * spring) * lane * steep
        + .6 * spring * left * steep + .25 * clump - .7 * at.edge) * rise(at.open, .05, .4) + .5 * rock.coat * run;
      coat = old * rise(film, 0., 1.05);
    }
    tone = mix(tone, rock.coatTone * (.8 + .5 * saturate(.5 + clump)), .93 * coat);
    rough = mix(rough, .5, coat * .8);
    tone = mix(tone, vec3f(.035, .036, .031), .9 * run * rock.film);
    tone = mix(tone, vec3f(.52, .5, .45), .6 * rock.seep * rock.lime * steep * (1. - rise(lane, -.42, -.1)) * old);
  }
  let dirt = mix(rock.dustTone * .3, vec3f(.05, .042, .03), rock.film);
  tone = mix(tone, dirt, .55 * f.pit * (.25 + .75 * old) * saturate(rock.rind + rock.dust));
  let l = f.lichen;
  if (l.patchy > 0.) {
    let u = draw(l.id, 5u);
    let lime = saturate(rock.lime * 1.4);
    let a = .04 + .12 * lime;
    let b = .05 + .12 * lime + .2 * (1. - lime) * at.open;
    let c = .42 + .06 * at.open;
    var pigment = vec3f(.33, .345, .31);
    if (u < a) { pigment = vec3f(.33, .155, .045); }
    else if (u < b) { pigment = vec3f(.225, .235, .13); }
    else if (u < c) { pigment = vec3f(.055, .053, .047); }
    else if (u < .8) { pigment = vec3f(.17, .185, .15); }
    var skin = pigment * ((.75 + .5 * draw(l.id, 6u)) * (1. + .3 * clump));
    let rim = 1. - rise(l.inside, .0008, .0035);
    let s = l.plates;
    skin = select(mix(skin, (skin + vec3f(.35, .36, .3)) * .75, .55 * rim),
      mix(skin, vec3f(.05, .05, .045), .7 * rim), draw(l.id, 7u) < .3);
    let fruit = s * rise(l.inside, .004, .012) * select(0., rise(l.rim, .05, .3), draw(l.plate, 9u) < .16);
    skin = mix(skin, pigment * .35, .8 * fruit) * (1. - .35 * s * (1. - rise(l.rim, .02, .25)));
    tone = mix(tone, skin, .95 * l.patchy);
    rough = mix(rough, .95, l.patchy);
  }
  let dust = rock.dustTone * (.9 + .3 * clump);
  tone = mix(tone, dust, .94 * f.dusty);
  tone = mix(tone, dust, .35 * rock.dust * rise(up, .1, .9) * (.6 + .4 * f.pit));
  rough = mix(rough, 1., f.dusty);
  let soak = at.wet * mix(.35, 1., saturate(rock.rind + f.dusty + l.patchy));
  tone = max(tone * mix(vec3f(1), vec3f(.36) + .42 * tone, soak), vec3f(.004));
  rough = mix(mix(rough, .3, .85 * rise(at.wet, .2, .9)), .03, f.pool);
  return vec4f(tone, rough);
}
`
