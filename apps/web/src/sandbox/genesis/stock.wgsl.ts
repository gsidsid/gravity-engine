import { crownLighting } from '../land/foliage.wgsl.ts'
import { leafSurface, plantGround } from '../land/planting.wgsl.ts'
import { fading } from '../view/detail.ts'
import { forms } from '../view/forms.ts'
import { herbDetail } from './bracts.wgsl.ts'
import { crownColor } from './crownCommon.wgsl.ts'
import { plantFrames, species, stockLimits } from './kinds.ts'
import { natives } from './natives.ts'
import { boughMotion, snowHeap, snowOnPlant } from './plant.wgsl.ts'
import { leafDetail } from './sprigs.wgsl.ts'
import { twigDetail } from './twig.wgsl.ts'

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
varying bulge: vec3f;
varying organ: vec3f;
flat varying kind: vec4f;
flat varying cut: vec4f;
flat varying middle: vec3f;
`

// Four disjoint intervals of one noise pattern. Unavailable plants give
// their full interval to the lower layer until each stock slot is ready.
const intervals = /* wgsl */ `
fn arrival(first: f32) -> f32 {
  return smoothstep(0.,${plantFrames}.,uniforms.plantFrame - first);
}
fn interval(plot: vec4f, layer: f32, d: f32) -> vec2f {
  let span = abs(plot.w);
  let pixels = span/max(.000001,d*uniforms.detailGrain);
  let increase = span/max(.000001,uniforms.detailGrain*${stockLimits.leavesUntil}.);
  let leaves = clamp(increase,${stockLimits.fineLimit}.,${stockLimits.distant}.);
  let full = clamp(increase,${stockLimits.close}.,${stockLimits.fineLimit}.);
  let outer = select(${stockLimits.bedLimit}.,${stockLimits.reedLimit}.,plot.w < 0.);
  let remains = smoothstep(${forms.herb.forms[1].until}.,${fading.from}.,pixels);
  let ready = 1. - smoothstep(.86*uniforms.meadowLimit,uniforms.meadowLimit,d);
  let shown = 1. - smoothstep(.75*leaves,leaves,d);
  let cover = max(shown,(1. - smoothstep(.77*outer,outer,d))*remains)*ready;
  if (layer > 2.5) {
    let end = remains*arrival(plot.y)*(1. - smoothstep(.82*plot.z,plot.z,d));
    return vec2f(cover,end);
  }
  let fine = select(0.,arrival(plot.y - 1.)*(1. - smoothstep(.75*full,full,d))*ready,plot.y > 0.);
  let coarse = max(fine,select(0.,arrival(plot.z - 1.)*shown*ready,plot.z > 0.));
  if (layer < .5) { return vec2f(0.,fine); }
  if (layer < 1.5) { return vec2f(fine,coarse); }
  return vec2f(coarse,cover);
}
`

const vertexSource = /* wgsl */ `
${shared}
${plantGround}
${snowHeap}
${boughMotion}
${species.wgsl}
${crownLighting}
attribute origin: vec4f;
attribute detail: vec4f;
attribute plot: vec4f;
uniform worldViewProjection: mat4x4f;
uniform cameraPosition: vec3f;
uniform detailGrain: f32;
uniform plantFrame: f32;
uniform meadowLayer: f32;
uniform meadowLimit: f32;
var stock: texture_2d<u32>;
${crownColor}
${intervals}

fn pigment(i: i32, code: f32, seed: f32, stage: f32, turn: f32, age: f32) -> vec3f {
  if (code == 5.) { return PlantKinds.kindSpine[i]; }
  if (code == 6.) {
    let dry = saturate(1.7*stage - .35 - .4*fract(seed*29.3))*PlantKinds.kindTraits[i].y;
    return mix(PlantKinds.kindPetal[i],vec3f(.3,.2,.11),.75*dry);
  }
  if (code == 7.) { return PlantKinds.kindSeed[i]; }
  return foliage(i,seed,stage,turn,false,age);
}

fn heightAt(p: vec3f) -> f32 {
  return rooted(p.xz,(uniforms.world*vec4f(p,1.)).xz,p.y);
}

