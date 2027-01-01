import { cloudExposure, iceLight } from './air.wgsl.ts'
import { clouds } from './clouds.wgsl.ts'

// Independent starts keep the temporal sample strata without aligning
// them in rows at the cloud edge. Narrow the jitter for long strides.
export const bankShift = /* wgsl */ `
fn cloudShift(pixel: vec2f, height: f32, tick: f32) -> f32 {
  var p = fract(pixel.xyx*vec3f(.1031,.1030,.0973));
  p += dot(p,p.yzx+33.33);
  let phase = fract((p.x+p.y)*p.z+tick*.61803399);
  let width = mix(.85,.12,smoothstep(.35,3.5,height*.001));
  return .5+width*(phase-.5);
}
`

export const cloudyAir = /* wgsl */ `
${clouds}
${cloudExposure}
${bankShift}
uniform sun: vec3f;
uniform climate: vec3f;
uniform advection: vec3f;
uniform height: f32;
uniform planetKm: f32;
uniform cloudReady: f32;
uniform cloudDeck: vec4f;
uniform cloudOrigin: vec2f;
uniform groundHaze: vec3f;
const rayleigh = vec3f(.005802,.013558,.0331);

fn columnAt(d: vec3f, shift: f32, altitude: f32, orbital: bool) -> Column {
  let cloud = saturate(uniforms.climate.x);
  let rain = saturate(uniforms.climate.y);
  let sun = uniforms.sun;
  let deck = uniforms.cloudDeck;
  let day = smoothstep(-.14,.15,sun.y);
  let dusk = exp(-abs(sun.y+.031)*14.)*smoothstep(-.16,-.04,sun.y);
  let wet = saturate(.67*cloud*cloud+.66*rain);
  let sunlight = vec3f(1.12,1.11,1.14)*exp(-rayleigh*deck.z-deck.w);
  let warm = vec3f(1.,.233,.062)*dusk;
  let beam = sunlight*day+warm*.92;
  let above = mix(vec3f(.0034,.0048,.0085),mix(vec3f(.21,.3,.43),vec3f(.2,.215,.235),wet),day)+warm*.12;
  let below = uniforms.groundHaze*uniforms.groundHaze*.13*day;
  let air = SkyLight(beam,above,below,sun,rain,max(.3,uniforms.climate.z),orbital);
  let still = vec3f(uniforms.cloudOrigin,altitude).xzy;
  var bank = allClouds(still-uniforms.advection,still,d,1e3,shift,air,uniforms.cloudMiddle);
  bank.light = cloudTop(bank.light,altitude,deck.x+deck.y,sun.y,rain);
  return bank;
}
`

export const softNoise = /* wgsl */ `
var noiseMap: texture_2d<f32>;
var noiseMapSampler: sampler;
fn noise(p: vec2f, lod: f32) -> f32 {
  return textureSampleLevel(noiseMap,noiseMapSampler,p*(1./256.),lod).r;
}
fn fbm(uv: vec2f, footprint: f32) -> f32 {
  // Orthogonal integer basis, period 256. Each octave covers sqrt(5)
  // times the texels. Preserve that footprint even on diverging rays.
  let m = mat2x2f(2.,-1.,1.,2.);
  let p = m*uv;
  let q = m*p;
  let lod = log2(max(.0625,footprint));
  let step = 1.160964;
  return .52*noise(uv,lod)+.26*noise(p,lod+step)+.14*noise(q,lod+2.*step)+.08*noise(m*q,lod+3.*step);
}
`

export const highIce = /* wgsl */ `
${iceLight}
uniform cloudHigh: f32;
fn iceOver(d: vec3f, shift: f32, pixel: f32) -> f32 {
  let altitude = uniforms.height*.001;
  let e = d.y;
  let cloud = saturate(uniforms.climate.x);
  let rain = saturate(uniforms.climate.y);
  let high = uniforms.cloudHigh;
  let radius = uniforms.planetKm;
  if (high==0. || altitude>44. || (rain>=1. && altitude<8.)) { return 0.; }
  if ((altitude<=4. && e<=0.) || (altitude>=iceTop && e>=0.)) { return 0.; }
  if (altitude<8. && e<0. && e*e*radius>2.*altitude) { return 0.; }
  // All strands in this column bend with the same wind.
  let origin = uniforms.cloudOrigin-uniforms.advection.xz*1.37;
  let middle = 9.4-altitude;
  let flatness = e*e+2.*middle/radius;
  var away = 60.;
  if (flatness>0.) { away=2.*abs(middle)/(abs(e)+sqrt(flatness)); }
  let span = min(away,190.);
  let slant = pixel/max(.06,abs(e));
  let warp = 1.36*fbm((origin+d.xz*span)*vec2f(.092,.292)*2.8,.8*span*slant);
  var sum = 0.;
  for (var i=0; i<4; i++) {
    let h = iceFrom+iceStep*(f32(i)+shift);
    let rise = h-altitude;
    let bent = e*e+2.*rise/radius;
    if (bent<=0. || (rise<0. && e>=0.)) { continue; }
    let t = 2.*abs(rise)/max(1e-4,select(-e,e,rise>0.)+sqrt(bent));
    let near = smoothstep(.05,1.6,t)*select(1.-smoothstep(40.,60.,t),1.-smoothstep(45.,190.,t),rise>0.);
    if (near<=0.) { continue; }
    let drop = iceTop-h;
    let q = (origin+d.xz*t+vec2f(-1.5,1.05)*drop*drop)*vec2f(.092,.292)+warp;
    let strands = fbm(q,.29*t*slant);
    if (high<0.) { sum += near*smoothstep(.48,.815,strands)*(.143+.46*cloud)*(1.-rain); }
    else { sum += near*smoothstep(.72-.34*high,1.05-.32*high,strands)*.62*sqrt(high); }
  }
  return .25*sum*mix(1.-exp(-5.*max(0.,e)),1.,smoothstep(4.,9.,altitude));
}
struct IceBank { light: vec4f, ice: f32 }
fn withIce(low: vec4f, d: vec3f, shift: f32, pixel: f32) -> IceBank {
  let ice = iceOver(d,shift,pixel);
  let much = select(ice,ice*low.a,d.y>0.);
  let rgb = low.rgb*select(1.-ice,1.,d.y>0.)+iceLight(uniforms.sun.y)*much;
  return IceBank(vec4f(rgb,low.a*(1.-ice)),much);
}
`

// Premultiplied distance moments and light have the same weight.
// A layer of ice above a low deck attenuates its distance too.
export const cloudOnly = /* wgsl */ `
varying vUV: vec2f;
uniform fromScreen: mat4x4f;
${cloudyAir}
${softNoise}
${highIce}
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let p = uniforms.fromScreen*vec4f(fragmentInputs.vUV*2.-1.,-1.,1.);
  let d = normalize(p.xyz/p.w);
  let pixel = max(.000001,length(dpdy(d)));
  let shift = cloudShift(fragmentInputs.position.xy,uniforms.height,uniforms.tick);
  let low = columnAt(d,shift,uniforms.height*.001,false);
  let bank = withIce(low.light,d,shift,pixel);
  let weight = (1.-low.light.a)*select(1.-bank.ice,1.,d.y>0.);
  let far = vec4f(low.away*weight,bank.ice,min(low.front,low.away)*weight,0.);
  fragmentOutputs.fragData0 = mix(clearAir,bank.light,uniforms.cloudReady);
  fragmentOutputs.fragData1 = far*uniforms.cloudReady;
}
`
