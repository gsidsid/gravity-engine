import { survey } from '../../districts/materials/survey.wgsl.ts'
import { clipDetail } from './dissolve'
import { castShader } from './shadow'

export const streetVertex = /* wgsl */ `
attribute position: vec3f;
attribute normal: vec3f;
attribute color: vec4f;
uniform world: mat4x4f;
uniform projection: mat4x4f;
uniform viewProjection: mat4x4f;
uniform cameraPosition: vec3f;
`

export const streetSurface = /* wgsl */ `
varying mark: vec4f;
varying at: vec3f;
varying eye: vec3f;
varying n: vec3f;
`

export const kerbVertex = /* wgsl */ `
${streetVertex}
${streetSurface}
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  let eye = uniforms.cameraPosition-uniforms.world[3].xyz-input.position;
  vertexOutputs.eye = eye;
  vertexOutputs.position = uniforms.viewProjection*vec4f(-eye,0.)+uniforms.projection[3];
  vertexOutputs.at = input.position;
  vertexOutputs.n = input.normal;
  vertexOutputs.mark = input.color;
}
`

export const streetFinish = /* wgsl */ `
${streetSurface}
uniform chartEye: vec3f;
uniform sun: vec3f;
uniform mist: vec3f;
uniform density: f32;
${clipDetail}
${survey}
${castShader}

fn streetLight(point: vec3f, n: vec3f, d: f32) -> vec2f {
  let shade = localShade(terrace(point),n,d);
#ifdef STREETS
  return exposure(point,normalize(n))*shade;
#else
  return shade;
#endif
}

fn hash2(p: vec2f) -> f32 {
  var v = fract(p.xyx*vec3f(.1031,.103,.0973));
  v += dot(v,v.yzx+19.19);
  return fract((v.x+v.y)*v.z);
}
fn stone(p: vec2f) -> f32 {
  let u = floor(p);
  let f = fract(p);
  let a = f*f*(3.-2.*f);
  return mix(mix(hash2(u),hash2(u+vec2f(1,0)),a.x),mix(hash2(u+vec2f(0,1)),hash2(u+vec2f(1)),a.x),a.y);
}
fn display(linear: vec3f, range: f32) -> vec3f {
  let v = sqrt(max(linear,vec3f(0.)));
  let hi = max(v-.731,vec3f(0.));
  return mix(uniforms.mist,v-hi+hi/(1.+hi*3.16),exp(-range*min(.0012,uniforms.density+.000065)));
}
`

export const kerbFragment = /* wgsl */ `
${streetFinish}
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let sun = uniforms.sun;
  let mark = input.mark;
  let d = length(input.eye);
  let P = uniforms.chartEye-input.eye;
  let V = input.eye/max(.01,d);
  var N = normalize(input.n);
  let p = input.at.xz+input.at.y*vec2f(.738,.284);
  let aa = max(.0004,.62*length(fwidth(p)));
  var geo = normalize(cross(dpdx(input.eye),dpdy(input.eye)));
  clipStreet();
  let scatter = stone(p*.37);
  let fine = mix(.5,stone(p*106.),1.-smoothstep(.003,.014,aa));
  let grit = stone(p*16.)*.4+.6*fine;
  let edge = min(mark.x,mark.y);
  let near = 1.-smoothstep(.016,.09,aa);
  if (dot(geo,N)<0.) { geo = -geo; }
  N = normalize(N+vec3f((grit-.5)*.142,0.,(fine-.5)*.16)*near+(geo-N)*.739);
  let rim = 1.-smoothstep(.186-aa,.193+aa,edge);
  let lip = 1.-smoothstep(.009-aa,.011+aa,abs(edge-.217));
  let veil = 1.-smoothstep(.037,.44,edge);
  let day = smoothstep(-.092,.24,sun.y);
  let crosswalk = smoothstep(0.,.5,mark.z)*(1.-smoothstep(.69,.723,mark.x));
  let warning = crosswalk*smoothstep(.236,.259,mark.x);
  let raised = length(fract(p*17.)-.5);
  let stud = near*(1.-smoothstep(.18,.236,raised));
  // Poured paths with a chamfered kerb, tactile bronze studs and a flush drain.
#ifdef ICE
  var base = vec3f(.431,.481,.519);
  let patina = vec3f(.638,.689,.706);
#elif defined(COPPER)
  var base = vec3f(.637,.491,.369);
  let patina = vec3f(.523,.346,.253);
#else
  var base = vec3f(.505,.517,.517);
  let patina = vec3f(.371,.354,.294);
#endif
  let bank = saturate(veil*.44+.2*(1.-smoothstep(.3,4.,mark.w))+.42*scatter);
  base = mix(base,patina,bank);
  base = mix(base,vec3f(.378,.401,.416),rim);
  base = mix(base,vec3f(.764,.641,.354),warning*(.617+.322*stud));
  base *= .706+.174*scatter+.362*grit+.139*(stone(p*2.14)-.5);
  base *= 1.-.479*lip;
  let wear = 1.-smoothstep(.007-aa,.023+aa,edge);
  base += vec3f(.191,.171,.129)*wear*near;
  let visibility = streetLight(P,N,d);
  let damp = 1.-.554*veil;
  let sky = visibility.y*(.11+.89*day)*(.53+.47*saturate(N.y));
  let beam = visibility.x*saturate(dot(sun,N))*day;
  let light = vec3f(.513,.619,.771)*sky+vec3f(1.31,1.174,.949)*beam;
  let halfRay = normalize(V+sun);
  let horizon = pow(1.-saturate(dot(V,N)),5.);
  let shine = pow(saturate(dot(halfRay,N)),70.+grit*84.)*beam;
  let reflected = sky*mix(vec3f(.347,.457,.579),uniforms.mist*uniforms.mist,.42);
  var color = light*base*base+(.021+.264*horizon)*reflected+shine*vec3f(.618,.563,.442);
  color *= .791+.209*damp;
  color *= .66+.34*smoothstep(.01,.591,mark.w);
  let q = terrace(P);
  if (abs(q.y)<1.17 && length(uniforms.axes.xz)>.5 && uniforms.axes.y<.5) {
    let body = abs(q.xz-vec2f(-6.183,0.))-vec2f(3.53,4.217);
    let corner = exp(-2.71*length(max(body,vec2f(0.))));
    let strip = exp(-1.87*max(0.,abs(q.z)-1.16)-1.37*abs(q.x+1.37));
    let rill = exp(-1.89*max(0.,abs(q.x-5.651)-2.41)-1.27*abs(q.z+4.817));
    color += (vec3f(.192,.123,.067)*(corner+.419*strip)+vec3f(.017,.052,.063)*rill)*(.28+.72*(1.-day));
  }
  fragmentOutputs.color = vec4f(display(color,d),1.);
}
`
