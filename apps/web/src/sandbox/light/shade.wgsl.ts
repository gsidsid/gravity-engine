import { cloudGround } from '../sky/water.wgsl.ts'
import { cameraLens } from './camera.wgsl.ts'
import { decodeNormal } from './normal.wgsl.ts'
import { sceneResponse } from './response.wgsl.ts'
import { atmosphere } from './atmosphere.wgsl.ts'
import { environment, pathLighting, probeLighting } from './indirect.wgsl.ts'
import { lighting } from './lighting.wgsl.ts'
import { drifting } from './creep.wgsl.ts'
import { streetFacing } from '../citykit/roadlights/streetscape.wgsl.ts'
import { restless } from './motion.ts'

/** Opaque shading shares one surface and light contract across the two
 * indirect-light sources. Only traced views need the extra radiance pair
 * or a derivative of the reconstructed terrain. */
export const shadeShader = (traced: boolean, street = false) => /* wgsl */ `
uniform full: vec2f;
uniform sunward: vec3f;
uniform sunLight: vec3f;
uniform kindled: f32;
uniform view: f32;
uniform cloudLens: vec3f;
var depthMap: texture_depth_2d;
var emission: texture_2d<f32>;
var surfaceNormal: texture_2d<f32>;
var surfaceBase: texture_2d<f32>;
var surfaceMeta: texture_2d<f32>;

struct Surface {
  p: vec3f, n: vec3f, v: vec3f,
  body: vec3f, f0: vec3f, depth: f32,
  rough: f32, metal: f32, nv: f32, kind: i32, ship: bool,
}

${cameraLens}
${decodeNormal}
${sceneResponse}
${cloudGround}
${environment}
${atmosphere}
${traced ? pathLighting : probeLighting}
${lighting}
${drifting}
${street ? streetFacing : ''}

// Finished sky and unlit overlays own only the first attachment. A stale
// surface underneath a completed pixel must never start a lighting path.
fn painted(rgb: vec3f, p: vec3f, d: vec3f, distanceM: f32, open: bool) -> vec3f {
  var light = adopted(rgb);
  if (!open) { light *= uniforms.shown; }
  let thick = murk()-.25;
  if (uniforms.airMass.x>0. && (thick>0. || uniforms.dust.x+uniforms.fogBank.x>0.)) {
    let path = across(p,d,distanceM,open);
    if (thick>0.) {
      var depth = skyPath(d.y);
      if (!open) { depth = airPath(path,uniforms.airMass.w,.00074,false); }
      light = mix(path.fog+uniforms.sunLight*.012,light,exp(-thick*depth));
    }
    light = throughDust(light,path,open);
  }
  return encode(light);
}
fn inspect(s: Surface, environment: Light, base: vec3f, ao: f32, glow: vec3f) -> vec4f {
  let view = uniforms.view;
  if (view<1.5) { return vec4f(encode(base),1.); }
  if (view<2.5) { return vec4f(s.n*.5+.5,1.); }
  if (view<3.5) { return vec4f(encode(environment.diffuse),1.); }
  if (view<4.5) { return vec4f(encode(environment.specular),1.); }
  if (view<5.5) { return vec4f(vec3f(environment.sun),1.); }
  if (view<6.5) { return vec4f(s.rough,s.metal,ao,1.); }
  return vec4f(glow,1.);
}

fn illuminate(q: vec2i) -> vec4f {
  let drawn = textureLoad(emission,q,0);
  let material = textureLoad(surfaceMeta,q,0);
  let code = i32(material.a*255.+.5);
  let kind = code&7;
  let ship = code/8==1;
  let z = textureLoad(depthMap,q,0);
  let depth = select(metres(z),-16.*drawn.a,drawn.a<0.);
  let ray = eyeRay((vec2f(q)+.5)/uniforms.full,depth);
  let p = uniforms.observer[3].xyz+ray;
  let distanceM = max(length(ray),1e-6);
  let v = -ray/distanceM;
  ${traced ? 'let plain = normalize(cross(dpdx(ray),dpdy(ray))+1e-9);' : ''}
  if (kind==0 || drawn.a>.5) {
    return vec4f(painted(drawn.rgb,p,-v,distanceM,kind==0 && z>=.999999),1.);
  }

  let n = normalOf(textureLoad(surfaceNormal,q,0));
  let base = textureLoad(surfaceBase,q,0);
  let albedo = base.rgb*base.rgb;
  let rough = max(.03,base.a);
  let metal = material.r;
  let ao = material.b;
  let nv = clamp(dot(n,v),select(.02,.5,kind==3),1.);
  let f0 = select(mix(vec3f(.04),albedo,metal),vec3f(metal),kind==5);
  let body = albedo*(1.-metal);
  let s = Surface(p,n,v,body,f0,depth,rough,metal,nv,kind,ship);
  var indirectLight = indirect(q,s${traced ? ',plain' : ''});
  ${street ? `
  // Use the authored body and window normals, never the frame's
  // stochastic path direction. Widen the lobe on curved panel edges.
  if ((code==${8 * restless + 1} || code==${8 * restless + 2}) && distanceM<39. && rough<.50 && nv>.046) {
    let end = vec2i(uniforms.full)-1;
    let dx = normalOf(textureLoad(surfaceNormal,min(end,q+vec2i(1,0)),0))-n;
    let dy = normalOf(textureLoad(surfaceNormal,min(end,q+vec2i(0,1)),0))-n;
    let width = min(.147,sqrt(max(dot(dx,dx),dot(dy,dy))));
    let sigma = clamp(.77*rough,.075,.3);
    let cone = sqrt(sigma*sigma+1.26*width);
    ${traced ? `
    // Reject an occluder only when measured on this receiver. A
    // neighbouring ship or road pixel cannot eclipse a thin mullion.
    let zGuide = textureLoad(guideMap,q/2,0).z;
    let reach = select(123.,textureLoad(mirrorMap,q/2,0).a,abs(zGuide-depth)<.035*depth);
    ` : 'let reach = 123.;'}
    let coat = streetElevation(p+.014*n,reflect(-v,n),cone,reach);
    let share = coat.a*uniforms.blockShare*(1.-smoothstep(21.,39.,distanceM))
        *(1.-smoothstep(.30,.50,rough))*(1.-.55*smoothstep(.198,.423,cone));
    indirectLight.specular = mix(indirectLight.specular,coat.rgb,share*select(.82,.93,kind==2));
  }
  ` : ''}
  // A nearly black probe can erase the ship against a lit settlement.
  // Bound the incoming light, before applying material, occlusion or fog.
  // Keep the cockpit, daylight and orbital background on measured light.
  if (ship && uniforms.shown<.42 && uniforms.airMass.x>0.) {
    let night = (1.-smoothstep(.09,.42,uniforms.shown))*smoothstep(1.65,4.,distanceM);
    let up = saturate(.5+.5*n.y);
    let vault = mix(vec3f(.029,.021,.018),vec3f(.084,.124,.195),up*up);
    let horizon = 1.-smoothstep(.0,.85,abs(reflect(-v,n).y));
    let rim = mix(.38,1.25,horizon);
    indirectLight.diffuse = max(indirectLight.diffuse,vault*night);
    indirectLight.specular = max(indirectLight.specular,night*rim*vec3f(.097,.122,.167));
  }
  if (uniforms.view>.5) { return inspect(s,indirectLight,albedo,ao,drawn.rgb); }

  var open = indirectLight.sun;
  if (open>0.) { open *= cloudShade(uniforms.cloudLens+ray*.001,uniforms.sunward); }
  let edge = mix(1.,.2,smoothstep(.35,.85,rough)*(1.-metal));
  var solar = vec3f(0.);
  let sun = open*material.g;
  if (sun>0.) { solar = uniforms.sunLight*sun*direct(s,edge); }
  var light = decode(drawn.rgb)*select(uniforms.kindled,.04,kind==4)+solar;
  let diffuse = indirectLight.diffuse;
  if (kind==3) {
    let other = uniforms.sunLight*open*(1.-material.g)*max(.15,uniforms.sunward.y+.2);
    light += leafDeep(body)*(other+3.1416*diffuse*(1.-ao));
    if (uniforms.skyMips>0.) {
      let ratio = clamp((brightness(-n)+.02)/(brightness(n)+.02),0.,6.);
      light += body*diffuse*ao*ao*leafThin(body)*.5*ratio;
    }
  }
  // Baked lamps on a building and projected lamps on the ground describe
  // the same light. Mobile lamps are independent.
  if (uniforms.pooled>.5) { light = max(light,poolLight(q,s)*mix(1.,ao,.5)); }
  if (uniforms.lamps>.5) { light += lampsAt(s)*mix(1.,ao,.5); }
  let beforeSky = light;
  light += body*diffuse*ao;
  if (ship) { light += hotHull(s,ao); }
  light += indirectLight.specular*reflection(s,edge,ao);

  var alpha = 1.;
  if (uniforms.creepAt.w>0.) {
    let lit = clamp((beforeSky-solar)/max(body,vec3f(.12)),vec3f(0.),vec3f(30.));
    let low = creepOver(s,distanceM,code<8 && (kind==1 || kind==4),mix(1.,indirectLight.sun,.7),lit);
    light = light*low.a+low.rgb;
    alpha = low.a;
  }
  if (uniforms.airMass.x>0.) {
    let path = across(p,-v,distanceM,false);
    return vec4f(encode(throughAir(throughDust(light,path,false),path)),alpha);
  }
  let fog = uniforms.fogDensity*distanceM;
  return vec4f(mix(adopt(uniforms.fogTint),encode(light),exp(-fog*fog)),alpha);
}
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  fragmentOutputs.color = illuminate(vec2i(input.position.xy));
}
`