fn build() {
  vertexOutputs.position = vec4f(2.,2.,2.,1.);
  let origin = vertexInputs.origin;
  let detail = vertexInputs.detail;
  let plot = vertexInputs.plot;
  let tall = origin.w;
  var p = vec3f(origin.x,heightAt(origin.xyz),origin.z);
  let foot = (uniforms.world*vec4f(p,1.)).xyz;
  let d = length(uniforms.cameraPosition - foot);
  let layer = uniforms.meadowLayer;
  let hand = interval(plot,layer,d);
  if (hand.y <= hand.x) { return; }

  // Each vertex is exactly two integer texels. The high bits of the
  // local slot hold the lower four bits of each blade coordinate.
  let at = vec2i(i32(vertexInputs.vertexIndex)*2,i32(plot.x + .5));
  let first = textureLoad(stock,at,0);
  let second = textureLoad(stock,at + vec2i(1,0),0);
  let profile = unpack4x8unorm(first.w);
  let normal = unpack4x8snorm(second.x).xyz;
  let finer = vec2f((vec2u(second.y) >> vec2u(24u,28u)) & vec2u(15u))/4080.;
  let seed = detail.z;
  let key = f32(((second.y & 65535u) + u32(floor(seed*65535.))) & 65535u)/65535.;
  var q = bitcast<vec3f>(first.xyz);
  let h = q.y;
  var xz = q.xz;
  if (layer > 2.5) { xz *= 1.4 + .5*smoothstep(35.,95.,d); }
  else if (layer > 1.5) { xz += unpack2x16snorm(second.w)*32.*(1. - smoothstep(9.,18.,d)); }
  let angle = 6.283185*fract(61.7*seed);
  let rotate = mat2x2f(cos(angle),sin(angle),-sin(angle),cos(angle));
  let local = vec3f(rotate*xz,h).xzy;
  let i = clamp(i32(detail.w + .5),0,${natives.length-1});
  let habit = PlantKinds.kindForm[i];
  q = sway(local,foot,tall,seed,habit.z);
  let rest = (local - q)*tall;
  let over = q.y*tall;
  q.y -= .022*smoothstep(18.,38.,d);
  let end = max(1.6,2.*tall);
  if (over < end) {
    let tip = p.xz + q.xz*tall;
    let rise = heightAt(vec3f(tip.x,p.y,tip.y)) - p.y;
    let limit = 1.2*length(q.xz)*tall + .05;
    p.y += clamp(rise,-limit,limit)*(1. - smoothstep(0.,end,max(0.,over)));
  }
  p += q*tall;
  let snow = (uniforms.world*vec4f(p + rest,1.)).xyz;
  let raw = f32(first.w & 255u);
  let leafy = raw > .5;
  let age = select(floor(raw/32.),0.,raw == 255.);
  let code = select(raw - age*32.,0.,raw == 255.);
  let stage = 2.5*fract(detail.w);
  let turn = PlantKinds.kindTraits[i].x*saturate(1.3*stage - .3*fract(seed*29.3));
  let leaf = pigment(i,code,seed,stage,turn,age);
  let tint = select(PlantKinds.kindBark[i]*1.15,leaf,leafy)*profile.y*1.05*(.72 + .42*h);
  let cut = select(PlantKinds.kindCut[i],PlantKinds.kindBlade[i],code == 0.);
  let middle = select(PlantKinds.kindMiddle[i]/max(vec3f(.02),PlantKinds.kindPetal[i]),
    PlantKinds.kindEdge[i],code < 1.5 || code == 3.);
  var spine = vec3f(-1.);
  if (code > 3.5 && habit.z < .05) { spine = PlantKinds.kindSpine[i]/max(vec3f(.02),leaf); }

  var body = vec2f(1.,mix(1.,profile.y*1.604,.6));
  if (habit.y >= -.5) { body = crownLightAt(q,habit.x,habit.y); }
  if (!leafy) { body = mix(max(body,vec2f(.28,.5)),vec2f(1.),.7*.97*smoothstep(.35,.95,turn)); }
  let mask = crownShade(p,0.);
  let light = skylight(detail.xy)*vec2f(1. - .86*saturate(mask.r + .37*mask.g),1. - .42*mask.g);
  let rind = PlantKinds.kindRind[i];
  var heap = 0.f;
  if (leafy && uniforms.laden.x > .002) { heap = heapAt(snow + uniforms.ladenPlace.xyz); }
  vertexOutputs.site = vec4f(p,max(0.,h*tall));
  vertexOutputs.snow = vec4f(snow,heap);
  vertexOutputs.axis = vec3f(rotate*normal.xz,normal.y).xzy;
  vertexOutputs.eye = uniforms.cameraPosition - (uniforms.world*vec4f(p,1.)).xyz;
  vertexOutputs.tint = tint;
  vertexOutputs.light = vec4f(light,body);
  vertexOutputs.card = vec4f(profile.zw + finer,hand);
  vertexOutputs.bulge = normalize(vec3f(q.x,.35 + .5*q.y,q.z) + vec3f(0.,.001,0.));
  vertexOutputs.organ = vec3f(key,unpack2x16unorm(second.z));
  vertexOutputs.kind = vec4f(detail.w,raw - age*32.,select(1.,0.,PlantKinds.kindNeedle[i].z > 0.),.3*rind.x*rind.y);
  vertexOutputs.cut = cut;
  vertexOutputs.middle = select(middle,spine,code == 4.);
  vertexOutputs.position = uniforms.worldViewProjection*vec4f(p,1.);
}

