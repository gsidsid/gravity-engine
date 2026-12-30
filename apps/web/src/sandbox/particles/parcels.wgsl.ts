import { surfaceDepth } from '../light/lamps.ts'
import { eddies, ink } from './ink.ts'

// Each instanced quad carries position and size, tint, and velocity over
// the exposure. Orient both dust and splinters in the camera plane.
const view = /* wgsl */ `
attribute position: vec3f;
attribute place: vec4f;
attribute motion: vec4f;
attribute tone: vec4f;
uniform view: mat4x4f;
uniform projection: mat4x4f;
fn inView(v: vec3f) -> vec3f { return (uniforms.view*vec4f(v,0.)).xyz; }
`
const light = /* wgsl */ `
${ink}
uniform sunLight: vec3f;
uniform skyLight: vec3f;
`
const parcel = /* wgsl */ `
varying at: vec2f;
varying pigment: vec4f;
`
const streak = /* wgsl */ `
${parcel}
varying opacity: f32;
varying stretch: f32;
`

export const grit = {
  vertexSource: /* wgsl */ `
${view}
${streak}
uniform pixel: vec2f;
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  let c = uniforms.view*vec4f(input.place.xyz,1.);
  let depth = -c.z;
  vertexOutputs.position = vec4f(2.,2.,2.,1.);
  if (depth < .3) { return vertexOutputs; }
  let m = inView(input.motion.xyz);
  let path = m.xy - c.xy*(m.z/c.z);
  let size = input.place.w;
  let distance = length(path);
  let way = select(vec2f(1.,0.),path/distance,distance > 1e-4);
  let width = max(size,uniforms.pixel.x*depth*.75);
  // A subpixel grain covers part of the pixel. A blurred grain also
  // spreads its mass over its path.
  let opacity = input.motion.w*(size/width)*min(1.,2.*width/(2.*width+distance)*1.35);
  if (opacity < .003) { return vertexOutputs; }
  let offset = way*input.position.x*(width+.5*distance)+vec2f(-way.y,way.x)*input.position.y*width;
  vertexOutputs.opacity = opacity;
  vertexOutputs.at = input.position.xy;
  vertexOutputs.pigment = input.tone;
  vertexOutputs.stretch = distance/width;
  vertexOutputs.position = uniforms.projection*(c+vec4f(offset,0.,0.));
}
`,
  fragmentSource: /* wgsl */ `
${light}
${streak}
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let reach = .5*input.stretch;
  let q = vec2f(max(0.,abs(input.at.x)*(1.+reach)-reach),input.at.y);
  let area = 1.-dot(q,q);
  if (area <= 0.) { discard; }
  let cover = input.opacity*smoothstep(0.,.5,area);
  let heat = input.pigment.a;
  if (heat > 500.) {
    let e = vec3f(1.,1.68,3.9)*exp(-vec3f(23587.,26160.,30942.)/heat+23587./1700.);
    fragmentOutputs.color = ink(e*min(1.,pow(max(luminance(e),1e-9),-.3))*7.*cover,0.);
  } else {
    fragmentOutputs.color = body(input.pigment.rgb*(uniforms.sunLight*.2+uniforms.skyLight),cover);
  }
}
`,
}

const cloud = /* wgsl */ `
${parcel}
varying phase: vec4f;
varying centre: vec3f;
varying sun: vec3f;
varying size: f32;
varying rise: f32;
varying depth: f32;
`

