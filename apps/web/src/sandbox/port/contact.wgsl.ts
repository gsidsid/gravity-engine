const vertex = /* wgsl */ `
attribute position: vec3f;
attribute uv: vec2f;
uniform worldViewProjection: mat4x4f;
varying away: f32;
`
const fragment = /* wgsl */ `
uniform air: f32;
varying away: f32;
`

export const footprint = {
  vertexSource: /* wgsl */ `
${vertex}
attribute strength: f32;
varying field: vec3f;
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  vertexOutputs.position = uniforms.worldViewProjection*vec4f(input.position,1.);
  vertexOutputs.field = vec3f(input.uv,input.strength);
  vertexOutputs.away = vertexOutputs.position.w;
}
`,
  fragmentSource: /* wgsl */ `
${fragment}
varying field: vec3f;
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let a = max(abs(input.field.xy)-.19,vec2f(0.));
  let mask = 1.-smoothstep(.014,.771,length(a));
  let fade = 1.-smoothstep(.12,.46,length(fwidth(input.field.xy)));
  fragmentOutputs.color = vec4f(.033,.044,.051,mask*mask*input.field.z*fade*exp(-uniforms.air*input.away));
}
`,
}

const truck = /* wgsl */ `
varying lowBeam: vec4f;
varying centers: vec4f;
varying local: vec2f;
varying body: vec3f;
`

export const dipped = {
  vertexSource: /* wgsl */ `
${vertex}
${truck}
attribute chassis: vec3f;
attribute axle: vec4f;
attribute cone: vec4f;
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  vertexOutputs.local = input.uv;
  vertexOutputs.body = input.chassis;
  vertexOutputs.centers = input.axle;
  vertexOutputs.lowBeam = input.cone;
  vertexOutputs.position = uniforms.worldViewProjection*vec4f(input.position,1.);
  vertexOutputs.away = vertexOutputs.position.w;
}
`,
  fragmentSource: /* wgsl */ `
${fragment}
${truck}
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let x = abs(input.local.x);
  let z = input.local.y;
  let width = input.body.x;
  let nose = input.body.y;
  let tail = input.body.z;
  let d = vec2f(.93*x/width,(2.*z-nose-tail)/(nose-tail));
  var occlusion = .77*exp(-.49*dot(d,d))*(1.-smoothstep(.87,1.24,abs(d.y)));
  let stations = abs(input.centers-z);
  var gap = min(min(stations.x,stations.y),min(stations.z,stations.w));
  if (input.centers.w > 95.) { gap = max(0.,max(input.centers.x-z,z-input.centers.y)); }
  let patchDist = vec2f(x-input.lowBeam.w,gap);
  let hard = 1.-smoothstep(.154,.34,length(patchDist*vec2f(1.,1.19)));
  let penumbra = exp(-3.5*dot(patchDist,patchDist));
  occlusion = 1.-(1.-occlusion)*(1.-hard*.94)*(1.-penumbra*.674);
  let k = clamp(z-nose+.07,0.,18.);
  let u = (x-width+.387-.083*k)/(.516+.271*k);
  let head = exp(-u*u)*smoothstep(-.6,1.23,z-nose)*(1.-smoothstep(2.1,17.,k));
  let rear = vec2f(x-width+.349,z-tail+.023);
  let stop = exp(-1.1*rear.x*rear.x-.572*rear.y*rear.y);
  let spill = head*input.lowBeam.rgb+stop*vec3f(.244,.036,.009);
  fragmentOutputs.color = vec4f(spill,occlusion)*exp(-uniforms.air*input.away);
}
`,
}
