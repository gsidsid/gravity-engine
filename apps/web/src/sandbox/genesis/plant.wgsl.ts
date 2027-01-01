import { snowCover } from '../land/planting.wgsl.ts'
import { scarLimit } from '../light/wash.ts'
import { airflow } from '../particles/airflow.wgsl.ts'
import { bough, sag, stem, wall } from './sway.ts'

// Vegetation moves in the same velocity field as grass. The steady gust is
// measured up in the boughs, while wash and jets push just above the roots.
export const stemForces = /* wgsl */ `
fn gustAt(foot: vec3f, tall: f32) -> vec2f {
  var v = uniforms.airWind.xz;
  if (uniforms.airPlace.w > 0.) { v += airGust(foot + vec3f(0.,.6*tall,0.)).xz; }
  return v;
}
fn leanAt(v: vec2f, foot: vec3f, tall: f32, seed: f32) -> vec2f {
  let wind = uniforms.airWind;
  let pressure = uniforms.treeDensity * dot(v,v);
  let lean = v / max(.01,length(v)) * ${stem.most} * (pressure/(pressure + ${stem.half}.));
  let beat = wind.w*7.6/sqrt(max(.4,tall))*(.85 + .3*fract(seed*7.13)) + seed*40.;
  let swing = lean*(1. + .34*sin(beat) + .12*sin(2.7*beat + 1.3))
    + vec2f(-lean.y,lean.x)*.24*sin(.91*beat + 2.);
  if (uniforms.airJets[0].w <= 0. && uniforms.airWake[0].w <= 0.) { return swing; }
  let p = foot + vec3f(0.,min(${wall},.25*tall),0.);
  let wash = airBend(airAt(p) - wind.xyz - airGust(p),10. + .5*tall);
  let pulse = wind.w*(26./sqrt(max(.01,tall))) + seed*40.;
  return swing + wash.xz*.24*sqrt(min(1.,${4*wall}/max(.01,tall))) * (1. + .3*sin(pulse) + .14*sin(pulse*2.3 + 1.));
}
fn stemMotionAt(foot: vec3f, tall: f32, seed: f32) -> vec4f {
  let v = gustAt(foot,tall);
  return vec4f(v,leanAt(v,foot,tall,seed));
}
`

const stemWind = airflow + /* wgsl */ `
uniform treeDensity: f32;
${stemForces}
`

export const stemMotion = stemWind + /* wgsl */ `
fn stemLean(foot: vec3f, tall: f32, seed: f32) -> vec2f {
  return leanAt(gustAt(foot,tall),foot,tall,seed);
}
`

export const boughMotion = stemWind + /* wgsl */ `
fn moveBough(q: vec3f, movement: vec4f, tall: f32, seed: f32, give: f32) -> vec3f {
  if (give <= 0.) { return q; }
  let off = length(q.xz);
  let r = max(0.,off - .015)*smoothstep(.02,.16,q.y);
  let v = movement.xy;
  let pressure = uniforms.treeDensity*dot(v,v);
  let hold = give*r*(pressure/(pressure + ${bough.half}.));
  let beat = uniforms.airWind.w*22./sqrt(max(.4,tall));
  let own = seed*61. + dot(q.xz/max(off,.001),vec2f(2.1,-1.7)) + 13.*q.y;
  let swing = sin(beat + own) + .5*sin(1.73*beat + 2.1*own + 1.);
  var p = q.xz + v/max(.01,length(v))*hold*(${bough.most} + .15*swing);
  var y = q.y + (hold*.13*sin(.87*beat + 1.3*own) + .04*hold*swing);
  if (uniforms.laden.x > 0.) {
    y -= min(.4*max(0.,q.y),give*${sag.most}*(1. - exp(-${sag.reach}*r*r))*uniforms.laden.x);
  }
  p += q.y*q.y*give*movement.zw;
  return vec3f(p.x,y,p.y);
}
fn sway(q: vec3f, foot: vec3f, tall: f32, seed: f32, give: f32) -> vec3f {
  if (give <= 0.) { return q; }
  return moveBough(q,stemMotionAt(foot,tall,seed),tall,seed,give);
}
`

// Snow loading, hoarfrost and the exposed share left for liquid water.
// Store the layer in local variables, then issue the four surface writes once.
export const snowHeap = snowCover + /* wgsl */ `
uniform ladenPlace: vec4f;
fn heapAt(p: vec3f) -> f32 {
  let value = snowNoise(p*vec3f(1.7,3.9,1.7) + snowNoise(p*.8)*2.)*.68 + snowNoise(p*vec3f(4.3,8.1,4.3)+9.)*.32;
  return clamp((value - .5)*3.4,-1.,1.);
}
`

export const snowOnPlant = snowHeap + /* wgsl */ `
struct Plant {
  normal: vec3f,
  tone: vec3f,
  roughness: f32,
  light: vec2f,
  thin: bool,
  exposed: f32,
}

fn snowLoad(site: vec3f, hold: f32, shelter: f32) -> f32 {
  let snow = uniforms.laden;
  if (snow.x <= .002) { return 0.; }
  var load = snow.x * mix(1.,.3 + .4*snow.z,shelter);
  let luck = snowNoise(site*.9) - .5;
  load = saturate(load*(1. + 1.1*luck) + .25*luck*snow.z) * smoothstep(0.,.35,hold + .5*load);
  for (var i = 0; i < ${scarLimit}; i++) {
    let c = uniforms.ladenScars[i];
    if (c.w > 0.) { load *= 1. - c.w*(1. - smoothstep(.7,1.1,length(site.xz - c.xy)/c.z + .3*luck)); }
  }
  return load * mix(.35,1.,hold);
}

fn snowPlant(plant: Plant, p: vec3f, up: vec3f, pixel: f32, share: f32, hold: f32, shelter: f32) -> Plant {
  let site = p + uniforms.ladenPlace.xyz;
  var clump = .5f;
  var crumb = .5f;
  if (pixel < .07) { clump = mix(.5,snowNoise(site*13.),1. - smoothstep(.02,.07,pixel)); }
  if (pixel < .015) { crumb = mix(.5,snowNoise(site*61.),1. - smoothstep(.004,.015,pixel)); }
  var cover = 0.f;
  var result = plant;
  let load = snowLoad(site,hold,shelter) * mix(.8,1.1,share);
  if (load > .002) {
    let limit = mix(1.08,-.12,min(1.,load));
    let soft = .10 + .25*smoothstep(.01,.1,pixel);
    cover = smoothstep(limit - soft,limit + soft,up.y + .5*(clump - .5) + .22*(crumb - .5));
    result.tone = mix(plant.tone,uniforms.ladenTone.rgb * (.9 + .1*clump),cover);
    result.roughness = mix(plant.roughness,uniforms.ladenTone.w,cover);
    let n = normalize(up + vec3f(0.,.7,0.) + .35*vec3f(crumb - .5,0.,clump - .5));
    result.normal = normalize(mix(plant.normal,n,cover*.85));
    if (cover > .6) { result.thin = false; }
  }
  let hoar = uniforms.laden.y * (1. - cover) * (1. - .7*shelter) * (.10 + .32*share*crumb);
  result.tone = mix(result.tone,vec3f(.70,.755,.79),hoar);
  result.roughness = mix(result.roughness,.7,hoar);
  result.exposed = 1. - smoothstep(0.,.16,max(cover,hoar));
  return result;
}
`
