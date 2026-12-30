import { cameraLens, aerialDepth } from '../light/camera.wgsl.ts'
import { planetResponse } from '../light/response.wgsl.ts'
import { iceLight, cloudOnto, softView } from './air.wgsl.ts'

/** Composite the same cloud column and high ice that appear in the sky.
 * The far end is clipped independently to the local mesh and the globe. */
export const cloudsOverShader = /* wgsl */ `
varying vUV: vec2f;
uniform landView: mat4x4f;
uniform cloudView: mat4x4f;
uniform landReach: vec3f;
uniform sunward: vec3f;
uniform cloudy: f32;
uniform aloft: f32;
uniform planetKm: f32;
var depthMap: texture_depth_2d;
var surfaceMeta: texture_2d<f32>;
var landLight: texture_2d<f32>;
var landLightSampler: sampler;
var cloudLight: texture_2d<f32>;
var cloudLightSampler: sampler;
var cloudAway: texture_2d<f32>;
var cloudAwaySampler: sampler;
${cameraLens}
${aerialDepth}
${planetResponse}
${iceLight}
${cloudOnto}
${softView}

fn cloudColor(light: vec3f, body: f32) -> vec3f {
  return adopt(sqrt(max(light,vec3f(0.))/body));
}

@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let p = vec2i(input.position.xy);
  let z = textureLoad(depthMap,p,0);
  var open = z>=1.;
  if (open) {
    if (uniforms.cloudy<.5 || uniforms.airMass.x<=0. || murk()<=.25) { discard; }
    // A last row of sea can round to far depth and retain its surface code.
    open = textureLoad(surfaceMeta,p,0).a==0.;
  }
  let ray = eyeRay(input.vUV,metres(z));
  let km = length(ray)*.001;
  if (km<=.08) { discard; }
  let up = ray.y*.001/km;
  var share = 0.;
  var planet = vec3f(0.);
  var land = 0.;
  let reach = uniforms.landReach;
  if (!open && reach.z>0. && km>reach.x && textureLoad(surfaceMeta,p,0).a<7.5/255.) {
    let there = uniforms.landView*vec4f(ray,0.);
    if (there.w>0. && all(abs(there.xy)<=vec2f(there.w))) {
      share = reach.z*smoothstep(reach.x,reach.y,km);
      let lit = textureSampleLevel(landLight,landLightSampler,there.xy/there.w*.5+.5,0.);
      planet = adopt(film(lit.rgb));
      land = uniforms.planetKm/max(1e-5,lit.a);
    }
  }
  var color = vec3f(0.);
  var alpha = 0.;
  let there = uniforms.cloudView*vec4f(ray,0.);
  if (uniforms.cloudy>.5 && there.w>0.) {
    let spot = there.xy/there.w*.5+.5;
    let bank = softView(cloudLight,cloudLightSampler,spot);
    if (bank.a<.996) {
      if (open) {
        // The sky already contained this cloud before the haze dimmed
        // it. Restore exactly its missing share and keep clear gaps.
        let lost = 1.-exp(-skyPath(up)*(murk()-.25));
        let body = min(1.,1.-bank.a);
        let missing = body*lost;
        let add = missing/max(.0001,1.-body+missing);
        fragmentOutputs.color = vec4f(cloudColor(bank.rgb,body),add);
        return fragmentOutputs;
      }
      let far = softView(cloudAway,cloudAwaySampler,spot).rgb;
      let ice = iceLight(uniforms.sunward.y);
      if (share>0.) {
        let seen = cloudOnto(bank,far,ice,up,uniforms.aloft,land,uniforms.planetKm);
        let body = 1.-seen.a;
        if (body>=.004) { planet = mix(planet,cloudColor(seen.rgb,body),body); }
      }
      if (share<1.) {
        let seen = cloudOnto(bank,far,ice,up,uniforms.aloft,km,uniforms.planetKm);
        let body = 1.-seen.a;
        if (body>=.004) {
          alpha = (1.-share)*body*(1.-.68*detailThroughAir(up,km));
          color = alpha*cloudColor(seen.rgb,body);
        }
      }
    }
  }
  alpha += share;
  if (alpha<=0.) { discard; }
  // ALPHA_COMBINE applies the weight once, to the combined light.
  fragmentOutputs.color = vec4f((color+share*planet)/alpha,alpha);
}
`
