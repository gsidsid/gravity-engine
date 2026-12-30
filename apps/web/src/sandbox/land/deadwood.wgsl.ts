import { blend, fading } from '../view/detail.ts'
import { forms } from '../view/forms.ts'
import { curveWGSL } from './curve.ts'
import { natural } from './foliage.wgsl.ts'
import { leafSurface, skylight } from './planting.wgsl.ts'

const shared = /* wgsl */ `
uniform world: mat4x4f;
uniform climateAir: vec3f;
varying body: vec3f;
varying facing: vec3f;
varying ground: vec3f;
varying eye: vec3f;
varying grainAt: vec2f;
varying interval: vec3f;
flat varying pigment: vec3f;
`

const handover = forms.wood.forms[0].until
const vertexSource = /* wgsl */ `
${shared}
${skylight}
uniform worldViewProjection: mat4x4f;
uniform cameraPosition: vec3f;
${curveWGSL}
uniform detailGrain: f32;
uniform woodFrame: f32;
uniform woodPixel: f32;
attribute position: vec3f;
attribute normal: vec3f;
attribute uv: vec2f;
attribute stand: vec4f;
attribute site: vec4f;
attribute measure: vec2f;
attribute foot: vec4f;
attribute tip: vec4f;

fn stays(px: f32) -> f32 {
  return smoothstep(${fading.to}.,${fading.from}.,px);
}

fn place() {
  let stand = vertexInputs.stand;
  let site = vertexInputs.site;
  let measure = vertexInputs.measure;
  let foot = vertexInputs.foot;
  let tip = vertexInputs.tip;
  let position = vertexInputs.position;
  let world = uniforms.world;
  let eye = uniforms.cameraPosition - (world*vec4f(stand.xyz,1.)).xyz;
  let d = max(.0001,length(eye));
  let pixel = max(1e-6,d*uniforms.detailGrain);
  let extent = abs(measure.x)*site.x/pixel;
  let first = smoothstep(${handover}.,${handover*blend}.,extent);
  var last = stays(extent);
  if (measure.x < 0.) { last = min(last,stays(distance(foot.xyz,tip.xyz)*site.x/pixel)); }
  let card = foot.w > 0.;
  if (select(first <= 0.,first >= last,card)) { return; }

  let c = cos(stand.w);
  let s = sin(stand.w);
  let turn = mat3x3f(c,0.,s,0.,1.,0.,-s,0.,c);
  let ready = max(1. - smoothstep(48.,96.,d),smoothstep(0.,12.,uniforms.woodFrame - measure.y));
  var q: vec3f;
  if (card) {
    let v = transpose(mat3x3f(world[0].xyz,world[1].xyz,world[2].xyz))*(eye/d);
    let axis = turn*normalize(tip.xyz - foot.xyz);
    var right = cross(v,axis);
    if (dot(right,right) < .00001) { right = cross(v,select(vec3f(0.,0.,1.),vec3f(0.,1.,0.),abs(v.y) < .9)); }
    right = normalize(right);
    let t = position.y;
    let r = mix(foot.w,tip.w,t)*site.x;
    let wide = max(r,max(.65*uniforms.woodPixel,.52*uniforms.detailGrain)*d);
    // An end-on trunk still has a cap. Widen a subpixel stem only as
    // much as necessary, and reduce its coverage by the same ratio.
    q = turn*mix(foot.xyz,tip.xyz,t)*site.x;
    q += wide*(position.x*right + (2.*t - 1.)*abs(dot(axis,v))*cross(right,v));
    vertexOutputs.interval = vec3f(first*ready,mix(first,last,r/wide)*ready,1.);
    vertexOutputs.facing = normalize(v + 1.4*position.x*right);
  } else {
    q = turn*position*site.x;
    vertexOutputs.interval = vec3f(0.,first*ready,0.);
    vertexOutputs.facing = turn*vertexInputs.normal;
    vertexOutputs.grainAt = vertexInputs.uv;
  }
  var p = stand.xyz + q;
  vertexOutputs.body = q;
  vertexOutputs.ground = p;
  vertexOutputs.pigment = vec3f(skylight(site.yz),site.w);
  let plane = (world*vec4f(p,1.)).xz;
  p.y -= fall(plane);
  vertexOutputs.eye = uniforms.cameraPosition - (world*vec4f(p,1.)).xyz;
  vertexOutputs.position = uniforms.worldViewProjection*vec4f(p,1.);
}

@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  vertexOutputs.position = vec4f(2.,2.,2.,1.);
  place();
}
`

