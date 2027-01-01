import { overtopping } from '../land/crownLight.ts'
import { branchLimits, conePixels, handover, last, pixels } from './branchSurvey.ts'

export const neighbourLight = /* wgsl */ `
// Sun transmitted by neighbouring crowns at a point along a stem.
fn overtopped(xz: vec2f, above: f32, tall: f32) -> f32 {
  let sun = uniforms.sun;
  let end = xz - sun.xz / max(.145,sun.y)*above;
  let uv = (end - uniforms.extent.xy)/uniforms.extent.z + .5;
  let cut = textureSampleLevel(cover,coverSampler,uv,0.).b * ${overtopping}.;
  let start = above + .15*tall + 1.;
  return 1. - .88*smoothstep(start,start + 6.,cut);
}
`

// Pigments shared with the grown organs and the species table.
export const crownColor = /* wgsl */ `
uniform branchWeights: vec2f;
fn individual(d: f32) -> f32 {
  return (1. - smoothstep(${handover.near[0]}.,${handover.near[1]}.,d))*(1. - uniforms.branchWeights.y);
}
fn foliage(i: i32, seed: f32, stage: f32, turn: f32, tree: bool, age: f32) -> vec3f {
  let shape = PlantKinds.kindForm[i];
  let weights = vec3f(.25,.6,.15);
  var c = PlantKinds.kindLeaf[i];
  if (tree && shape.y < .5) { c *= vec3f(.84,.84,.76); }
  if (shape.z < .05) { c *= .9; }
  else { c = mix(vec3f(dot(c,weights)),c,.86) * select(.6,.8,tree); }
  c *= (.86 + .3*fract(seed*41.7)) * mix(vec3f(1.),vec3f(1.14,1.02,.86),fract(seed*15.33));
  if (!tree) { c = .84*mix(vec3f(dot(c,weights)),c,.82); }
  if (age > 2.5) { return vec3f(.2,.13,.065); }
  if (age > 0.) { c = mix(c,PlantKinds.kindOld[i]*.75,age*.33); }
  let variation = fract(seed*7.7);
  if (turn > 0.) {
    c = mix(c,PlantKinds.kindOld[i]*(.62 + .3*variation),smoothstep(0.,.4,turn));
    return mix(c,vec3f(.2,.125,.065),.7*smoothstep(.55,1.,turn));
  }
  let dry = saturate(1.7*stage - .35 - .4*fract(seed*29.3)) * PlantKinds.kindTraits[i].y;
  return mix(c,mix(vec3f(.2,.135,.075),vec3f(.36,.27,.16),variation),.88*dry);
}

${neighbourLight}
`

export const branchHandover = /* wgsl */ `
// Both representations use the same share at the root. Interpolating the
// cutoffs instead would race through the transition of any one tree.
fn branchShare(height: f32, open: bool, d: f32, cone: bool) -> f32 {
  let threshold = select(${pixels}.,${conePixels}.,cone);
  let normal = clamp(height/max(.000001,threshold*uniforms.detailGrain),${handover.far[1]}.,${last}.);
  let full = select(normal,${handover.open[1]}.,open);
  let ratio = select(${handover.far[0]}./${handover.far[1]}.,${handover.open[0]}./${handover.open[1]}.,open);
  let end = min(vec3f(full),vec3f(${branchLimits.join('.,')}.));
  let w = uniforms.branchWeights;
  let share = vec3f(1.) - smoothstep(end*ratio,end,vec3f(d));
  return dot(share,vec3f(1. - (w.x + w.y),w));
}

// Both representations share a six-frame transition after the worker upload.
// Never fade to an unready mesh during a fast descent.
fn branchArrival(first: f32, d: f32) -> f32 {
  return 1. - (1. - smoothstep(0.,6.,uniforms.plantFrame - first))*smoothstep(${handover.far[0]}.,${handover.far[1]}.,d);
}
`

// The mean pigment of a leaf in its crown. A detailed spray already
// has its own relief, so it uses a zero shelf.
export const crownTone = /* wgsl */ `
fn crownToneAt(rim: f32, shelf: f32, h: f32) -> f32 {
  return (.62 + .36*rim)*(.98 + .34*shelf)*(.72 + .42*h)*.9;
}
`

export const exchange = /* wgsl */ `
// In the branch exchange, stagger different roots without moving the
// temporal grain relative to either branch mesh.
fn branchGrain(grain: f32, share: f32, seed: f32, d: f32) -> f32 {
  if (share <= 0. || share >= 1. || d <= ${handover.near[1]}.) { return grain; }
  let cell = vec2u(fragmentInputs.position.xy) >> vec2u(2u);
  var phase = (cell.x*0x9E3779B1u) ^ (cell.y*0x85EBCA77u) ^ (u32(seed + .5)*0xC2B2AE3Du);
  phase ^= phase >> 16u;
  var shift = f32(phase & 255u)/256.;
  if (d < ${handover.far[0]}.) {
    shift = (shift - step(.5,shift))*smoothstep(${handover.near[1]}.,${handover.far[0]}.,d);
  }
  return fract(grain + shift);
}
`
