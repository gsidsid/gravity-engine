import { routes } from '../districts/routes.wgsl.ts'
import { encodeNormal } from '../light/normal.wgsl.ts'
import { roofSize, roofTexel, tints } from '../genesis/forest.ts'
import { extinction } from './extinction.wgsl.ts'
import { meadow } from './meadow.wgsl.ts'
import { relief } from './relief.wgsl.ts'
import { pool, terrainInputs } from './surface.wgsl.ts'

const paint = /* wgsl */ `
uniform sun: vec3f;
uniform mist: vec3f;
uniform viewDistance: f32;
uniform detailGrain: f32;
uniform extent: vec3f;
uniform lay: vec2f;
uniform season: vec2f;
uniform snowLine: vec3f;
uniform moisture: vec4f;
uniform waterLimits: vec4f;
uniform shelterAt: vec4f;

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
  soil: f32,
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

${meadow}
// Soil and stone share the mineral survey. Texture mips carry the mean
// slope and colour past the point where the smaller forms disappear.
fn ground(p: vec3f, n: vec3f, windSpan: f32, span: f32, big: vec4f, mid: vec4f, fine: vec4f) -> Surface {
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
  let grass = smoothstep(.04,.85,soilCover) * (1. - rock);
  let sand = smoothstep(.08,.58,dry.y + .07 * grain) * (1. - grass) * (1. - rock);
  let ice = smoothstep(.08,.72,deposit.y) * (1. - rock);
  let ledge = 1. - smoothstep(.13,.48,tilt);
  var snow = smoothstep(.11,.7,dry.z + grain * .25) * ledge * (1. - smoothstep(276.,281.,climate.z));
  // Fixed to the unbent survey, so turning, changing the lens and
  // travelling over a dry valley all leave the snow line in place.
  let line = uniforms.snowLine;
  if (line.x > 0. && p.y > line.y) {
    let dust = line.x * smoothstep(line.y,line.z,p.y);
    snow = max(snow, ledge * smoothstep(.001,.041,dust * (1. + .55 * grain)));
  }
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
  let growing = grass * (1. - max(snow,ice));
  var grassland = Meadow(vec3f(0.),vec2f(0.),1.);
  if (growing > 0.) {
    grassland = meadowAt(p,span);
    base = mix(base,grassland.tone,grass);
  }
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
  let grainSlope = mix(relief,grassland.slope,growing);
  var slope = vec3f(grainSlope.x,0.,grainSlope.y);
  // A grazing pixel can span many crests even at close range. Filter
  // across the wind, leaving the ridges along the sightline intact.
  let drift = sand * stony * (1. - smoothstep(2.,7.,windSpan));
  if (drift > 0.) {
    let axis = uniforms.lay;
    let run = dot(p.xz,axis);
    // Let each bed curl and break up on its own scale. Reuse filtered
    // soil samples so the phases are stable without another noise pass.
    let bend = run + 6.2 * (big.z - .5) + 2.35 * (mid.z - .5);
    let layers = vec3f(
      (run + 46. * (big.w - .5)) * .25,
      (bend + .47 * (mid.w - .5)) * 3.73,
      (bend + .091 * (fine.w - .5)) * 37.4
    );
    let cover = vec3f(smoothstep(.33,.7,big.w),
      smoothstep(.40,.74,mid.w + .54 * (big.w - .5)) * (1. - smoothstep(.16,.56,windSpan)),
      smoothstep(.24,.6,mid.z) * (1. - smoothstep(.015,.054,windSpan)));
    let weight = drift * cover * vec3f(.035,.082,.115);
    let wave = sin(layers);
    // The steeper lee side is a second harmonic. Integrate it out
    // earlier than the fundamental to avoid a moving checker pattern.
    let sharp = 1. - smoothstep(vec3f(1.,.08,.0075),vec3f(3.5,.28,.027),vec3f(windSpan));
    let rise = cos(layers);
    let lean = dot(weight,wave + .46 * sharp * wave * rise);
    slope += vec3f(axis.x,0.,axis.y) * lean;
    tone *= 1. + dot(weight,rise) * .34;
  }
  let sky = (1. - .30 * saturate(-fragmentInputs.side.w * 1.6)) *
    mix(saturate(.95 + .34 * grain),grassland.shade,growing);
  var porous = 1. - smoothstep(.01,.54,max(max(rock, lava.x),max(ice,snow)));
#ifdef SHORE
  porous *= 1. - beach;
#endif
  let wash = wet * (1. - porous * uniforms.moisture.x);
  return Surface(tone * (1. - .28 * wash), slope, mix(.84, .34, max(ice * (1. - snow), wash * .66)),
    fragmentInputs.illumination.x, fragmentInputs.illumination.y * sky, 0.,porous);
}
`

