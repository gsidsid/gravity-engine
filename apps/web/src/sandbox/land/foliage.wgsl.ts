import { plantTransfer } from '../../raysynapse/foliage.wgsl.ts'
import { snowOnPlant } from '../genesis/plant.wgsl.ts'
import { branchReach } from './branchLayers.ts'
import { leafSurface, planting } from './planting.wgsl.ts'
import { settling } from './standing.ts'

/** Clumps of the undergrowth have no height from this far. */
export const clumpFade = 104, clumpReach = 175

// Both a single, camera-facing plant and a set of crossed planes expose
// the same pigment, resting place and rounded lighting to the fragment.
export const cardData = /* wgsl */ `
${plantTransfer}
uniform world: mat4x4f;
uniform climateAir: vec3f;
varying plane: vec4f;
varying lightAt: Plant2;
varying cardAt: vec3f;
varying site: vec4f;
flat varying view: vec3f;
flat varying hue: vec4f;
flat varying wood: Plant4;
flat varying form: vec4f;
`

export const plantTints = /* wgsl */ `
fn barkTint(i: i32) -> vec3f {
  return select(vec3f(.257,.206,.163),vec3f(.417,.404,.369),i == 3);
}

fn leafTint(i: i32, seed: f32, stage: f32, tree: bool) -> vec3f {
  let tint = fract(seed*15.33);
  var c = mix(vec3f(.12,.18,.08),vec3f(.29,.3,.13),tint);
  if (i < 2) { c = mix(vec3f(.096,.142,.118),vec3f(.206,.247,.151),tint); }
  if (i == 2) { c = mix(vec3f(.197,.207,.119),vec3f(.377,.311,.171),tint); }
  if (i == 3) { c = mix(vec3f(.152,.227,.118),vec3f(.303,.294,.164),tint); }
  if (i == 6) { c = mix(vec3f(.25,.26,.19),vec3f(.46,.39,.25),tint); }
  var color = c;
#ifdef BADLANDS
  color = mix(c,vec3f(.456,.237,.119),.54*tint);
#elif defined(MEADOW)
  color *= vec3f(1.07,1.119,.96);
#elif defined(MARSH)
  color *= vec3f(.92,1.061,.96);
#endif
  if (tree && i >= 2) {
    let green = select(vec3f(.179,.221,.107),vec3f(.176,.232,.109),i == 3);
    let gold = select(vec3f(.358,.274,.094),vec3f(.364,.318,.1),i == 3);
    let turn = smoothstep(0.,.4,saturate(1.3*stage - .3*fract(seed*29.3)));
    color *= mix(green*mix(vec3f(.94,.97,1.02),vec3f(1.12,1.04,.94),tint),
      gold*mix(vec3f(1.,.92,1.),vec3f(1.,1.05,1.),tint),turn)/c;
  } else if (i >= 5) {
    let straw = saturate(stage*(.7 + .6*fract(seed*41.7)));
    color = mix(color,mix(vec3f(.42,.32,.18),vec3f(.62,.49,.29),fract(23.217*seed)),straw);
  }
  return color;
}
`

export const cardVertex = plantTints + /* wgsl */ `
uniform planting: vec2f;
uniform prevailing: vec4f;
uniform direction: vec2f;

fn emergence(rank: f32, seed: f32) -> f32 {
  if (rank <= 0.) { return 1.; }
  let age = select(1. + (uniforms.planting.y - rank + 1.)/${settling}.,uniforms.planting.x,rank == 1.);
  return smoothstep(.65*seed,.65*seed + .35,age);
}

fn cardBreadth(i: i32) -> f32 {
  return select(select(.647,.784,i == 3),1.63,i > 3);
}
fn cardBend(p: vec2f, i: i32, seed: f32, vertical: f32) -> vec2f {
  let wind = uniforms.prevailing;
#ifdef WOODLAND
  let wave = sin(dot(p - wind.xy,vec2f(.247,-.139)) + seed*.32);
#else
  let wave = sin(.031*p.x + .023*p.y - wind.z*1.64 + seed*.69);
#endif
  let gust = sin(2.11*wind.z + .09*p.y + 3.*seed);
  var bend = (.23 + .44*wave + .156*gust)*clamp(wind.w*.082,0.,1.9)*vertical*vertical*uniforms.direction*.039;
  if (i > 3) { bend *= 4.; }
  return bend;
}
fn cardLean(seed: f32) -> vec2f {
  return .094*vec2f(seed - .5,fract(seed*23.21) - .5);
}
`

