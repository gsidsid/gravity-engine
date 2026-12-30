import { terrainClip } from '../sky/air.wgsl.ts'
import { landView } from './relief.wgsl.ts'
import { settlements } from './cities.wgsl.ts'
import { sunlight } from './atmosphere.wgsl.ts'
import { localSurvey } from './basin.wgsl.ts'
import { surfaceLight } from './surface.wgsl.ts'

// Local eye, planet radii. Accumulate both the full interval and the part
// in front of an intervening cloud in a single atmospheric integration.
const scattering = /* wgsl */ `
struct Aerial { light: vec3f, passes: vec3f, near: vec3f, through: vec3f }
fn airlight(d: vec3f, start: f32, end: f32, closest: f32, split: f32, hazing: f32, steps: i32) -> Aerial {
  var air = Aerial(vec3f(0.),vec3f(1.),vec3f(0.),vec3f(1.));
  if (end<=start) { return air; }
  let sun = uniforms.sun;
  let turn = clamp(closest,start,end);
  let total = end-start;
  let a = -sqrt((turn-start)/total);
  let b = sqrt((end-turn)/total);
  let stride = (b-a)/f32(steps);
  let c = dot(d,sun);
  let even = .0596831*(1.+c*c);
  let ahead = .0795775*(1.-.5776)*pow(1.5776-1.52*c,-1.5);
  var v = a+.5*stride;
  var cursor = start;
  for (var i=0; i<steps; i++) {
    let t = turn+sign(v)*v*v*total;
    let part = 2.*abs(v)*total*stride*uniforms.planetKm;
    let p = t*d-uniforms.center;
    let r = length(p);
    let km = max(0.,(r-1.)*uniforms.planetKm);
    let up = dot(p,sun)/r;
    let thin = airy*exp(-km*.125)*part;
    let mist = vec3f(.76,1.,1.26)*hazing*.7*exp(-km*.7)*part;
    let stops = thin+mist+vec3f(.0005,.0012,.00006)*exp(-abs(km-22.)*.12)*part;
    let loss = exp(-stops);
    let beam = sunAt(km,up,hazing);
    let glow = vec3f(.007,.0118,.0142)*(1.+2.4*(1.-air.passes))*smoothstep(-.16,.35,up);
    let more = (thin*(even*beam+glow)+mist*((ahead+.04)*beam+glow))/(stops+1e-9);
    if (split>cursor) {
      let rim = v+.5*stride;
      let to = turn+sign(rim)*rim*rim*total;
      let partial = exp(-stops*saturate((split-cursor)/max(1e-9,to-cursor)));
      air.near = air.light+air.passes*(1.-partial)*more;
      air.through = air.passes*partial;
      cursor = to;
    }
    air.light += air.passes*(1.-loss)*more;
    air.passes *= loss;
    v+=stride;
  }
  return air;
}
`

