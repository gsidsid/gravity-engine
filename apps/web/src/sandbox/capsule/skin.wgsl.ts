import { hotSkin } from '../light/heat.wgsl.ts'
import { encodeNormal } from '../light/normal.wgsl.ts'
import { wear } from '../light/wear.wgsl.ts'
import { lettering } from '../light/ink.wgsl.ts'
import { ablator } from './ablator.wgsl.ts'

const surface = /* wgsl */ `
varying local: vec3f;
varying outward: vec3f;
varying finish: vec4f;
varying paint: vec4f;
`

const vertexSource = /* wgsl */ `
attribute position: vec3f;
attribute normal: vec3f;
attribute color: vec4f;
attribute uv: vec2f;
attribute uv2: vec2f;
uniform worldViewProjection: mat4x4f;
${surface}
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  vertexOutputs.local = input.position;
  vertexOutputs.outward = input.normal;
  vertexOutputs.paint = input.color;
  vertexOutputs.finish = vec4f(input.uv,input.uv2);
  vertexOutputs.position = uniforms.worldViewProjection*vec4f(input.position,1.);
}
`

const fragmentSource = /* wgsl */ `
${surface}
uniform world: mat4x4f;
uniform hullReveal: f32;
uniform heat: f32;
uniform shield: f32;
uniform failed: f32;
${wear}
${encodeNormal}
${lettering}
${hotSkin}
${ablator}

// The exposed face radiates the incident flux even as the skin beneath
// stays near the ablation point. Only add light beyond the hot skin.
fn scorching(p: vec3f, n: vec3f, ship: bool, lag: f32) -> vec3f {
  if (ship && uniforms.entryFilm.x>0.) {
    // The coating shares the live flow with the rest of the ship.
    // Only the lab article needs a simulated incident flux.
    if (!heated()) { return vec3f(0.); }
    return embers(skinHeat(p,n,.5)*(1.+lag));
  }
  let c = dot(n,select(vec3f(1.,0.,0.),uniforms.stream.xyz,ship));
  let portion = .05+select(.04*c,.95*pow(max(c,0.),1.5),c>0.);
  let flux = uniforms.heat*uniforms.heat*1.27e6*portion;
  let t = pow(flux/5.1e-8+4e9,.25);
  return embers((t-.45*max(0.,t-1150.))*(1.+lag));
}

@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  if (uniforms.hullReveal<=0.) { discard; }
  let p = input.local;
  let ship = p.x>5.;
  let px = .5*(length(dpdx(p))+length(dpdy(p)));
  let uv = input.finish.xy*vec2f(1.,8.);
  let dx = dpdx(uv);
  let dy = dpdy(uv);
  var rough = input.finish.z;
  let kind = input.finish.w;
  var albedo = pow(max(input.paint.rgb,vec3f(0.)),vec3f(2.2));
  if (uv.x>=0.) {
    let mark = readPrint(inkMap,inkFar,inkFarSampler,uniforms.inkGrid,uniforms.inkPlace,vec2f(384.,80.),uv,dx,dy);
    if (mark.a<.36) { discard; }
    albedo = mark.rgb/mark.a;
    rough = .51;
  }
  var normal = normalize(input.outward);
  var alloy = min(.95,kind);
  var ao = input.paint.a;
  var solid = 1.f;
  var glow = vec3f(0.);
  var scorch = vec3f(0.);
  if (kind>6.5) {
    let pole = smoothstep(.02,.14,length(p.yz));
    normal = normalize(mix(vec3f(1.,0.,0.),normal,pole));
    let form = select(vec3f(.72,.86,.118),vec3f(10.98,1.62,.232),ship);
    let a = ablatorAt(p,normal,form,uniforms.shield,px);
    albedo = a.albedo;
    rough = a.rough;
    alloy = 0.;
    ao = mix(1.,ao,pole)*a.ao;
    scorch = scorching(p,normalize(normal+a.bump*.35),ship,a.lag)*(.5+.5*ao);
    normal = normalize(normal+a.bump);
  } else if (kind>3.5) {
    glow = albedo*(1.-uniforms.failed)*6.;
    albedo = vec3f(.1);
    rough = .3;
    alloy = 0.;
  } else if (kind>2.5) {
    albedo = vec3f(.01,.013,.016);
    rough = .03;
    alloy = 0.;
    solid = 2.;
  } else {
    let broad = weathered(p*select(vec3f(7.,9.,9.),vec3f(3.1,3.7,3.7),ship),px*3.5);
    var fine = .5f;
    if (px<.012) { fine = mix(mottling(p*vec3f(170.,96.,96.)),.5,smoothstep(.002,.012,px)); }
    let spill = (1.-uniforms.shield)*select(smoothstep(-.6,1.05,p.x),smoothstep(9.9,11.,p.x),ship);
    let baked = saturate(spill*1.2+(broad-.5)*.5*step(.001,spill));
    let proud = select(smoothstep(.2,1.05,p.x),smoothstep(10.2,11.4,p.x),ship);
    if (uniforms.heat*proud>.01) { scorch = proud*scorching(p,normal,ship,-.05+.12*(broad-.5)); }
    if (kind>=1.5) {
      let q = p*34.;
      normal = normalize(normal+(vec3f(mottling(q),mottling(q+17.),mottling(q+41.))-.5)*.9);
      alloy = .95;
    }
    let metal = step(.5,alloy);
    let soot = smoothstep(.35,1.,baked+.35*(broad-.5))*(1.-.45*metal);
    albedo *= mix(vec3f(1.),temper(baked),metal);
    albedo = mix(albedo,vec3f(.028,.025,.023),soot*.8)*(.9+.2*broad)*(.95+.1*fine);
    rough = clamp(rough+.16*(broad-.5)+.1*(fine-.5)+.3*soot,.12,.95);
    alloy *= 1.-.8*soot;
  }
  let n = normalize((uniforms.world*vec4f(normal,0.)).xyz);
  let nx = dpdx(n);
  let ny = dpdy(n);
  rough = sqrt(sqrt(saturate(rough*rough*rough*rough+min(.18,.25*(dot(nx,nx)+dot(ny,ny))))));
  ao = mix(.5,1.,ao);
  albedo = mix(albedo,vec3f(.02),uniforms.failed*.6);
  if (heated()) {
    scorch -= embers(skinHeat(p,normal,.5)*(1.+.05*(1.-ao)))*(1.-.3*alloy);
  }
  fragmentOutputs.fragData0 = vec4f(pow(glow+max(vec3f(0.),scorch),vec3f(1./2.2)),0.);
  fragmentOutputs.fragData1 = encodeNormal(n);
  fragmentOutputs.fragData2 = vec4f(sqrt(clamp(albedo,vec3f(0.),vec3f(.92))),rough);
  fragmentOutputs.fragData3 = vec4f(alloy,1.,ao,(solid+8.)/255.);
}
`
export const thermalSkin = { vertexSource, fragmentSource }