export const bank = /* wgsl */ `
// Coarse cells interpolate pool depth between both banks. At a distance
// only actual open water excludes crowns. Nearer, use the same root limits
// as scatter.ts. Reeds stamp at most .047 green and no trunk in alpha.
fn bankCover(cell: vec2f, reach: vec2f, span: f32, depth: f32, water: f32, range: f32) -> f32 {
  let roots = 1. - smoothstep(2370.,5390.,range);
  let wet = mix(smoothstep(.03,.92,water),1.,roots);
  let sparse = (1. - .8 * smoothstep(-.41,-.26,depth)) * (1. - smoothstep(.03,.18,depth));
  let edge = max(abs(cell),abs(cell + reach));
  let chart = 1. - smoothstep(.412,.491,max(edge.x,edge.y));
  var live = 0.;
  if (chart > 0. && textureDimensions(cover,0).x >= 64u) {
    let lod = log2(1. + min(6.,.16 * span));
    let a = textureSampleLevel(cover,coverSampler,cell + .5,lod);
    let b = textureSampleLevel(cover,coverSampler,cell + reach + .5,lod);
    let marks = max(a.ga,b.ga);
    live = chart * max(smoothstep(.049,.27,marks.x),smoothstep(.001,.024,marks.y));
  }
  return mix(1.,sparse,wet * (1. - live));
}
`

