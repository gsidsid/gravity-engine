import { curveWGSL } from '../land/curve.ts'
import { lampPulse } from '../light/pulse.wgsl.ts'
import { surfaceNoise } from '../light/noise.wgsl.ts'

export const viewFrame = /* wgsl */ `
attribute position: vec3f;
uniform worldView: mat4x4f;
uniform projection: mat4x4f;
`

const lens = /* wgsl */ `
varying q: vec2f;
varying energy: vec3f;
`

export const apronOptics = {
  vertexSource: /* wgsl */ `
${curveWGSL}
attribute position: vec3f;
uniform world: mat4x4f;
uniform view: mat4x4f;
uniform projection: mat4x4f;
${lens}
attribute color: vec3f;
attribute uv: vec4f;
uniform t: f32;
${lampPulse}
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  var point = uniforms.world * vec4f(input.position, 1.);
  point.y -= fall(point.xz);
  let p = uniforms.view * point;
  let mode = input.uv.w;
  let level = select(lampLevel(mode,uniforms.t),.046,mode < 0.);
  let range = -p.z;
  let size = input.uv.z + clamp(range*.0084-input.uv.z,0.,21.);
  let fog = exp(-.000000173*range*range);
  vertexOutputs.q = input.uv.xy;
  vertexOutputs.energy = input.color*(level*fog);
  vertexOutputs.position = uniforms.projection * (p+vec4f(input.uv.xy*size,min(.144,size*.057),0.));
}
`,
  fragmentSource: /* wgsl */ `
${lens}
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let d = dot(input.q,input.q);
  let glow = .155*exp(-5.1*d)+.694*exp(-35.*d)+2.73*exp(-132.*d);
  fragmentOutputs.color = vec4f(input.energy*glow,1.);
}
`,
}

export const warningOptics = {
  vertexSource: /* wgsl */ `
${viewFrame}
${lens}
attribute uv: vec2f;
uniform bearing: vec4f;
uniform beam: vec4f;
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  let p = input.position;
  let bearing = uniforms.bearing;
  var d = select(bearing.xy,-bearing.xy,p.z>0.);
  if (p.x*p.z < 0.) { d = vec2f(-d.y,d.x); }
  let view = uniforms.worldView;
  let axis = view[0].xyz*d.x + view[2].xyz*d.y;
  let a = p.xz*uniforms.beam.xy;
  let bulb = (view*vec4f(a.x,0.,a.y,1.)).xyz+axis*.51*bearing.z;
  let range = max(1.,length(bulb));
  let alignment = max(0.,dot(normalize(axis),-bulb/range));
  let facing = pow(alignment,39.);
  let haze = exp(-range*uniforms.beam.w);
  let lamp = p.y < .5;
  let offset = select(.61*(exp(.132*p.y)-1.),0.,lamp);
  let cone = .293+offset*.132;
  let footprint = max(.314*bearing.z,.0032*range);
  let radius = select(cone*2.35*bearing.z,footprint*9.,lamp);
  let scatter = .54/(1.+.007*offset*offset);
  let flux = select(scatter*(.51+1.27*facing),.43+1.62*alignment+3.9*facing,lamp);
  vertexOutputs.energy = vec3f(flux*haze*bearing.w,select(0.,1.,lamp),facing);
  vertexOutputs.q = input.uv;
  let at = bulb+offset*axis*bearing.z+vec3f(input.uv*radius,0.);
  vertexOutputs.position = uniforms.projection*vec4f(at,1.);
}
`,
  fragmentSource: /* wgsl */ `
${lens}
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let r2 = dot(input.q,input.q);
  let halo = exp(-5.2*r2)*.21;
  let spike = exp(-abs(input.q.y)*72.-abs(input.q.x)*3.6)*input.energy.z;
  let glow = halo+spike+1.32*exp(-42.*r2)+2.8*exp(-126.*r2);
  let strength = mix(exp(-6.18*r2)*.34,glow,input.energy.y)*input.energy.x;
  fragmentOutputs.color = vec4f(vec3f(1.,.095,.018)*strength,1.);
}
`,
}

const plume = /* wgsl */ `
varying q: vec2f;
varying parcel: vec4f;
`

export const ventOptics = {
  vertexSource: /* wgsl */ `
${viewFrame}
${plume}
attribute uv: vec3f;
attribute uv2: vec2f;
uniform phase: f32;
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  let age = fract(uniforms.phase+input.uv.z+input.uv2.y);
  let theta = input.uv.z*329.867;
  let spread = 1.73+age*21.2*age+age*9.9;
  var drift = vec3f(17.*age*age,30.*age-10.*age*age,-11.*age*age);
  drift += spread*.29*vec3f(cos(theta),sin(theta*3.),sin(theta));
  let p = uniforms.worldView*vec4f(input.position+drift*input.uv2.x,1.);
  let rot = theta+age*1.83;
  vertexOutputs.q = mat2x2f(cos(rot),-sin(rot),sin(rot),cos(rot))*input.uv.xy;
  vertexOutputs.parcel = vec4f(age,input.uv.z,-p.z,input.uv.y);
  vertexOutputs.position = uniforms.projection * (p+vec4f(input.uv.xy*spread*input.uv2.x,0.,0.));
}
`,
  fragmentSource: /* wgsl */ `
${plume}
${surfaceNoise}
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let r2 = dot(input.q,input.q);
  if (r2>1.) { discard; }
  let age = input.parcel.x;
  let x = 3.13*input.q+vec2f(input.parcel.y*113.7,age*1.2);
  let fog = .56*noise(x)+.32*noise(2.44*x+age)+.12*noise(x*6.4);
  var alpha = smoothstep(.09,.65,fog-r2*.48)*(1.-smoothstep(.42,1.,r2));
  alpha *= .211*(1.-age)*smoothstep(0.,.026,age)*smoothstep(0.,.12,1.-age);
  alpha *= smoothstep(3.,31.,input.parcel.z)*(1.-smoothstep(1270.,2870.,input.parcel.z));
  let vapor = mix(vec3f(.48,.54,.57),vec3f(.97,.94,.88),.62+.47*input.parcel.w);
  fragmentOutputs.color = vec4f(vapor,alpha);
}
`,
}
