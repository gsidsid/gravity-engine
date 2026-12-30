import { bankFootprint } from '../citykit/snowline.ts'
import { curveWGSL } from '../land/curve.ts'
import { rollingBed, snowGrainRead } from './bed.wgsl.ts'
import { weatherNoise } from './noise.wgsl.ts'
import { encodeNormal } from './normal.wgsl.ts'
import { portCoverage } from './shelter.wgsl.ts'
import { rings, sinks } from './rings.ts'

const banks = /* wgsl */ `
${rollingBed}
${bankFootprint}
varying site: vec3f;
varying away: vec3f;
flat varying cellOf: f32;
uniform places: array<vec4f,${rings}>;
uniform eyeAt: vec3f;
uniform firstBank: i32;
uniform world: mat4x4f;

// Neighbours and shadows can leave either window even if the centre is
// valid. Read the ground layer (alpha) beneath overhangs, never their roof.
fn driftAt(p: vec2f, near: f32) -> vec2f {
  let eye = uniforms.eyeAt;
  let relief = bedWeights(eye,vec3f(p.x,0.,p.y)).y*bankSupport(p);
  if (relief <= 0.) { return vec2f(0.); }
  var k = near;
  if (k > 0. && !holdsSnow(uniforms.nearTiles,p,nearPiece,nearTexel*.5)) { k = 0.; }
  var drift = vec2f(0.);
  if (k < 1. && holdsSnow(uniforms.wideTiles,p,widePiece,wideTexel*.5)) {
    drift = textureSampleLevel(wideBed,wideBedSampler,p/wideSpan,0.).ag;
  }
  if (k > 0.) {
    drift = mix(drift,textureSampleLevel(nearBed,nearBedSampler,p/nearSpan,0.).ag,k);
  }
  let distance = length(vec3f(p-eye.xz,eye.y-drift.x));
  return drift*relief*stays(drift.x,distance);
}
`

export const vertexSource = /* wgsl */ `
${banks}
${curveWGSL}
attribute position: vec3f;
uniform viewProjection: mat4x4f;
uniform lensAt: vec3f;
uniform bankMerge: f32;
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  let grid = uniforms.places[i32(input.position.z)+uniforms.firstBank];
  var p = grid.xy+input.position.xy*grid.z;
  let d = abs(p-uniforms.eyeAt.xz)/grid.w;
  var turn = smoothstep(.72,.92,max(d.x,d.y));
  if (input.position.z < .5) { turn = max(turn,uniforms.bankMerge); }
  p -= fract(input.position.xy*.5)*2.*grid.z*turn;
  let k = bedWeights(uniforms.eyeAt,vec3f(p.x,0.,p.y)).x;
  let site = vec3f(p.x,driftAt(p,k).x-${sinks.toFixed(3)},p.y);
  var at = uniforms.world*vec4f(site,1.);
  at.y -= fall(at.xz);
  vertexOutputs.cellOf = grid.z;
  vertexOutputs.site = site;
  vertexOutputs.away = at.xyz-uniforms.lensAt;
  vertexOutputs.position = uniforms.viewProjection*at;
}
`