const canopy = /* wgsl */ `
${bank}
// A single sample costs the same at every area of a forest. Close to
// the ground the crown shadows belong to individual trees. As the trees
// get small the relief becomes a distribution of stands and glades.
fn forestColour(place: vec2f, row: f32) -> vec4f {
  let uv = vec2f((place.x + row) / 6.,place.y);
  let kind = textureSampleLevel(forestKinds,forestKindsSampler,uv,0.);
  return vec4f(kind.rgb * kind.rgb,kind.a);
}

fn forestLight(p: vec2f, n: vec3f, view: vec3f, range: f32, span: f32, big: vec4f, depth: f32, water: f32, surface: ptr<function, Surface>) -> f32 {
  let climate = fragmentInputs.biome;
  let ground = uniforms.extent;
  let cell = (p - ground.xy) / ground.z;
  let under = 1. - smoothstep(.455,.5,max(abs(cell.x),abs(cell.y)));
  if (under > 0. && range < 5400.) {
    let coverMap = textureSampleLevel(cover, coverSampler, cell + .5,log2(1. + range * .0011));
    let light = receiver(p,coverMap.rg);
    let shade = saturate(light.r + .72 * light.g) * under * (1. - smoothstep(2370.,5390.,range));
    (*surface).sun *= 1. - .86 * shade;
    (*surface).sky *= 1. - .54 * shade;
  }
  let woods = climate.w * smoothstep(270.,1010.,range);
  if (depth >= .18 && (ground.z <= 0. || max(abs(cell.x),abs(cell.y)) >= .491 ||
      textureDimensions(cover,0).x < 64u)) { return 0.; }
  if (woods <= .008) { return 0.; }
  let at = (p + 34. * (big.zw - .5)) / ${roofSize * roofTexel}.;
  let lod = max(0.,log2(span / ${roofTexel}));
  let across = mat2x2f(.8,.6,-.6,.8);
  let stand = textureSampleLevel(forest,forestSampler,across * at * .107,lod - 3.2);
  let fill = saturate(woods * 1.24 + (.81 * (stand.r - .42) + .36 * (big.w - .5)) * smoothstep(0.,.31,woods));
  if (fill < .008) { return 0.; }
  let blur = smoothstep(.88,6.4,span);
  let change = mix(.062,.47,blur);
  let season = fragmentInputs.lasting.w;
  let annual = select(200. + 127.5 * season,climate.z,season < .004);
  let mild = climate.z - .5 * max(0.,climate.z - annual - 8.);
  let place = clamp(vec2f(climate.x, (mild - 236.) / 88.), vec2f(${.5/tints}), vec2f(${1-.5/tints}));
  let other = smoothstep(.32,.74,stand.a + .67 * (big.z - .5));
  let kind = mix(forestColour(place,0.),forestColour(place,1.),other);
  let tall = kind.a * 40. * (.68 + .65 * stand.r) * (.6 + .4 * fill);
  // Look towards the camera through the continuous height field. A
  // second scale holds the groups' slope when a pixel spans whole trees.
  let top = textureSampleLevel(forest,forestSampler,at,lod);
  let toward = view.xz * (tall / ${roofSize * roofTexel}.) / max(.34,dot(n,view));
  let uv = at + toward * mix(top.r,.48,.5 + .5 * blur);
  var live = 1.;
  if (depth > -.41) {
    let reach = (uv - at) * (${roofSize * roofTexel}. / max(.01,ground.z));
    live = bankCover(cell,reach,span,depth,water,range);
    if (live <= 0.) { return 0.; }
  }
  let crown = textureSampleLevel(forest,forestSampler,uv,lod);
  let ranked = smoothstep(crown.a - change,crown.a + change,fill);
  var opacity = live * mix(ranked,fill,blur) * smoothstep(.008,.22,fill);
  let sun = uniforms.sun;
  let ahead = uv + sun.xz * (.27 * tall / ${roofSize * roofTexel}.) / max(.25,sun.y);
  let shadow = textureSampleLevel(forest,forestSampler,ahead,lod);
  let shade = smoothstep(.04,.31,shadow.r - crown.r) * smoothstep(shadow.a - change,shadow.a + change,fill);
  let edge = smoothstep(.06,.83,crown.r);
  var tint = kind.rgb;
  let now = mix(annual,climate.z,uniforms.season.y);
  let autumn = smoothstep(0.,9.,282. - now) * smoothstep(0.,6.,climate.z - now);
  if (autumn > .01) {
    let bare = smoothstep(.37,.94,autumn);
    let falling = mix(forestColour(place,2.),forestColour(place,3.),other);
    let winter = mix(forestColour(place,4.),forestColour(place,5.),other);
    tint = mix(mix(tint,falling.rgb,smoothstep(.02,.48,autumn)),winter.rgb,bare);
    opacity *= mix(1.,winter.a,bare);
  }
  tint *= vec3f(.75,.88,.81) * (.31 + .96 * edge) * (.59 + .89 * stand.r) * (.79 + .4 * stand.a);
  let snow = smoothstep(.17,.65,fragmentInputs.dry.z) * (1. - smoothstep(272.,279.,climate.z));
  tint = mix(tint,vec3f(.65,.74,.83),.49 * snow * edge);
  let group = (stand.gb - .5) * across;
  let lean = mix((crown.gb - .5) * (-.29 * tall),-1.84 * group,blur);
  let litter = mix(vec3f(1.),vec3f(.68,.72,.52),live * woods * (1. - snow));
  (*surface).tone = mix((*surface).tone * litter,tint,opacity);
  (*surface).slope = mix((*surface).slope,vec3f(lean.x,0.,lean.y),opacity);
  (*surface).sun = mix((*surface).sun, fragmentInputs.illumination.x * (1. - .73 * shade), opacity);
  (*surface).sky = mix((*surface).sky, fragmentInputs.illumination.y * (.48 + .64 * edge), opacity);
  return opacity;
}
`
const paving = /* wgsl */ `
#ifdef STREETS
${routes}
fn street(p: vec2f, width: f32, wear: f32, surface: ptr<function, Surface>) {
  let finish = surveyedRoad(p,width,wear);
  (*surface).soil *= smoothstep(0.,3.1 + width,finish.w);
  let road = roadCoverage(finish.w,width);
  if (road <= 0.) { return; }
  (*surface).tone = mix((*surface).tone,finish.rgb,road);
  (*surface).roughness = mix((*surface).roughness,.78,road);
  (*surface).slope *= 1. - .86 * road;
}
#endif
`

