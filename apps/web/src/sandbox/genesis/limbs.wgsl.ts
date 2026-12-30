import { crownLighting, natural, plantTints } from '../land/foliage.wgsl.ts'
import { leafSurface, plantGround } from '../land/planting.wgsl.ts'
import { crownReach } from '../light/trees.ts'
import { handover } from './branchSurvey.ts'
import { crownColor, crownTone, exchange } from './crownCommon.wgsl.ts'
import { grownBit } from './farview.ts'
import { species } from './kinds.ts'
import { geometry } from './limbMesh.wgsl.ts'
import { grown, natives } from './natives.ts'
import { boughMotion, snowHeap, snowOnPlant } from './plant.wgsl.ts'
import { sprigs } from './sprigs.wgsl.ts'

const shared = /* wgsl */ `
uniform world: mat4x4f;
uniform climateAir: vec3f;
varying site: vec4f;
varying snow: vec4f;
varying axis: vec3f;
varying eye: vec3f;
varying tint: vec3f;
varying light: vec4f;
varying card: vec4f;
flat varying organ: vec4f;
flat varying kind: vec4f;
flat varying hand: vec4f;
flat varying sheet: vec4f;
flat varying cut: vec4f;
flat varying edge: vec2f;
`

const vertexSource = /* wgsl */ `
${shared}
${plantGround}
${snowHeap}
${boughMotion}
${species.wgsl}
${plantTints}
${crownLighting}
attribute corner: vec4f;
attribute plot: f32;
uniform worldViewProjection: mat4x4f;
uniform cameraPosition: vec3f;
uniform detailGrain: f32;
uniform plantFrame: f32;
uniform sprigCover: f32;
var roots: texture_2d<f32>;
${crownColor}
${crownTone}
${geometry}

fn heightAt(p: vec3f) -> f32 {
  return rooted(p.xz,(uniforms.world*vec4f(p,1.)).xz,p.y);
}

fn build() {
  let plot = i32(vertexInputs.plot + .5);
  let slot = plot & ${grownBit - 1};
  let origin = textureLoad(roots,vec2i(slot,0),0);
  if (origin.w <= 0.) { return; }
  let detail = textureLoad(roots,vec2i(slot,1),0);
  let form = textureLoad(roots,vec2i(slot,2),0);
  let i = clamp(i32(detail.w + .5),0,${natives.length-1});
  let habit = PlantKinds.kindForm[i];
  let open = habit.y < -.5;
  if (!open && uniforms.sprigCover >= 1.) { return; }
  let tall = origin.w;
  let seed = detail.z;
  var p = vec3f(origin.x,heightAt(origin.xyz),origin.z);
  let foot = (uniforms.world*vec4f(p,1.)).xyz;
  let eye = uniforms.cameraPosition - foot;
  let d = length(eye);
  let end = branchEnd(tall);
  var turns = vec2f(select(0.,1. - smoothstep(${handover.near[0]}.,${handover.near[1]}.,d),plot >= ${grownBit}),
    1. - smoothstep(end*(${handover.far[0]}./${handover.far[1]}.),end,d));
  if (open) { turns.y = 1. - smoothstep(${handover.open[0]}.,${handover.open[1]}.,d); }
  else { turns *= 1. - uniforms.sprigCover; turns.y *= branchArrival(form.z,d); }
  if (turns.x >= 1. || turns.y <= 0.) { return; }

  let genes = i >= ${grown};
  let broad = i >= 3 && !(genes && PlantKinds.kindNeedle[i].z > 0.);
  let stage = 2.5*fract(detail.w);
  let turn = PlantKinds.kindTraits[i].x*saturate(1.3*stage - .3*fract(seed*29.3));
  let bare = .97*smoothstep(.35,.95,turn);
  let far = PlantKinds.kindFar[i];
  let width = habit.x*form.x;
  let blade = limb(slot,eye/max(.001,d),max(.001,d),tall,form.y,width,broad,bare,habit,far);
  if (blade.profile.y == 0.) { return; }

  // Each blade carries the coordinates of its own snow, even mid-gust.
  let h = blade.position.y;
  let root = max(0.,h*tall);
  var q = sway(blade.position,foot,tall,seed,habit.z);
  let rest = (blade.position - q)*tall;
  let over = q.y*tall;
  q.y -= .022*smoothstep(18.,38.,d);
  if (over < 1.3) {
    let at = p.xz + q.xz*tall;
    let rise = heightAt(vec3f(at.x,p.y,at.y)) - p.y;
    let limit = 1.2*length(q.xz)*tall + .05;
    p.y += clamp(rise,-limit,limit)*(1. - smoothstep(0.,1.3,max(0.,over)));
  }
  p += q*tall;
  let snow = (uniforms.world*vec4f(p + rest,1.)).xyz;
  let code = blade.profile.x;
  let leafy = code > .5;
  var heap = 0.f;
  if (leafy && uniforms.laden.x > .002) { heap = heapAt(snow + uniforms.ladenPlace.xyz); }

  let age = select(floor(code/32.),0.,code == 255.);
  var leaf: vec3f;
  if (leafy) {
    if (genes) { leaf = foliage(i,seed,stage,turn,true,age); }
    else { leaf = leafTint(i,seed,stage,true); }
  } else { leaf = select(barkTint(i),PlantKinds.kindBark[i]*1.15,genes); }
  var tint = leaf*blade.profile.y*1.604*(.72 + .42*h);
  var body: vec2f;
  if (code == 255.) {
    let light = blade.light;
    body = vec2f(saturate(light.x + dot(light.yzw,uniforms.sun)),.5 + .5*saturate(light.x + .5*light.z));
    tint *= mix(vec3f(.72,.84,.84),vec3f(1.16,1.08,.88),smoothstep(.06,.55,light.x));
    // Retain the close leaf's warm bias until the near exchange ends.
    // At the far boundary its projected crown has the same pigment.
    if (genes && broad && d > ${handover.near[1]}.) {
      let rim = saturate(length(blade.position.xz)/max(.02,width));
      let tone = crownToneAt(rim,0.,saturate(h));
      tint = mix(tint,leaf*(1.12/1.2)*tone,smoothstep(${handover.near[1]}.,${handover.far[0]}.,d));
    }
  } else {
    if (open) { body = vec2f(1.,mix(1.,blade.profile.y*1.604,.6)); }
    else {
      let reach = array<f32,4>(${crownReach.join(',')});
      let r = select(reach[min(3,i)],habit.x,genes)*form.x;
      let cone = select(select(0.,1.,i < 3),max(0.,habit.y),genes);
      body = crownLightAt(q,r,cone);
    }
    if (!leafy) { body = mix(max(body,vec2f(.28,.5)),vec2f(1.),.7*bare); }
  }
  var light = skylight(detail.xy);
  let mask = crownShade(p,0.);
  let shade = saturate(mask.r + .27*mask.g)*(1. - smoothstep(.08,.72,h));
  let direct = 1. - .57*shade;
  light *= vec2f(direct,1. - .18*shade);
  light.x *= min(1.,mix(1.,overtopped(p.xz,root,tall),smoothstep(0.,3.,root))/direct);
  light.x = mix(light.x,light.x/max(.43,direct),.6);
  let rind = PlantKinds.kindRind[i];
  vertexOutputs.site = vec4f(p,root);
  vertexOutputs.snow = vec4f(snow,heap);
  vertexOutputs.axis = blade.normal;
  vertexOutputs.eye = uniforms.cameraPosition - (uniforms.world*vec4f(p,1.)).xyz;
  vertexOutputs.tint = tint;
  vertexOutputs.light = vec4f(light,body);
  vertexOutputs.card = vec4f(blade.profile.zw,blade.uv);
  vertexOutputs.organ = vec4f(blade.organ,far.z);
  vertexOutputs.kind = vec4f(detail.w,code - age*32.,select(0.,1.,broad),.4*rind.x*rind.y);
  vertexOutputs.hand = vec4f(turns,floor(seed*65535. + .5),d);
  vertexOutputs.sheet = blade.sheet;
  vertexOutputs.cut = PlantKinds.kindCut[i];
  vertexOutputs.edge = vec2f(PlantKinds.kindEdge[i].z,PlantKinds.kindField[i].x);
  vertexOutputs.position = uniforms.worldViewProjection*vec4f(p,1.);
}

@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  vertexOutputs.position = vec4f(2.,2.,2.,1.);
  build();
}
`

