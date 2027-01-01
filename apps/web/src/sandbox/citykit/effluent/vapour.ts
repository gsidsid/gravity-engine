import { streetInstance } from '../../streetscape/instance.wgsl.ts'

// Adjacent vertical slices of two uncorrelated scalar fields occupy
// RG and BA. One filtered lookup reconstructs both values in a cell.
export function rollingField(){
  let seed=0x2f68b1c7
  const cells=new Uint8Array(64*64*4)
  for(let j=0;j<cells.length;j+=2){
    seed^=seed<<13
    seed^=seed>>>17
    seed^=seed<<5
    cells[j]=seed>>>24
  }
  for(let z=0;z<64;z++)for(let x=0;x<64;x++){
    const j=4*(x+z*64),i=4*(((x+29)&63)+((z+17)&63)*64)
    cells[j+1]=cells[i]
    cells[j+3]=cells[i+2]
  }
  return cells
}

const plume = /* wgsl */ `
uniform draft: vec4f;
uniform airDose: vec4f;
varying observer: vec3f;
varying volume: vec3f;
varying drift: vec2f;
varying bore: vec4f;
varying pulse: vec4f;
varying sampling: vec2f;
`

export const vertexSource = /* wgsl */ `
${streetInstance}
${plume}
uniform clock: f32;
uniform share: f32;
uniform outputHeight: f32;

@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  let duty = input.duty;
  let draft = uniforms.draft;
  let tap = streetWorld(input)[3].xyz;
  // Keep the mouth on the same curved roof as the chart moves.
  let lip = tap - vec3f(0., draft.w*dot(tap.xz,tap.xz), 0.);
  let eye = uniforms.cameraPosition - lip;
  let speed = length(draft.xy);
  let rise = duty.z * select(.718+.282*uniforms.airDose.y,1.,draft.z < -.5) / (1.+.014*min(speed,36.));
  let spread = rise*.337 + duty.y*1.15;
  let drift = draft.xy*(1.16/(3.24+speed));
  let p = input.position*vec3f(spread,rise,spread);
  let volume = vec3f(p.xz+drift*p.y,p.y).xzy;
  let distanceToTap = length(eye - vec3f(0.,2.4,0.));
  let weight = uniforms.share*(1.-smoothstep(.564,1.,distanceToTap/max(.01,duty.w)));
  // Integer windings preserve the valve and field through the clock wrap.
  let rate = floor(mix(94.,217.,duty.x))/2048.;
  let phase = fract(duty.x*17.41 + uniforms.clock*rate);
  let velocity = floor(20.+21.*duty.x)/16.;
  vertexOutputs.observer = eye;
  vertexOutputs.drift = drift;
  vertexOutputs.volume = volume;
  vertexOutputs.bore = vec4f(duty.y,rise,spread,duty.x);
  vertexOutputs.pulse = vec4f(phase,rate/(1.12+.49*duty.y+1.385*duty.x),velocity*uniforms.clock,weight);

  // Measure the visible stream in output pixels. Keep the near integral
  // through a zoom and retire the shortest noise octave below a pixel.
  let focal = .5*uniforms.outputHeight*abs(uniforms.projection[1].y);
  let scale = focal/max(.01,length(eye)-rise);
  let radius = scale*(.87*duty.y+.064*rise);
  vertexOutputs.sampling = vec2f(mix(5.,16.,smoothstep(1.5,23.,radius)),
    smoothstep(1.,3.,.5*scale*(.853*duty.y+.33)));
  vertexOutputs.position = streetClip(eye-volume);
  if (weight<.0028 || abs(uniforms.projection[2].w)<.0001) {
    vertexOutputs.position = vec4f(2.,2.,2.,1.);
  }
}
`

