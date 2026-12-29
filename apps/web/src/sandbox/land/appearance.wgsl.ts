import { roofSize, roofTexel, tints } from '../genesis/forest.ts'
import { pool, terrainInputs } from './surface.wgsl.ts'

const paint = /* wgsl */ `
uniform sun: vec3f;
uniform mist: vec3f;
uniform viewDistance: f32;
uniform detailGrain: f32;
uniform extent: vec3f;
uniform lay: vec2f;

var skin: texture_2d<f32>;
var skinSampler: sampler;
var forest: texture_2d<f32>;
var forestSampler: sampler;
var forestKinds: texture_2d<f32>;
var forestKindsSampler: sampler;
var cover: texture_2d<f32>;
var coverSampler: sampler;

struct Surface {
  tone: vec3f,
  slope: vec3f,
  roughness: f32,
  sun: f32,
  sky: f32,
  water: f32,
}

fn reflectance(c: vec3f) -> vec3f {
  // Keep hue while rolling off the brightest chalk and sandstone.
  let linear = pow(max(c * 1.36, vec3f(0.)), vec3f(2.2));
  let light = dot(linear, vec3f(.25,.6,.15));
  let colour = mix(light * vec3f(1.06,1.,.82), linear, .76);
  let peak = max(colour.r, max(colour.g, colour.b));
  let saturation = 1. - min(colour.r, min(colour.g, colour.b)) / max(peak, .001);
  let knee = mix(.475, .28, smoothstep(.12,.55, saturation));
  return colour * select(1., knee * (2. - exp(min(0., 1. - peak / knee))) / max(peak,.001), peak > knee);
}

// Soil and stone share the mineral survey. Texture mips carry the mean
// slope and colour past the point where the smaller forms disappear.
fn ground(p: vec3f, n: vec3f, footprint: f32, big: vec4f, mid: vec4f, fine: vec4f) -> Surface {
  let climate = fragmentInputs.biome;
  let turf = fragmentInputs.green;
  let dry = fragmentInputs.dry;
  let soil = fragmentInputs.soil;
  let lava = fragmentInputs.fired;
  let deposit = fragmentInputs.lasting;
  let tilt = 1. - n.y;
  let wet = saturate(uniforms.climateAir.y);
  let colour = vec3f(big.z, mid.z, fine.z) - .5;
  let grain = dot(colour, vec3f(.42,.6,.34));
  let bluffs = smoothstep(.11,.29, tilt + .12 * fragmentInputs.side.w + .17 * grain + .06 * (dry.w - .45));
  let rock = max(bluffs, smoothstep(.4,.9,climate.y) * smoothstep(.01,.13, tilt));
  let soilCover = saturate(dot(turf, vec4f(1.,1.,1.,.6)) + .35 * dry.x);
  let grass = smoothstep(.04,.85,soilCover + .42 * (mid.w - .5)) * (1. - rock);
  let sand = smoothstep(.08,.58,dry.y + .07 * grain) * (1. - grass) * (1. - rock);
  let ice = smoothstep(.08,.72,deposit.y) * (1. - rock);
  let snow = smoothstep(.11,.7,dry.z + grain * .25) * (1. - smoothstep(.13,.48,tilt)) *
    (1. - smoothstep(276.,281.,climate.z));
  let iron = pow(saturate(soil.x),.6);
  let pale = soil.y;
  let soilTint = mix(vec3f(1.07,1.,.84),vec3f(1.46,.88,.46),iron);
  let mineral = mix(vec3f(1.02,1.,.95),vec3f(1.4,.92,.6),iron);
  let stone = mineral * (.09 + .75 * pale) * (.72 + .6 * grain);
  var base = soilTint * (.03 + 1.08 * pale) * (.83 + .29 * grain);
#ifndef GLOBE
  base = mix(vec3f(.25,.2,.14),vec3f(.68,.51,.33),dry.y) * (1. + .31 * grain);
#endif
  let clay = mix(vec3f(.57,.4,.24),vec3f(.77,.64,.45),pale);
  base = mix(base, mix(clay,base,.58) * (1. + .28 * grain),sand);
  let lush = smoothstep(.08,.69,climate.x + .34 * (big.w - .5) + .33 * (mid.w - .5));
  let grassTone = mix(vec3f(.43,.37,.19),vec3f(.163,.219,.098),lush) * (.93 + .5 * grain);
  base = mix(base, grassTone, grass);
  base = mix(base, max(stone, vec3f(.19,.18,.165)),rock);
  var tone = reflectance(base);
  tone = mix(tone,vec3f(.043,.037,.033) * (1. + .84 * grain),saturate(lava.x));
#ifdef SHORE
  let beach = 1. - smoothstep(.35,3.,p.y - uniforms.shoreLevel + grain * .9);
  tone = mix(tone, (1. + .31 * grain) * vec3f(.32,.235,.139),beach * (1. - rock) * (1. - ice));
#endif
  tone = mix(tone, mix(vec3f(.093,.216,.274),vec3f(.55,.69,.75),saturate(.56 + grain)),ice);
  tone = mix(tone,vec3f(.69,.724,.76) * (.97 + .19 * grain),snow);
  let stony = mix(1.,.34,snow);
  let relief = ((big.xy - .5) * .1 + (mid.xy - .5) * .36 + (fine.xy - .5) * .31) *
    mix(.42,1.36,rock) * stony;
  var slope = vec3f(relief.x,0.,relief.y);
  let ripple = sand * stony * (1. - smoothstep(.037,.16,footprint));
  if (ripple > 0.) {
    let wave = dot(p.xz,uniforms.lay) + .15 * mid.z + .04 * fine.w;
    let lean = ripple * (.081 * sin(22. * wave) + .031 * sin(44. * wave));
    slope += vec3f(uniforms.lay.x,0.,uniforms.lay.y) * lean;
  }
  let sky = (1. - .30 * saturate(-fragmentInputs.side.w * 1.6)) * saturate(.95 + .34 * grain);
  return Surface(tone * (1. - .28 * wet), slope, mix(.84, .34, max(ice * (1. - snow), wet * .66)),
    fragmentInputs.illumination.x, fragmentInputs.illumination.y * sky, 0.);
}
`

