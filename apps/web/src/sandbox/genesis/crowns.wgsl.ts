import { crownDetail, crownProfile } from '../../raysynapse/foliage.wgsl.ts'
import { leafSurface, plantGround } from '../land/planting.wgsl.ts'
import { cardData, cardLighting, cardVertex } from '../land/foliage.wgsl.ts'
import { crownReach } from '../light/trees.ts'
import { fading } from '../view/detail.ts'
import { forms } from '../view/forms.ts'
import { handover } from './branchSurvey.ts'
import { branchHandover, crownColor, crownTone, exchange } from './crownCommon.wgsl.ts'
import { bent, highest, levels, loose, sides, tallest, widest } from './far.ts'
import { across, tile } from './farview.ts'
import { plantFrames, species } from './kinds.ts'
import { grown, natives } from './natives.ts'
import { snowOnPlant, stemMotion } from './plant.wgsl.ts'

// One instanced quad per visible record. Only the projected coordinates,
// exposure and position on a small plant vary across it. Instance constants
// stay flat, including the integer keys used for spatial and temporal noise.
const shared = cardData + /* wgsl */ `
uniform sprigCover: f32;
var habits: texture_2d<f32>;
var bodies: texture_2d<f32>;
flat varying kind: vec4f;
flat varying span: vec4f;
flat varying own: vec4f;
flat varying axis: vec4f;
flat varying nearby: Plant4;
`

