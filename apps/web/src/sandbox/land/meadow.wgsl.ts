import { globe } from '../simulation/body.ts'
import { fieldBlock, fieldScale } from './meadow.ts'

export const meadow = /* wgsl */ `
uniform fieldNorthPole: vec4f;
uniform fieldSouthPole: vec4f;
uniform fieldEast: vec4f;
uniform fieldSouth: vec4f;

// On open ground the same mineral texture is visible many times. Grow the
// broad drifts of grass directly from the surveyed position instead. A pair
// of gradient fields shares four lattice hashes, as in the globe material.
fn meadowField(q: vec2f, origin: vec2f) -> vec2f {
  let cell = vec2u(vec2i(floor(q) + origin));
  let x = cell.x + vec4u(0,1,0,1);
  let z = cell.y + vec4u(0,0,1,1);
  var h = (x * 1597334673u) ^ (z * 3812015801u);
  h = (h ^ (h >> vec4u(15u))) * 2246822519u;
  h ^= h >> vec4u(13u);
  let gx = vec4f(h & vec4u(65535u)) / 65535. - .5;
  let gz = vec4f(h >> vec4u(16u)) / 65535. - .5;
  let f = fract(q);
  let t = f * f * f * (f * (f * 6. - 15.) + 10.);
  let k = vec4f(1. - t.x,t.x,1. - t.x,t.x) * vec4f(1. - t.y,1. - t.y,t.y,t.y);
  let dx = f.x - vec4f(0.,1.,0.,1.);
  let dz = f.y - vec4f(0.,0.,1.,1.);
  return 2.56 * vec2f(dot(k,gx * dx + gz * dz),dot(k,gx * dz - gz * dx));
}

// Match the seasonal water balance used by grass blades in land/sere.ts.
// Shallow crowns dry first. The remaining green is concentrated in the
// deeper soil, hollows and damp banks where blades stay tall.
fn meadowStraw(climate: vec4f, depth: f32, year: f32, extra: f32, season: vec2f) -> f32 {
  let need = clamp(.45 + .0115 * (climate.z - 287.),.3,.68);
  let rains = 2. * season.x * smoothstep(0.,.3,climate.x);
  let lack = need - climate.x - rains + .35 * (.6 - depth);
  let cooled = max(0.,climate.z - year) * (1. - season.y);
  let thirsty = smoothstep(-.08,.24,lack + extra) * smoothstep(279.,289.,climate.z);
  let frost = smoothstep(0.,14.,cooled) * smoothstep(0.,10.,284. - climate.z + cooled + 20. * extra);
  return max(thirsty,.6 * frost);
}

struct Meadow {
  tone: vec3f,
  slope: vec2f,
  shade: f32,
}

fn meadowPatch(q: vec2f, block: vec2f, span: f32, season: vec2f) -> Meadow {
  let climate = fragmentInputs.biome;
  let turf = fragmentInputs.green;
  let soil = fragmentInputs.soil;
  let high = clamp(fragmentInputs.side.w,-.05,.05);
  let turn = mat2x2f(.8,.6,-.6,.8);
  // The angle and extent of a drift follow the enclosing hollow. Coarser
  // fields bend each finer one, without stretching the ground along a grid.
  let valley = meadowField(q / 768.,20. * block);
  let rise = meadowField(turn * q / 256. + .45 * valley + 17.31,round(turn * (60. * block)));
  let broad = .74 * valley + .57 * rise;
  let banks = meadowField(q * turn * (180. / ${fieldBlock}.) + .75 * broad + 34.62,round((180. * block) * turn));
  let open = smoothstep(-.24,.34,broad.x - .61 * high + .35 * (climate.x - .5));
  let growth = 1. - smoothstep(2.1,5.8,span);
  let speck = 1. - smoothstep(5.8,16.7,span);
  var fleck = vec2f(0.);
  if (speck > 0.) {
    let lush = meadowField(q / 24. + .24 * banks + 71.54,640. * block);
    fleck = .66 * speck * lush;
    if (growth > 0.) {
      let bloom = meadowField(turn * q / 8. + .31 * lush + 84.64,round(turn * (1920. * block)));
      fleck += .42 * growth * bloom;
    }
  }

  let uneven = mix(.46,1.24,open);
  let grain = .67 * banks + uneven * fleck;
  let dry = .77 * broad.y + .59 * grain.y + .51 * high + .35 * (turf.w - turf.z);
  let damp = saturate(.43 + 1.65 * (climate.x - .45) + .46 * (soil.w - .63) - dry);
  let year = 200. + 127.5 * fragmentInputs.history.y;
  let straw = meadowStraw(climate,soil.w,select(year,climate.z,year < 201.),.29 * dry - .15 * turf.z,season);
  let shade = saturate(.62 * climate.w + .35 * turf.y + .34 * turf.z);
  let green = mix(vec3f(.350,.353,.149),vec3f(.143,.223,.082),smoothstep(.12,.96,damp));
  let hay = mix(vec3f(.5,.425,.227),vec3f(.32,.321,.13),damp);
  var tone = mix(green,hay,straw * (.57 - .31 * damp));
  tone = mix(tone,vec3f(.155,.195,.104),shade);
  var weave = .18 * broad.x + .23 * grain.x + .17 * fleck.x;
  var slope = vec2f(.0);
  let seen = 1. - smoothstep(.45,2.3,span);
  if (seen > 0.) {
    // Ripple the surface between blades. Mips carry the mean normal
    // through the grazing angles at the far edge of the real grass.
    let lod = log2(span * f32(textureDimensions(skin).x) / 12.);
    // Bend two different rotations gently. A single strong warp can
    // stretch the 12 m ripple into curls when looking straight down.
    // Both periods cut the anchor block an exact multiple of five times.
    let turfAt = q / 12. + .26 * fleck + .56 * banks;
    let crossing = turn * (q / 7.68) - .28 * fleck + .67 * broad;
    let a = textureSampleLevel(skin,skinSampler,turfAt,lod);
    let b = textureSampleLevel(skin,skinSampler,crossing,lod + .644);
    let tuft = mix(a,vec4f((b.xy - .5) * turn + .5,b.zw),.37);
    let clump = tuft.zw - vec2f(.71,.5);
    weave += seen * (.69 * clump.x + .29 * clump.y) * uneven;
    slope += seen * .92 * (tuft.xy - .5);
  }
  return Meadow(tone * (1. + clamp(weave,-.39,.36)),slope,saturate(.96 + .53 * weave));
}

// Project onto a pair of polar stereographic charts. Split the metres at
// their centres from the fine differences so grass keeps its shape as the
// flight picks a new tangent plane. The narrow equatorial strip shares both.
fn meadowPole(d: vec3f, up: vec3f, sign: f32, span: f32, season: vec2f) -> Meadow {
  let north = sign > 0.;
  let anchor = select(uniforms.fieldSouthPole,uniforms.fieldNorthPole,north);
  let direction = up.xy * (sign / (1. + sign * up.z));
  let scale = ${fieldScale} / (1. + sign * (up.z + d.z * ${1 / globe.radius_m}));
  // Stereographic displacement from the projected station. Turning the
  // southern chart prevents a mirrored field at the equator.
  let shifted = scale * (d.xy - direction * d.z);
  let q = anchor.xy + select(vec2f(-shifted.y,shifted.x),shifted,north);
  let crop = meadowPatch(q,anchor.zw,span * scale,season);
  let slope = select(vec2f(crop.slope.y,-crop.slope.x),crop.slope,north);
  let tilt = vec3f(slope,-dot(slope,direction));
  let lean = vec2f(dot(tilt,uniforms.fieldEast.xyz),dot(tilt,uniforms.fieldSouth.xyz));
  return Meadow(crop.tone,lean,crop.shade);
}

fn meadowAt(p: vec3f, span: f32) -> Meadow {
#ifndef GLOBE
  return meadowPatch(p.xz,vec2f(0.),span,uniforms.season);
#else
  let east = uniforms.fieldEast.xyz;
  let south = uniforms.fieldSouth.xyz;
  let up = cross(south,east);
  let d = dot(p.xz,p.xz) * ${1 / (globe.radius_m ** 2)};
  let inv = inverseSqrt(1. + d);
  // Evaluate normalize(R * up + tangent) * R - R * up. The equivalent
  // rational form avoids subtracting two rounded million-metre positions.
  let offset = inv * (p.x * east + p.z * south - up * (d * ${globe.radius_m}. * inv / (1. + inv)));
  let polar = up.z + offset.z * ${1 / globe.radius_m};
  let sign = select(-1.,1.,polar >= 0.);
  // The rains follow the grass, even on the 126 km harbour chart.
  // Use the same latitude curve as Planet::season_at, evaluated once for
  // both polar projections. fieldEast.w holds summer at the north pole.
  let summer = uniforms.fieldEast.w * (2. * smoothstep(-.3,.3,polar) - 1.);
  let far = abs(polar);
  let belt = smoothstep(.05,.17,far) * (1. - smoothstep(.3,.45,far));
  let season = vec2f(.14 * summer * belt,summer);
  let a = meadowPole(offset,up,sign,span,season);
  if (abs(polar) >= .035) { return a; }
  let b = meadowPole(offset,up,-sign,span,season);
  let w = smoothstep(-.035,.035,abs(polar));
  return Meadow(mix(b.tone,a.tone,w),mix(b.slope,a.slope,w),mix(b.shade,a.shade,w));
#endif
}
`
