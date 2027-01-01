import { encodeNormal } from '../../light/normal.wgsl.ts'
import { heatedFloorKind, portCoverage } from '../../light/shelter.wgsl.ts'
import { facadeDetails } from '../../light/rooms.wgsl.ts'
import { restless } from '../../light/motion.ts'
import { vertexSource, varyings } from './vertex.wgsl.ts'
import { finishes } from './finish.wgsl.ts'
import { city } from './city.wgsl.ts'
import { lights } from './lights.wgsl.ts'
import { inspectionLight, taskLight, contactLight } from '../inspection.wgsl.ts'

const fragmentSource = /* wgsl */ `
${varyings}
uniform sun: vec3f;
uniform portClimate: f32;
uniform portTime: f32;
#ifndef CITY_OPAQUE
uniform portShare: f32;
#endif
${encodeNormal}
${portCoverage}
${facadeDetails}
#ifdef INSPECTION
${inspectionLight}
${taskLight}
#ifdef SURVEYED_PARTS
${contactLight}
#endif
#endif

struct Finish {
  base: vec3f, normal: vec3f, light: vec3f,
  rough: f32, metal: f32, sun: f32, sky: f32, kind: f32,
}
fn surface(paint: vec3f, normal: vec3f) -> Finish {
  return Finish(paint,normal,vec3f(0.),.61,0.,1.,1.,1.);
}

#ifndef CITY_SHAPES
var portFlux: texture_3d<f32>;
var portFluxSampler: sampler;
uniform fluxOrigin: vec3f;
uniform fluxScale: vec3f;
${finishes}
#endif
#ifdef CITY_COVER
${city}
${lights}
#endif

@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let eye = normalize(input.eye);
  let outward = normalize(input.normalWS);
  let n = select(outward,-outward,dot(outward,eye)<0.);
  let ux = dpdx(input.uv);
  let uy = dpdy(input.uv);
#ifdef PORT_FACE
  let panel = input.fitted;
  let deck = vec2f(panel.x,fract(-panel.y));
  let deckX = dpdx(deck);
  let deckY = dpdy(deck);
#else
  let panel = vec4f(0.);
  let deckX = vec2f(0.);
  let deckY = vec2f(0.);
#endif
#ifdef CITY_SHAPES
  let sx = vec3f(0.);
  let sy = vec3f(0.);
  let level = input.level;
  let pixel = vec2f(0.);
#else
  let dx = dpdx(input.local);
  let dy = dpdy(input.local);
  let sx = -dpdx(input.eye);
  let sy = -dpdy(input.eye);
  let level = input.local.y;
  let pixel = abs(dx.xz)+abs(dy.xz);
#if defined(CITY_COVER) && defined(PORT_FACE) && !defined(MOTOR_TRACTION)
  let wallX = dpdx(input.elevationUV);
  let wallY = dpdy(input.elevationUV);
  let atlas = vec2f(textureDimensions(cityRoofs));
  let tx = wallX*atlas;
  let ty = wallY*atlas;
  var measured = 0.;
  if (input.elevationUV.y>.25 && atlas.x>1.) {
    measured = wallShare(dx,dy,tx,ty);
  }
#else
  let measured = 0.;
#endif
#endif
#ifndef CITY_OPAQUE
  if (!portAt(input.position.xy,uniforms.portShare)) { discard; }
#endif
#ifdef CITY_SHAPES
  var s = surface(pow(max(input.paint,vec3f(0.)),vec3f(2.2)),n);
#else
  var s: Finish;
  if (measured<1.) {
    s = detail(eye,n,panel,dx,dy,sx,sy,ux,uy);
#ifdef MOTOR_TRACTION
    // The road lot and brake share y. Outside the signed indicator range
    // x=3 means parked, x=4 indoors. Isolate electrical light before
    // adding the street's spill, retaining the glass and reflective lenses.
    if (input.motorLights.y<0. && input.motorLights.x>2.5 && s.kind!=2.) { s.light = vec3f(0.); }
#endif
    let local = (input.site-uniforms.fluxOrigin)*uniforms.fluxScale;
    let energy = textureSampleLevel(portFlux,portFluxSampler,local,0.).rg;
    s.light += s.base*(vec3f(1.,.52,.2)*energy.x+vec3f(.42,.72,1.)*energy.y)*.55;
    if (s.kind==1. || s.kind==7.) {
      let luma = dot(s.base,vec3f(.3,.6,.1));
      s.base += (1.-s.metal)*max(0.,.025-luma)*mix(vec3f(1.),s.base/max(.002,luma),.5);
    }
  }
#endif
#ifdef CITY_COVER
  s = cityTop(s,eye,n,panel,level,ux,uy,deckX,deckY,pixel,sx,sy);
#if defined(PORT_FACE) && !defined(CITY_SHAPES) && !defined(MOTOR_TRACTION)
  if (measured>0.) {
    s = wallFinish(s,n,eye,wallX,wallY,max(length(tx),length(ty)),measured);
  }
  s = kerbLight(s,panel,n,eye);
#endif
  let cityNormal = toCity(n);
  let cityEye = toCity(eye);
  s = cityLight(s,input.site,cityNormal,cityEye);
#ifndef CITY_SHAPES
  s.light += terminalFlood(s,input.site,cityNormal,cityEye);
  s.light += projectionSpill(s,input.site,cityNormal,cityEye);
#endif
#endif
#ifdef MOTOR_TRACTION
#ifndef INSPECTION
  if (input.motorLights.y<0. && input.motorLights.x>3.5) { s.kind = ${heatedFloorKind}.; }
#endif
  s.kind += ${8 * restless}.;
#endif
#ifdef INSPECTION
#ifdef SURVEYED_PARTS
  let contact = relief(input.component,.5*(length(dx)+length(dy)));
  s.base *= 1.+.35*contact.y-.18*contact.z-.59*contact.x;
  s.rough -= .24*contact.y;
  s.sky *= 1.-.71*contact.x;
  s.sun *= 1.-.42*contact.x;
#endif
  s.light += taskLights(input.site,normalize(input.siteNormal),s.base,clamp(1.37-s.rough,.14,1.19));
  fragmentOutputs.color = display(s.base,s.normal,s.light,s.rough,s.metal,s.sun,s.sky,s.kind%8.==2.);
#else
  fragmentOutputs.fragData0 = vec4f(pow(max(s.light,vec3f(0.)),vec3f(1./2.2)),0.);
#ifdef MOTOR_TRACTION
  // Leave the restless material code available to weather, tracing and
  // reflections. Slots 2–30 fit exactly below the .25 porous-ground tag.
  fragmentOutputs.fragData0.a = input.motorLights.z / 128.;
#endif
  fragmentOutputs.fragData1 = encodeNormal(s.normal);
  fragmentOutputs.fragData2 = vec4f(sqrt(saturate(s.base)),clamp(s.rough,.035,1.));
  fragmentOutputs.fragData3 = vec4f(s.metal,s.sun,s.sky,s.kind/255.);
#endif
}
`

export const exteriorSurface = { vertexSource, fragmentSource }