const canopy = /* wgsl */ `
// The same crown field stores height, two slopes and occupancy. Sample
// once for parallax, once at the displaced position and once toward the
// sun. No marching, jittered silhouettes or growth work behind the horizon.
fn forestLight(p: vec2f, n: vec3f, view: vec3f, range: f32, span: f32, big: vec4f, surface: ptr<function, Surface>) {
  let climate = fragmentInputs.biome;
  let ground = uniforms.extent;
  let cell = (p - ground.xy) / ground.z;
  let under = 1. - smoothstep(.455,.5,max(abs(cell.x),abs(cell.y)));
  if (under > 0. && range < 5400.) {
    let coverMap = textureSampleLevel(cover, coverSampler, cell + .5,log2(1. + range * .0011));
    let shade = saturate(coverMap.r + .72 * coverMap.g) * under * (1. - smoothstep(2370.,5390.,range));
    (*surface).sun *= 1. - .86 * shade;
    (*surface).sky *= 1. - .54 * shade;
  }
  let woods = climate.w * smoothstep(260.,1050.,range);
  if (woods <= .01) { return; }
  let at = (p + 48. * (big.zw - .5)) / ${roofSize * roofTexel}.;
  let lod = max(0., log2(max(.001,span) / ${roofTexel}));
  let stand = textureSampleLevel(forest, forestSampler, at * .107, lod - 3.);
  let fill = saturate(woods * 1.24 + (.69 * (stand.r - .42) + .36 * (big.w - .5)) * smoothstep(0.,.35,woods));
  let blur = mix(.074,.49,smoothstep(.75,7.,span));
  let place = clamp(vec2f(climate.x, (climate.z - 236.) / 88.), vec2f(${.5/tints}), vec2f(${1-.5/tints}));
  let light = textureSampleLevel(forestKinds,forestKindsSampler,vec2f(place.x / 6.,place.y),0.);
  let dark = textureSampleLevel(forestKinds,forestKindsSampler,vec2f((place.x + 1.) / 6.,place.y),0.);
  let kind = mix(light,dark,smoothstep(.28,.78,stand.a + .6 * (big.z - .5)));
  let tall = kind.a * 40. * (.7 + .66 * stand.r);
  let top = textureSampleLevel(forest, forestSampler, at, lod);
  let toward = view.xz * (.48 * tall / ${roofSize * roofTexel}.) / max(.42,dot(n,view));
  let uv = at + toward * (top.r + .15);
  let crown = textureSampleLevel(forest,forestSampler,uv,lod);
  let ranked = smoothstep(crown.a - blur,crown.a + blur,fill);
  let opacity = mix(ranked,fill,smoothstep(.85,5.,span)) * smoothstep(0.,.21,fill);
  let sun = uniforms.sun;
  let ahead = uv + sun.xz * (.22 * tall / ${roofSize * roofTexel}.) / max(.25,sun.y);
  let shadow = textureSampleLevel(forest,forestSampler,ahead,lod);
  let shade = smoothstep(.04,.31,shadow.r - crown.r) * smoothstep(shadow.a - blur,shadow.a + blur,fill);
  let tint = kind.rgb * kind.rgb * (.89 + .54 * crown.r + .47 * (stand.r - .42));
  let lean = (crown.gb - .5) * (-.126 * tall);
  (*surface).tone = mix((*surface).tone,tint,opacity);
  (*surface).slope = mix((*surface).slope,vec3f(lean.x,0.,lean.y),opacity);
  (*surface).sun = mix((*surface).sun, fragmentInputs.illumination.x * (1. - .69 * shade), opacity);
  (*surface).sky = mix((*surface).sky, fragmentInputs.illumination.y * (.59 + .5 * crown.r), opacity);
}
`
const paving = /* wgsl */ `
#ifdef STREETS
var guideways: texture_2d<f32>;

fn route(index: i32) -> vec4f {
  return textureLoad(guideways,vec2i(index % 256,index / 256),0);
}

fn street(p: vec2f, width: f32, wear: f32, surface: ptr<function, Surface>) {
  let cell = vec2i(floor(p / 80. + 128.));
  if (any(cell < vec2i(0)) || any(cell >= vec2i(256))) { return; }
  let head = vec2i(textureLoad(guideways,cell,0).xy);
  if (head.y == 0) { return; }
  var nearest = 1e6f;
  var lane = 0.f;
  var phase = 0.f;
  var pad = false;
  for (var i = 0; i < head.y; i++) {
    let line = route(head.x + i * 2);
    let attr = route(head.x + i * 2 + 1);
    let q = p - line.xy;
    let delta = line.zw - line.xy;
    let reach = max(.001,length(delta));
    let axis = delta / reach;
    let along = clamp(dot(q,axis),0.,reach);
    let offset = length(q - along * axis);
    let gap = select(offset - mix(attr.x,attr.z,along / reach),length(q) - attr.x,attr.z < 0.);
    if (gap < nearest) {
      nearest = gap;
      lane = offset;
      phase = along;
      pad = attr.z < 0.;
    }
  }
  let road = 1. - smoothstep(-width,.18 + width,nearest);
  if (road <= 0.) { return; }
  let thin = (1. - smoothstep(.08,.6,width)) * (1. - smoothstep(.026,.074 + width,abs(nearest + .39)));
  let paint = select(.4, 1., fract(phase / 8.) < .52 && !pad);
  let centre = select(1. - smoothstep(.025,.06 + width,lane),0.,pad);
  let stripes = max(thin,centre * paint * (1. - smoothstep(.12,.45,width)));
  let paving = mix(vec3f(.066,.061,.053),vec3f(.139,.124,.101),wear);
  (*surface).tone = mix((*surface).tone,mix(paving,vec3f(.61,.47,.26),stripes),road);
  (*surface).roughness = mix((*surface).roughness,.78,road);
  (*surface).slope *= 1. - .86 * road;
}
#endif
`