export const fragmentSource = /* wgsl */ `
${plume}
uniform viewProjection: mat4x4f;
uniform projection: mat4x4f;
uniform sun: vec3f;
uniform mist: vec3f;
var field: texture_2d<f32>;
var fieldSampler: sampler;

fn turbulent(p: vec3f) -> vec2f {
  let i = floor(p);
  let t = fract(p);
  let f = t*t*(3.-2.*t);
  let xy = i.xz+vec2f(29.,17.)*i.y+f.xz+.5;
  let sample = textureSampleLevel(field,fieldSampler,xy/64.,0.);
  return mix(sample.rb,sample.ga,f.y);
}
fn upright(p: vec3f, drift: vec2f) -> vec3f {
  return vec3f(p.xz-drift*p.y,p.y).xzy;
}

@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let boundary = input.volume-input.observer;
  let ray = normalize(boundary);
  let origin = upright(input.observer,input.drift);
  let direction = upright(ray,input.drift);
  let bore = input.bore;
  let inv = select(vec3f(-1.),vec3f(1.),direction>=vec3f(0.))/max(vec3f(.000001),abs(direction));
  let a = (vec3f(-bore.z,0.,-bore.z)-origin)*inv;
  let b = (vec3f(bore.z,bore.y,bore.z)-origin)*inv;
  let lo = min(a,b);
  let hi = max(a,b);
  let start = max(.033,max(max(lo.x,lo.y),lo.z));
  let finish = min(min(hi.x,hi.y),hi.z);
  // Only the exit face can be seen both inside and outside the column.
  if (finish<=start || length(boundary)<.5*(start+finish)) { discard; }

  let frost = uniforms.draft.z>.5;
  let ash = uniforms.draft.z < -.5;
  let dose = uniforms.airDose;
  let pulse = input.pulse;
  let sun = uniforms.sun;
  let r = bore.x;
  let stride = (finish-start)/input.sampling.x;
  var trans = 1.;
  var centre = 0.;
  var scatter = 0.;
  // Shorten the final interval continuously instead of switching all
  // sample positions at one distance. Integrate only its actual length.
  for (var i=0; i<16; i++) {
    let at = start+f32(i)*stride;
    if (at>=finish) { break; }
    let dt = min(stride,finish-at);
    let t = at+.5*dt;
    let p = origin+direction*t;
    let f = saturate(p.y/bore.y);
    let cycle = cos(6.2831853*(pulse.x-p.y*pulse.y));
    var rate = smoothstep(.29-.88*dose.y,.767,cycle);
    if (frost) { rate = .67+.33*cycle; }
    if (ash) { rate = smoothstep(.598,.936,cycle); }
    if (rate<.001) { continue; }
    var offset = p.xz+input.drift*p.y*exp(-p.y/(r*.83+.109));
    let width = r*(.63+.24*smoothstep(0.,.15,f))+p.y*(.084+.117*f);
    let invW = 1./width;
    if (dot(offset,offset)*invW*invW>3.33) { continue; }
    let q = vec3f(offset,p.y).xzy/(r*.853+.33)+vec3f(69.*bore.w,-pulse.z,43.*bore.w);
    let roll = turbulent(.5*q+7.923)-.5;
    offset += width*roll*smoothstep(0.,.28,f)*1.22;
    let d2 = dot(offset,offset)*invW*invW;
    if (d2>1.617) { continue; }
    let eddy = turbulent(q+vec3f(roll,0.)*.934);
    var fine = .5;
    if (input.sampling.y>0.) { fine = mix(.5,turbulent(2.*q).x,input.sampling.y); }
    let puff = .524*eddy.x+.271*eddy.y+.205*fine;
    let profile = 1.-smoothstep(.06,1.+.578*(puff-.5),d2);
    let cooling = smoothstep(.003,.068,f)*(1.-smoothstep(.216,1.,f));
    let edge = smoothstep(.198,.803,puff+.33*(.43-f));
    let tau = rate*profile*cooling*dose.x*dt*(.099+1.089*edge)*invW;
    let extinction = trans*(1.-exp(-tau));
    centre += extinction*t;
    scatter += extinction*clamp(.444+.435*puff+.171*f+.188*dot(offset*invW,sun.xz),.23,1.);
    trans -= extinction;
  }
  let alpha = 1.-trans;
  if (alpha*pulse.w<.0028) { discard; }
  let mean = centre/alpha;
  let anchor = uniforms.viewProjection*vec4f(ray*mean,0.)+uniforms.projection[3];
  fragmentOutputs.fragDepth = anchor.z/anchor.w;
  let day = smoothstep(-.148,.232,sun.y);
  let forward = pow(saturate(dot(ray,sun)),9.)*(1.-.76*dose.z);
  let colour = select(mix(vec3f(.162,.198,.219),vec3f(.787,.825,.865)+vec3f(.225,.216,.131)*forward,day),
    mix(vec3f(.079,.073,.069),vec3f(.313,.276,.252),day),ash);
  let lit = colour*(.434+.771*scatter/alpha)*(1.-.163*dose.z);
  let air = exp(-mean*dose.w);
  fragmentOutputs.color = vec4f(mix(uniforms.mist,lit,air),pulse.w*alpha*(.544+.281*air));
}
`
