import { heatedFloorKind } from '../light/shelter.wgsl.ts'
import { encodeNormal } from '../light/normal.wgsl.ts'
import { portCoverage } from '../light/shelter.wgsl.ts'

// Both the worker's detailed silhouettes and the compact district maps use
// non-uniform scale. The three cofactors keep their roof and facade normals.
const wallNormal = /* wgsl */ `
fn wallNormal(x: vec3f, y: vec3f, z: vec3f, normal: vec3f) -> vec3f {
  let n = mat3x3f(cross(y,z),cross(z,x),cross(x,y)) * normal;
  return n * inverseSqrt(max(1e-12,dot(n,n)));
}
`

const skyline = /* wgsl */ `
${encodeNormal}
${portCoverage}
struct Surface {
  @location(0) emission: vec4f,
  @location(1) normal: vec4f,
  @location(2) base: vec4f,
  @location(3) properties: vec4f,
}

fn skyline(pixel: vec2f, face: vec3f, point: vec3f, shade: vec4f, lower: f32, upper: f32) -> Surface {
  let n = face * inverseSqrt(max(1e-8,dot(face,face)));
  let floorAt = vec2f(select(point.x,point.z,abs(n.x) > abs(n.z)),point.y) * vec2f(.2,.175);
  let edges = fwidth(floorAt);
  let threshold = portThreshold(pixel);
  if (threshold < lower || threshold >= upper) { discard; }
  let pane = vec2f(1) - smoothstep(vec2f(.265,.135),vec2f(.38,.23),abs(fract(floorAt) - vec2f(.5)));
  let window = pane.x * pane.y * (1. - smoothstep(.1,.45,max(edges.x,edges.y))) * (1. - smoothstep(.36,.68,abs(n.y)));
  let paint = max(pow(max(shade.rgb,vec3f(0)),vec3f(2.2)) * .78,vec3f(.02));
  let tone = mix(paint,vec3f(.033,.051,.062),.82 * window);
  let kind = select(1.,${heatedFloorKind}.,shade.a < .5);
  return Surface(vec4f(0),encodeNormal(n),vec4f(sqrt(saturate(tone)),.57 - .35 * window),
                 vec4f(.11,1.,.92,kind / 255.));
}
`

const varyings = /* wgsl */ `
varying face: vec3f;
varying local: vec3f;
varying shade: vec4f;
`

// The terminal sinks as one rigid body. The surrounding districts instead
// restore the sink, then follow the terrain's curvature at each vertex.
const vertexSource = /* wgsl */ `
${varyings}
${wallNormal}
attribute position: vec3f;
attribute normal: vec3f;
attribute color: vec4f;
attribute world0: vec4f;
attribute world1: vec4f;
attribute world2: vec4f;
attribute world3: vec4f;
uniform world: mat4x4f;
uniform viewProjection: mat4x4f;
uniform curve: f32;
uniform restore: f32;
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  let m = uniforms.world * mat4x4f(input.world0,input.world1,input.world2,input.world3);
  let local = mat3x3f(m[0].xyz,m[1].xyz,m[2].xyz) * input.position;
  var p = m[3].xyz + local;
  p.y += uniforms.restore - dot(p.xz,p.xz) * uniforms.curve;
  vertexOutputs.position = uniforms.viewProjection * vec4f(p,1.);
  vertexOutputs.face = wallNormal(m[0].xyz,m[1].xyz,m[2].xyz,input.normal);
  vertexOutputs.local = local;
  vertexOutputs.shade = input.color;
}
`

const fragmentSource = /* wgsl */ `
${varyings}
${skyline}
uniform lower: f32;
uniform upper: f32;
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let s = skyline(input.position.xy,input.face,input.local,input.shade,uniforms.lower,uniforms.upper);
  fragmentOutputs.fragData0 = s.emission;
  fragmentOutputs.fragData1 = s.normal;
  fragmentOutputs.fragData2 = s.base;
  fragmentOutputs.fragData3 = s.properties;
}
`

export const skylineShader = { vertexSource, fragmentSource }

export const districtShader = /* wgsl */ `
${wallNormal}
${skyline}
struct Chart {
  clip: mat4x4f,
  world: mat4x4f,
  elapsed: f32,
  lower: f32,
  curve: f32,
}
@group(0) @binding(0) var<uniform> chart: Chart;

struct Wall {
  @builtin(position) pixel: vec4f,
  @location(0) face: vec3f,
  @location(1) local: vec3f,
  @location(2) shade: vec4f,
  @location(3) @interpolate(flat) upper: f32,
}

@vertex fn vertex(
  @location(0) position: vec3f, @location(1) normal: vec3f, @location(2) color: vec4f,
  @location(3) axes: vec4f, @location(4) origin: vec4f, @location(5) appeared: f32,
) -> Wall {
  let x = chart.world[0].xyz * axes.x + chart.world[2].xyz * axes.y;
  let y = chart.world[1].xyz * origin.w;
  let z = chart.world[0].xyz * axes.z + chart.world[2].xyz * axes.w;
  let local = mat3x3f(x,y,z) * position;
  var p = (chart.world * vec4f(origin.xyz,1)).xyz + local;
  p.y -= dot(p.xz,p.xz) * chart.curve;
  var clip = chart.clip * vec4f(p,1);
  // The scene's render textures are sampled with a bottom-left origin.
  clip.y = -clip.y;
  let face = wallNormal(x,y,z,normal);
  return Wall(clip,face,local,color,smoothstep(0.,.42,chart.elapsed - appeared));
}

@fragment fn fragment(w: Wall) -> Surface {
  return skyline(w.pixel.xy,w.face,w.local,w.shade,chart.lower,w.upper);
}
`