export const puffs = {
  vertexSource: /* wgsl */ `
${view}
${cloud}
attribute state: vec4f;
uniform sunward: vec3f;
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  let c = uniforms.view*vec4f(input.place.xyz,1.);
  let depth = -c.z;
  let size = input.place.w;
  let near = smoothstep(.5,2.6,depth/size)*smoothstep(1.,5.,depth);
  if (depth < .4 || near <= .004) {
    vertexOutputs.position = vec4f(2.,2.,2.,1.);
    return vertexOutputs;
  }
  let motion = inView(input.motion.xyz);
  let speed = length(motion);
  let swift = smoothstep(2.,14.,speed);
  var way = motion.xy/max(.01,length(motion.xy));
  if (way.x < 0.) { way = -way; }
  way = normalize(mix(vec2f(1.,0.),way,swift)+vec2f(1e-4,0.));
  // Each parcel stays elongated even in slack air.
  let state = input.state;
  let slack = .65*fract(state.y*17.31)*(1.-swift);
  way = normalize(way+vec2f(0.,slack*(fract(state.y*41.7)-.5)*1.6));
  let pull = 1.+slack+(1.1*smoothstep(3.,30.,speed)+1.3*smoothstep(15.,70.,speed))*length(motion.xy)/max(.01,speed);
  let across = vec2f(-way.y,way.x);
  let at = input.position.xy*1.08;
  let sun = inView(uniforms.sunward);
  let offset = way*at.x*pull + across*at.y/sqrt(pull);
  vertexOutputs.at = at;
  vertexOutputs.phase = vec4f(state.xy,state.z*near,state.w);
  vertexOutputs.pigment = input.tone;
  vertexOutputs.size = size;
  vertexOutputs.centre = input.place.xyz;
  vertexOutputs.sun = vec3f(dot(sun.xy,way),dot(sun.xy,across),sun.z);
  vertexOutputs.rise = dot(offset,uniforms.view[1].xy);
  vertexOutputs.depth = depth;
  vertexOutputs.position = uniforms.projection*(c+vec4f(offset*size,0.,0.));
}
`,
  fragmentSource: /* wgsl */ `
${cloud}
${light}
${eddies}
${surfaceDepth}
uniform flameAt: vec3f;
uniform flameLight: vec3f;
uniform airTint: vec3f;
uniform fog: vec4f;

// Optical thickness and grain through the parcel. The second, sunward
// ray needs only the broad eddies for self-shadowing.
fn bodyAt(origin: vec2f, seed: f32, age: f32, fine: bool, close: f32) -> vec2f {
  let rim = 1.-smoothstep(.7,1.12,dot(origin,origin));
  if (rim <= 0.) { return vec2f(0.); }
  let turn = seed*6.2832;
  let m = mat2x2f(cos(turn),-sin(turn),sin(turn),cos(turn));
  let at = vec3f(m*origin*.17,age*.03)+vec3f(seed*7.13,seed*3.71,seed*5.37);
  let big = swirl(at);
  var q = origin + (big.ra-.5)*1.15;
  if (fine) { q += (swirl(at*2.3+vec3f(.31,.73,age*.04)).ra-.5)*.62; }
  let r2 = dot(q,q);
  if (r2 >= 1.) { return vec2f(0.); }
  var n = big.g*.62;
  let warp = vec3f(n*.12);
  n += swirl(at*2.7+warp+vec3f(0.,0.,age*.05)).g*.27;
  var grain = .5;
  if (fine) {
    n += swirl(at*7.3+warp*2.+vec3f(0.,0.,age*.11)).r*.17;
    grain = swirl(at*11.+warp*4.+vec3f(0.,0.,age*.19)).b*.6+.2;
    if (close > 0.) { grain += (swirl(at*31.+warp*8.-vec3f(0.,0.,age*.3)).b-.5)*.4*close; }
    n += (grain-.5)*mix(.3,.17,close);
  } else { n += .085; }
  let ball = 1.-r2;
  let left = max(0.,ball*(1.+.5*ball)-2.35*(1.-n)*(1.15-.55*ball)+.12);
  return vec2f(left*left/(left+.3)*ball*rim*2.2,grain);
}

@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  // Reject opaque intersections before evaluating the six turbulence scales.
  let behind = surfaceDepth(input.position.xy);
  let edge = select(saturate((behind-input.depth)/max(.6,input.size*1.1)),1.,behind == 0.);
  let phase = input.phase;
  let stands = smoothstep(-.02,.5,phase.w/input.size+input.rise);
  let visibility = smoothstep(0.,1.,edge)*stands;
  if (visibility < .003) { discard; }
  let close = saturate(1.4-input.depth/(input.size*9.));
  let material = bodyAt(input.at,phase.y,phase.x,true,close);
  let d = material.x;
  if (d <= .002) { discard; }
  let cover = (1.-exp(-d*phase.z*input.pigment.a*2.6))*smoothstep(0.,1.,edge)*stands;
  if (cover < .003) { discard; }

  let sun = input.sun;
  let toward = bodyAt(input.at+sun.xy*.36,phase.y,phase.x,false,0.).x;
  let shade = exp(-(toward*3.4+max(0.,-sun.z)*.3)*min(2.,phase.z)*1.2);
  let high = smoothstep(-2.,15.,phase.w+input.rise*input.size);
  let facing = .86+.14*dot(normalize(vec3f(input.at,1.2)),sun);
  let forward = .75+1.3*pow(max(0.,-sun.z*.98),5.)*exp(-1.5*phase.z*d);
  var light = uniforms.sunLight*.3183*(shade*facing*forward*(.45+.55*high)+.1)
    + uniforms.skyLight*(.55+.45*high)*(.7+.3*exp(-toward*3.2*min(1.5,phase.z)));
  // Multiple scattering in a pale snow plume.
  light += uniforms.skyLight*.7*pow(input.pigment.rgb,vec3f(4.));
  let gap = uniforms.flameAt-input.centre;
  light += uniforms.flameLight/(dot(gap,gap)+input.size*input.size*.6)*.3183*(.35+.65*exp(-d*phase.z));
  let seen = input.pigment.rgb*light*(.72+.56*material.y);
  let clear = exp(-pow(uniforms.fog.x*input.depth,2.));
  fragmentOutputs.color = body(mix(uniforms.airTint,seen,clear),cover);
}
`,
}