export const fragmentSource = /* wgsl */ `
${banks}
${weatherNoise}
${snowGrainRead}
${portCoverage}
${encodeNormal}
uniform toSun: vec3f;
uniform pixel: f32;
uniform portShare: f32;
uniform glimpse: vec4f;

fn neighbours(q: vec2f, stepM: f32, k: f32) -> vec4f {
  let d = vec2f(stepM,0.);
  return vec4f(driftAt(q+d.xy,k).x,driftAt(q-d.xy,k).x,driftAt(q+d.yx,k).x,driftAt(q-d.yx,k).x);
}
fn lumps(q: vec2f, px: f32, crust: f32) -> vec2f {
  if (px >= .3) { return vec2f(0.); }
  let f = max(.02,px*1.2);
  let xy = vec2f(f,0.);
  let high = vec2f(clodAt(q+xy,px),clodAt(q+xy.yx,px));
  let low = vec2f(clodAt(q-xy,px),clodAt(q-xy.yx,px));
  let slope = (high-low)/(2.*f)*(1.-smoothstep(.03,.3,px))*(.10+.22*crust);
  return slope/max(1.,length(slope)/1.2);
}
// Crests occlude one another even though the underlying static scene
// contains no mobile snow. The first fully dark sample ends the walk.
fn sunAt(q: vec2f, s: f32, k: f32) -> f32 {
  let sun = uniforms.toSun;
  if (sun.y <= .01) { return 1.; }
  let across = max(length(sun.xz),1e-4);
  let way = sun.xz/across;
  let climb = sun.y/across;
  var dark = 0.;
  for (var i=1; i<=10; i++) {
    let t = f32(i*i)*.12+.1;
    let high = driftAt(q+way*t,k).x;
    dark = max(dark,(high-s-climb*t-.01)/(.03+.045*t));
    if (dark >= 1.) { return 0.; }
  }
  return 1.-dark;
}
fn reflected(tone: vec3f, sun: f32, sky: f32) -> vec4f {
  let glimpse = uniforms.glimpse;
  if (glimpse.a <= 0.) { return vec4f(0.); }
  let light = tone*(glimpse.rgb*sun+glimpse.a*sky);
  let m = max(light.r,max(light.g,light.b))+1e-5;
  let response = light*((2.51*m+.03)/(m*(2.43*m+.59)+.14));
  return vec4f(pow(max(vec3f(0.),response),vec3f(1./2.2)),1.);
}
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  if (!portAt(input.position.xy,uniforms.portShare)) { discard; }
  let q = input.site.xz;
  if (bankSupport(q)<=0.) { discard; }
  for (var i=uniforms.firstBank; i<${rings - 1}; i++) {
    let g = uniforms.places[i];
    let d = abs(q-g.xy);
    if (max(d.x,d.y)<g.w-.001 && g.z<input.cellOf-.001) { discard; }
  }
  let px = length(input.away)*uniforms.pixel;
  let weights = bedWeights(uniforms.eyeAt,vec3f(q.x,0.,q.y));
  let k = weights.x;
  let drift = driftAt(q,k);
  let s = drift.x;
  let crust = drift.y;
  if (s < ${(sinks - .03).toFixed(3)} && input.site.y < .08) { discard; }
  let e = max(.9*mix(wideTexel,nearTexel,k),px);
  let around = neighbours(q,e,k);
  let dip = (around.xz-around.yw)/(2.*e);
  var slope = lumps(q,px,crust);
  if (px < .09) {
    slope += grainAt(q,px).rg*(1.-smoothstep(.012,.09,px))*uniforms.deposit[2].z;
  }
  var n = normalize(vec3f(-dip-slope*weights.y,1.).xzy);
  let ring1 = dot(around,vec4f(.25))-s;
  let ring2 = dot(neighbours(q,1.4,k),vec4f(.25))-s;
  let ao = (1.-.4*saturate(ring1/(e*1.2)))*(1.-.45*saturate(ring2/.5));
  let lit = sunAt(q,s,k);
  let fresh = uniforms.deposit[0];
  let worn = uniforms.deposit[1];
  var tone = mix(fresh.rgb,worn.rgb,crust*.55);
  let old = smoothstep(.38,.62,smoothed(q*vec2f(.047,.083)+17.)*.6+smoothed(q*.29+4.)*.4);
  let broad = smoothed(q*.37);
  let fine = smoothed(q*2.3);
  tone *= mix(.9+.13*broad+.07*fine,.86+.12*broad+.06*fine-.09*old,weights.y);
  let soil = smoothstep(.12,.6,crust)*smoothstep(.42,.72,smoothed(q*1.3+3.)*.55+smoothed(q*5.1)*.45);
  tone = mix(tone,vec3f(.23,.21,.19),.55*soil);
  var rough = fresh.a*(1.-.2*crust);
  if (worn.a > 0. && px < .006) {
    let facet = textureSampleLevel(snowGrain,snowGrainSampler,q/.31,0.);
    let glint = step(1.-worn.a,facet.a)*(1.-smoothstep(.002,.006,px));
    rough = mix(rough,.16,glint);
    n = normalize(n+glint*.5*(facet.xyz*2.-1.));
  }
  let normal = normalize((uniforms.world*vec4f(n,0.)).xyz);
  fragmentOutputs.fragData0 = reflected(tone,max(0.,dot(n,uniforms.toSun))*lit,(.6+.4*normal.y)*ao);
  fragmentOutputs.fragData1 = encodeNormal(normal);
  fragmentOutputs.fragData2 = vec4f(sqrt(saturate(tone)),rough);
  fragmentOutputs.fragData3 = vec4f(0.,lit,ao,4./255.);
}
`