const fragmentSource = /* wgsl */ `
${shared}
${leafSurface}
${snowOnPlant}
${natural}
${exchange}
${sprigs}
uniform tick: f32;

fn grainAt(pixel: vec2f) -> f32 {
  return fract(52.9829189*fract(dot(pixel + 5.588238*uniforms.tick,vec2f(.06711056,.00583715))));
}

fn fiberHash(p: vec3f) -> f32 {
  var q = fract(p*vec3f(.1078,.1133,.1041));
  q += dot(q,q.yxz + 17.43);
  return fract((q.x + q.z)*q.y);
}
fn tissue(p: vec3f) -> f32 {
  var i = floor(p);
  let t = fract(p);
  let f = t*t*(3. - 2.*t);
  let low = mix(mix(fiberHash(i),fiberHash(i + vec3f(1,0,0)),f.x),
    mix(fiberHash(i + vec3f(0,1,0)),fiberHash(i + vec3f(1,1,0)),f.x),f.y);
  i.z += 1.;
  let high = mix(mix(fiberHash(i),fiberHash(i + vec3f(1,0,0)),f.x),
    mix(fiberHash(i + vec3f(0,1,0)),fiberHash(i + vec3f(1,1,0)),f.x),f.y);
  return mix(low,high,f.z);
}

fn bark(site: vec4f, n: vec3f, kind: vec4f) -> Leaf {
  let grain = site.xyz*vec3f(9.8,2.87,11.3);
  let curl = tissue(grain);
  let ridge = tissue(grain*vec3f(3.76,1.37,3.19) + curl*.69);
  let speck = tissue(grain*vec3f(9.21,16.93,8.11) + ridge*.79);
  let plate = smoothstep(.231,.628,.36*curl + .42*ridge + .24*speck);
  var tone = .591 + .48*plate + .23*speck + .186*curl;
  if (abs(kind.x - 3.) < .48) {
    let pore = tissue(site.xyz*vec3f(10.17,62.53,7.17) + .69*curl);
    tone *= 1. - .63*smoothstep(.648,.873,pore + .081*(speck - .5));
  }
  let normal = normalize(n + vec3f(ridge - .5,speck - .5,curl - .5)*.25);
  let moss = (1. - smoothstep(.06,.68,site.w + .327*(curl - .41)))*plate;
  return Leaf(normal,mix(vec3f(1.),vec3f(.47,.67,.384),moss),vec2f(0.),tone*(1. - kind.w),1.,0.,0.);
}

@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let screen = fragmentInputs.position.xy;
  let site = fragmentInputs.site;
  let snow = fragmentInputs.snow;
  let kind = fragmentInputs.kind;
  let hand = fragmentInputs.hand;
  let card = fragmentInputs.card;
  let uv = card.xy;
  let code = kind.y;
  let organ = fragmentInputs.organ;
  let width = organ.z*8.;
  let at = vec2f(abs(uv.x*2. - 1.)*width*.5,uv.y);
  let dx = dpdx(card);
  let dy = dpdy(card);
  let px = dpdx(site.xyz);
  let py = dpdy(site.xyz);
  let ribs = fwidth(uv.x*max(1.,organ.y*1023.98));
  let foot = max(length(dpdx(at)),length(dpdy(at)));
  let pixel = max(length(dpdx(snow.xyz)),length(dpdy(snow.xyz)));

  let grain = grainAt(screen);
  if (grain < hand.x || branchGrain(grain,hand.y,hand.z,hand.w) >= hand.y) { discard; }
  let n = normalize(fragmentInputs.axis);
  let key = u32(organ.x*65535. + .5);
  let leafy = code > .5;
  var blade: Leaf;
  if (!leafy) { blade = bark(site,n,kind); }
  else if (code == 255.) { blade = bunch(n,key,dx.zw,dy.zw); }
  else if (code == 8.) {
    let scale = vec2f(width,1.);
    blade = twig(uv,key,max(length(dx.xy*scale),length(dy.xy*scale)));
  } else if (code == 4.) { blade = greenStem(uv,n,ribs); }
  else if (code == 2.) { blade = fan(uv,key,select(n,-n,dot(n,fragmentInputs.eye) < 0.),2.*max(length(dx.xy),length(dy.xy))); }
  else { blade = frond(uv,key,n,foot,px,py,dx.xy,dy.xy); }
  if (leafy && blade.cover <= .04 + .92*fract(grainAt(screen + vec2f(37.,17.)) + organ.x*397.)) { discard; }

  var skin = fragmentInputs.tint;
  if (leafy) { skin *= .389 + 1.036*blade.tone; }
  else { skin *= blade.tone*blade.hue; }
  var tone = skin*mix(1.,1.2,blade.share);
  if (kind.x < ${grown-.5}) { tone = natural(skin*mix(.9,1.22,blade.share)); }
  if (leafy) { tone *= blade.hue; }
  let light = fragmentInputs.light;
  let gap = blade.fleck;
  let sun = light.x*mix(light.z,smoothstep(gap.x - .2,gap.x + .2,1.2*light.z - .08),gap.y);
  let sky = light.y*light.w*(.6 + .4*smoothstep(.02,.76,site.w));
  let rough = mix(.9,.55 - blade.gloss,blade.share);
  var plant = Plant(normalize(blade.normal),tone,rough,vec2f(sun,sky),leafy && code != 4.,1.);
  if (uniforms.laden.x + uniforms.laden.y > .002) {
    let needles = kind.z < .5;
    let y = select(.08,.22,needles) + .25*plant.normal.y + .62*snow.w;
    let up = select(blade.normal,vec3f(plant.normal.x*.3,clamp(y,-1.,1.),plant.normal.z*.3),leafy);
    let hold = select(.3,select(.6,.8,needles),leafy);
    plant = snowPlant(plant,snow.xyz,up,pixel,select(0.,.4 + .6*uv.y,leafy),hold,.85*(1. - smoothstep(.06,.42,light.w)));
  }
  leafSurface(plant.normal,plant.tone,plant.roughness,plant.light,plant.thin,plant.exposed);
}
`

export const limbs = { vertexSource, fragmentSource }
