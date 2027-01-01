import { surfaceDepth } from '../light/lamps.ts'
import { eddies, ink, jitter } from './ink.ts'

const nozzle = /* wgsl */ `
uniform box: vec4f; // length, half width, throttle, command flag
uniform recess: f32;
varying entry: vec3f;
varying ray: vec3f;
varying emission: f32;
varying run: vec4f; // power, seed, near plane, exit face
varying axis: vec3f;
varying depth: f32;
`

export const plume = {
  vertexSource: /* wgsl */ `
${nozzle}
attribute position: vec3f;
attribute normal: vec3f;
attribute color: vec4f; // exit centre and radius
attribute tangent: vec4f; // command and seed
attribute heading: vec3f;
uniform world: mat4x4f;
uniform viewProjection: mat4x4f;
uniform eyePosition: vec3f;
uniform command: vec3f;
uniform outletPower: array<vec4f,5>;

@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  let box = uniforms.box;
  var power = select(box.z,saturate(dot(uniforms.command,input.tangent.xyz)),box.w > .5);
  // Each indexed exit has six four-vertex faces. A damaged or
  // vectoring bank supplies independent levels in mount order.
  if (box.w>1.5) {
    let exit = input.vertexIndex/24u;
    power = uniforms.outletPower[exit>>2u][exit&3u];
  }
  if (power <= .001) {
    vertexOutputs.position = vec4f(2.,2.,2.,1.);
    return vertexOutputs;
  }
  // A small command is a short full pulse.
  vertexOutputs.emission = select(1.,sqrt(power/max(.001,box.z)),box.w>1.5);
  if (box.w==1. || box.w==3.) { power = .3+.7*pow(power,.36); }
  // A vectorable port uses the common gas direction. Its opening is
  // already metered in outletPower, independently of the signed valves.
  let d = select(input.heading,uniforms.command,all(input.heading==vec3f(0.)));
  let u = normalize(cross(d,select(vec3f(0.,1.,0.),vec3f(0.,0.,1.),abs(d.y) > .9)));
  let basis = mat3x3f(d,u,cross(d,u));
  let q = vec3f(mix(-uniforms.recess,box.x,input.position.x),input.position.yz*box.y);
  let p = input.color.xyz+basis*q*input.color.w;
  let world = uniforms.world;
  let linear = mat3x3f(world[0].xyz,world[1].xyz,world[2].xyz);
  let scale = length(world[0].xyz);
  let offset = uniforms.eyePosition-(world*vec4f(input.color.xyz,1.)).xyz;
  let eye = (offset*linear/(scale*scale)*basis)/input.color.w;
  let clip = uniforms.viewProjection*(world*vec4f(p,1.));
  let ray = q-eye;
  vertexOutputs.entry = q;
  vertexOutputs.ray = ray;
  vertexOutputs.axis = linear*d/scale;
  vertexOutputs.position = clip;
  vertexOutputs.depth = clip.w;
#ifdef USE_REVERSE_DEPTHBUFFER
  let near = 2.*(clip.w-clip.z);
#else
  let near = 2.*clip.z;
#endif
  vertexOutputs.run = vec4f(power,input.tangent.w,near,dot(input.normal,ray));
}
`,
  fragmentSource: /* wgsl */ `
${nozzle}
${ink}
${eddies}
${surfaceDepth}
${jitter}
uniform gas: vec4f; // settled radius, shock length, turn, free fraction
uniform air: vec4f; // seconds, frame, pressure ratio, density
uniform sunward: vec3f;
uniform sunLight: vec3f;
uniform hullReveal: f32;
uniform small: f32;

fn square(x: f32) -> f32 { return x*x; }
fn gate(a: f32, b: f32, x: f32) -> f32 { return saturate((x-a)/(b-a)); }

// Mixing gas around the nearly clear core in dense air. Reject empty
// samples before fetching streaks and evaluating the shock structure.
fn stream(p: vec3f, power: f32, seed: f32) -> vec3f {
  let gas = uniforms.gas;
  let x = max(p.x,0.);
  let run = x/uniforms.box.x;
  let t = uniforms.air.x;
  let slow = swirl(vec3f(x*.021-t*1.3,seed,.3));
  let offset = p.yz + (slow.rg-.5)*run*run*3.4;
  let r = length(offset);
  let phase = x/gas.y;
  let radius = gas.x+(1.-gas.x)*exp(-phase*1.9)+.045*cos(6.2832*phase)*exp(-phase*.5)+.017*x;
  let s = r/radius;
  if (s > 1.9) { return vec3f(0.); }
  let way = offset/max(r,.02);
  let n = swirl(vec3f(x*.037-t*3.1,offset/radius*.27+seed));
  let f = swirl(vec3f(x*.11-t*8.3,offset/radius*.8-seed));
  let line = swirl(vec3f(x*.011-t*1.7,way*.55+seed)).r*.6+swirl(vec3f(x*.02-t*2.9,way*1.6-seed)).b*.5;
  let rough = .03+.95*gate(.08,.75,run)*gate(.06,.5,run);
  let edge = s+(n.r-.5)*rough*1.3+(f.b-.5)*rough*.9;
  let skin = .1+.42*gate(0.,.85,run);
  let blend = gate(.15,.6,run);
  let shell = exp(-square((edge-.9)/skin))*(1.-.6*blend);
  let core = 1.-smoothstep(.55,1.15,edge);
  let threads = square(mix(.25+1.5*line,.2+2.2*n.g*f.r+.4*n.a,blend));
  let fade = square(1.-gate(.18,1.,run));

  // A diamond and its oblique shocks cross once per cell. The first
  // compression also forms a bright disc at high pressure ratios.
  let k = fract(phase);
  let cell = floor(phase);
  let cone = abs(k-.58)*select(1.35,2.3,k < .58)+s*1.45;
  let slant = s-abs(k-.58)*1.75;
  let sheet = exp(-slant*slant*130.)*(1.-smoothstep(.75,1.05,s))*exp(-cell*.3)*gate(-.05,.25,phase);
  let hot = (1.-smoothstep(.05,1.05,cone))*exp(-cell*.24)*gate(-.05,.25,phase);
  let blue = vec3f(.05,.17,1.);
  let pale = vec3f(.17,.24,1.);
  let rose = vec3f(1.,.36,.3);
  let white = vec3f(1.,.8,.68);
  var c = mix(blue,pale,gate(.02,.35,run))*shell*(.34+1.5*exp(-x*.28))*threads;
  c += mix(pale,rose,.55*gate(.2,.9,run))*core*(.03+.09*blend)*threads;
  c += vec3f(1.,.27,.05)*shell*gate(.35,.8,run)*n.g*.24;
  c += mix(rose,white,hot)*hot*hot*3.4*(.35+1.3*line);
  c += mix(pale,rose,.4)*sheet*.5*(.4+line);
  if (cell < .5) {
    let squeeze = gate(.8,.25,uniforms.air.z);
    let disc = exp(-square((k-.46-.05*s*s)/.05))*(1.-smoothstep(.05,.5,s))*squeeze;
    let trail = smoothstep(.4,.56,k)*exp(-(k-.46)*5.)*(1.-smoothstep(0.,.48+.2*(k-.46),s))*squeeze;
    c += white*(disc*13.+trail*5.);
  }
  return c*fade*(.35+.65*power)*1.25;
}

fn bell(p: vec3f, power: f32, streaks: f32) -> vec3f {
  let x = p.x+1.15;
  let r = length(p.yz);
  let l2 = x*x+r*r;
  let angle = atan2(r,x);
  let wide = max(.3,uniforms.gas.z*1.12+.1);
  let lobe = pow(max(0.,cos(min(1.,angle/wide)*1.5708)),1.9);
  let thin = 1.32/l2;
  let cut = smoothstep(-.02,.2,p.x+.35-.3*r);
  let lip = exp(-square((angle-wide*.62)/.1))*.45;
  let c = mix(vec3f(.16,.33,1.),vec3f(.62,.75,1.),gate(.1,.8,thin));
  let edge = max(0.,1.-l2/square(uniforms.box.y));
  let glow = pow(thin,1.22)*lobe*(1.+lip)*edge*edge;
  return c*glow*streaks*cut*1.6*(.3+.7*power);
}

// As the bell expands in vacuum the gas thins as inverse distance
// squared. Equal angular steps resolve the bright part of the ray.
fn vacuum(eye: vec3f, d: vec3f, first: f32, last: f32, phase: vec2f, offset: f32) -> vec3f {
  let q = eye+vec3f(1.15,0.,0.);
  let middle = -dot(q,d);
  let aside = sqrt(max(.01,dot(q,q)-middle*middle));
  let chord = square(uniforms.box.y)-aside*aside;
  if (chord <= 0.) { return vec3f(0.); }
  let start = max(first,middle-sqrt(chord));
  let end = min(last,middle+sqrt(chord));
  if (end <= start) { return vec3f(0.); }
  // Sample injector streaks once at the brightest point.
  let near = eye+d*clamp(middle,start,end);
  let wide = length(near.yz);
  let way = near.yz/max(.001,wide);
  let broad = swirl(vec3f(way*.62+phase.y,atan2(wide,near.x+1.15)*.35+uniforms.air.x*.011)).r;
  let fine = swirl(vec3f(way*1.9-phase.y,uniforms.air.x*.05-aside*.01)).b;
  let streaks = .55+.9*broad*mix(1.,fine*1.6,.55);
  let angle = atan((start-middle)/aside);
  let da = (atan((end-middle)/aside)-angle)/7.;
  var glow = vec3f(0.);
  for (var i=0; i<7; i++) {
    let g = tan(angle+(f32(i)+offset)*da);
    glow += bell(eye+d*(middle+aside*g),phase.x,streaks)*(1.+g*g);
  }
  return glow*aside*da*uniforms.gas.w;
}

@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let here = length(input.ray);
  if (uniforms.hullReveal <= 0. || here < 1e-6 || input.depth <= 0.) { discard; }
  let box = uniforms.box;
  let gas = uniforms.gas;
  let d = input.ray/here;
  let eye = input.entry-input.ray;
  let low = vec3f(-uniforms.recess,-box.yy);
  let high = vec3f(box.x,box.yy);
  let safe = select(vec3f(-1.),vec3f(1.),d>=vec3f(0.))*max(abs(d),vec3f(1e-6));
  let a = (low-eye)/safe;
  let b = (high-eye)/safe;
  let entry = min(a,b);
  let exit = max(a,b);
  var first = max(entry.x,max(entry.y,entry.z));
  var last = min(exit.x,min(exit.y,exit.z));
  // One integration per ray, even with the lens inside the nozzle box.
  if (input.run.w > 0.) {
    if (first > 0.) { discard; }
    first = 0.;
  }
  let hold = mix(max(1.25,gas.x*1.3)+.05*box.x+1.1,box.y,gas.w);
  let A = dot(d.yz,d.yz);
  let B = dot(eye.yz,d.yz);
  let C = dot(eye.yz,eye.yz)-hold*hold;
  if (A > 1e-6) {
    let D = B*B-A*C;
    if (D <= 0.) { discard; }
    first = max(first,(-B-sqrt(D))/A);
    last = min(last,(-B+sqrt(D))/A);
  } else if (C > 0.) { discard; }
  let behind = surfaceDepth(input.position.xy);
  if (behind > 0.) { last = min(last,here*behind/input.depth); }
  if (last <= first) { discard; }
  let steps = select(22,9,uniforms.small > .5);
  let offset = jitter(input.position.xy,uniforms.air.y);
  var sum = vec3f(0.);
  if (gas.w < .995) {
    let dt = (last-first)/f32(steps);
    for (var i=0; i<steps; i++) {
      let p = eye+d*(first+(f32(i)+offset)*dt);
      sum += stream(p,input.run.x,input.run.y)*smoothstep(-.5,.05,p.x);
    }
    sum *= dt*(1.-gas.w);
  }
  if (gas.w > .005) {
    sum += vacuum(eye,d,first,last,input.run.xy,offset);
  }
  sum *= select(.62,3.2,uniforms.small > .5);
  var cover = 0.;
  if (uniforms.small > .5) {
    // Drops freezing in the expanding gas catch the sun.
    let haze = 1.-exp(-dot(sum,vec3f(.5)));
    let toward = .35+.9*pow(max(0.,.5+.5*dot(normalize(input.axis),uniforms.sunward)),2.);
    cover = haze*.5;
    sum = sum*.42+uniforms.sunLight*haze*.075*toward;
  }
  let emission = uniforms.hullReveal*input.emission;
  sum *= emission*smoothstep(0.,.03,input.run.z);
  fragmentOutputs.color = ink(sum,cover*emission);
}
`,
}