@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  build();
}
`

const fragmentSource = /* wgsl */ `
${shared}
${leafSurface}
${snowOnPlant}
${leafDetail}
${herbDetail}
${twigDetail}

// All lanes calculate their derivatives before any lane discards. A
// neighbouring sample on the same primitive uses the same organ profile.
fn pattern(code: f32, uv: vec2f, key: u32, broad: bool) -> vec4f {
  let organ = fragmentInputs.organ;
  let units = organ.y*1023.98;
  let width = organ.z*8.;
  let x = 2.*uv.x - 1.;
  if (code == 255.) { return vec4f(uv.x*width,uv.y,0.,0.); }
  if (code == 1.) { return vec4f(abs(x)*width*.5,uv.y,0.,0.); }
  if (code == 2.) { return vec4f(x,(uv.y - select(.34,.5,fragmentInputs.cut.w > .5))*2.,0.,0.); }
  if (code == 3. && broad) { return veins(uv,key,fate(key,3u)); }
  if (code == 4.) { return vec4f(uv.x*max(1.,units),uv.y*max(1.,organ.z*256.),uv.x*max(5.,units),0.); }
  if (code == 5.) { return vec4f(x,uv.y,0.,0.); }
  if (code == 6.) { return vec4f(2.*uv - 1.,0.,0.); }
  if (code == 7.) {
    let blade = x + .22*sin(uv.y*3. + 6.28*fate(key,1u).x)*uv.y;
    return vec4f(abs(blade),uv.y,blade,0.);
  }
  return vec4f(uv,0.,0.);
}

@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let screen = fragmentInputs.position.xy;
  let site = fragmentInputs.site;
  let snow = fragmentInputs.snow;
  let kind = fragmentInputs.kind;
  let uv = fragmentInputs.card.xy;
  let code = kind.y;
  let organ = fragmentInputs.organ;
  let cut = fragmentInputs.cut;
  let key = u32(organ.x*65535. + .5);
  let broad = cut.y > .105 && cut.y < .99 && cut.w > -.5;
  let path = pattern(code,uv,key,broad);
  let dx = dpdx(path);
  let dy = dpdy(path);
  let px = dpdx(site.xyz);
  let py = dpdy(site.xyz);
  let ux = dpdx(uv);
  let uy = dpdy(uv);
  let foot = max(length(dx.xy),length(dy.xy));
  let pixel = max(length(dpdx(snow.xyz)),length(dpdy(snow.xyz)));
  let grain = grainAt(screen);
  let hand = fragmentInputs.card.zw;
  if (grain < hand.x || grain >= hand.y) { discard; }
  let n = normalize(fragmentInputs.axis);
  let face = select(n,-n,dot(n,fragmentInputs.eye) < 0.);
  let leafy = code > .5;
  var blade: Leaf;
  if (!leafy) { blade = bark(site,n,kind,organ.y > 0.); }
  else if (code == 255.) { blade = spray(uv,key,n,dx.xy,dy.xy); }
  else if (code == 1.) { blade = frond(uv,key,n,foot,px,py,ux,uy,fragmentInputs.middle.z); }
  else if (code == 2.) { blade = fan(uv,key,face,foot); }
  else if (code == 3. && broad) { blade = broadBlade(n,key,path,dx,dy,px,py); }
  else if (code == 3.) { blade = strap(uv,key,face,abs(dx.x) + abs(dy.x)); }
  else if (code == 4.) { blade = stem(uv,key,n,abs(dx.xyz) + abs(dy.xyz)); }
  else if (code == 5.) { blade = bristle(path.xy,key,face,foot); }
  else if (code == 6.) { blade = blossom(uv,key,face,foot); }
  else { blade = ears(uv,key,n,path.z,foot); }
  if (leafy && blade.cover <= .04 + .92*fract(grainAt(screen + vec2f(37.,17.)) + organ.x*397.)) { discard; }

  let thin = leafy && code != 4. && code != 7. && !(code == 3. && cut.w < -.5);
  let skin = fragmentInputs.tint*select(blade.tone,.389 + 1.036*blade.tone,leafy);
  let tone = skin*mix(1.,1.2,blade.share)*blade.hue;
  let light = fragmentInputs.light;
  writeLeaf(blade,tone,light.x*light.z,uv.y,pixel,leafy,thin);
}
`

export const stockShader = { vertexSource, fragmentSource }
