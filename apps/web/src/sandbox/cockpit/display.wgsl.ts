import { surfaceNoise } from '../light/noise.wgsl.ts'
import { sceneResponse } from '../light/response.wgsl.ts'
import { hideRehearsal } from './travel.ts'

const projected = /* wgsl */ `
varying field: vec3f;
varying point: vec3f;
varying face: vec3f;
`

const glass = /* wgsl */ `
${projected}
${surfaceNoise}
${sceneResponse}
uniform light: vec3f;
uniform sky: vec3f;
uniform ambientLight: f32;
uniform reveal: f32;
uniform atDisplay: f32;

// Both displays use the same two footprints. Read the glyphs sharply,
// then sample the low-pass mip for diffusion through the glass. Keep the
// grid and scratches in panel space so motion never slides them over text.
fn laminate(uv: vec2f, beam: vec3f, halo: vec3f, point: vec3f, face: vec3f, amount: f32) -> vec3f {
  let cells = uv*vec2f(523.,301.);
  let scratches = uv*vec2f(118.,653.);
  let dg = fwidth(cells);
  let df = fwidth(scratches);
  if (amount<.001) { return beam; }
  let grit = (hash(floor(cells))-.5)*(1.-smoothstep(.33,.91,max(dg.x,dg.y)));
  let fine = (noise(scratches)-.5)*(1.-smoothstep(.33,.91,max(df.x,df.y)));
  let haze = noise(uv*vec2f(11.,24.))-.5;
  let n = normalize(face+.027*vec3f(.24*haze+.35*grit,fine,-.46*grit));
  let v = normalize(-point);
  let r = reflect(-v,n);
  let rim = pow(1.-saturate(dot(n,v)),4.);
  let slope = dot(r,normalize(vec3f(-.21,.95,.27)));
  let d = (slope-.81)/(.076+.019*fine+.016*haze);
  let roof = smoothstep(.44,.85,r.y)/(1.+d*d);
  let sun = saturate(dot(n,uniforms.light));
  let ambient = uniforms.ambientLight*(.8+.2*sun);
  let env = uniforms.ambientLight*vec3f(.5,.63,.79)*(.12+.72*saturate(dot(r,uniforms.sky)));
  var bounced = vec3f(.0019,.0021,.0022)*(.44+.60*sun+.25*haze+.16*fine);
  bounced += vec3f(.0051,.0054,.0056)*roof*(.51+.49*sun);
  bounced += min(vec3f(.032),env*(.009+.044*rim)*(.89+.25*haze+.17*grit));
  bounced *= .025+.31*ambient;
  let border = min(uv,1.-uv);
  let falloff = (.69+.31*smoothstep(.016,.195,min(border.x,border.y)))*(1.-.46*dot(uv-.5,uv-.5));
  let linear = beam*beam;
  let emission = mix(linear,vec3f(luminance(linear)),.17);
  let light = (emission*(.66+.11*ambient-.14*rim)+halo*halo*.32)*falloff+bounced;
  let mapped = sqrt(max(vec3f(0.),light*(1.+light*.12)/(1.+light)));
  return mix(beam,mapped+.016*grit+.009*fine,amount);
}

fn panelColour(light: vec3f) -> vec3f {
  if (uniforms.atDisplay>.5) { return light; }
  return adopt(light);
}
`

const vertices = /* wgsl */ `
${projected}
attribute position: vec3f;
attribute uv: vec2f;
uniform eyeTransform: mat4x4f;
`