const fragmentSource = /* wgsl */ `
${shared}
${natural}
${leafSurface}
var grit: texture_2d<f32>;
var gritSampler: sampler;

@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let interval = fragmentInputs.interval;
  let body = fragmentInputs.body;
  let facing = fragmentInputs.facing;
  let ground = fragmentInputs.ground;
  let pigment = fragmentInputs.pigment;
  let own = pigment.z;
  let uv = fragmentInputs.grainAt;
  let q = select(uv,body.xz*2.,uv.x < -.5);
  let dx = dpdx(q);
  let dy = dpdy(q);
  let site = ground.xz*.37 + ground.y*.23;
  let sx = dpdx(site);
  let sy = dpdy(site);
  let grain = fract(52.982*fract(dot(floor(fragmentInputs.position.xy),vec2f(.06711056,.00583715))));
  if (grain < interval.x || grain >= interval.y) { discard; }

  // Keep a single world-space sample for the waterline on distant
  // trunks. The mesh alone resolves fibres, splinters and bark relief.
  let spot = textureSampleGrad(grit,gritSampler,site,sx,sy).b;
  var n = normalize(facing);
  var fibre = vec3f(.5);
  var wood = .5f;
  var cracks = 0.f;
  var fine = 1.f;
  if (interval.z < .5) {
    if (!fragmentInputs.frontFacing) { n = -n; }
    let a = vec2f(2.6,.31);
    let b = vec2f(.7,.13);
    let c = vec2f(11.,1.15);
    fibre = textureSampleGrad(grit,gritSampler,q*a + own,dx*a,dy*a).rgb;
    let wide = textureSampleGrad(grit,gritSampler,q*b + own*3.1,dx*b,dy*b).rgb;
    let hair = textureSampleGrad(grit,gritSampler,q*c + own*5.3,dx*c,dy*c).rgb;
    let close = 1. - smoothstep(3.,14.,length(fragmentInputs.eye));
    fibre = mix(fibre,.55*fibre + .45*hair,close);
    let across = normalize(cross(vec3f(0.,1.,.01),n) + 1e-4);
    n = normalize(n + across*((fibre.r - .5)*2.6 + (wide.r - .5)*1.5) + vec3f(0.,1.,0.)*(fibre.g - .5)*.35);
    cracks = (1. - smoothstep(.3,.5,fibre.b))*(1. - smoothstep(.35,.62,wide.b));
    wood = wide.b;
    fine = (1. - .6*cracks)*(1. + .9*close*(hair.b - .5));
  }

  let dry = saturate(.5 + 1.3*(fibre.b - .5) + .8*(wood - .5) + .4*(own - .5));
  var tone = mix(vec3f(.3,.27,.235),vec3f(.52,.49,.45),dry);
  tone = mix(tone,vec3f(.27,.2,.13),.6*smoothstep(.45,.65,spot))*fine;
  let high = body.y + .12*(spot - .5) + .05*(fibre.b - .5);
  let soaked = 1. - smoothstep(.03,.11,high);
  let belt = (1. - smoothstep(.16,.42,high))*(1. - soaked);
  tone = mix(tone,vec3f(.16,.17,.085)*(.7 + .6*fibre.b),.7*belt);
  let moss = smoothstep(.35,.8,facing.y + .9*(spot - .5))*(1. - soaked)*(1. - smoothstep(1.2,3.,high));
  tone = mix(tone,mix(vec3f(.17,.22,.07),vec3f(.3,.36,.12),fibre.b),.85*moss);
  tone *= 1. - .55*soaked;
  let rough = mix(mix(.86,.95,moss),.68,soaked);
  let sky = pigment.y*(1. - .55*cracks)*mix(.55,1.,smoothstep(-.1,.5,body.y));
  leafSurface(n,natural(tone),rough,vec2f(pigment.x,sky),false,0.);
}
`

export const deadwoodSurface = { vertexSource, fragmentSource }
