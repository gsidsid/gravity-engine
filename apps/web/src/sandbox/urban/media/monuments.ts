import { projectorTiming } from '../../citykit/companies/transmission'
import type { PortTheme } from '../../berths/reserve'
import type { Projector } from '../../citykit/projectors/survey'
import { exhibition } from '../../citykit/products/exhibition'
import { serevin } from '../../citykit/products/serevin'
import { tenrib } from '../../citykit/products/tenrib'
import { vaulsh } from '../../citykit/products/vaulsh'
import { Batch } from './optics'

import { figure, ribbon } from './figures.wgsl.ts'

const colour = /* wgsl */ `
varying tint: vec3f;
varying trace: vec4f;
`

// spec = density or signed line width, track plus phase, packed RGB, height.
// A single pose deforms each surface and its contour ribbon together.
const motion = figure + projectorTiming + colour + /* wgsl */ `
fn exposureAt(p: vec3f) -> f32 {
  let d = distance(p,uniforms.eye);
  let extinction = exp(-uniforms.air.z*d*.68);
  let field = (1.-smoothstep(9200.,15300.,d))*smoothstep(12.,67.,d);
  return field*extinction*(.97+.38*uniforms.air.w);
}
fn rotor(v: vec3f, shaft: vec3f, angle: f32) -> vec3f {
  let c = cos(angle);
  return v*c+cross(shaft,v)*sin(angle)+shaft*dot(shaft,v)*(1.-c);
}
struct Pose {
  point: vec3f, normal: vec3f, intensity: f32, trace: vec4f,
}
fn moving(position: vec3f, axis: vec3f, direction: vec3f, spec: vec4f) -> Pose {
  let mode = floor(spec.y);
  let phase = fract(spec.y);
  let h = spec.w;
  let clock = uniforms.air.x;
  var q = position-axis;
  var n = direction;
  let level = q.y/h;
  var az = 0.;
  var intensity = 1.;
  var trace = vec4f(level,phase,mode,h);
  if (mode==2.) {
    let sight = uniforms.eye-axis;
    let facing = dot(sight,n)/max(.001,length(sight));
    intensity = 1.13*smoothstep(.09,.43,abs(facing));
    trace.x = .5;
    if (facing<0.) {
      q *= vec3f(-1.,1.,-1.);
      n *= vec3f(-1.,1.,-1.);
    }
    return Pose(q+axis,n,intensity,trace);
  }
  if (mode==1.) {
    intensity = (1.01+.42*sin(47.*level-1.88*clock))*(1.-smoothstep(.1,.19,level)*.33);
  } else if (mode>=3. && mode<=5.) {
    // The outer layer folds while the basal cell drifts through it.
    let open = smoothstep(.19,.91,level);
    let wind = sin(clock*.384+phase*6.283185+level*2.3);
    let bloom = exhibit(0.,clock);
    let exterior = step(mode,3.5);
    az = mix(-.42,.48,exterior)*sin(.171*clock)+open*wind*.144;
    let fold = .15*(1.-bloom)*mix(1.,.43,exterior);
    let scale = 1.-open*(.052+.046*wind+fold);
    q = vec3f(q.x*scale,q.y+h*open*(.013*wind-.079*fold),q.z*scale);
    let lymph = exp(-8.*abs(level-.22-.81*bloom));
    intensity = .76+.23*bloom+.11*wind+lymph*select(.18,.39,mode==5.);
  } else if (mode>=7. && mode<=9.) {
    // The inlet, exhaust and rotor share a tilted shaft in district space.
    let theta = 6.283185*((phase-.004)/.992-.5);
    let shaft = vec3f(sin(theta)*.301247,.953546,cos(theta)*.301247);
    let open = exhibit(1.,clock);
    if (mode==9.) {
      let spinAngle = .52*clock+.719*sin(.48*clock);
      q.y -= .566*h;
      q = rotor(q,shaft,spinAngle);
      n = rotor(n,shaft,spinAngle);
      q.y += .566*h;
      intensity = .84+.32*open;
    } else {
      q += shaft*select(-1.,1.,mode==7.)*(.061*h*open);
    }
  } else if (mode==13.) {
    intensity = .19+.92*exhibit(1.,clock);
  } else if (mode>=10.) {
    let focus = exhibit(2.,clock);
    az = .473*sin(.224*clock);
    if (mode==11.) {
      let scan = .5+.5*cos(2.264*clock-phase*6.283185-16.*level);
      intensity = .29+focus*(.73+1.31*scan*scan);
    }
    if (mode==12.) { intensity = .87+.62*focus+.19*cos(2.83*clock); }
  }
  let spin = rotation(az);
  return Pose(yaw(spin,q)+axis,yaw(spin,n),intensity,trace);
}
`

