import { heatedFloorKind } from '../light/glsl.ts'

/** Same coverage, window response and surface encoding as the adjoining
 * port. Geometry is in site space, and the camera moves the whole chart. */
export const districtShader = /* wgsl */ `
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
  let n = mat3x3f(cross(y,z),cross(z,x),cross(x,y)) * normal;
  let face = n * inverseSqrt(max(1e-12,dot(n,n)));
  return Wall(clip,face,local,color,smoothstep(0.,.42,chart.elapsed - appeared));
}

struct Surface {
  @location(0) emission: vec4f,
  @location(1) normal: vec4f,
  @location(2) base: vec4f,
  @location(3) properties: vec4f,
}

fn encodeNormal(n: vec3f) -> vec4f {
  let v = n / max(1e-8,dot(abs(n),vec3f(1)));
  let folded = (vec2f(1) - abs(v.yx)) * select(vec2f(-1),vec2f(1),v.xy >= vec2f(0));
  let oct = saturate(select(folded,v.xy,v.z >= 0.) * .5 + vec2f(.5)) * 65535.;
  let high = floor(oct / 256.);
  return vec4f(high,floor(oct - high * 256.)) / 255.;
}

@fragment fn fragment(w: Wall) -> Surface {
  let n = w.face * inverseSqrt(max(1e-8,dot(w.face,w.face)));
  let floorAt = vec2f(select(w.local.x,w.local.z,abs(n.x) > abs(n.z)),w.local.y) * vec2f(.2,.175);
  let edges = fwidth(floorAt);
  let threshold = fract(52.982 * fract(dot(floor(w.pixel.xy),vec2f(.06711056,.00583715))));
  if (threshold < chart.lower || threshold >= w.upper) { discard; }
  let pane = vec2f(1) - smoothstep(vec2f(.265,.135),vec2f(.38,.23),abs(fract(floorAt) - vec2f(.5)));
  let window = pane.x * pane.y * (1. - smoothstep(.1,.45,max(edges.x,edges.y))) * (1. - smoothstep(.36,.68,abs(n.y)));
  let paint = max(pow(max(w.shade.rgb,vec3f(0)),vec3f(2.2)) * .78,vec3f(.02));
  let tone = mix(paint,vec3f(.033,.051,.062),.82 * window);
  let kind = select(1.,${heatedFloorKind}.,w.shade.a < .5);
  return Surface(vec4f(0),encodeNormal(n),vec4f(sqrt(saturate(tone)),.57 - .35 * window),
                 vec4f(.11,1.,.92,kind / 255.));
}
`