export const planetView = /* wgsl */ `
uniform center: vec3f;
uniform wayView: mat4x4f;
uniform wayDrawn: f32;
uniform bankView: mat4x4f;
uniform banksDrawn: f32;
var bankLight: texture_2d<f32>;
var bankLightSampler: sampler;
var bankPlace: texture_2d<f32>;
var bankPlaceSampler: sampler;
var wayMap: texture_2d<f32>;
var wayMapSampler: sampler;
var cloudVolume: texture_3d<f32>;
var cloudVolumeSampler: sampler;

fn around(g: vec3f, km: f32, seen: f32) -> f32 {
  let lod = log2(max(1.,seen*10.7/km));
  return textureSampleLevel(cloudVolume,cloudVolumeSampler,g*(uniforms.planetKm/(9.*km)),lod).g;
}
${terrainClip}
${landView}
${sunlight}
${scattering}
#ifdef REFINING_CHART
${localSurvey}
#endif
${surfaceLight}

struct Banks { light: vec4f, seat: vec4f }
fn lookupBanks(d: vec3f) -> Banks {
  let empty = Banks(vec4f(0.,0.,0.,1.),vec4f(0.,0.,1.,0.));
  if (uniforms.banksDrawn<.5) { return empty; }
  let there = uniforms.bankView*vec4f(d,0.);
  if (there.w<=0. || max(abs(there.x),abs(there.y))>=1.02*there.w) { return empty; }
  let uv = there.xy/there.w*.5+.5;
  return Banks(textureSampleLevel(bankLight,bankLightSampler,uv,0.),textureSampleLevel(bankPlace,bankPlaceSampler,uv,0.));
}

// Start at the nearest possible mountain. The block pass has already
// covered any empty space shared by this ray and its neighbours.
struct Intersection { at: f32, met: bool }
fn toLand(d: vec3f, b: f32, c: f32, pixel: f32, sea: f32, limit: f32) -> Intersection {
  let radius = uniforms.planetKm;
  let high = tallest/radius;
  let k = high*(2.+high);
  let disc = b*b-(c-k);
  let base = Intersection(sea,sea>0.);
  if (disc<=0. || (b<=0. && c>k)) { return base; }
  let root = sqrt(disc);
  var t = select(0.,(c-k)/max(1e-8,b+root),c>k);
  let end = min(limit,select(b+root,sea,base.met));
  if (uniforms.wayDrawn>.5) {
    let there = uniforms.wayView*vec4f(d,0.);
    if (there.w>0. && max(abs(there.x),abs(there.y))<there.w) {
      let uv = there.xy/there.w*.5+.5;
      t=max(t,textureLoad(wayMap,vec2i(uv*vec2f(textureDimensions(wayMap))),0).r);
    }
  }
  if (t>=end) { return base; }
  var past = t;
  var gapPast = 1.;
  for (var i=0; i<36; i++) {
    let p = t*d-uniforms.center;
    let r = length(p);
    let wide = max(1e-6,t*pixel);
    let gap = (r-1.)*radius-max(0.,landAt(p/r,wide*1.6));
    if (gap<.35*wide*radius) {
      let hit = mix(past,t,saturate(gapPast/max(1e-6,gapPast-gap)));
      return Intersection(select(t,hit,gap<0.),true);
    }
    past=t;
    gapPast=gap;
    t+=max(.7*wide,gap/(radius*(.42+max(0.,-dot(d,p)/r))));
    if (t>=end) { return base; }
  }
  let met = base.met || gapPast<.4;
  return Intersection(select(-1.,t,met),met);
}

struct Planet { light: vec3f, behind: vec3f, inverseRange: f32, landKm: f32, ground: bool }
fn planetLight(d: vec3f, b: f32, c: f32, h: f32, pixel: f32) -> Planet {
  let radius = uniforms.planetKm;
  let km = h*radius;
  let top = 75./radius;
  let k = top*(2.+top);
  let wideAir = b*b-(c-k);
  if (wideAir<=0. || (b<0. && c>k)) { return Planet(vec3f(0.),vec3f(1.),0.,0.,false); }
  let disc = b*b-c;
  var sea = -1.;
  if (b>0. && disc>=0.) { sea=c/max(1e-9,b+sqrt(disc)); }
  let bank = lookupBanks(d);
  var thick = select(0.,1.-bank.light.a,c>0.);
  let at = bank.seat.x/max(1e-4,thick);
  var closed = thick>.99;
  let relief = 1.-smoothstep(.55,.78,h);
  var groundHit = Intersection(sea,sea>0.);
  if (relief>0.) {
    groundHit=toLand(d,b,c,pixel,sea,select(1e9,at,closed));
    if (sea>0.) { groundHit.at=mix(sea,groundHit.at,relief); }
  }
  var localWeight = 0.;
  #ifdef REFINING_CHART
  if (uniforms.basinLevel.y>0. && groundHit.met && sea>0. && !closed) {
    let local = basinHit(d,groundHit.at,pixel);
    groundHit.at = local.x;
    localWeight = local.y;
  }
  #endif
  let t = groundHit.at;
  let met = groundHit.met;
  // Peaks fade from the silhouette more slowly than the open plains.
  let loose = .0006+4.*pixel*t/max(.03,sqrt(max(0.,disc)));
  var obscured = 0.;
  if (met) { obscured=smoothstep(loose,3.*loose,at-t); }
  let before = mix(select(1.,0.,sea>0.),obscured,relief);
  if (thick<=.004 || before>=1.) { thick=0.; closed=false; }
  else if (before>0.) { thick*=1.-before; closed=false; }
  let past = sqrt(max(0.,1.+c-b*b));
  let cover = mix(saturate((1.-past)/max(1e-7,b*pixel)),1.,relief);
  let hazing = mix(.04,.075,smoothstep(7.,60.,km));
  let far = b+sqrt(wideAir);
  let near = select(0.,(c-k)/max(1e-8,far),c>k);
  let skyRange = b/(b*b+.001);
  var inverseRange = max(0.,skyRange);
  if (thick>.5) { inverseRange=1./max(1e-5,at); }
  else if (met) { inverseRange=1./max(1e-5,t); }
  var end = select(select(far,t,met),at,closed);
  if (met && sea<=0.) {
    end=mix(far,end,relief);
    inverseRange=mix(skyRange,inverseRange,relief);
  }
  let steps = select(10,6,met && disc>.02);
  let air = airlight(d,near,end,b,select(-1.,at,thick>0.),hazing,steps);
  var behind = select(air.passes,air.passes*(1.-cover),met);
  var light = vec3f(0.);
  if (met && !closed) {
    let shaded = mix(vec3f(1.25,1.9,2.4),vec3f(1.),smoothstep(9.,40.,km));
    light=groundLight(d,normalize(t*d-uniforms.center),t,pixel,hazing,bank.seat.z,shaded,localWeight)*cover;
  }
  if (thick>0.) {
    light=(light*air.passes+air.light)*(1.-thick)+bank.light.rgb*(1.-before)*air.through+air.near*thick;
    behind*=1.-thick;
  }
  let high = 9.5/radius;
  let kh = high*(2.+high);
  let dh = b*b-(c-kh);
  if (c>kh && b>0. && dh>0. && bank.seat.y>0.) {
    let n = normalize((c-kh)/(b+sqrt(dh))*d-uniforms.center);
    let up = dot(n,uniforms.sun);
    var veil = bank.seat.y;
    if (sea<=0.) { veil*=select(.5,.5+.5*relief,met); }
    let beam = sunAt(9.5,up,hazing)*smoothstep(-.08,.06,up)*saturate(up*.8+.2)*.75;
    light=mix(light,(beam+vec3f(.05,.07,.1)*smoothstep(-.2,.3,up))*.27,veil);
    behind*=1.-veil;
  }
  if (thick<=0.) { light=light*air.passes+air.light; }
  let exposure = mix(vec3f(1.36,1.33,1.35),vec3f(1.1),smoothstep(7.,40.,km));
  return Planet(light*exposure,behind,inverseRange,t*radius,met);
}
`