export const monumentVertex = motion + /* wgsl */ `
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  let pose = moving(input.position,input.axis,input.uv,input.spec);
  let n = pose.normal;
  let sight = uniforms.eye-pose.point;
  let mu = clamp(dot(n,sight)/max(.01,length(sight)),-1.,1.);
  let rim = 1.-abs(mu);
  let film = step(pose.trace.z,5.5);
  let membrane = film*step(2.5,pose.trace.z);
  let reverse = mix(.18+.82*smoothstep(-.19,.03,mu),.86,film);
  let bevel = .44+.42*abs(dot(n,vec3f(-.41,.72,.55)))+1.69*rim*rim;
  let colour = mix(radiant(input.spec.z),vec3f(1.,.87,.72),.63*rim*rim*membrane);
  let finish = select(reverse*bevel,1.04,pose.trace.z==2.);
  vertexOutputs.tint = colour*(exposureAt(pose.point)*finish*pose.intensity*input.spec.x);
  vertexOutputs.trace = pose.trace;
  vertexOutputs.position = uniforms.projection*inView(pose.point);
}
`

export const monumentLineVertex = motion + ribbon + /* wgsl */ `
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  let pose = moving(input.position,input.axis,input.uv,input.spec);
  let p = inView(pose.point);
  let radius = abs(input.spec.x);
  let span = max(radius,min(27.,abs(p.z)*uniforms.pixel*1.46));
  let across = sign(input.spec.x);
  let offset = across*span*perpendicular(p,pose.normal);
  vertexOutputs.across = across;
  vertexOutputs.tint = radiant(input.spec.z)*(exposureAt(pose.point)*pose.intensity*radius/span);
  vertexOutputs.trace = pose.trace;
  vertexOutputs.position = uniforms.projection*(p+vec4f(offset,0.,0.));
}
`

const pulse = colour + /* wgsl */ `
fn pulse(trace: vec4f) -> f32 {
  let mode = trace.z;
  let level = trace.x;
  let clock = uniforms.air.x;
  var angle = .083*clock;
  if (mode>=3. && mode<=5.) { angle = .047*clock+.17*trace.y; }
  if (mode>=10.) { angle = .064*clock; }
  let head = 1.32*fract(angle)-.15;
  let axial = (mode>=6. && mode<=9.) || mode==13.;
  let delta = select(head-level,abs(head-.566)-abs(level-.566),axial);
  let sweep = exp(-abs(delta)*43.);
  let layer = 1.-.17*exp(-abs(delta-.031)*81.);
  let carrier = trace.w*level*.72;
  let grid = 1.-smoothstep(.17,.55,fwidth(carrier));
  if (mode==2.) { return .91+.06*sin(.713*clock); }
  return (.84+1.16*sweep)*layer*(1.+grid*.18*cos(6.283185*carrier));
}
`

export const monumentFragment = pulse + /* wgsl */ `
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  fragmentOutputs.color = vec4f(input.tint*pulse(input.trace),1.);
}
`

export const monumentLineFragment = pulse + /* wgsl */ `
varying across: f32;
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let q = input.across*input.across;
  let width = select(14.,7.8,input.trace.z==2.);
  fragmentOutputs.color = vec4f(input.tint*pulse(input.trace)*(exp(-width*q)+.138*exp(-3.7*q)),1.);
}
`

/** Three commissions share a pair of static vertex buffers. Each plate
 * yields at assembly boundaries, before any GPU uploads can begin. */
export function* monuments(sites:readonly Projector[],theme:PortTheme){
  const body=new Batch(),lines=new Batch()
  const art={serevin,tenrib,vaulsh}
  for(const site of sites){
    const e=exhibition(site,theme,body,lines)
    yield* art[site.id](e)
    e.title(site.id==='serevin'?0:site.id==='tenrib'?1:2)
    yield
  }
  return {body,lines}
}
