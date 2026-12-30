import { neighbourLight } from '../genesis/crownCommon.wgsl.ts'
import { snowOnPlant } from '../genesis/plant.wgsl.ts'
import { barkPattern } from '../genesis/sprigs.wgsl.ts'
import { crownReach } from '../light/trees.ts'
import { airflow } from '../particles/airflow.wgsl.ts'
import { fading, grain } from '../view/detail.ts'
import { forms } from '../view/forms.ts'
import { crownLighting, natural, plantTints } from './foliage.wgsl.ts'
import { maskExtent, maskSize } from './groundcover.ts'
import { leafSurface, planting } from './planting.wgsl.ts'

// Instanced foliage has one shared root, airflow and snow coordinate system.
// Emit the surface once, after any snow or hoarfrost has covered the leaf.
function layer(varyings: string, vertex: string, fragment: string) {
  const fields = /* wgsl */ `
uniform world: mat4x4f;
uniform climateAir: vec3f;
varying tint: vec3f;
varying axis: vec3f;
varying light: vec2f;
varying snow: vec3f;
${varyings}
`
  const vertexSource = /* wgsl */ `
${fields}
${planting}
attribute position: vec3f;
attribute origin: vec4f;
attribute detail: vec4f;
attribute profile: vec4f;
uniform worldViewProjection: mat4x4f;
uniform cameraPosition: vec3f;
uniform prevailing: vec4f;
uniform direction: vec2f;
uniform layer: f32;

fn heightAt(p: vec3f) -> f32 {
  return rooted(p.xz,(uniforms.world*vec4f(p,1.)).xz,p.y);
}

fn show(p: vec3f, tint: vec3f, axis: vec3f, light: vec2f) {
  let at = vec4f(p - vec3f(0.,buried(p,.3),0.),1.);
  vertexOutputs.snow = (uniforms.world*at).xyz;
  vertexOutputs.tint = tint;
  vertexOutputs.axis = axis;
  vertexOutputs.light = light;
  vertexOutputs.position = uniforms.worldViewProjection*at;
}
${vertex}

@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  vertexOutputs.position = vec4f(2.,2.,2.,1.);
  let seed = vertexInputs.detail.z;
  let angle = seed*6.283185;
  let r = vec2f(cos(angle),sin(angle));
  place(vertexInputs.origin,seed,mat2x2f(r,vec2f(-r.y,r.x)));
}
`
  const fragmentSource = /* wgsl */ `
${fields}
${leafSurface}
${snowOnPlant}
${natural}
${fragment}

@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let p = fragmentInputs.snow;
  let pixel = max(length(dpdx(p)),length(dpdy(p)));
  var plant = surface();
  if (uniforms.laden.x + uniforms.laden.y > .002) {
    let leaf = plant.thin;
    let up = normalize(plant.normal + vec3f(0.,select(0.,.45,leaf),0.));
    let open = plant.exposed;
    plant = snowPlant(plant,p,up,pixel,select(.3,.8,leaf),select(.3,.9,leaf),0.);
    plant.exposed *= open;
  }
  leafSurface(plant.normal,plant.tone,plant.roughness,plant.light,plant.thin,plant.exposed);
}
`
  return { vertexSource, fragmentSource }
}

