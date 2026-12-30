import { viewFrame } from '../port/optics.wgsl.ts'
import type { Source, Role } from './survey'

const roles: Record<Role, number> = { standby: 0, locator: 1, gate: 2, chase: 3, threshold: 4 }

// A cross-section of the volume is five weighted samples through the
// plume. Each sample rasterises at its own world depth. The opaque depth
// buffer therefore cuts the integral at a shutter, hull or roof without a
// copy of the depth texture, a second camera pass or a full-screen march.
export function optics(sources: Source[]) {
  const pos: number[] = [],
    color: number[] = [],
    axis: number[] = [],
    pulse: number[] = [],
    corner: number[] = [],
    indices: number[] = []
  for (const s of sources) {
    const role = roles[s.role]
    const vertex = (u: number, v: number, r: number, kind: number) => {
      pos.push(...s.at)
      color.push((s.rgb >> 16) / 255, ((s.rgb >> 8) & 255) / 255, (s.rgb & 255) / 255, s.power)
      axis.push(...(s.axis ?? [0, 1, 0]), s.radius)
      corner.push(u, v, r, kind)
      pulse.push(s.phase, s.ride ? 1 : 0, s.linked ? 1 : 0)
    }
    const quad = (i: number) => indices.push(i, i + 1, i + 3, i, i + 3, i + 2)
    const j = pos.length / 3
    for (const y of [-1, 1]) for (const x of [-1, 1]) vertex(x, y, 0, -role - 1)
    quad(j)
    if (role > 2) {
      // A grazing reflection on the deck in the actual plane of each
      // lens. The hoist matrix carries the pool along with its socket.
      for (const y of [-1, 1]) for (const x of [-1, 1]) vertex(x, y, 2, -role - 1)
      quad(j + 4)
    }
    if (!s.axis) continue
    for (const r of [-0.55, -0.23, 0, 0.23, 0.55]) {
      const n = s.role === 'standby' ? 10 : 23
      for (let i = 0; i <= n; i++) {
        const t = (i / n) ** 1.674
        const k = pos.length / 3
        vertex(-1, t, r, role)
        vertex(1, t, r, role)
        if (i) quad(k - 2)
      }
    }
  }
  return { pos, color, axis, corner, pulse, indices }
}

const section = /* wgsl */ `
varying optics: vec4f;
varying section: vec4f;
uniform control: vec4f;
`

