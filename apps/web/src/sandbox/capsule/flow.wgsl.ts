import { surfaceNoise } from '../light/noise.wgsl.ts'

const shared = /* wgsl */ `
uniform t: f32;
uniform heat: f32;
varying stream: vec4f;
varying normal: vec3f;
varying sight: vec3f;
varying parcel: vec2f;
`

// Nested surfaces approximate optical thickness across the bow shock.
// The same indexed draw emits camera-facing strands of hot debris.
const vertexSource = /* wgsl */ `
${shared}
attribute position: vec3f;
attribute normal: vec3f;
attribute color: vec4f;
uniform cameraPosition: vec3f;
uniform world: mat4x4f;
uniform worldViewProjection: mat4x4f;
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  var p = input.position;
  let world = uniforms.world;
  let pose = mat3x3f(world[0].xyz,world[1].xyz,world[2].xyz);
  let squares = vec3f(dot(pose[0],pose[0]),dot(pose[1],pose[1]),dot(pose[2],pose[2]));
  let eye = uniforms.cameraPosition-world[3].xyz;
  let c = input.color;
  let t = uniforms.t;
  vertexOutputs.stream = c;
  if (c.w>.5) {
    let age = fract(c.x*12.69+t*(8.+floor(c.x*12.))/6.2831853);
    let travel = max(0.,age-p.x*(.046+.096*c.x));
    let run = 2.5+4.5*fract(c.x*71.1);
    let spread = .59+1.06*fract(c.x*22.21);
    let a = c.y+.103*sin(travel*9.+c.y)*travel;
    let radial = vec2f(cos(a),sin(a));
    let tip = vec3f(1.184-travel*run,radial*(.917+travel*spread));
    let along = vec3f(-run,radial*spread);
    let across = cross(along,eye*pose/squares-tip);
    p = tip+across/max(.001,length(across))*p.y*(.002+.007*c.x)*(1.-p.x*.84);
    vertexOutputs.stream = vec4f(input.position.x,age,c.x,1.);
  } else {
    let wave = sin(c.y*5.+c.z*4.-t*6.)+.52*sin(c.y*13.-c.z*8.+t*14.);
    let ripple = (.006+.011*min(c.z,2.))*smoothstep(.29,1.67,c.z);
    p += wave*ripple*uniforms.heat*vec3f(0.,cos(c.y),sin(c.y));
  }
  vertexOutputs.parcel = p.yz;
  vertexOutputs.normal = pose*(input.normal/squares);
  vertexOutputs.sight = eye-pose*p;
  vertexOutputs.position = uniforms.worldViewProjection*vec4f(p,1.);
}
`

const fragmentSource = /* wgsl */ `
${shared}
${surfaceNoise}
uniform failed: f32;
uniform inside: f32;

@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let stream = input.stream;
  let heat = uniforms.heat;
  if (stream.w>.5) {
    let age = stream.y;
    let k = smoothstep(.22,.86,heat)*(1.+.22*uniforms.failed)*smoothstep(0.,.072,age)
            *(1.-age)*(1.-stream.x)*(.33+1.61*stream.z);
    fragmentOutputs.color = vec4f(mix(vec3f(1.,.29,.039),vec3f(1.,.91,.54),k*.41)*k,1.);
    return fragmentOutputs;
  }
  let layer = stream.x;
  let a = stream.y;
  let d = stream.z;
  let t = uniforms.t;
  let facing = dot(normalize(input.normal),normalize(input.sight));
  let look = select(max(facing,0.),abs(facing),uniforms.inside>.5);
  let fade = 1.-smoothstep(.54+1.1*heat,2.14+4.56*heat,d);
  let opacity = exp(-d*.43)*fade*heat*(1.-layer*.74)*smoothstep(0.,.16,look);
  if (opacity<=0.) { discard; }

  // Carry eddies over the shoulder, periodic across the mesh seam.
  let edge = pow(1.-look*.76,2.);
  let bow = exp(-d*1.47);
  let uv = input.parcel/(.92+.26*layer);
  let age = 1.97*d+dot(uv,uv)*.42;
  let wave = vec2f(cos(3.*t-3.2*age),sin(4.*t-2.7*age));
  let slow = uv*4.6+.54*wave;
  let fold = noise(slow)+.44*noise(2.45*slow+wave);
  let ribs = uv*vec2f(21.,16.)+vec2f(fold*4.5,fold*2.)+wave;
  let wake = noise(ribs)+.48*noise(ribs*vec2f(2.7,3.5)+2.*wave);
  let intensity = .68*fold+.35*wake;
  let tail = smoothstep(.13,.91,d);
  let shift = sin(6.*a+3.*d-t*6.)*.9+.78*cos(11.*a-d*4.+t*8.);
  let u = a+(.012+.018*min(2.,d))*shift;
  let ridge = .5+.5*sin(17.*u+layer*2.+.63*sin(9.*a-d*11.+t*18.)+1.45*wake);
  let fine = .5+.5*sin(43.*u+.97*cos(4.*a+d*6.-t*15.)+1.9*fold);
  let vein = pow(ridge,4.)*(.42+.58*fine)+.35*pow(fine,6.);
  let silk = pow(1.-smoothstep(.012,.26,abs(.85-intensity)),2.);
  let sheets = .28+1.23*smoothstep(.46,1.18,intensity)+.47*silk;
  let hot = (.22*bow+.052+.76*edge)*sheets+tail*((.15+.54*edge)*vein+.1*shift)+.052;
  let gas = mix(vec3f(.62,.052,.051),vec3f(1.4,.368,.07),smoothstep(.52,.87,intensity));
  let amber = mix(gas,vec3f(1.32,.58,.16),.21*bow+tail*.48*vein);
  let light = amber*hot+vec3f(.46,.51,.44)*hot*hot*(1.-layer)*heat;
  fragmentOutputs.color = vec4f(max(vec3f(0.),light)*opacity,1.);
}
`
export const plasma = { vertexSource, fragmentSource }