const vertexSource = /* wgsl */ `
${shared}
${plantGround}
${stemMotion}
${species.wgsl}
${cardVertex}
attribute position: vec3f;
attribute pick: f32;
uniform worldViewProjection: mat4x4f;
uniform cameraPosition: vec3f;
uniform plantFrame: f32;
uniform detailGrain: f32;
var records: texture_2d<f32>;
var roots: texture_2d<f32>;
var plots: texture_2d<u32>;

${crownColor}
${branchHandover}
${crownDetail}

fn understory(base: vec3f, foot: vec3f, tall: f32, height: f32, seed: f32, i: i32, plot: vec2f, cover: f32, d: f32, spread: f32) {
  let shape = PlantKinds.kindForm[i];
  let genes = i >= ${grown};
  var card = vec2f(-1.,cover);
  if (genes) {
    let pixel = uniforms.detailGrain;
    let size = tall*max(1.,2.*shape.x);
    let scale = select(45.,max(45.,1./(${forms.shrub.forms[0].until}.*pixel)),pixel > 0.);
    let until = clamp(scale*size,16.,47.);
    let close = 1. - smoothstep(.75*until,until,d);
    let first = plot.x + 65536.*(plot.y - 3.);
    let arrival = select(step(1.5,plot.y),smoothstep(0.,${plantFrames}.,uniforms.plantFrame - first),plot.y > 2.5);
    let far = smoothstep(${forms.shrub.forms[1].until}.,${fading.from}.,size/max(.000001,pixel*d));
    card = vec2f(arrival*close,min(cover,max(close,far)));
    if (card.y <= card.x) { return; }
  }
  let corner = vertexInputs.position.xy;
  let eye = (uniforms.cameraPosition - foot)/max(.01,d);
  let h = select(vec2f(cos(6.28318*seed),sin(6.28318*seed)),normalize(eye.xz),dot(eye.xz,eye.xz) > .000001);
  let side = vec2f(h.y,-h.x);
  let breadth = select(cardBreadth(i),2.*shape.x,genes);
  let width = breadth*(.665 + .691*fract(72.347*seed));
  let pitch = h*smoothstep(.5,.99,eye.y)*width*tall*(corner.y - .579)*.83;
  var bend = vec2f(0.);
  if (genes) {
    bend = shape.z*corner.y*corner.y*stemLean(foot,tall,seed);
  } else {
    bend = cardBend(base.xz - pitch,i,seed,corner.y);
  }
  let lean = cardLean(seed);
  let across = side*corner.x*width;
  let offset = base.xz - pitch + height*(across*spread + bend + corner.y*lean);
  let p = vec3f(offset.x,base.y + height*(corner.y - .027),offset.y);
  let variety = floor(4.*fract(seed*53.37));
  let uv = (corner + vec2f(.5,0.) + vec2f(select(f32(i),4.,genes),variety))*vec2f(.125,.25);
  vertexOutputs.plane = vec4f(uv,d,corner.y);
  vertexOutputs.view = eye;
  vertexOutputs.own = vec4f(card,0.,0.);
  vertexOutputs.form = vec4f(.46*width,select(0.,1.,i < 3),0.,0.);
  vertexOutputs.cardAt = vec3f(across,select(corner.y,.28 + .72*corner.y,i == 7));
  vertexOutputs.site = uniforms.world*vec4f(p,1.);
#ifdef WOODLAND
  if (i > 3) {
    let shade = crownShade(p,.37);
    vertexOutputs.lightAt = Plant2(vec2f(vertexOutputs.lightAt)*vec2f(1. - .86*shade.z,1. - .42*shade.g));
  }
#endif
  vertexOutputs.position = uniforms.worldViewProjection*vec4f(p,1.);
}

// A branch or grove yields a pixel only after its replacement reaches this camera.
fn crown(base: vec3f, foot: vec3f, tall: f32, height: f32, seed: f32, i: i32, slot: vec2f, coverage: f32, d: f32) {
  let genes = i >= ${grown};
  let shape = PlantKinds.kindForm[i];
  let round = select(select(0.,1.,i < 3),shape.y,genes);
  let cone = round > .5;
  let needle = i < 3 || (genes && PlantKinds.kindNeedle[i].z > 0.);
  let simple = array<f32,4>(${crownReach.join(',')});
  let reach = select(simple[min(3,i)],shape.x,genes);
  let green = select(0.,select(1.,2.,shape.z < .05),genes);
  let full = .665 + .691*fract(72.347*seed);
  var plot = slot;
  var arrival = 1.f;
  if (slot.y > 2.5) {
    let first = textureLoad(roots,vec2i(i32(slot.y)-3,2),0).z;
    arrival = branchArrival(first,d);
    plot.y = 1.;
  }
  var passed = 0.f;
  if (plot.y > .5) {
    let open = round < -.5;
    passed = select(branchShare(tall,open,d,cone),individual(d),plot.y > 1.5)*select(1. - uniforms.sprigCover,1.,open)*arrival;
    if (passed >= 1.) { return; }
  }

  let bend = select(1.,shape.z,genes)*stemLean(foot,tall,seed);
  var axis = vec4f(0.,0.,.09*vec2f(seed - .5,fract(23.21*seed) - .5));
  var trunk = select(.018,.014,cone);
  var radius = min(${(widest*1.08).toFixed(3)},reach*full*1.62 + select(.03,.1,genes));
  var width = vec2f(radius,select(radius,.4*radius,cone));
  var broad = radius + length(bend);
  var top = 0.f;
  if (plot.x > .5) {
    let b = i32(plot.x) - 1;
    let row = vec2i((b % ${tile.across})*${tile.wide},(b / ${tile.across})*${tile.high} + ${levels});
    axis = (vec4f(textureLoad(bodies,row,0).rg,textureLoad(bodies,row + vec2i(1,0),0).rg)*2. - 1.)*${bent};
    let body = textureLoad(bodies,row + vec2i(2,0),0).rg;
    trunk = body.x*${loose.radius};
    if (genes) { top = body.y; }
    width = textureLoad(bodies,row + vec2i(3,0),0).rg*${widest};
    radius = max(width.x,width.y);
    broad = radius + length(bend) + .7*max(length(axis.xy),length(axis.zw));
  } else if (genes) { top = textureLoad(habits,vec2i(i,0),0).a; }

  let high = ${tallest} + ${(highest-tallest).toFixed(3)}*top;
  let centre = select(.5,.5*high,genes);
  let fronds = select(0.,6. + floor(4.*seed),PlantKinds.kindField[i].z > .5);
  let focus = uniforms.world*vec4f(base + vec3f(0.,.478*tall,0.),1.);
  let look = normalize(uniforms.cameraPosition - focus.xyz);
  let right = normalize(vec3f(look.z + 1e-5,0.,-look.x));
  let up = cross(look,right);
  let halfHeight = centre*length(look.xz) + radius*abs(look.y) + select(.11,.03,cone);
  width = min(vec2f(radius),width + abs(width.x - width.y)*radius*2.*abs(look.y)) + broad - radius;
  let v = vertexInputs.position.xy;
  let halfWidth = mix(width.x,width.y,v.y);
  let quad = vec2f(v.x*2.*halfWidth,(v.y*2. - 1.)*halfHeight);
  let p = base + vec3f(0.,(centre - .022)*height,0.) + height*(right*quad.x + up*quad.y);
  var clip = uniforms.worldViewProjection*vec4f(p,1.);
  if (round > -.5) {
    // Project the tilted plane through the middle of the ellipsoid. Keep
    // clip w unchanged so the card and all its varyings remain stationary.
    let a = .4*high;
    let b = clamp(reach*full,.065,.65);
    let side = length(look.xz);
    let slope = (a*a - b*b)*look.y*side/max(.001,a*a*side*side + b*b*look.y*look.y);
    let shift = height*clamp(slope*quad.y,-.55,.55)*smoothstep(8.*height,18.*height,d);
    let world = uniforms.world;
    let lens = (uniforms.cameraPosition - world[3].xyz)*mat3x3f(world[0].xyz,world[1].xyz,world[2].xyz);
    clip.z += shift/max(d - shift,1.)*(uniforms.worldViewProjection*vec4f(lens,1.)).z;
  }
  let mask = crownShade(base,0.);
  vertexOutputs.wood.w = PlantScalar(trunk);
  vertexOutputs.kind = vec4f(select(0.,select(1.,-1.,genes && round < .5),needle),round,reach,green);
  vertexOutputs.span = vec4f(high,centre,fronds,saturate(mask.r + .27*mask.g));
  vertexOutputs.nearby = Plant4(vec4f(overtopped(base.xz,.25*tall,tall),overtopped(base.xz,.55*tall,tall),overtopped(base.xz,.85*tall,tall),1.));
  vertexOutputs.own = vec4f(plot,bend);
  vertexOutputs.axis = axis;
  vertexOutputs.form = vec4f(full,f32(i),passed,floor(seed*65535. + .5));
  vertexOutputs.site = vec4f(foot,tall);
  vertexOutputs.plane = vec4f(quad,d,coverage);
  // The understory uses cardAt for its crossed planes. A tree can reuse
  // those three floats for its azimuth, projected height and detail.
  if (round > -.5 && fronds == 0.) {
    let bound = height*length(vec2f(halfHeight,broad));
    let centreW = (uniforms.worldViewProjection*vec4f(base + vec3f(0.,(centre - .022)*height,0.),1.)).w;
    let share = profileShare(centreW,bound,height,uniforms.detailGrain,abs(look.y),cone);
    vertexOutputs.cardAt = vec3f(atan2(right.z,right.x)*.159154943,inverseSqrt(max(.3,1. - .85*look.y*look.y)),share);
  }
  vertexOutputs.view = look;
  vertexOutputs.position = clip;
}

fn plant() {
  let pick = i32(vertexInputs.pick + .5);
  let at = vec2i(pick % ${across},pick / ${across});
  let texel = vec2i(at.x*2,at.y);
  let origin = textureLoad(records,texel,0);
  let detail = textureLoad(records,texel + vec2i(1,0),0);
  let tag = floor(detail.xy*.5);
  let seed = detail.z;
  var coverage = emergence(tag.x,seed);
  if (coverage <= 0.) { return; }
  let position = (uniforms.world*vec4f(origin.xyz,1.)).xz;
  let base = vec3f(origin.x,rooted(origin.xz,position,origin.y),origin.z);
  let foot = (uniforms.world*vec4f(base,1.)).xyz;
  let d = length(uniforms.cameraPosition - foot);
  if (tag.y > 0.) { coverage *= 1. - smoothstep(tag.y*16. - 320.,tag.y*16.,d); }
  var height = origin.w*(1. - smoothstep(2900.,3860.,d));
  if (coverage <= 0. || height <= 0.) { return; }
  let i = clamp(i32(detail.w + .5),0,${natives.length-1});
  let genes = i >= ${grown};
#ifdef CANOPY_TREES
  let tree = true;
#elif defined(CANOPY_UNDERSTORY)
  let tree = false;
#else
  let tree = select(i < 4 && origin.w >= 4.5,PlantKinds.kindForm[i].w > .5,genes);
#endif
  // Keep the bank's original height and waterline, normal, wind and
  // pitch. A threefold width matches the overlapping cutout coverage.
  // A taller or square clump would cover too much of the water.
  var spread = 1.f;
  if (tag.y > 0. && i == 7) {
    let share = reedShare(origin.w,uniforms.detailGrain,d);
    if (reedGroup(seed)) { spread += 2.*share; }
    else {
      coverage *= 1. - share;
      if (coverage <= 0.) { return; }
    }
  }
  // Only closed trees have a matching far canopy on the land.
  if (tree && (!genes || PlantKinds.kindForm[i].y >= -.5)) {
    let conifer = select((i < 3),(PlantKinds.kindForm[i].y > .5),genes);
    let snow = smoothstep(.005,.065,uniforms.laden.w)*smoothstep(.47,.68,uniforms.ladenTone.y);
    height = origin.w*(1. - standShare(origin.w,uniforms.detailGrain,d,select(0.,snow,conifer)));
    if (height <= 0.) { return; }
  }
  let stage = 2.5*fract(detail.w);
  let turn = PlantKinds.kindTraits[i].x*saturate(1.3*stage - .3*fract(seed*29.3));
  let bare = .97*smoothstep(.35,.95,turn);
  if (genes) {
    vertexOutputs.hue = vec4f(foliage(i,seed,stage,turn,tree,0.),bare);
    vertexOutputs.wood = Plant4(vec4f(PlantKinds.kindBark[i]*select(1.,.78,tree),0.));
  } else {
    vertexOutputs.hue = vec4f(leafTint(i,seed,stage,tree),bare);
    vertexOutputs.wood = Plant4(vec4f(barkTint(i),0.));
  }
  vertexOutputs.lightAt = Plant2(skylight(detail.xy - tag*2.));
  let plot = vec2f(textureLoad(plots,at,0).rg);
  if (tree) { crown(base,foot,origin.w,height,seed,i,plot,coverage,d); }
  else { understory(base,foot,origin.w,height,seed,i,plot,coverage,d,spread); }
}

@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  vertexOutputs.position = vec4f(2.,2.,2.,1.);
  plant();
}
`