// Clumps of blades, reeds and flowers. Each stem samples its own foot.
export const plants = layer(/* wgsl */ `
varying blade: vec3f;
`, /* wgsl */ `
${airflow}
uniform moisture: vec4f;

fn petal(tint: f32) -> vec3f {
#ifdef DESERT
  return mix(vec3f(.84,.203,.072),vec3f(1.,.672,.144),tint);
#else
  if (tint < .34) { return vec3f(.74,.398,.873); }
  if (tint < .485) { return vec3f(.993,.883,.749); }
  if (tint < .59) { return vec3f(.948,.237,.429); }
  if (tint < .707) { return vec3f(.39,.492,.994); }
  return vec3f(.984,.658,.11);
#endif
}

fn place(origin: vec4f, seed: f32, turn: mat2x2f) {
  let kind = uniforms.layer;
  let detail = vertexInputs.detail;
  let part = vertexInputs.position;
  let profile = vertexInputs.profile;
  let range = length(uniforms.cameraPosition - (uniforms.world*vec4f(origin.xyz,1.)).xyz);
  let end = select(31.,51.,kind > 4.5);
  let height = origin.w*(1. - smoothstep(end*.55,end,range));
  if (height <= 0.) { return; }

  let angle = seed*6.283185;
  var xz = part.xz;
  var y = part.y + .062*part.y*sin(5.93*part.x + 14.14*part.z + angle);
  var green = mix(vec3f(.114,.204,.054),vec3f(.623,.492,.155),detail.w*.72);
  var top = vec3f(.693,.51,.186);
  var broad = 1.375f;
#ifdef MEADOW
  green *= vec3f(.918,1.211,1.236);
#elif defined(DESERT)
  green = mix(vec3f(.213,.177,.102),vec3f(.712,.483,.213),detail.w);
#elif defined(MARSH)
  green *= vec3f(.84,.956,.781);
#endif
  if (kind > 4.5) {
    broad = mix(1.83,.81,detail.w);
    green = mix(vec3f(.287,.265,.099),vec3f(.188,.312,.103),detail.w);
    top = mix(vec3f(.722,.492,.246),vec3f(.379,.209,.106),detail.w);
  } else if (kind > 3.5) {
    broad = .88;
    green = vec3f(.17,.335,.088);
    top = petal(detail.w);
    let wave = fract(seed*25.223);
    xz *= .811 + .405*wave;
    y += .082*xz.x*wave;
    xz.x += .166*y*y*(wave - .51);
  } else {
    xz += y*vec2f(.11*sin(8.12*part.z + angle),.19*cos(part.x*3.1 + seed*11.34));
    y *= .846 + .27*fract(seed*48.183);
  }

  var p = origin.xyz;
  let phase = dot(p.xz,uniforms.direction);
  let wind = uniforms.prevailing;
#ifdef WOODLAND
  let front = dot(p.xz - wind.xy,vec2f(.247,-.139));
#else
  let front = phase*.73 - wind.z*3.19;
#endif
  let gust = sin(front + seed*.54) + .35*sin(phase*2.03 - wind.z*5.38);
  let width = broad*(.76 + .583*fract(seed*7.11));
  let foot = p.xz + turn*profile.zw*(width*height);
  p.y = heightAt(vec3f(foot.x,p.y,foot.y));
  let push = airBend(airAt((uniforms.world*vec4f(p + vec3f(0.,.6*height,0.),1.)).xyz),8.);
  xz = turn*xz*width + y*y*push.xz*(.55 + .12*gust);
  y *= 1. - .55*dot(push,push);
  xz += y*(seed - .5)*.34*turn[0];
  p += vec3f(xz.x,y,xz.y)*height;

  let bloom = step(.5,profile.x);
  var tone = mix(green,top,bloom);
  tone = mix(tone,vec3f(dot(tone,vec3f(.27,.56,.17))),.159);
  if (abs(profile.x - 2.) < .3) { tone = vec3f(.97,.581,.066); }
  tone *= profile.y*(1.25*(.719 + .328*fract(seed*73.41)));
  tone *= (1. - .243*bloom)*(1. - .19*uniforms.climateAir.y*(1. - uniforms.moisture.x*(1. - bloom)));
  var ao = mix(.32,1.,smoothstep(-.02,.69,y));
#ifdef WOODLAND
  ao = mix(ao,max(.72,ao),smoothstep(8.,24.,range));
#endif
  let light = illumination(p,detail.xy)*vec2f(mix(.35,1.,smoothstep(0.,.6,y)),ao);
  vertexOutputs.blade = vec3f(select(profile.x/.29,-.567,profile.x == 0.),y + seed*6.31,bloom);
  show(p,tone,vec3f(turn[0]*.55 + xz*.3,1.).xzy,light);
}
`, /* wgsl */ `
fn surface() -> Plant {
  let blade = fragmentInputs.blade;
  let width = fwidth(blade.x);
  let open = 1. - blade.z;
  let detail = (1. - smoothstep(.11,.73,width))*open;
  let mid = 1. - smoothstep(.02,.172,abs(blade.x));
  let split = sin(37.*blade.x + 1.6*blade.y)*.041*(1. - smoothstep(.031,.099,width));
  let edge = smoothstep(.69,1.,abs(blade.x));
  let gloss = (.134*mid + .082*edge + split - .051)*detail;
  return Plant(normalize(fragmentInputs.axis),natural(fragmentInputs.tint*(1. + gloss)),.58,fragmentInputs.light,true,open);
}
`)