export const fragmentSource = /* wgsl */ `
${terrainInputs}
${pool}
${paint}
${relief}
${canopy}
${paving}
${extinction}

fn reflected(n: vec3f, surface: Surface, range: f32) -> vec3f {
  let sun = max(0.,dot(n, uniforms.sun)) * surface.sun;
  let open = (.6 + .4 * n.y) * surface.sky;
  let light = surface.tone * (uniforms.glimpse.rgb * sun + uniforms.glimpse.a * open);
  let peak = max(light.r,max(light.g,light.b)) + 1e-5;
  let response = light * (2.51 * peak + .03) / (peak * (2.43 * peak + .59) + .14);
  let fog = max(1. - exp(-range * .00016),smoothstep(.55,1.,range / max(1.,uniforms.viewDistance)));
  return mix(pow(max(vec3f(0.),response),vec3f(1. / 2.2)),uniforms.mist,fog);
}

${encodeNormal}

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
  let across = vec2f(dot(dx.xz,uniforms.lay),dot(dy.xz,uniforms.lay));
  let windSpan = max(footprint,max(abs(across.x),abs(across.y)));
  let q = p.xz + p.y * vec2f(.531,.739);
  let big = textureSample(skin,skinSampler,q / 2187.);
  let mid = textureSample(skin,skinSampler,(q + 13. * (big.zw - .5)) / 149.);
  let fine = textureSample(skin,skinSampler,p.xz / 8.6);
#ifdef CUT
  if (all(p.xz > uniforms.aperture.xy) && all(p.xz < uniforms.aperture.zw)) { discard; }
#endif
#ifdef CONTACT_GROUND
  let pooled = waterDepth(p.xz);
#else
  let pooled = fragmentInputs.site.w;
#endif
  // Finish implicit derivatives above. An opaque lake still receives
  // the shadow map, but needs no soil or relief below its surface.
  let light = fragmentInputs.illumination;
  let plain = Surface(vec3f(.116,.098,.076),vec3f(0.),.88,light.x,light.y,0.,0.);
  var surface = plain;
  var crowns = 0.;
  let lake = smoothstep(-.09,.08,pooled);
#ifdef TERRAIN_AIR
  let hidden = airShare(p,n,pooled,range);
#else
  let hidden = 0.;
#endif
  if (hidden < 1.) {
    if (pooled < .18) {
      surface = ground(p,n,windSpan,span,big,mid,fine);
      floorDetail(p,n,range,footprint,span,mid,&surface);
    }
    crowns = forestLight(p.xz,n,view,range,sqrt(span * max(.001,narrow)),big,pooled,lake,&surface);
#ifdef STREETS
    street(p.xz,span,mid.z,&surface);
#endif
  }
  if (pooled > -.09) {
    let water = lake * (1. - crowns);
    let lid = 1. - smoothstep(272.,274.,fragmentInputs.biome.z);
    let shallow = 1. - smoothstep(.012,.39,pooled);
    let marsh = mix(vec3f(.017,.036,.035),vec3f(.046,.052,.025) * (.66 + .77 * mid.w),shallow);
    let tint = mix(marsh,vec3f(.318,.43,.5),lid);
    surface.tone = mix(surface.tone,tint,water);
    surface.roughness = mix(surface.roughness,mix(.09 + .17 * shallow,.28,lid),water);
    surface.slope = mix(surface.slope,vec3f(.032 * (fine.x - .5),0.,.032 * (fine.y - .5)),water);
    surface.water = water * (1. - lid);
  }
  // Absorb rain in bare ground at its own material scale. The weather
  // pass gets only the fraction of open water with a resolvable edge.
  var soilByte = 0.;
  let rain = uniforms.moisture;
  if (rain.x > 0. && surface.soil > 0. && pooled <= -.09 && uniforms.glimpse.a <= 0.) {
    let here = uniforms.cameraPosition + fragmentInputs.sight;
    let limits = uniforms.waterLimits;
    let shelter = uniforms.shelterAt;
    let radius = length(here.xz);
    let height = here.y + radius * radius * limits.z;
    let error = limits.w * range;
    let margin = .15 + error * (abs(fragmentInputs.sight.y) + limits.z * range * (2. * radius + range * error));
    var clear = smoothstep(.05,1.8,height - limits.x - margin);
    clear *= 1. - shelter.w * smoothstep(-55.,0.,height + margin - limits.y);
    clear *= smoothstep(272.15,277.15,fragmentInputs.biome.z);
    if (shelter.z > 0.) { clear *= smoothstep(0.,750.,length(here.xz - shelter.xy) - shelter.z - error * range); }
    let share = saturate(surface.soil * rain.x * rain.y * clear * (1. - crowns));
    let hollow = 1. - dot(vec3f(mid.z, mid.w, fine.z), vec3f(.58,.28,.14));
    let held = rain.w * smoothstep(.93,.998,n.y);
    let resolved = 1. - smoothstep(.08,.56,footprint);
    let pool = held * smoothstep(.78,.93,hollow) * resolved * smoothstep(.72,1.,share);
    soilByte = floor(63. * share * (1. + pool) + .5);
    let mean = held * smoothstep(.415,.83,hollow) * (1. - resolved);
    let amount = min(1.,soilByte / 63.) * saturate(rain.z * (.84 + .29 * hollow));
    let stain = mix(vec3f(.41,.435,.445),vec3f(.515,.575,.50),fragmentInputs.green.x);
    surface.tone *= mix(vec3f(1.),stain * (1. - .25 * mean),amount);
    let grainRoughness = clamp(.67 - .16 * hollow + .084 * fragmentInputs.green.x,.51,.75);
    surface.roughness = mix(surface.roughness,min(surface.roughness,mix(grainRoughness,.47,mean)),amount);
  }
#ifdef TERRAIN_AIR
  surface.tone = mix(surface.tone,plain.tone,hidden);
  surface.roughness = mix(surface.roughness,plain.roughness,hidden);
  surface.sun = mix(surface.sun,plain.sun,hidden);
  surface.sky = mix(surface.sky,plain.sky,hidden);
  surface.slope *= 1. - hidden;
#endif
  let plane = normalize(mix(n,vec3f(0.,1.,0.),surface.water));
  let perturbed = normalize(plane + surface.slope - dot(plane,surface.slope) * plane);
  let world = normalize((uniforms.world * vec4f(perturbed,0.)).xyz);
  // Near blades can share a sample with porous soil only. Distant
  // crowns can also stand in front of snowy ground. Keep water and
  // puddles out of both sets. Values above .5 are self-lit.
  let dry = pooled <= -.09 && soilByte == 0.;
  let soil = range < 128. && surface.soil > .5 && dry;
  let land = range >= 128. && surface.water < .01 && dry;
  var mark = vec4f(0., 0., 0., select(select(0., .125, land), .25, soil));
#ifdef TILED
  // Reciprocal W outlasts depth precision through cockpit glass.
  if (fragmentInputs.position.z > .999996) { mark.a = -.0625 / max(fragmentInputs.position.w,1e-6); }
#endif
  if (uniforms.glimpse.a > 0.) { mark = vec4f(reflected(world,surface,range),1.); }
  let kind = select(select(1.,5.,surface.water > .5),3.,soilByte > 0.);
  let metal = select(.02 * surface.water,(128. + soilByte) / 255.,soilByte > 0.);
  fragmentOutputs.fragData0 = mark;
  fragmentOutputs.fragData1 = encodeNormal(world);
  fragmentOutputs.fragData2 = vec4f(sqrt(saturate(surface.tone)),surface.roughness);
  fragmentOutputs.fragData3 = vec4f(metal,saturate(surface.sun),.25 + .75 * saturate(surface.sky),kind / 255.);
}
`