export const crownLattice = /* wgsl */ `
// Four adjacent cells share the lattice seed. Keep the original integer
// hash and blend order, including across the azimuth seam.
fn lattice(a: vec2i, b: vec2i) -> vec4u {
  let v = vec2u(a)*vec2u(0x9E3779B1u,0x85EBCA77u);
  let u = vec2u(b)*vec2u(0x9E3779B1u,0x85EBCA77u);
  return vec4u(v.x,u.x,v.x,u.x) ^ vec4u(v.y,v.y,u.y,u.y);
}
fn seeds(cells: vec4u, key: u32) -> vec4f {
  var h = cells ^ vec4u(key*0xC2B2AE3Du);
  h ^= h >> vec4u(15u);
  h *= 0x2C1B3C6Du;
  h ^= h >> vec4u(12u);
  h *= 0x297A2D39u;
  h ^= h >> vec4u(15u);
  return vec4f(h >> vec4u(8u))/8388607.5 - 1.;
}
fn around(a: vec2i, turns: i32) -> vec4u {
  // All callers use atan2 in turns, at most half a turn to either side
  // of zero plus the projection offset in [0,.5]. One wrap suffices.
  let x = select(select(a.x,a.x-turns,a.x >= turns),a.x+turns,a.x < 0);
  return lattice(vec2i(x,a.y),vec2i(select(x+1,0,x+1 == turns),a.y+1));
}
fn lumps(p: vec2f, turns: i32, key: u32) -> f32 {
  let f = smoothstep(vec2f(0.),vec2f(1.),fract(p));
  let u = seeds(around(vec2i(floor(p)),turns),key);
  return mix(mix(u.x,u.y,f.x),mix(u.z,u.w,f.x),f.y);
}
fn lumps3(p: vec3f, key: u32) -> f32 {
  let f = smoothstep(vec3f(0.),vec3f(1.),fract(p));
  let i = vec3i(floor(p));
  let cells = lattice(i.xz,i.xz+1);
  let low = key + u32(i.y)*0x6C8E9CF5u;
  let u = mix(seeds(cells,low),seeds(cells,low + 0x6C8E9CF5u),f.y);
  return mix(mix(u.x,u.y,f.x),mix(u.z,u.w,f.x),f.z);
}
`

