import { curveWGSL } from '../../../land/curve.ts'

// One indexed quad per car. Vehicle dimensions and the road tangent come
// from the submitted wheels, so steering, braking and replay agree.
const road = /* wgsl */ `
varying localPoint: vec2f;
varying body: vec4f;
varying steering: vec4f;
varying depth: f32;
varying support: f32;
`

export const contactVertex = /* wgsl */ `
${road}
${curveWGSL}
attribute position: vec3f;
attribute uv: vec2f;
attribute car: vec4f;
attribute stations: vec4f;
attribute contactBed: f32;
uniform world: mat4x4f;
uniform view: mat4x4f;
uniform projection: mat4x4f;
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  var point = uniforms.world * vec4f(input.position, 1.);
  point.y -= fall(point.xz);
  let eye = uniforms.view * point;
  vertexOutputs.position = uniforms.projection * eye;
  vertexOutputs.depth = length(eye.xyz);
  vertexOutputs.localPoint = input.uv * (input.car.xy + .68);
  vertexOutputs.body = input.car;
  vertexOutputs.steering = input.stations;
  vertexOutputs.support = input.contactBed;
}
`

export function contactFragment(lock: number) {
  return /* wgsl */ `
${road}
uniform air: f32;
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let p = input.localPoint;
  let body = input.body;
  let steering = input.steering;
  let depth = input.depth;
  let r = body.w;
  let edge = abs(p)-body.xy+vec2f(.29,.502);
  let outside = length(max(edge,vec2f(0.)))+min(0.,max(edge.x,edge.y));
  let overhang = smoothstep(body.y-.93,body.y+.22,abs(p.y));
  let low = .626*(1.-smoothstep(-.32,.592+.56*r,outside))*(1.-.28*overhang);
  let pixel = min(.29,.61*length(fwidth(p)));
  var shade = low;
  // The tray remains, but a tread no longer has a silhouette once its
  // loaded width fits inside the filter. Skip the axle solve there.
  if (pixel < .29) {
    let d = abs(steering.xyz-p.y);
    let axle = select(select(steering.y,steering.x,d.x<d.y),steering.z,d.z<min(d.x,d.y));
    let centre = vec2f(sign(p.x)*body.z,axle);
    let lock = ${lock.toFixed(8)};
    let t = clamp(axle*steering.w/max(.01,1.-centre.x*steering.w),-lock,lock);
    let q = abs(mat2x2f(1.,t,-t,1.)*(p-centre))*inverseSqrt(1.+t*t);
    let radius = length(max(q-vec2f(.226,.097)*r,vec2f(0.))*vec2f(1.,.79));
    let rubber = 1.-smoothstep(.011,.53*r+pixel,radius);
    let wheel = 1.-smoothstep(.02,.98*r+pixel,radius);
    let tight = 1.-smoothstep(.014,.277,pixel);
    let tread = (.398*wheel+.492*rubber*tight)*(1.-smoothstep(.18,.29,pixel));
    shade += (1.-low)*tread;
    // Keep the 146 mm loaded tread and sill profile for close views.
    if (body.x<1.01 && depth<36.) {
      let arch = 1.-smoothstep(.631*r,1.56*r,abs(p.y-axle));
      let sill = 1.-smoothstep(0.,.25,max(steering.x-p.y,p.y-steering.y));
      let skirt = .706*(1.-smoothstep(-.105,.563,outside+mix(-.043*sill,.067,arch)))*(1.-.29*overhang);
      let extent = vec2f(.213,.087)+vec2f(.008,.071)*input.support;
      let heel = length(max(q-extent*r,vec2f(0.))*(vec2f(1.34,.73)+vec2f(-.19,.17)*input.support));
      let shadow = 1.-smoothstep(.011,.488*r+.51*pixel,heel);
      let core = 1.-smoothstep(0.,.126*r+.68*pixel,heel);
      let bearing = skirt+(1.-skirt)*((.318+.036*input.support)*shadow+.508*core*tight);
      shade = mix(shade,bearing,(1.-smoothstep(13.,36.,depth))*(1.-smoothstep(.18,.29,pixel)));
    }
  }
  let fade = (1.-smoothstep(122.,226.,depth))*exp(-max(0.,uniforms.air*depth));
  fragmentOutputs.color = vec4f(.009,.012,.016,shade*fade);
}
`
}
