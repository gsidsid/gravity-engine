import { crownLighting, plantTints } from '../land/foliage.wgsl.ts'
import { plantGround } from '../land/planting.wgsl.ts'
import { crownReach } from '../light/trees.ts'
import { forms } from '../view/forms.ts'
import { crownColor } from './crownCommon.wgsl.ts'
import { plantFrames, species } from './kinds.ts'
import { grown, natives } from './natives.ts'
import { boughMotion, snowHeap } from './plant.wgsl.ts'

// Stock instances, individual stems and their leaves use the same pose,
// moisture and daylight at every zoom. Only the input geometry differs.
export const plantData = /* wgsl */ `
uniform world: mat4x4f;
uniform climateAir: vec3f;
varying site: vec4f;
varying snow: vec4f;
varying axis: vec3f;
varying eye: vec3f;
varying tint: vec3f;
varying light: vec4f;
varying card: vec4f;
varying organ: vec3f;
flat varying kind: vec4f;
flat varying cut: vec4f;
`

export const growth = /* wgsl */ `
${plantGround}
${snowHeap}
${boughMotion}
${species.wgsl}
${crownLighting}
${plantTints}
uniform worldViewProjection: mat4x4f;
uniform cameraPosition: vec3f;
uniform detailGrain: f32;
uniform plantFrame: f32;
${crownColor}

struct Root {
  site: vec3f,
  height: f32,
  foot: vec3f,
  distance: f32,
  detail: vec4f,
  form: vec4f,
  habit: vec4f,
  species: i32,
  tree: bool,
}

fn arrival(first: f32) -> f32 {
  return smoothstep(0.,${plantFrames}.,uniforms.plantFrame - first);
}

fn heightAt(p: vec3f) -> f32 {
  return rooted(p.xz,(uniforms.world*vec4f(p,1.)).xz,p.y);
}

fn rootAt(origin: vec4f, detail: vec4f, form: vec4f) -> Root {
  let p = vec3f(origin.x,heightAt(origin.xyz),origin.z);
  let foot = (uniforms.world*vec4f(p,1.)).xyz;
  let d = length(uniforms.cameraPosition - foot);
  let i = clamp(i32(detail.w + .5),0,${natives.length-1});
  let habit = PlantKinds.kindForm[i];
  let tree = select(i < 4 && origin.w >= 4.5,habit.w > .5,i >= ${grown});
  return Root(p,origin.w,foot,d,detail,form,habit,i,tree);
}

fn pigment(i: i32, code: f32, seed: f32, stage: f32, turn: f32, age: f32) -> vec3f {
  if (i < ${grown}) { return leafTint(i,seed,stage,true); }
  if (code == 5.) { return PlantKinds.kindSpine[i]; }
  if (code == 6.) {
    let dry = saturate(1.7*stage - .35 - .4*fract(seed*29.3))*PlantKinds.kindTraits[i].y;
    return mix(PlantKinds.kindPetal[i],vec3f(.3,.2,.11),.75*dry);
  }
  if (code == 7.) { return PlantKinds.kindSeed[i]; }
  return foliage(i,seed,stage,turn,PlantKinds.kindForm[i].w > .5,age);
}

// Rotation about the foot of a falling tree, in its measured direction.
fn tipped(p: vec3f, form: vec4f) -> vec3f {
  let c = cos(form.w);
  let s = sin(form.w);
  let along = dot(p.xz,form.yz);
  return vec3f(p.xz + form.yz*(along*c + p.y*s - along),p.y*c - along*s).xzy;
}

struct Shoot {
  position: vec3f,
  normal: vec3f,
  profile: vec4f,
  organ: vec3f,
  light: vec4f,
}

struct Growth {
  pose: vec3f,
  pigment: vec3f,
}

fn grow(root: Root, shoot: Shoot, hand: vec2f, table: bool) -> Growth {
  let i = root.species;
  let detail = root.detail;
  let seed = detail.z;
  let genes = i >= ${grown};
  let habit = root.habit;
  let tall = root.height;
  let h = shoot.position.y;
  var p = root.site;
  var q = shoot.position;
  var axis = shoot.normal;
  // A heap of snow stays on the same branch through a gust. Felled stems
  // no longer sway. Their bark and their shade turn with their axes.
  if (root.form.w <= 0.) { q = sway(q,root.foot,tall,seed,habit.z); }
  let rest = (shoot.position - q)*tall;
  let over = q.y*tall;
  q.y -= .022*smoothstep(18.,38.,root.distance);
  if (root.form.w > 0.) { q = tipped(q,root.form); axis = tipped(axis,root.form); }
  let end = select(max(1.6,2.*tall),1.3,root.tree);
  if (over < end) {
    let tip = p.xz + q.xz*tall;
    let rise = heightAt(vec3f(tip.x,p.y,tip.y)) - p.y;
    let limit = 1.2*length(q.xz)*tall + .05;
    p.y += clamp(rise,-limit,limit)*(1. - smoothstep(0.,end,max(0.,over)));
  }
  p += q*tall;
  let snow = (uniforms.world*vec4f(p + rest,1.)).xyz;
  let profile = shoot.profile;
  let raw = profile.x;
  let leafy = raw > .5;
  let age = select(floor(raw/32.),0.,raw == 255.);
  let code = select(raw - age*32.,0.,raw == 255.);
  let stage = 2.5*fract(detail.w);
  let turn = PlantKinds.kindTraits[i].x*saturate(1.3*stage - .3*fract(seed*29.3));
  let leaf = pigment(i,code,seed,stage,turn,age);
  let wood = select(barkTint(i),PlantKinds.kindBark[i]*1.15,genes);
  let gain = select(1.05,1.604,!genes || root.tree);
  var tint = select(wood,leaf,leafy)*profile.y*gain;
  var body: vec2f;
  if (shoot.light.x >= 0.) {
    let light = shoot.light;
    body = vec2f(saturate(light.x + dot(light.yzw,uniforms.sun)),.5 + .5*saturate(light.x + .5*light.z));
    tint *= mix(vec3f(.72,.84,.84),vec3f(1.16,1.08,.88),smoothstep(.06,.55,light.x));
  } else {
    if (!table) { tint *= .72 + .42*h; }
    if (genes && habit.y < -.5) { body = vec2f(1.,mix(1.,profile.y*1.604,.6)); }
    else {
      let reach = array<f32,4>(${crownReach.join(',')});
      let r = select(reach[min(3,i)],habit.x,genes)*root.form.x;
      let cone = select(select(0.,1.,i < 3),max(0.,habit.y),genes);
      body = crownLightAt(q,r,cone);
    }
    if (!leafy) { body = mix(max(body,vec2f(.28,.5)),vec2f(1.),.7*.97*smoothstep(.35,.95,turn)); }
  }
  let above = max(0.,h*tall);
  let mask = crownShade(p,0.);
  var light = skylight(detail.xy);
  if (genes && !root.tree) {
    light *= vec2f(1. - .86*saturate(mask.r + .37*mask.g),1. - .42*mask.g);
  } else {
    let shade = saturate(mask.r + .27*mask.g)*(1. - smoothstep(.08,.72,h));
    let direct = 1. - .57*shade;
    light *= vec2f(direct,1. - .18*shade);
    light.x *= min(1.,mix(1.,overtopped(p.xz,above,tall),smoothstep(0.,3.,above))/direct);
    light.x = mix(light.x,light.x/max(.43,direct),.6);
  }
  var heap = 0.f;
  if (leafy && uniforms.laden.x > .002) { heap = heapAt(snow + uniforms.ladenPlace.xyz); }
  let broad = i >= 3 && !(genes && PlantKinds.kindNeedle[i].z > 0.);
  vertexOutputs.site = vec4f(p,above);
  vertexOutputs.snow = vec4f(snow,heap);
  vertexOutputs.axis = axis;
  vertexOutputs.eye = uniforms.cameraPosition - (uniforms.world*vec4f(p,1.)).xyz;
  vertexOutputs.tint = tint;
  vertexOutputs.light = vec4f(light,body);
  vertexOutputs.card = vec4f(profile.zw,hand);
  vertexOutputs.organ = shoot.organ;
  vertexOutputs.kind = vec4f(detail.w,raw - age*32.,select(0.,1.,broad),0.);
  vertexOutputs.cut = select(PlantKinds.kindCut[i],PlantKinds.kindBlade[i],code == 0.);
  vertexOutputs.position = uniforms.worldViewProjection*vec4f(p,1.);
  return Growth(q,leaf);
}
`

export const rootedGrove = /* wgsl */ `
var roots: texture_2d<f32>;
uniform sprigCover: f32;

fn standing(slot: i32) -> Root {
  return rootAt(textureLoad(roots,vec2i(slot,0),0),
    textureLoad(roots,vec2i(slot,1),0),textureLoad(roots,vec2i(slot,2),0));
}

fn visible(root: Root) -> f32 {
  if (root.form.w > 0.) { return 1.; }
  let d = root.distance;
  if (root.tree) {
    let ready = select(1.,1. - uniforms.sprigCover,root.habit.y > -.5);
    return (1. - smoothstep(38.,47.,d))*ready;
  }
  let span = root.height*max(1.,2.*root.habit.x);
  var scale = 45.f;
  if (uniforms.detailGrain > 0.) { scale = max(scale,1./(${forms.shrub.forms[0].until}.*uniforms.detailGrain)); }
  let end = clamp(scale*span,16.,47.);
  var shown = 1. - smoothstep(.75*end,end,d);
  if (root.form.w < 0.) { shown *= arrival(-1. - root.form.w); }
  return shown;
}
`