// Ring noise wraps in azimuth. The 3D fields stay attached to a tree
// through turns, and each finer octave fades before becoming subpixel.
const crownNoise = /* wgsl */ `
fn seedAt(p: vec2i, key: u32) -> f32 {
  var h = (u32(p.x)*0x9E3779B1u) ^ (u32(p.y)*0x85EBCA77u) ^ (key*0xC2B2AE3Du);
  h ^= h >> 15u;
  h *= 0x2C1B3C6Du;
  h ^= h >> 12u;
  h *= 0x297A2D39u;
  h ^= h >> 15u;
  return f32(h >> 8u)/8388607.5 - 1.;
}

${crownLattice}

struct Detail {
  key: u32,
  pixel: f32,
  fine: f32,
  mass: f32,
}

fn fringe(turn: f32, h: f32, level: Detail) -> f32 {
  if (fragmentInputs.kind.x > .5) {
    let tier = h*(15. + 4.*fragmentInputs.form.x) + 2.3*lumps(vec2f(turn*9.,h*9.),9,level.key + 5u);
    let f = fract(tier);
    let drop = smoothstep(0.,.18,f)*(1. - f);
    return level.fine*(1.5*drop - .62 + .55*lumps(vec2f(turn*13.,floor(tier)*5.3 + .5),13,level.key + 31u));
  }
  return level.fine*.75*lumps(vec2f(turn*13.,h*15.),13,level.key + 31u);
}

fn tufts(p: vec3f, level: Detail) -> f32 {
  let aspect = select(1.1,1.7,fragmentInputs.kind.x > .5);
  var sum = .62*lumps3(p*vec3f(27.,27.*aspect,27.),level.key + 77u);
  let close = 1. - smoothstep(.006,.016,level.pixel);
  if (close > 0.) { sum += close*.55*lumps3(p*vec3f(71.,71.*aspect,71.),level.key + 151u); }
  return level.fine*sum;
}

// The nearest rounded heap of leaves in one broadleaf crown.
fn heaps(turn: f32, h: f32, level: Detail) -> vec3f {
  let kind = fragmentInputs.kind;
  let width = max(.12,select(.27,kind.z,kind.w > .5)*fragmentInputs.form.x);
  let p = vec2f(turn*7.,h*1.25/width);
  let i = floor(p - .5);
  var near = 9.f;
  var lean = vec2f(0.);
  for (var n = 0; n < 4; n++) {
    let c = i + vec2f(f32(n & 1),f32(n >> 1u));
    let a = vec2i(i32(c.x - 7.*floor(c.x/7.)),i32(c.y));
    let seed = vec2f(seedAt(a,level.key + 211u),seedAt(a,level.key + 307u));
    let off = p - c - .5 - .3*seed;
    let d = dot(off,off)*(1.1 + .35*seed.x);
    if (d < near) { near = d; lean = off; }
  }
  return level.mass*vec3f(lean*1.5,1. - min(1.,1.9*near));
}

fn sprays(p: vec3f, level: Detail) -> vec2f {
  let bough = 1.7*lumps3(p*vec3f(12.,14.,12.),level.key + 401u);
  var leaf = 0.f;
  if (level.fine > 0.) { leaf = .5*lumps3(p*vec3f(21.,24.,21.),level.key + 433u); }
  return vec2f(bough,leaf);
}
`

