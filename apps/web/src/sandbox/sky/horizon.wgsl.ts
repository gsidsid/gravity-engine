import { moonView } from '../aloft/moon.ts'
import { wandererView } from '../aloft/wanderers.ts'
import { planetView } from '../aloft/planet.wgsl.ts'
import { sceneResponse } from '../light/response.wgsl.ts'
import { cloudOnto } from './air.wgsl.ts'
import { localSky } from './approach.wgsl.ts'
import { starrySky } from './celestial.wgsl.ts'

export { skyVertex as vertexSource } from './celestial.wgsl.ts'

// The main view reuses the planet and weather pictures. A second camera
// or a reflection ray instead evaluates the same field in its direction.
export const fragmentSource = /* wgsl */ `
varying sight: vec3f;
uniform cameraAxis: vec3f;
uniform mode: f32;
uniform grain: f32;
uniform theme: f32;
uniform planetDrawn: f32;
${starrySky}
${moonView}
${wandererView}
${localSky}
${planetView}
${sceneResponse}
${cloudOnto}

fn film(light: vec3f) -> vec3f {
  let v = encode(1.-exp(-5.6*max(light,vec3f(0.))));
  return mix(v,v*v*(3.-2.*v),.8);
}

fn skyPlanet(d: vec3f, b: f32, c: f32, h: f32, pixel: f32) -> Planet {
  if (uniforms.planetDrawn<.5) {
    var direct = planetLight(d,b,c,h,pixel);
    direct.landKm=0.;
    return direct;
  }
  let there = uniforms.bankView*vec4f(d,0.);
  let seat = there.xy/there.w*.5+.5;
  let rest = textureSampleLevel(bankPlace,bankPlaceSampler,seat,0.);
  let lit = textureSampleLevel(bankLight,bankLightSampler,seat,0.);
  // Inverse range can belong to the very cloud we're placing here.
  // Clip it only against the independent range stored for the terrain.
  let land = terrainLimit(uniforms.planetKm/max(1e-5,lit.a),rest.a);
  return Planet(lit.rgb,rest.rgb,lit.a,land,rest.a>.5);
}
fn overPlanet(d: vec3f, color: vec3f, bank: vec4f, planet: Planet, km: f32) -> vec3f {
  let at = uniforms.cloudView*vec4f(d,0.);
  if (planet.ground && planet.landKm>0. && uniforms.cloudDrawn>.5 && at.w>0.) {
    // The way texture stores the cloud range once the terrain is drawn.
    let far = softView(wayMap,wayMapSampler,at.xy/at.w*.5+.5).rgb;
    let near = cloudOnto(bank,far,iceLight(uniforms.sun.y),d.y,km,planet.landKm,uniforms.planetKm);
    let body = 1.-near.a;
    if (body<.004) { return color; }
    let covered = mix(adopt(color),adopt(sqrt(near.rgb/body)),body);
    return encode(toneCurve(decode(covered)));
  }
  return sqrt(max(vec3f(0.),bank.rgb+color*color*bank.a));
}
fn orbitalSun(d: vec3f, angle: f32, pixel: f32, orbit: f32) -> vec3f {
  let streak = abs(dot(d-uniforms.sun,uniforms.cameraAxis));
  var fire = vec3f(1.,.64,.365)*(.114*exp(-angle*5.9)+.51*exp(-angle*18.));
  fire+=vec3f(1.,.79,.593)*(.99*exp(-angle*54.)+1.6*exp(-angle*100.));
  fire+=vec3f(1.,.965,.893)*(1.-smoothstep(.0075,.0086,angle))*2.2;
  fire+=vec3f(1.,.69,.447)*exp(-streak*550.)*exp(-angle*7.)*.26;
  let disc = 1.-smoothstep(.00465-pixel*.55,.00465+pixel*.55,angle);
  let glow = vec3f(1.,.93,.79)*(.058*exp(-angle*4.5)+.246*exp(-angle*25.)+.94*exp(-angle*90.));
  return select(.12,1.,uniforms.mode<.5)*mix(fire,glow+vec3f(5.4*disc),orbit);
}

fn horizon(d: vec3f, pixel: f32, position: vec2f) -> vec3f {
  if (uniforms.mode>1.5) {
    let hangar = mix(vec3f(.008,.015,.024),vec3f(.064,.094,.126),saturate(.4+.36*d.y));
    return hangar+vec3f(.042,.061,.085)*pow(max(0.,dot(d,normalize(vec3f(.12,.2,-1.)))),3.);
  }
  let km = uniforms.height*.001;
  let h = km/uniforms.planetKm;
  let sun = uniforms.sun;
  let angle = length(d-sun);
  let local = uniforms.theme>.5 && uniforms.mode<.5;
  let low = select(0.,1.-smoothstep(28.,44.,km),local && uniforms.cloudSteps>0.);
  var weather = select(0.,1.-smoothstep(3.8,10.6,km),local);
  var bank = LocalBank(clearAir,1.);
  if ((weather>0. && !underHaze(d.y,km)) || (weather<1. && low>0.)) {
    bank=lowClouds(d,angle,position,pixel);
  }
  if (weather>=1.) { return approach(d,angle,pixel,bank); }
  let b = dot(uniforms.center,d);
  let c = h*(2.+h);
  let planet = skyPlanet(d,b,c,h,pixel);
  var color = film(planet.light);
  if (low>0.) {
    let covered = overPlanet(d,color,bank.light,planet,km);
    color=betweenSkies(color,covered,low,uniforms.climate.y);
  }
  let visibility = select(dot(planet.behind,vec3f(.2,.6,.2)),0.,planet.ground);
  if (visibility>0.) {
    let orbit = select(0.,smoothstep(.019,.05,h)*(1.-smoothstep(.13,.28,h)),uniforms.mode<.5);
    var moonlit = vec4f(0.);
    if (uniforms.mode<.5) {
      moonlit=moonLook(d,sun,pixel);
      color+=sqrt(moonlit.rgb)*planet.behind;
    }
    if (km>24.) {
      let stars = cosmos(d,pixel)+wandererGlow(d,pixel);
      color+=(1.-moonlit.a)*stars*planet.behind*smoothstep(24.,69.,km)*(1.-.69*orbit*smoothstep(-.28,.118,sun.y));
    }
    color+=orbitalSun(d,angle,pixel,orbit)*visibility;
  }
  if (planet.ground) {
    weather*=1.-smoothstep(0.,.14,sqrt(max(0.,b*b-c)))*smoothstep(3.8,5.4,km);
  }
  if (weather>0.) { color=mix(color,approach(d,angle,pixel,bank),weather); }
  return color;
}

@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let d = normalize(fragmentInputs.sight);
  let pixel = max(.000001,length(dpdy(d)));
  let position = fragmentInputs.position.xy;
  let color = horizon(d,pixel,position);
  fragmentOutputs.color=vec4f(color+(hash(position)-.5)*uniforms.grain,1.);
}
`