export const telemetry = {
  vertexSource: /* wgsl */ `
${vertices}
attribute normal: vec3f;
uniform worldViewProjection: mat4x4f;
uniform stretch: f32;
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  let p = vec4f(input.position,1.);
  let n = input.normal;
  let x = n.x/(uniforms.stretch*uniforms.stretch);
  vertexOutputs.field = vec3f(input.uv,1.)*(-p.z);
  vertexOutputs.point = (uniforms.eyeTransform*p).xyz;
  vertexOutputs.face = (uniforms.eyeTransform*vec4f(x,n.yz,0.)).xyz;
  vertexOutputs.position = uniforms.worldViewProjection*p;
}
`,
  fragmentSource: /* wgsl */ `
${glass}
uniform panel: f32;
var dataGlass: texture_2d<f32>;
var dataGlassSampler: sampler;
var keyGlass: texture_2d<f32>;
var keyGlassSampler: sampler;
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let reveal = uniforms.reveal;
  ${hideRehearsal}
  let uv = input.field.xy/input.field.z;
  var local = vec2f(fract(uv.x*2.),uv.y);
  var beam = textureSampleBias(dataGlass,dataGlassSampler,uv,.055-.62*uniforms.atDisplay).rgb;
  var halo = textureSampleBias(dataGlass,dataGlassSampler,uv,1.62).rgb;
  let dx = dpdx(uv);
  let dy = dpdy(uv);
  if (uv.x>1.5) {
    let at = uv-vec2f(2.,0.);
    local = vec2f(select(fract(at.x*6.),at.x,at.y>.5),fract(at.y*2.));
    beam = textureSampleGrad(keyGlass,keyGlassSampler,at,.5*dx,.5*dy).rgb;
    halo = textureSampleGrad(keyGlass,keyGlassSampler,at,1.4*dx,1.4*dy).rgb;
  }
  let emitted = beam*(1.-.55*smoothstep(.23,.88,uniforms.panel));
  let glazed = laminate(local,emitted,halo,input.point,normalize(input.face),1.);
  fragmentOutputs.color = vec4f(panelColour(glazed),1.);
}
`,
}

// Interpolate the same homogeneous basis as the pointer inverse. Apply
// lens jitter once, leaving the instrument registered with its backing.
export const maneuver = {
  vertexSource: /* wgsl */ `
${vertices}
uniform anchor: vec4f;
uniform across: vec4f;
uniform down: vec4f;
uniform projection: mat4x4f;
uniform steady: vec2f;
uniform normal: vec3f;
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  vertexOutputs.field = vec3f(input.uv,1.);
  vertexOutputs.point = (uniforms.eyeTransform*vec4f(input.position,1.)).xyz;
  vertexOutputs.face = uniforms.normal;
  let p = uniforms.anchor+input.uv.x*uniforms.across+input.uv.y*uniforms.down;
  vertexOutputs.position = p+vec4f((uniforms.steady-uniforms.projection[2].xy)*p.w,0.,0.);
}
`,
  fragmentSource: /* wgsl */ `
${glass}
uniform expansion: f32;
var chart: texture_2d<f32>;
var chartSampler: sampler;
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let reveal = uniforms.reveal;
  ${hideRehearsal}
  let expansion = uniforms.expansion;
  let seated = 1.-expansion;
  let coords = input.field.xy;
  let offset = coords-.5;
  let uv = coords+.012*seated*offset*(dot(offset,offset)-.10);
  let pixel = textureSampleBias(chart,chartSampler,uv,.13*seated-.56*uniforms.atDisplay);
  let halo = textureSampleBias(chart,chartSampler,uv,1.7).rgb;
  let rgb = mix(vec3f(.012,.028,.044),pixel.rgb,pixel.a);
  let beam = luminance(rgb);
  let traces = rgb+halo*vec3f(.052,.095,.103)*(1.-.57*beam)+vec3f(.001,.018,.022)*beam*(1.-rgb);
  let cell = uv*vec2f(554.,326.);
  let visible = 1.-smoothstep(vec2f(.27),vec2f(.52),fwidth(cell));
  let grid = cos(6.2831853*cell)*visible;
  let image = traces*(1.+.011*grid.x+.016*grid.y);
  let light = laminate(uv,image,halo,input.point,input.face,seated);
  let cut = max(.038-.79*coords.y,.075-.99*(1.-coords.y));
  if (min(coords.x,1.-coords.x)+expansion<cut) { discard; }

  // A soft aperture only while moving between the seat and full focus.
  let transition = 4.*expansion*seated;
  let radius = .06*transition;
  let delta = abs(offset)*vec2f(1.625,1.)-vec2f(.8125,.5)+radius;
  let inside = radius-length(max(delta,vec2f(0.)))-min(max(delta.x,delta.y),0.);
  let softness = max(.0001,.056*transition);
  let coverage = mix(1.,smoothstep(0.,softness,inside),smoothstep(.012,.24,transition));
  if (coverage<.002) { discard; }
  let fringe = max(0.,inside)/softness-.38;
  let sheen = vec3f(.015,.05,.062)*transition*exp(-3.5*fringe*fringe);
  let trace = max(light.r,max(light.g,light.b));
  let cover = mix(1.,.3+.7*smoothstep(.06,.2,trace),seated);
  fragmentOutputs.color = vec4f(panelColour(light*cover+sheen),coverage);
}
`,
}