export const natural = /* wgsl */ `
fn natural(tint: vec3f) -> vec3f {
  let color = pow(max(tint*1.36,vec3f(0.)),vec3f(2.2));
  let g = dot(color,vec3f(.25,.6,.15));
  let c = mix(g*vec3f(1.06,1.,.82),color,.76);
  let m = max(c.r,max(c.g,c.b));
  let low = min(c.r,min(c.g,c.b));
  let most = mix(.95,.56,smoothstep(.12,.55,1. - low/max(m,1e-3)));
  let knee = .5*most;
  if (m > knee) { return c*(most - (most - knee)*exp((knee - m)/(most - knee)))/m; }
  return c;
}
`

export const crownLighting = /* wgsl */ `
fn crownEdge(h: f32, reach: f32, cone: f32) -> f32 {
  let edge = reach*1.15*(1.02 - h)*smoothstep(.03,.15,h);
  let t = (h - .6)/.41;
  return max(.004,mix(reach*sqrt(max(0.,1. - t*t)),edge,cone));
}
fn crownLightAt(q: vec3f, reach: f32, cone: f32) -> vec2f {
  var thick = 0.f;
  for (var i = 0; i < 5; i++) {
    let p = q + uniforms.sun*(.02 + .05*f32(i));
    let edge = crownEdge(p.y,reach,cone);
    thick += .05*(1. - smoothstep(.55*edge,1.06*edge,length(p.xz)))*step(p.y,1.);
  }
  let inner = 1. - saturate(length(q.xz)/crownEdge(q.y,reach,cone));
  return vec2f(exp(-mix(min(8.,2./reach),15.,cone)*thick),mix(1.,.42,inner)*mix(.62,1.,smoothstep(0.,.6,q.y)));
}
`

export const cardLighting = /* wgsl */ `
uniform sun: vec3f;
var atlas: texture_2d<f32>;
var atlasSampler: sampler;

${natural}
${crownLighting}

fn cardMask(pixel: vec2f) -> f32 {
  return fract(52.982*fract(dot(floor(pixel),vec2f(.06711056,.00583715))));
}

fn roundedLeaves(pigment: vec3f, measured: bool) -> Plant {
  let form = fragmentInputs.form;
  let cardAt = fragmentInputs.cardAt;
  let eye = fragmentInputs.view;
  let plane = fragmentInputs.plane;
  let edge = crownEdge(cardAt.z,form.x,form.y);
  let off = length(cardAt.xy);
  let front = normalize(eye.xz + 1e-5);
  let point = cardAt.xy + front*sqrt(max(0.,edge*edge - off*off))*(.62 + .5*pigment.r);
  let q = vec3f(point.x,cardAt.z,point.y);
  let body = crownLightAt(q,form.x,form.y);
  let lean = vec2f(-front.y,front.x)*(pigment.b - .5)*1.3;
  let normal = normalize(vec3f(point/edge + lean,mix(1.7*(q.y - .5),.5,form.y) + .5*(pigment.r - .5)).xzy);
  let light = vec2f(fragmentInputs.lightAt) * vec2f(body.x,body.y*(.6 + .5*pigment.r));
  var tint = mix(vec4f(fragmentInputs.wood).rgb,fragmentInputs.hue.rgb,pigment.g);
#ifdef WOODLAND
  let silhouette = saturate(pigment.b + .35*(pigment.r - .51));
  let rim = pow(saturate(plane.w + .23*silhouette),2.);
  tint *= .912 + .141*silhouette + .062*rim;
#endif
  tint *= .62 + .74*pigment.r;
  let tone = select(natural(tint),tint*.56,measured);
  return Plant(normal,tone,mix(.85,.62,pigment.g),light,true,1.);
}
`

const shared = cardData + /* wgsl */ `
uniform layer: f32;
var relief: texture_2d<f32>;
var reliefSampler: sampler;
`