/** A single declaration of the resources used by both gameplay and the
 * inspection cameras. Babylon appends its scale uniform to each new list. */
export function shadeStage(traced: boolean, street = false) {
  return {
    fragmentShader: shadeShader(traced, street),
    uniformNames: [
      ...(street ? ['blockFrame', 'blockRow', 'blockField', 'blockShare'] : []),
      'lens', 'clip', 'observer', 'full', 'sunward', 'sunLight', 'fogTint', 'skyMips', 'shown',
      'kindled', 'pooled', 'fogDensity', 'airMass', 'overview', 'dust', 'dustTone', 'fogBank',
      'whirls', 'whirlTurn', 'view', 'toShip', 'skinK', 'stream', 'entryFilm', 'lamps', 'lampFrom', 'lampTo', 'lampPair',
      'lampColor', 'lampBounds', 'creepAt', 'creepWind', 'creepRun', 'creepWay', 'creepShift', 'creepLifts',
      'creepJet', 'creepBlown', 'cloudBody', 'cloudStyle', 'cloudKind', 'cloudLens',
    ],
    samplerNames: [
      'depthMap', 'emission', 'surfaceNormal', 'surfaceBase', 'surfaceMeta',
      ...(traced ? ['bounceMap', 'mirrorMap'] : []),
      'guideMap', 'sky', 'pools', 'poolWays', 'cloudMap', 'creepMap', 'creepGrain',
    ],
  }
}