// RGB is radiance and alpha is inverse range. The other attachment
// holds transmittance and the ground seat for mountain occlusion.
export const planetOnly = /* wgsl */ `
varying vUV: vec2f;
uniform fromScreen: mat4x4f;
uniform sun: vec3f;
uniform height: f32;
uniform planetKm: f32;
uniform covered: f32;
uniform snowFade: f32;
var skyMap: texture_2d<f32>;
var skyMapSampler: sampler;
const rayleigh = vec3f(.005802,.013558,.0331);
fn snowFrom(g: vec3f) -> f32 {
  return 6.-8.*textureSampleLevel(skyMap,skyMapSampler,globeUV(g),0.).a;
}
${settlements}
#define REFINING_CHART
${planetView}
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let p = uniforms.fromScreen*vec4f(fragmentInputs.vUV*2.-1.,0.,1.);
  let d = normalize(p.xyz/p.w);
  let h = uniforms.height*.001/uniforms.planetKm;
  let b = dot(uniforms.center,d);
  let c = h*(2.+h);
  let disc = b*b-c;
  let pixel = max(.000001,.5*length(dpdy(d)));
  if (uniforms.covered>0. && b>0. && disc>0. && c<uniforms.covered*(b+sqrt(disc))) {
    fragmentOutputs.fragData0=vec4f(0.);
    fragmentOutputs.fragData1=vec4f(-1.);
  } else {
    let planet = planetLight(d,b,c,h,pixel);
    let seat = groundSeat(planet.ground,h*uniforms.planetKm,b,planet.landKm);
    fragmentOutputs.fragData0=vec4f(planet.light,planet.inverseRange);
    fragmentOutputs.fragData1=vec4f(planet.behind,seat);
  }
}
`
/** What of it to set, beside what `lend` of the globe does. */
export const planetOnlyUniforms=['districtShare','center','sun','height','planetKm','snowFade','covered','globeAxes','faceAxes','charts','wayView','wayDrawn','bankView','banksDrawn','chartMix',
  'basinLevel','basinTint','basinAxes','surveyGrid']