const vertexSource = /* wgsl */ `
${shared}
${planting}
${cardVertex}
attribute position: vec3f;
attribute origin: vec4f;
attribute detail: vec4f;
uniform worldViewProjection: mat4x4f;
uniform cameraPosition: vec3f;

fn bankTint(p: vec2f, seed: f32, stage: f32) -> vec3f {
  let warm = textureSampleLevel(relief,reliefSampler,p*.009,0.).g;
  let straw = saturate(stage*(.7 + .6*fract(seed*41.7)));
  var hue = mix(vec3f(.097,.169,.081),vec3f(.439,.376,.158),saturate(1.27*warm + .41*fract(23.217*seed) - .34));
  hue = mix(hue,mix(vec3f(.4,.32,.15),vec3f(.62,.5,.27),fract(23.217*seed)),straw);
#ifdef MEADOW
  hue = mix(hue,vec3f(.711,.529,.23),.73*smoothstep(.531,.741,warm));
#endif
  return hue;
}

fn place() {
  let origin = vertexInputs.origin;
  let detail = vertexInputs.detail;
  let seed = detail.z;
  let clump = uniforms.layer > 1.5;
  let tag = select(floor(detail.xy*.5),vec2f(0.),clump);
  let share = emergence(tag.x,seed);
  if (share <= 0.) { return; }

  let horizontal = (uniforms.world*vec4f(origin.xyz,1.)).xz;
  var base = vec3f(origin.x,rooted(origin.xz,horizontal,origin.y),origin.z);
  let toEye = uniforms.cameraPosition - (uniforms.world*vec4f(base,1.)).xyz;
  let d = length(toEye);
  if (d >= select(${branchReach}.,${clumpReach}.,clump)) { return; }
  let eye = toEye/max(.01,d);
  let bank = detail.w > 7.5;
  let i = select(i32(detail.w + .5),select(5,7,detail.w > 8.5),bank);
  let corner = vertexInputs.position;
  let angle = 6.28318*seed + corner.z*1.0472;
  let axis = vec2f(cos(angle),sin(angle));
  var variety = fract(seed*53.37);
  var width = cardBreadth(i)*(.665 + .691*fract(72.347*seed));
  var height = origin.w;
#ifdef WOODLAND
  if (bank) {
    width = 2.81 + 1.61*fract(seed*7.37);
    height *= smoothstep(12.,32.,d);
  } else if (clump) {
    height *= smoothstep(8.,29.,d)*(1.27 + .43*seed);
    width *= 1.292;
  }
#else
  if (clump) { height *= smoothstep(19.,47.,d); }
#endif
  height *= 1. - smoothstep(select(276.,${clumpFade}.,clump),select(${branchReach}.,${clumpReach}.,clump),d);
  if (height <= 0.) { return; }
#ifdef WOODLAND
  if (!clump && i < 4) {
    // Neighbouring planes carry different leaders of the same species.
    variety = fract(variety + corner.z*.319);
    width *= .817 + .349*fract(4.938*seed + corner.z*.441);
    height *= .91 + .107*fract(7.116*seed + corner.z*.716);
  }
  if (bank) {
    // Anchor both ends to the contact lattice, including on a slope.
    let foot = base.xz + axis*(corner.x*width*height);
    let world = uniforms.world*vec4f(foot.x,base.y,foot.y,1.);
    base.y = rooted(foot,world.xz,base.y);
    let shift = height*corner.y*(.86 + .544*seed)*vec2f(-axis.y,axis.x);
    base = vec3f(base.x + shift.x,base.y,base.z + shift.y);
  } else if (clump) {
    let a = 6.28318*seed;
    let facing = select(vec2f(cos(a),sin(a)),normalize(eye.xz),dot(eye.xz,eye.xz) > .000001);
    let pitch = facing*smoothstep(.5,.99,eye.y)*width*height*corner.y*.59;
    base = vec3f(base.x - pitch.x,base.y,base.z - pitch.y);
  }
#endif
  let bend = cardBend(base.xz,i,seed,corner.y);
  let across = axis*corner.x*width;
  let offset = base.xz + height*(across + bend + corner.y*cardLean(seed));
  var p = vec3f(offset.x,base.y + height*(corner.y - .027),offset.y);
  let stage = 2.5*fract(detail.w);
  var tint = leafTint(i,seed,stage,false);
  if (bank) { tint = bankTint(origin.xz,seed,stage); }
  let uv = (corner.xy + vec2f(.5,0.) + vec2f(f32(i),floor(4.*variety)))*vec2f(.125,.25);
  var light = skylight(detail.xy - tag*2.);
#ifdef WOODLAND
  if (clump || i > 3) {
    let shade = crownShade(p,.37);
    light *= vec2f(1. - .86*shade.z,1. - .42*shade.g);
  }
#endif
  p.y -= buried(p,.3);
  vertexOutputs.plane = vec4f(uv,d,corner.y);
  vertexOutputs.lightAt = Plant2(light);
  vertexOutputs.cardAt = vec3f(select(across,corner.xy,bank),select(corner.y,.28 + .72*corner.y,i == 7));
  vertexOutputs.site = uniforms.world*vec4f(p,1.);
  vertexOutputs.view = eye;
  vertexOutputs.hue = vec4f(tint,0.);
  vertexOutputs.wood = Plant4(vec4f(barkTint(i),0.));
  vertexOutputs.form = vec4f(.46*width,select(0.,1.,i < 3),share,select(0.,seed + .1,bank));
  vertexOutputs.position = uniforms.worldViewProjection*vec4f(p,1.);
}

@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  vertexOutputs.position = vec4f(2.,2.,2.,1.);
  place();
}
`