export const vertexSource = /* wgsl */ `
${viewFrame}
${section}
attribute color: vec4f;
attribute axis: vec4f;
attribute corner: vec4f;
attribute pulse: vec3f;
uniform air: vec4f;
uniform guide: vec4f;
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  let corner = input.corner;
  let pulse = input.pulse;
  let control = uniforms.control;
  let air = uniforms.air;
  let guide = uniforms.guide;
  let lens = corner.w < 0.;
  let role = select(corner.w,-corner.w-1.,lens);
  let standby = role < .5;
  let gate = abs(role-2.) < .5;
  let marker = role > 3.5;
  let base = input.position + vec3f(0.,pulse.y*control.z,0.);
  let view = uniforms.worldView;
  let origin = (view * vec4f(base,1.)).xyz;
  let range = max(.001,length(origin));
  let look = -origin/range;
  let frame = mat3x3f(view[0].xyz,view[1].xyz,view[2].xyz);
  let run = frame * input.axis.xyz;
  let direction = normalize(run);
  let alignment = saturate(dot(direction,look));
  let shield = smoothstep(-.018,.052,dot(look,frame[1]));
  var tint = input.color.rgb;
  var pulseGain = 1.;
  var power = input.color.a*mix(.62,1.,air.x);
  if (standby) {
    power *= 1.-.58*control.w;
  } else if (role>2.5) {
    let theta = select(control.x*4.5-pulse.x*6.2831853,control.x*9.+pulse.x*6.2831853,pulse.z>.5);
    let peak = pow(max(0.,cos(theta)),9.);
    pulseGain = select(.253+2.33*peak,1.57,marker);
    if (marker) { tint = guide.rgb; }
    power *= control.y * (1.-smoothstep(1010.,2540.,range));
  } else if (gate) {
    tint = mix(tint,guide.rgb,.826*control.y);
    power *= control.y;
  }
  if (!standby && role<2.5) { power *= guide.w; }

  // The atmosphere accounts for distant extinction. Apply only near-field
  // scatter and the lens aperture here, at the depth of each sample.
  var at = origin;
  var optics: vec4f;
  if (lens && corner.z>1.5) {
    let ground = vec2f(dot(look,frame[0]),dot(look,frame[2]));
    at += (frame[0]*corner.x+frame[2]*corner.y)*input.axis.w*select(17.,23.,marker);
    optics = vec4f(tint*power*pulseGain*shield,-2.);
    vertexOutputs.section = vec4f(corner.xy,ground);
  } else if (lens) {
    let halo = select(select(.022,.016,role>2.5),.021,marker);
    let disk = select(range*halo,min(range*halo,select(6.83,10.7,marker)),role>2.5);
    let radius = max(input.axis.w*select(select(4.46,6.26,role>2.5),8.88,marker),disk);
    let local = smoothstep(1.,8.1,range);
    var intensity = (.212+.788*local)*mix(.383,1.,smoothstep(0.,.294,alignment));
    intensity *= 1.+.91*pow(alignment,19.);
    at += vec3f(corner.xy*radius,0.);
    optics = vec4f(tint*power*pulseGain*intensity*shield,-1.);
    vertexOutputs.section = vec4f(corner.xy,role,0.);
  } else {
    var width = cross(direction,look);
    let w2 = dot(width,width);
    if (w2 > 1e-7) {
      width *= inverseSqrt(w2);
    } else {
      width = normalize(cross(direction,select(vec3f(0.,0.,1.),vec3f(1.,0.,0.),abs(direction.x)<.8)));
    }
    let depth = cross(width,direction);
    let t = corner.y;
    let along = t*length(run);
    let widthM = 1.39*input.axis.w+along*select(.078,.036,gate);
    let projected = length(origin+run*t);
    let footprint = max(widthM,.0052*projected);
    let unresolved = widthM/footprint;
    let r = corner.z;
    at += run*t+footprint*(width*corner.x+depth*r);
    let weight = select(select(.454,.225,abs(r)>.01),.048,abs(r)>.4);
    let phase = .929+.505*alignment*alignment;
    let cut = smoothstep(.21,1.01,along)*(1.-smoothstep(.502,1.,t));
    var scatter = air.z*sqrt(unresolved)*weight*phase*cut*(1./(1.+3.22*t));
    let grazing = smoothstep(.0004,.0071,w2);
    let nearness = smoothstep(3.,18.,projected);
    let mist = exp(-along*air.y*.37);
    let distant = smoothstep(551.,3193.,range);
    scatter *= select(1.04+1.59*distant,1.38+1.97*distant,gate);
    optics = vec4f(tint*scatter*power*nearness*grazing*mist,select(0.,1.,gate));
    // Interpolate transverse metres, then divide in the fragment shader.
    vertexOutputs.section = vec4f(corner.x*footprint,footprint,r,along);
  }
  let attenuation = exp(-air.y*length(at)*.548)*air.x*air.w;
  vertexOutputs.optics = vec4f(optics.rgb*attenuation,optics.a);
  vertexOutputs.position = uniforms.projection*vec4f(at,1.);
}
`

export const fragmentSource = /* wgsl */ `
${section}
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let optics = input.optics;
  let p = input.section.xy;
  // Derivatives need a finite denominator across all sprite modes.
  let transverse = p.x/max(abs(p.y),1e-7);
  let narrow = 1./(1.+10.*fwidth(transverse));
  var amount: f32;
  if (optics.a < -1.5) {
    let q = dot(p,p);
    let along = dot(p,input.section.zw);
    let across = max(0.,q-along*along);
    let film = exp(-113.*across-5.7*q)*smoothstep(-.023,.157,along);
    let falloff = .157/(1.+107.*q)+.037*exp(-6.25*q);
    amount = (falloff+.126*film)*(1.-smoothstep(.42,1.,q));
  } else if (optics.a < -.5) {
    let q = dot(p,p);
    let body = 2.38*exp(-312.*q)+.986*exp(-79.*q);
    let haze = .296*exp(-12.*q)+.053*exp(-3.72*q);
    let streak = exp(-3651.*p.y*p.y-8.15*p.x*p.x);
    amount = body+haze+.174*streak;
  } else {
    let q = transverse*transverse;
    let r = input.section.z;
    let core = exp(-q*mix(57.,117.,optics.a))*narrow;
    let skirt = .307*exp(-5.84*q)+.073*exp(-3.06*q);
    let y = input.section.w;
    let ripple = .962+.035*sin(.072*y+.87*r+uniforms.control.x*.329)+.023*sin(.209*y+uniforms.control.x*.642);
    amount = ripple*(skirt+core*mix(.55,1.21,optics.a))*(1.-smoothstep(.656,1.,q));
  }
  fragmentOutputs.color = vec4f(optics.rgb*amount,1.);
}
`
