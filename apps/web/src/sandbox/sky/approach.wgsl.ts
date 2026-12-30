import { cloudyAir, highIce } from './local.wgsl.ts'

// The observer, the sun and the clouds all use the same local optical
// column. Work in radiance through the air, then encode for display.
export const localSky = /* wgsl */ `
${cloudyAir}
${highIce}
uniform opticalColumn: vec4f;
uniform cloudView: mat4x4f;
uniform cloudDrawn: f32;
var cloudPicture: texture_2d<f32>;
var cloudPictureSampler: sampler;
fn scatteringAt(e: f32, cosine: f32, tint: vec3f) -> vec3f {
  let c = clamp(cosine,-1.,1.);
  let molecular = .0596831*(1.+c*c);
  let g = .81;
  let mie = .0795775*(1.-g*g)*pow(1.+g*g-2.*g*c,-1.5);
  let forward = .000024*pow(.0023+1.905*(1.-c),-1.5);
  let optical = uniforms.opticalColumn;
  let air = rayleigh*optical.x*inverseSqrt(e*e+8./uniforms.planetKm);
  let mist = optical.y*inverseSqrt(e*e+1.24/uniforms.planetKm);
  let extinction = air+mist;
  let direct = exp(-rayleigh*optical.z*.56-optical.w*.17);
  let nearBeam = exp(-rayleigh*optical.z*.91-optical.w*.61);
  let sky = air*molecular*(direct+vec3f(.012,.054,.132))+mist*(.093*mie+forward+.008)*tint*(nearBeam+.122);
  return (1.-exp(-extinction))*sky*18.6/max(vec3f(.0001),extinction);
}

fn softView(picture: texture_2d<f32>, linear: sampler, at: vec2f) -> vec4f {
  let rim = .5/vec2f(textureDimensions(picture));
  let side = vec2f(rim.x,-rim.y);
  return .25*(textureSampleLevel(picture,linear,at+rim,0.)+textureSampleLevel(picture,linear,at-rim,0.)
             +textureSampleLevel(picture,linear,at+side,0.)+textureSampleLevel(picture,linear,at-side,0.));
}
struct LocalBank { light: vec4f, gap: f32 }
fn lowClouds(d: vec3f, angle: f32, position: vec2f, pixel: f32) -> LocalBank {
  if (uniforms.cloudReady<=0.) { return LocalBank(clearAir,1.); }
  let there = uniforms.cloudView*vec4f(d,0.);
  let seat = there.xy/max(1e-5,there.w);
  // Only the solar disc needs a more accurate optical gap than the
  // reconstructed bank already records.
  if (uniforms.cloudDrawn>.5 && there.w>0. && max(abs(seat.x),abs(seat.y))<1. && angle>.0055) {
    return LocalBank(softView(cloudPicture,cloudPictureSampler,seat*.5+.5),1.);
  }
  let shift = cloudShift(position,uniforms.height,uniforms.tick);
  let column = columnAt(d,shift,uniforms.height*.001,false);
  let bank = withIce(column.light,d,shift,pixel);
  return LocalBank(mix(clearAir,bank.light,uniforms.cloudReady),column.gap);
}
fn underHaze(e: f32, km: f32) -> bool {
  return e<=-sqrt(2.*max(0.,km)/uniforms.planetKm) && km<=uniforms.cloudDeck.x;
}
fn approach(d: vec3f, angle: f32, pixel: f32, bank: LocalBank) -> vec3f {
  let e = d.y;
  if (underHaze(e,uniforms.height*.001)) { return uniforms.groundHaze; }
  let theme = uniforms.theme;
  let arid = (theme>1.5 && theme<2.5) || (theme>5.5 && theme<6.5);
  let sun = uniforms.sun;
  let day = smoothstep(-.14,.15,sun.y);
  let dusk = exp(-abs(sun.y+.031)*14.)*smoothstep(-.16,-.04,sun.y);
  let cloud = saturate(uniforms.climate.x);
  let rain = saturate(uniforms.climate.y);
  let wet = saturate(.67*cloud*cloud+.66*rain);
  let haze = uniforms.groundHaze*uniforms.groundHaze;
  let source = exp(-rayleigh*uniforms.opticalColumn.z-uniforms.opticalColumn.w);
  let warm = vec3f(1.,.233,.062)*dusk;
  let skyward = max(0.,e);
  var sky = vec3f(0.);
  if (day>0.) {
    let tint = select(vec3f(1.,.976,.917),vec3f(1.12,.69,.375),arid);
    let ambient = vec3f(.066,.107,.179)+.24*haze;
    sky=mix(scatteringAt(skyward,dot(d,sun),tint),ambient,.59*wet)*day;
    sky+=warm*exp(-skyward*5.)*(.12+exp(-angle*2.)*.68);
  }
  if (day<1. && e>.04 && bank.light.a>.018) {
    let stars = cosmos(d,pixel);
    sky+=(1.-day)*.47*stars*stars*smoothstep(.04,.21,e);
  }
  sky+=(1.-day)*vec3f(.00033,.00081,.00265);
  if (e>-.02) {
    let moonlit = moonLook(d,sun,pixel);
    if (moonlit.a>=.0001) {
      sky=sky*(day+(1.-day)*(1.-moonlit.a))+moonlit.rgb*source*(1.-wet)*mix(1.,.42,day);
    }
  }
  // An even sheet of ice needles bends light into a 22 degree halo.
  var veil = 0.;
  let ice = uniforms.cloudKind.z*smoothstep(-.01,.12,e);
  if (ice>.004) {
    let ring = angle*57.2958-21.8;
    let offset = vec3f(ring,ring-.35,ring-.8)/vec3f(.55,.6,.9);
    let bow = exp(-offset*offset)+.35*exp(-max(0.,ring)*.22)*step(0.,ring);
    let origin = uniforms.cloudOrigin-uniforms.advection.xz*1.37;
    let thick = ice*(.75+.5*fbm(origin*.03+d.xz/(e+.12)*.35,pixel*.35/((e+.12)*(e+.12))))*mix(1.5,.8,smoothstep(0.,.5,e));
    let milk = (vec3f(.62,.7,.8)+1.1*exp(-angle*7.)+.22*exp(-angle*2.)+.2*bow*smoothstep(-.02,.1,sun.y))*day+warm*.4;
    sky=mix(sky,milk,saturate(.62*thick));
    veil=.72*saturate(thick);
  }
  let edge = max(.00025,.55*pixel);
  let disc = 1.-smoothstep(.00465-edge,.00465+edge,angle);
  sky+=disc*bank.gap*bank.gap*source*54.*smoothstep(-.005,.02,sun.y)*(1.-.97*wet)*(1.-veil);
  let gradient = 1.-exp(-skyward*mix(3.1,7.55,smoothstep(1.,25.,uniforms.climate.z)));
  sky=mix(haze,sky,gradient);
  return sqrt(max(vec3f(0.),bank.light.rgb+sky*bank.light.a));
}
`