// Ground contact fades with the projected width of one texel.
export const floor = layer(/* wgsl */ `
varying site: vec3f;
varying info: vec2f;
`, /* wgsl */ `
${airflow}
attribute treeNormal: vec3f;
uniform focus: vec4f;
uniform detailGrain: f32;
var shadows: texture_2d<f32>;
var shadowsSampler: sampler;

fn rootShade(p: vec2f, range: f32, broad: f32) -> vec2f {
  let mean = vec2f(.71,.84)*broad;
  let frame = uniforms.focus;
  if (frame.w <= 0. || frame.z <= 0.) { return mean; }
  let uv = (p - frame.xy)/frame.z;
  let stepSize = uniforms.detailGrain;
  let metre = select(${grain().toFixed(9)},stepSize,stepSize > 0.);
  let pixels = ${(forms.foot.forms[0].until * maskExtent / maskSize).toFixed(8)}/max(.000001,range*metre);
  let amount = frame.w*(1. - smoothstep(.35,.48,length(uv)))*smoothstep(${fading.to.toFixed(1)},${fading.from.toFixed(1)},pixels);
  if (amount <= 0.) { return mean; }
  let lod = log2(max(1.,range*stepSize*${(maskSize / maskExtent).toFixed(1)}));
  return mix(mean,textureSampleLevel(shadows,shadowsSampler,uv + .5,lod).rg,amount);
}

fn place(origin: vec4f, seed: f32, turn: mat2x2f) {
  let layer = uniforms.layer;
  let profile = vertexInputs.profile;
  let kind = profile.x;
  let lawn = layer < 10.5;
  let root = layer == 12.;
  let heath = layer > 13.5;
  var end = select(35.,82.,heath);
  if (lawn) { end = 30.; }
  if (root) { end = 39.; }
  if (layer == 13.) { end = 38.; }
  let range = length(uniforms.cameraPosition - (uniforms.world*vec4f(origin.xyz,1.)).xyz);
  let fade = 1. - smoothstep(.71*end,end,range);
  if (fade <= 0.) { return; }
  var p = origin.xyz;
  var h = origin.w;
  var width = select(h,.93 + .34*fract(19.41*seed),lawn);
  var part = vertexInputs.position.xz;
  var foot = profile.zw;

  // Roots and split timber touch a separate terrain triangle at every section.
  if (root) {
    h = min(1.58,h*.068);
    width = h;
    let fork = sin(seed*19.14 + 3.12*part.y + 2.38*part.x);
    part += .107*fork*vec2f(-part.y,part.x);
    foot = part;
  }
  if (!lawn || kind > 1.5) { width *= fade; }
  else { part = mix(foot,part,fade); }
  foot = turn*foot*width;
  p.y = heightAt(p + vec3f(foot.x,0.,foot.y));
  part = turn*part*width;
  var y = vertexInputs.position.y*h*fade;
  let tension = fract(72.13*seed);
  if (kind < 1.5) {
    let push = airBend(airAt((uniforms.world*vec4f(p + vec3f(0.,.6*h*fade,0.),1.)).xyz),8.);
    let wind = uniforms.prevailing;
    let gust = sin(dot(p.xz - wind.xy,vec2f(.247,-.139))) + .56*sin(p.x*.43 + p.z*1.16 - wind.z*4.27);
    part += push.xz*max(0.,y)*(.42 + .13*gust + .2*tension);
    y *= 1. - .5*dot(push,push);
  }
  if (layer == 11.) {
    y += .067*h*fade*sin(6.45*part.x + 3.41*part.y + seed*21.2);
    part *= .71 + .52*fract(seed*6.7);
  }
  if (lawn) { y *= .86 + .41*tension; }
  if (heath) {
    let lean = sin(73.67*seed + 2.093*foot.x - 4.12*foot.y);
    part += y*vec2f(.184*lean,-.126*tension);
    y *= .789 + .694*fract(81.39*seed);
  }
  p += vec3f(part.x,y,part.y);
  let normal = vertexInputs.treeNormal;
  let tone = vertexInputs.detail.w;
  var leaf = mix(vec3f(.109,.223,.062),vec3f(.44,.393,.177),tone);
  if (layer == 11.) { leaf = mix(vec3f(.103,.221,.062),vec3f(.301,.371,.098),tone); }
  if (heath) { leaf = mix(vec3f(.114,.229,.073),vec3f(.38,.333,.106),.62*tone + .336*tension); }
  if (kind < 1.5 && kind > .5) { leaf *= vec3f(.877,1.076,.902); }
#ifdef MEADOW
  leaf *= vec3f(1.036,1.22,.96);
#endif
  if (kind > 1.5) { leaf = mix(vec3f(.21,.111,.053),vec3f(.547,.336,.133),tension); }
  if (kind > 2.5) {
    leaf = select(vec3f(.216,.17,.134),vec3f(.319,.295,.241),root && abs(tone - 3.) < .2);
    leaf = mix(leaf,vec3f(.157,.213,.076),smoothstep(.34,.9,.61*tension + .37*normal.y)*.81);
  }
  let extent = uniforms.extent;
  let overhead = textureSampleLevel(cover,coverSampler,(p.xz - extent.xy)/extent.z + .5,0.);
  let stamp = crownShade(p,.54);
  let contact = rootShade(p.xz,range,overhead.a);
  let shadow = vec2f(.817,.37)*saturate(stamp.zy + vec2f(.41,.84)*contact);
  let light = skylight(vertexInputs.detail.xy)*(1. - shadow);
  let ao = select(mix(.57,1.,smoothstep(-.013,.186,y)),.83 + .17*saturate(normal.y),kind > 1.5);
  let value = select(profile.y,.58 + .731*profile.y,kind < 0.);
  let tint = leaf*value*ao*(.85 + .33*fract(67.71*seed));
  vertexOutputs.site = p;
  vertexOutputs.info = profile.xy;
  show(p,tint,vec3f(turn*normal.xz,normal.y).xzy,light);
}
`, /* wgsl */ `
var shoots: texture_2d<f32>;
var shootsSampler: sampler;
var relief: texture_2d<f32>;
var reliefSampler: sampler;

fn surface() -> Plant {
  let info = fragmentInputs.info;
  let site = fragmentInputs.site;
  let uv = vec2f(site.x + .42*site.z,site.z - 1.14*site.y);
  let tissue = textureSample(relief,reliefSampler,uv*1.34);
  let at = vec2f(info.x + 2.,.501 + .495*info.y);
  let dx = dpdx(at);
  let dy = dpdy(at);
  var tone = fragmentInputs.tint;
  if (info.x < -.5) {
    let twig = textureSampleGrad(shoots,shootsSampler,at,dx,dy);
    if (twig.a < .312) { discard; }
    tone *= .669 + .72*twig.r/twig.a;
  }
  let wood = info.x >= 2.5;
  var n = normalize(fragmentInputs.axis);
  tone *= 1. - .17*uniforms.climateAir.y*select(1. - uniforms.moisture.x,1.,wood);
  if (wood) {
    let plate = smoothstep(.22,.74,tissue.g*.43 + tissue.r*.51 + .13*tissue.b);
    tone *= .739 + .51*plate;
    n = normalize(n + .61*(tissue.rgb - .5));
  } else {
    tone *= .84 + .32*tissue.a;
    n = normalize(n*sign(n.y + .001) + vec3f(0.,.9,0.));
  }
  return Plant(n,natural(tone),select(.62,.88,wood),fragmentInputs.light,!wood,1.);
}
`)