const fragmentSource = /* wgsl */ `
${shared}
${leafSurface}
${snowOnPlant}
${crownNoise}
uniform tick: f32;
var bodiesSampler: sampler;
var habitsSampler: sampler;
${cardLighting}

${exchange}
${crownTone}

fn axisAt(h: f32) -> vec2f {
  let axis = fragmentInputs.axis;
  return 2.*h*(1. - h)*axis.xy + h*h*(axis.zw + fragmentInputs.own.zw);
}
fn crownSpot(q: vec3f, dir: vec3f, t: f32) -> vec3f {
  let p = q + dir*t;
  let xz = p.xz - axisAt(p.y);
  return vec3f(xz.x,p.y,xz.y);
}
fn turnOf(p: vec3f) -> f32 { return atan2(p.z,p.x)*.159154943; }
fn thin(found: vec2f) -> f32 { return saturate(1.15 - .24*found.y/max(.02,found.x)); }

// Radius and coverage on one side at a height above the roots. Unless
// the individual body is ready, use the measured habit of its species.
fn crownAtSide(turn: f32, h: f32, level: Detail) -> vec2f {
  let own = fragmentInputs.own;
  let form = fragmentInputs.form;
  let span = fragmentInputs.span;
  var r: vec2f;
  if (own.x > .5) {
    let slot = i32(own.x) - 1;
    let cell = vec2f(f32(slot % ${tile.across}),f32(slot / ${tile.across}))*vec2f(${tile.wide}.,${tile.high}.);
    let at = vec2f(1. + fract(turn)*${sides}.,clamp(h/span.x*${levels}.,.5,${levels}.-.5));
    r = textureSampleLevel(bodies,bodiesSampler,(cell + at)/vec2f(textureDimensions(bodies)),0.).rg;
    r.x *= ${widest};
  } else {
    let uv = vec2f((form.y + .5)/${natives.length}.,h/span.x);
    let mean = textureSampleLevel(habits,habitsSampler,uv,0.).rgb;
    var whorl = lumps(vec2f(turn*3.,h*5.),3,level.key + 9u)*.5;
    if (level.pixel < .07) { whorl += lumps(vec2f(turn*8.,h*17.),8,level.key)*.95; }
    r = vec2f(mean.x*${widest}*form.x*max(.15,1. + min(1.,mean.y)*whorl),mean.z);
  }
  if (span.z > .5) {
    let off = abs(fract(turn*span.z + 1.1*h + .3*lumps(vec2f(turn*5.,h*7.),5,level.key + 3u))*2. - 1.);
    r.x *= mix(1.,.45,off*sqrt(off));
  }
  return vec2f(r.x*smoothstep(0.,.05,h)*(1. - smoothstep(span.x - .09,span.x,h)),r.y);
}

// Resolve the physical size of a snow pixel on the curved crown, not on
// the quad. Return the surface point to the uniform derivative site below.
struct Frost {
  at: vec3f,
  up: vec3f,
  share: f32,
  hold: f32,
  shelter: f32,
}
struct Crown {
  plant: Plant,
  frost: Frost,
}

// A smaller plant still has a rounded body. Its layer uses the same
// per-pixel exposure interval as the high-detail leaves replacing it.
fn understory(grain: f32, dx: vec2f, dy: vec2f) -> Crown {
  let card = fragmentInputs.own.xy;
  let plane = fragmentInputs.plane;
  if (card.x >= 0. && (grain < card.x || grain >= card.y)) { discard; }
  let branch = textureSampleGrad(atlas,atlasSampler,plane.xy,dx,dy);
  var threshold = mix(.492,.143,smoothstep(120.,1690.,plane.z));
  if (card.x < 0.) { threshold = mix(1.28,threshold,smoothstep(24.,41.,plane.z)); }
  if (branch.a < threshold) { discard; }
  let pigment = branch.rgb/branch.a;
  let plant = roundedLeaves(pigment,card.x >= 0.);
  let hold = select(0.,.4,card.x >= 0.);
  return Crown(plant,Frost(fragmentInputs.site.xyz,plant.normal,pigment.g,hold,.6*saturate(1. - plant.light.y)));
}

// Both projections colour the same living tree through the seasons.
fn crownInk(h: f32, rim: f32, shelf: f32, stem: bool, twig: bool) -> vec3f {
  let hue = fragmentInputs.hue;
  let wood = vec4f(fragmentInputs.wood);
  let kind = fragmentInputs.kind;
  let conifer = kind.x > .5;
  let genes = kind.w > .5;
  let tone = crownToneAt(rim,shelf,h);
  var ink = hue.rgb*select(select(1.04,.98,conifer),1.12,genes)*tone;
  if (stem) { ink = select(wood.rgb,hue.rgb,kind.w > 1.5)*(.72 + .42*h)*select(select(1.1,1.6,conifer),1.05,genes); }
  if (twig) { ink = mix(wood.rgb,select(vec3f(.28,.26,.235),vec3f(.12,.1,.082),genes),.65)*(.6 + .3*rim); }
  if (!genes) { ink = natural(ink); }
  return ink;
}

// First intersect a cone or ellipsoid near the stem. The direction of
// the ray comes from the projected centre, including from directly above.
fn pose(grain: f32, dx: vec2f, dy: vec2f) -> Crown {
  let own = fragmentInputs.own;
  let form = fragmentInputs.form;
  let kind = fragmentInputs.kind;
  let span = fragmentInputs.span;
  let plane = fragmentInputs.plane;
  let view = fragmentInputs.view;
  let hue = fragmentInputs.hue;
  let wood = vec4f(fragmentInputs.wood);
  let nearby = vec4f(fragmentInputs.nearby);
  let other = fract(grain*7.31 + .37);
  let third = fract(grain*13.7 + .71);
  let conifer = kind.x > .5;
  let cone = kind.y > .5;
  let open = kind.y < -.5;
  let genes = kind.w > .5;
  let leafy = !open && !conifer && !cone;
  if (form.z > 0. && branchGrain(grain,form.z,form.w,select(plane.z,0.,own.y > 1.5)) < form.z) { discard; }
  // Keep the dissolving branch overlay complementary on both sides.
  // Snow needs the full physical entry point for its surface derivatives.
  if (fragmentInputs.cardAt.z > fract(grain*19.31 + .13) && uniforms.laden.x + uniforms.laden.y <= .002) {
    return profile(grain,dx,dy);
  }
  let right = normalize(vec3f(view.z + 1e-5,0.,-view.x));
  let up = cross(view,right);
  let dir = -view;
  let q = vec3f(0.,span.y,0.) + right*plane.x + up*plane.y;
  let pixel = max(1e-6,max(length(dx),length(dy)));
  let fine = 1. - smoothstep(.012,.04,pixel);
  var mass = select(0.,1. - smoothstep(.02,.05,pixel),leafy && span.z < .5);
  let level = Detail(u32(form.w + .5)*40503u,pixel,fine,mass);
  var t0 = -3.f;
  var t1 = 3.f;
  if (abs(dir.y) > 1e-3) {
    // In a steep descent clamp the conical search to the broad lower
    // boughs. A hit exclusively at the trunk would hollow out the crown.
    let base = select(.02,mix(.02,span.x/6.,smoothstep(.7,.96,-dir.y)),cone);
    let u = (base - q.y)/dir.y;
    let v = (span.x - q.y)/dir.y;
    t0 = min(u,v);
    t1 = max(u,v);
  }
  let horizontal = max(dot(dir.xz,dir.xz),1e-3);
  let aside = q.xz - axisAt(saturate(q.y));
  let closest = -dot(aside,dir.xz)/horizontal;
  let distance = length(aside + dir.xz*closest);
  let bareAt = q.y + dir.y*closest;
  var t = closest;
  if (cone) {
    let k = -.21*form.x*dir.y;
    t += k*distance/sqrt(horizontal*max(horizontal - k*k,1e-4));
  } else {
    let radius = 1./vec2f(select(.27,kind.z,genes)*form.x,.36*span.x);
    let a = radius*radius;
    t = -(dot(aside,dir.xz)*a.x + (q.y - .62*span.x)*dir.y*a.y)/(horizontal*a.x + dir.y*dir.y*a.y);
  }
  t = clamp(t,t0,t1);
  var here = crownSpot(q,dir,t);
  let least = length(here.xz);
  let side = turnOf(here);
  var rag = 0.f;
  var knot = 0.f;
  var heap = vec3f(0.);
  var spray = vec2f(0.);
  var heaped = false;
  var sprayed = false;
  var found = crownAtSide(side,here.y,level);
  var best = found.x - least;
  if (fine > 0. && abs(best) < .3*found.x + .06) {
    rag = fringe(side,here.y,level);
    knot = tufts(here,level);
    found.x *= max(.12,1. + .27*rag);
    best = found.x - least + (knot - .12*fine)*min(.06,.5*found.x);
  }
  if (mass > 0. && abs(best) < .3*found.x + .02) {
    heap = heaps(side,here.y,level);
    heaped = true;
    best += found.x*.42*(heap.z - .55*mass);
  }
  let bough = (1. - fine)*(1. - smoothstep(.052,.071,pixel));
  if (leafy && fine + bough > 0. && abs(best) < .6*found.x && thin(found) > 0.) {
    spray = sprays(here,level);
    sprayed = true;
    best -= .3*thin(found)*found.x*(fine*(.5 - .5*(spray.x + spray.y)) + bough*(.5 - .5*spray.x));
  }

  // Sample the strip of a subpixel trunk just once. The same 64 temporal
  // offsets are shared across each row, even when the camera rolls.
  let inside = best > 0.;
  let trunk = wood.w*select(pow(max(0.,1. - bareAt),.85),select(0.,1. - .3*bareAt,bareAt < .97),open);
  var stem = false;
  if ((!inside || third < .8*hue.w) && bareAt > -.01 && distance < trunk + .5*pixel) {
    if (2.*trunk < pixel && plane.z >= ${handover.far[0]}. && horizontal > .5) {
      let row = select(fragmentInputs.position.x,fragmentInputs.position.y,abs(dx.x) > abs(dy.x));
      let tap = fract((27.*row + 25.*uniforms.tick + form.w)/64.) - .5;
      stem = abs(dot(aside,right.xz) + tap*pixel) < trunk;
    } else {
      stem = other < saturate((trunk + .5*pixel - distance)/pixel)*min(1.,2.*trunk/pixel);
    }
  }

  // An early bound on coverage, before sampling the entry surface. Later
  // gaps and bare twigs can only reduce coverage. They never hide a stem.
  let limit = smoothstep(-.6*pixel,.6*pixel,best);
  if (!stem && limit <= third*.98 + .01) { discard; }
  if (inside) {
    let along = dot(here.xz,dir.xz)/horizontal;
    var entry = max(t0,t - along - sqrt(max(0.,along*along + (found.x*found.x - least*least)/horizontal)));
    for (var i = 0; i < 2; i++) {
      let p = crownSpot(q,dir,entry);
      let k = crownAtSide(turnOf(p),p.y,level);
      let g = k.x - length(p.xz);
      here = p;
      found = k;
      if (g >= 0. || pixel > .03) { break; }
      entry = mix(entry,t,saturate(-g/(best - g)));
    }
    if (fine > 0.) { rag = fringe(turnOf(here),here.y,level); knot = tufts(here,level); }
    if (mass > 0. && !heaped) { heap = heaps(turnOf(here),here.y,level); }
  }
  if (!stem) {
    let sparse = select(0.,thin(found),leafy);
    var cover = limit*select(mix(.72,1.,min(1.,found.y*2.)),found.y,open);
    if (sparse > 0.) {
      if (fine + bough > 0. && !sprayed) { spray = sprays(here,level); }
      let detail = fine*(spray.x + spray.y) + bough*spray.x + .35*knot + .3*(heap.z - .45*mass);
      cover *= 1. - min(.97,1.6*sparse)*(1. - smoothstep(-.1,.1,detail + .8 - .5*sparse));
    }
    cover *= 1. - hue.w*mix(.72,.5,min(1.,best/max(.02,.6*found.x)));
    if (cover <= third*.98 + .01) { discard; }
  }

  let r = length(here.xz);
  let h = saturate(here.y);
  let rim = saturate(r/max(.02,form.x*select(select(.27,kind.z,genes),.165,cone)));
  let lift = select(select(.9*(h - .45),.5*(h - .4),genes),.16*r + .004,cone);
  var bulge = normalize(vec3f(here.x,lift + .001,here.z));
  let shelf = clamp(.55*rag + 1.2*knot,-1.,1.);
  let deep = saturate(-1.5*knot)*min(1.,found.y*2.);
  if (stem) { mass = 0.; }
  let gap = mass*(1. - smoothstep(0.,.55,heap.z));
  if (mass > 0.) {
    let out = normalize(vec3f(here.x + 1e-4,0.,here.z));
    bulge = normalize(bulge + 1.1*(vec3f(-out.z,0.,out.x)*heap.x + vec3f(0.,1.,0.)*heap.y));
  }
  let rounding = 1.9*fract(grain*91.7) - .95;
  let rough = vec3f(fract(grain*31.7),fract(grain*57.3),fract(grain*83.1)) - .5;
  var normal = normalize(bulge + vec3f(0.,.34 + .5*shelf,0.) + .5*rough);
  if (stem) { normal = right*rounding + view*sqrt(1. - rounding*rounding); }
  let twig = !stem && other < hue.w;
  let ink = crownInk(h,rim,shelf,stem,twig);
  var body = vec2f(.8 + .2*rim,.6 + .4*rim);
  if (!open) { body = mix(crownLightAt(here,kind.z*form.x,select(0.,1.,cone)),vec2f(1.),.65*hue.w); }
  let shade = span.w*(1. - smoothstep(.08,.72,h));
  let neighbours = mix(mix(nearby.x,nearby.y,saturate((h - .25)/.3)),nearby.z,saturate((h - .55)/.3));
  let sun = vec2f(fragmentInputs.lightAt).x*body.x*(1. - .57*shade)*neighbours*(1. + .8*shelf)*(1. + mass*.22 - .62*gap);
  let sky = vec2f(fragmentInputs.lightAt).y*body.y*(1. - .18*shade)*(1. - .45*deep)*(1. + .45*shelf)*(1. + mass*.2 - .5*gap);
  let bare = stem || twig;
  let plant = Plant(normal,ink,select(.55,.9,bare),vec2f(sun,sky),!bare,1.);

  if (uniforms.laden.x + uniforms.laden.y <= .002) { return Crown(plant,Frost()); }
  let site = fragmentInputs.site;
  let at = site.xyz + here*site.w;
  let needles = abs(kind.x) > .5;
  let resolved = 1. - smoothstep(.12,.4,pixel*site.w);
  var pillow = 0.f;
  if (resolved > 0. && uniforms.laden.x > .002) { pillow = resolved*heapAt(at + uniforms.ladenPlace.xyz); }
  let cap = select(0.,.11 + .11*resolved,needles) + .25*normal.y + .34*shelf + .58*pillow;
  let n = select(vec3f(.3*normal.x,clamp(cap,-1.,1.),.3*normal.z),normal,bare);
  let shelter = .85*(1. - smoothstep(.06,.42,body.y));
  return Crown(plant,Frost(at,n,select(.7,0.,bare),select(select(.6,.8,needles),.3,bare),shelter));
}

${crownProfile}

@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let screen = fragmentInputs.position.xy;
  let grain = fract(52.9829189*fract(dot(screen + 5.588238*uniforms.tick,vec2f(.06711056,.00583715))));
  let plane = fragmentInputs.plane;
  let dx = dpdx(plane.xy);
  let dy = dpdy(plane.xy);
#ifdef CANOPY_TREES
  let tree = true;
#elif defined(CANOPY_UNDERSTORY)
  let tree = false;
#else
  let tree = vec4f(fragmentInputs.nearby).w > .5;
#endif
  let cover = select(fragmentInputs.own.y,plane.w,tree);
  if ((tree || fragmentInputs.own.x < 0.) && cover < 1. && cardMask(screen) >= cover) { discard; }
  var surface: Crown;
  if (tree) { surface = pose(grain,dx,dy); }
  else { surface = understory(grain,dx,dy); }
  var plant = surface.plant;
#ifndef CLEAR_CROWNS
  if (uniforms.laden.x + uniforms.laden.y > .002) {
    let frost = surface.frost;
    let pixel = max(length(dpdx(frost.at)),length(dpdy(frost.at)));
    if (frost.hold > 0.) { plant = snowPlant(plant,frost.at,frost.up,pixel,frost.share,frost.hold,frost.shelter); }
  }
#endif
  leafSurface(plant.normal,plant.tone,plant.roughness,plant.light,plant.thin,plant.exposed);
  // A distant crown alternates between needles, snowy limbs and terrain
  // as the sample moves. Tag bark as well as leaves for the camera.
  if (tree) { fragmentOutputs.fragData0.a = .375; }
}
`

export const crowns = { vertexSource, fragmentSource }