const fragmentSource = /* wgsl */ `
${shared}
${leafSurface}
${snowOnPlant}
${cardLighting}

@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let plane = fragmentInputs.plane;
  let form = fragmentInputs.form;
  let clump = uniforms.layer > 1.5;
  let bank = form.w > 0.;
  let stem = textureSample(atlas,atlasSampler,plane.xy);
  let point = fragmentInputs.cardAt.xy - vec2f(0.,.34);
  let uv = point*vec2f(.146,.063) + form.w*13.717;
  let dx = dpdx(uv)*.5;
  let dy = dpdy(uv)*.5;
  if (form.z < 1. && cardMask(fragmentInputs.position.xy) >= form.z) { discard; }
  var threshold = mix(1.28,mix(.492,.143,smoothstep(120.,1690.,plane.z)),smoothstep(24.,41.,plane.z));
  if (clump) {
#ifdef WOODLAND
    threshold = mix(.357,.142,smoothstep(26.,119.,plane.z));
#else
    threshold = mix(.492,.143,smoothstep(120.,1690.,plane.z));
#endif
  }
  if (bank) {
    let margin = dot(point*vec2f(4.21,2.43),point);
    let grain = textureSampleGrad(relief,reliefSampler,uv,dx,dy).rgb;
    let gap = dot(grain,vec3f(.42,.21,.37));
    let fray = smoothstep(.17,.963,margin + .73*(gap - .5));
    threshold = max(.105,mix(.494,.431,smoothstep(39.,163.,plane.z)) + .441*fray + 1.392*(gap - .47));
  }
  if (stem.a < threshold) { discard; }
  let pigment = stem.rgb/stem.a;
  var plant: Plant;
  if (!clump && !bank) {
    plant = roundedLeaves(pigment,false);
  } else {
    let eye = fragmentInputs.view;
    let normal = normalize(vec3f(eye.x*.35 + (pigment.b - .5)*.5,1.,eye.z*.35));
    var tint = mix(vec4f(fragmentInputs.wood).rgb,fragmentInputs.hue.rgb,pigment.g);
#ifdef WOODLAND
    if (clump) { tint = mix(tint,vec3f(.18,.225,.09),.42); }
#endif
    if (bank) { tint = mix(tint,vec3f(.273,.293,.147),.49); }
    let light = vec2f(fragmentInputs.lightAt)*mix(vec2f(.3,.4),vec2f(1.),plane.w);
    plant = Plant(normal,natural(tint*(.62 + .74*pigment.r)),mix(.85,.62,pigment.g),light,true,1.);
  }
  if (uniforms.laden.x + uniforms.laden.y > .002) {
    let p = fragmentInputs.site.xyz;
    let pixel = max(length(dpdx(p)),length(dpdy(p)));
    plant = snowPlant(plant,p,normalize(plant.normal + vec3f(0.,.45,0.)),pixel,.8,.9,0.);
  }
  leafSurface(plant.normal,plant.tone,plant.roughness,plant.light,plant.thin,plant.exposed);
}
`

export const crossed = { vertexSource, fragmentSource }