export const fragmentSource = /* wgsl */ `
${terrainInputs}
${pool}
${paint}
${canopy}
${paving}

fn reflected(n: vec3f, surface: Surface, range: f32) -> vec3f {
  let sun = max(0.,dot(n, uniforms.sun)) * surface.sun;
  let open = (.6 + .4 * n.y) * surface.sky;
  let light = surface.tone * (uniforms.glimpse.rgb * sun + uniforms.glimpse.a * open);
  let peak = max(light.r,max(light.g,light.b)) + 1e-5;
  let response = light * (2.51 * peak + .03) / (peak * (2.43 * peak + .59) + .14);
  let fog = max(1. - exp(-range * .00016),smoothstep(.55,1.,range / max(1.,uniforms.viewDistance)));
  return mix(pow(max(vec3f(0.),response),vec3f(1. / 2.2)),uniforms.mist,fog);
}

fn encodeNormal(n: vec3f) -> vec4f {
  let oct = n.xy / max(1e-8, dot(abs(n), vec3f(1.)));
  let signs = select(vec2f(-1.), vec2f(1.), oct >= vec2f(0.));
  let projected = select((1. - abs(oct.yx)) * signs,oct,n.z >= 0.);
  let bits = vec2u(saturate(.5 + .5 * projected) * 65535.);
  return vec4f(vec4u(bits >> vec2u(8), bits & vec2u(255))) / 255.;
}

@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let p = fragmentInputs.site.xyz;
  let n = normalize(fragmentInputs.side.xyz);
  let range = max(.01,length(fragmentInputs.sight));
  let view = -fragmentInputs.sight / range;
  let dx = dpdx(p);
  let dy = dpdy(p);
  let wide = max(length(dx),length(dy));
  let narrow = min(length(dx),length(dy));
  let span = max(max(.4 * wide,narrow),.001);
  // Keep world-space shading anchored while the internal buffer changes
  // size. Derivatives filter samples. The output lens sets detail ranges.
  let footprint = max(range * uniforms.detailGrain,.001);
  let q = p.xz + p.y * vec2f(.531,.739);
  let big = textureSample(skin,skinSampler,q / 2187.);
  let mid = textureSample(skin,skinSampler,(q + 13. * (big.zw - .5)) / 149.);
  let fine = textureSample(skin,skinSampler,p.xz / 8.6);
#ifdef CUT
  if (all(p.xz > uniforms.aperture.xy) && all(p.xz < uniforms.aperture.zw)) { discard; }
#endif
  var surface = ground(p,n,footprint,big,mid,fine);
  forestLight(p.xz,n,view,range,sqrt(span * max(.001,narrow)),big,&surface);
#ifdef STREETS
  street(p.xz,span,mid.z,&surface);
#endif
#ifdef CONTACT_GROUND
  let pooled = waterDepth(p.xz);
#else
  let pooled = fragmentInputs.site.w;
#endif
  if (pooled > -.09) {
    let water = smoothstep(-.09,.08,pooled);
    let lid = 1. - smoothstep(272.,274.,fragmentInputs.biome.z);
    let tint = mix(vec3f(.024,.036,.022),vec3f(.318,.43,.5),lid);
    surface.tone = mix(surface.tone,tint,water);
    surface.roughness = mix(surface.roughness,mix(.07,.28,lid),water);
    surface.slope = mix(surface.slope,vec3f(.032 * (fine.x - .5),0.,.032 * (fine.y - .5)),water);
    surface.water = water * (1. - lid);
  }
  let plane = normalize(mix(n,vec3f(0.,1.,0.),surface.water));
  let perturbed = normalize(plane + surface.slope - dot(plane,surface.slope) * plane);
  let world = normalize((uniforms.world * vec4f(perturbed,0.)).xyz);
  var mark = vec4f(0.);
#ifdef TILED
  // Reciprocal W outlasts depth precision through cockpit glass.
  if (fragmentInputs.position.z > .999996) { mark.a = -.0625 / max(fragmentInputs.position.w,1e-6); }
#endif
  if (uniforms.glimpse.a > 0.) { mark = vec4f(reflected(world,surface,range),1.); }
  let kind = select(1.,5.,surface.water > .5);
  fragmentOutputs.fragData0 = mark;
  fragmentOutputs.fragData1 = encodeNormal(world);
  fragmentOutputs.fragData2 = vec4f(sqrt(saturate(surface.tone)),surface.roughness);
  fragmentOutputs.fragData3 = vec4f(.02 * surface.water,saturate(surface.sun),.25 + .75 * saturate(surface.sky),kind / 255.);
}
`