// Species meshes meet their crossed forms through the same stochastic mask.
// Longer trunks keep their width through the handoff, shorter shrubs taper.
export const trees = layer(/* wgsl */ `
varying site: vec4f;
varying branch: vec4f;
varying scale: vec4f;
varying bough: vec2f;
`, /* wgsl */ `
attribute treeNormal: vec3f;
${plantTints}
${neighbourLight}
${crownLighting}

fn place(origin: vec4f, seed: f32, turn: mat2x2f) {
  let species = vertexInputs.detail.w;
  let i = i32(species);
  let tall = species < 3.5 && origin.w >= 4.5;
  var p = origin.xyz;
  p.y = heightAt(p);
  let range = length(uniforms.cameraPosition - (uniforms.world*vec4f(p,1.)).xyz);
  let shown = select(1. - smoothstep(34.,45.,range),1. - smoothstep(38.,47.,range),tall);
  let width = select(shown,1.,tall);
  if (shown <= 0. || width <= .001) { return; }

  let profile = vertexInputs.profile;
  let h = vertexInputs.position.y;
  let root = max(0.,h*origin.w);
  var part = turn*vertexInputs.position.xz;
  let radial = length(part);
  let fullness = .665 + .691*fract(72.347*seed);
  let wind = uniforms.prevailing;
#ifdef WOODLAND
  let rhythm = dot(p.xz - wind.xy,vec2f(.247,-.139)) - .32;
#else
  let rhythm = p.z*.33 + .057*p.x - wind.z*1.7;
#endif
  let wave = sin(rhythm) + .31*sin(1.26*wind.z + h*9. + seed*13.);
  let bend = saturate(wind.w*.091)*(.01 + .012*wave);
  part *= mix(1.,fullness,smoothstep(.01,.069,radial));
  part += h*vec2f(seed - .5,fract(23.21*seed) - .5)*.092 + h*h*uniforms.direction*bend;
  var y = h + radial*.213*sin(14.*h + seed*6.);
  y += profile.x*.008*bend*17.*sin(h*39. + wind.z*3. + seed);
  let q = vec3f(part*width,y - .022).xzy;
  p += q*origin.w;

  var leaf = leafTint(i,seed,2.5*fract(species),i < 4);
  if (i >= 4) { leaf *= select(vec3f(1.12,1.14,1.32),vec3f(.9,1.,1.02),i == 4); }
  let tint = mix(barkTint(i),leaf,profile.x)*profile.y*(.72 + .42*h);

  // Remove this tree's own projected shadow before applying crown transmission.
  let stamp = crownShade(p,0.);
  let shade = saturate(stamp.r + .27*stamp.g)*(1. - smoothstep(.08,.72,h));
  let direct = 1. - .57*shade;
  var light = skylight(vertexInputs.detail.xy)*vec2f(direct,1. - .18*shade);
  light.x *= min(1.,mix(1.,overtopped(p.xz,root,origin.w),smoothstep(0.,3.,root))/direct);
  light.x = mix(light.x,light.x/max(.43,direct),.6);
  let reach = array<f32,5>(${crownReach.join(',')},.75)[min(4,i)]*fullness;
  let conifer = species < 2.5;
  let bough = crownLightAt(q/vec3f(width,1.,width),reach,select(0.,1.,conifer));
  let vertical = select(select(.35 + .5*q.y,.9*(q.y - .45),species < 3.5),.16,conifer);
  let bulge = normalize(vec3f(q.x,vertical + .001,q.z));
  let axis = vertexInputs.treeNormal;
  vertexOutputs.site = vec4f(p,root);
  vertexOutputs.branch = vec4f(bulge,shown);
  vertexOutputs.scale = vec4f(profile.x,species,profile.zw);
  vertexOutputs.bough = bough;
  show(p,tint,vec3f(turn*axis.xz,axis.y).xzy,light);
}
`, /* wgsl */ `
${barkPattern}
var shoots: texture_2d<f32>;
var shootsSampler: sampler;

fn surface() -> Plant {
  let scale = fragmentInputs.scale;
  let branch = fragmentInputs.branch;
  let broad = scale.y > 2.6 && abs(scale.y - 4.) > .5;
  let uv = vec2f(scale.z,(scale.w + select(0.,1.,broad))*.5);
  let twig = textureSample(shoots,shootsSampler,uv);
  let thin = scale.x > .5;
  if (grainAt(fragmentInputs.position.xy) >= branch.w || (thin && twig.a < .412)) { discard; }
  let leaf = scale.x*twig.g/max(.1,twig.a);
  let site = fragmentInputs.site;
  var n = normalize(fragmentInputs.axis);
  var variation = .389 + 1.036*twig.r/max(.07,twig.a);
  var moss = 0.f;
  if (scale.x < .5) {
    let grain = barkGrain(site);
    let plate = smoothstep(.231,.628,.36*grain.x + .42*grain.y + .24*grain.z);
    variation = .591 + .48*plate + .23*grain.z + .186*grain.x;
    if (abs(scale.y - 3.) < .48) {
      let pore = tissue(site.xyz*vec3f(10.17,62.53,7.17) + .69*grain.x);
      variation *= 1. - .63*smoothstep(.648,.873,pore + .081*(grain.z - .5));
    }
    n = normalize(n + (grain.yzx - .5)*.4);
    moss = (1. - smoothstep(.06,.68,site.w + .327*(grain.x - .41)))*plate;
  }
  if (thin) { n = normalize(branch.xyz + .45*n*sign(dot(n,branch.xyz) + .001)); }
  let tone = fragmentInputs.tint*variation;
  let skin = mix(tone,tone*vec3f(.47,.67,.384),moss);
  let light = fragmentInputs.light*fragmentInputs.bough*vec2f(1.,.6 + .4*smoothstep(.02,.76,site.w));
  return Plant(n,natural(skin*mix(.9,1.22,leaf)),mix(.9,.55,leaf),light,thin,1.);
}
`)
