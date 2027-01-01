// Both sources use camera-facing drops, elongated along their velocity.
const frame = /* wgsl */ `
attribute position: vec3f;
uniform worldView: mat4x4f;
uniform projection: mat4x4f;

fn stretched(uv: vec2f, along: vec2f, size: f32, ratio: f32) -> vec4f {
  return vec4f(size*(uv.x*vec2f(along.y,-along.x)+uv.y*along*ratio),0.,0.);
}
`
const surface = /* wgsl */ `
varying at: vec2f;
varying alpha: f32;
varying sheet: f32;
`

export const splash = {
  vertexSource: /* wgsl */ `
${frame}
${surface}
attribute uv: vec2f;
uniform impact: vec4f;
uniform contactPoint: vec2f;
uniform wind: vec3f;

@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  let seed = input.position;
  let impact = uniforms.impact;
  let power = impact.y;
  let angle = seed.x*6.2831853;
  let direction = vec2f(cos(angle),sin(angle));
  let wind = uniforms.wind.xz;
  // A scalloped sheet of water precedes the detached droplets.
  vertexOutputs.sheet = step(seed.z,-.1);
  if (seed.z <= -.1) {
    let age = impact.x;
    let u = seed.y;
    let scallop = .53+.227*sin(9.*angle+.5)+.142*sin(23.*angle)+.13*sin(41.*angle-3.*age);
    let speed = sqrt(power)*(.42+scallop);
    let elevation = max(0.,age*(8.85*speed-4.905*age));
    let radial = 3.55+.92*scallop+age*5.86+(1.-exp(-age*4.))*u*u*(1.84+scallop*3.02);
    let xz = uniforms.contactPoint+direction*radial+wind*age*u*.14;
    let y = impact.z-.53+u*(elevation+1.2);
    vertexOutputs.at = vec2f(angle,u);
    vertexOutputs.alpha = smoothstep(0.,.09,age)*(1.-smoothstep(.32,1.39,age))*min(1.,power*1.39);
    vertexOutputs.position = uniforms.projection*uniforms.worldView*vec4f(xz.x,y,xz.y,1.);
  } else {
    let age = impact.x-seed.y*.317;
    let drag = 1.-exp(-1.08*max(0.,age));
    let spread = 2.+seed.y*3.+drag*(7.+seed.z*13.)*power;
    let xz = direction*spread+uniforms.contactPoint+wind*drag*.22;
    let grain = fract(seed.y*33.37+seed.x*31.88+seed.z*39.53);
    let vertical = 4.+grain*8.+1.6*sin(9.*angle);
    let y = impact.z+.42+vertical*age*sqrt(power)-4.905*age*age;
    let p = uniforms.worldView*vec4f(xz.x,y,xz.y,1.);
    let width = (.045+.62*seed.y*seed.y*seed.y)*(.53+drag);
    let planar = direction*(7.+seed.z*13.)*(1.-drag)*power+wind*.22;
    let v = (uniforms.worldView*vec4f(planar.x,vertical*sqrt(power)-9.81*age,planar.y,0.)).xy;
    let along = v/max(.0001,length(v));
    let fade = smoothstep(0.,.073,age)*(1.-smoothstep(.86,2.59,age));
    vertexOutputs.at = input.uv;
    vertexOutputs.alpha = min(1.,power)*fade*smoothstep(impact.z-.8,impact.z+.6,y)*(.154+.44*(1.-seed.y));
    vertexOutputs.position = uniforms.projection*(p+stretched(input.uv,along,width,1.17+.8*(1.-drag)));
  }
}
`,
  fragmentSource: /* wgsl */ `
${surface}
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  if (input.sheet > .5) {
    let t = input.at.x;
    let v = input.at.y;
    let lace = .48+.29*sin(77.*t+3.2*v+1.44*sin(18.*t+v))+.16*sin(196.*t-7.3*v)+.12*cos(371.*t+9.2*v);
    let veil = input.alpha*(.18+.37*lace)*(1.-smoothstep(.41,.87+.18*lace,v));
    fragmentOutputs.color = vec4f(mix(vec3f(.34,.69,.74),vec3f(.972,.996,.99),.37+.63*lace),veil);
  } else {
    let mask = max(0.,1.-dot(input.at,input.at));
    fragmentOutputs.color = vec4f(.852,.94,.976,input.alpha*mask*mask);
  }
}
`,
}

const drop = /* wgsl */ `
varying at: vec2f;
varying base: vec2f;
varying light: vec3f;
varying opacity: f32;
varying mist: f32;
`

// A drop falls ballistically. Suspended mist loses its velocity to drag
// and catches the wind. Both use the waterline recorded at ejection.
export const spray = {
  vertexSource: /* wgsl */ `
${frame}
${drop}
attribute seed: vec3f;
attribute launch: vec4f;
attribute impulse: vec4f;
attribute carried: vec2f;
uniform origin: vec3f;
uniform sun: vec3f;
uniform air: vec2f;

@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  let seed = input.seed;
  let age = uniforms.origin.y-input.launch.w;
  let strength = input.impulse.y;
  let mist = step(.46,seed.z);
  let life = mix(1.65,2.13+1.79*seed.y,mist);
  if (strength <= 0. || age < 0. || age >= life) {
    vertexOutputs.position = vec4f(2.,2.,2.,1.);
    return vertexOutputs;
  }
  let angle = 6.2831853*(seed.x+input.impulse.w);
  let dir = vec2f(cos(angle),sin(angle));
  let damping = mix(.63,1.9,mist);
  let travel = (1.-exp(-age*damping))/damping;
  let speed = dir*(2.6+(6.+seed.y*12.)*strength)+input.impulse.xz;
  let wind = (uniforms.air-input.carried)*mix(.21,.89,mist)/max(.001,age);
  let xz = input.launch.xz-uniforms.origin.xz+speed*travel+wind*(age-travel);
  let vy = (1.7+6.7*seed.y)*strength;
  let y = input.launch.y+.24+mix(age*(vy-4.905*age),
    (2.1+.96*vy)*travel+.39*sin(angle+age*1.77)-.29*age,mist);
  let p = uniforms.worldView*vec4f(xz.x,y,xz.y,1.);
  let v = mix(speed,wind,min(1.,damping*travel));
  let path = (uniforms.worldView*vec4f(v.x,mix(vy-9.81*age,.27,mist),v.y,0.)).xy;
  let along = select(vec2f(0.,1.),normalize(path),length(path) > .01);
  let size = mix(.014+.035*seed.x,(.98+1.56*seed.x)*(.74+.68*age)*(.54+.68*strength),mist);
  let view = p+stretched(input.position.xy,along,size,mix(3.15,1.36,mist));
  let fade = smoothstep(0.,mix(.057,.29,mist),age)*(1.-smoothstep(.19,1.,age/life));
  let depth = smoothstep(.05,.72,-view.z);
  let direction = dot((uniforms.worldView*vec4f(uniforms.sun,0.)).xyz,normalize(view.xyz));
  vertexOutputs.at = input.position.xy;
  vertexOutputs.mist = mist;
  vertexOutputs.base = seed.xy+vec2f(input.impulse.w,.004*age);
  vertexOutputs.opacity = fade*strength*depth*mix(.38,.103,mist)*smoothstep(-.62,.34,y-input.launch.y);
  vertexOutputs.light = mix(vec3f(.48,.65,.72),vec3f(.964,.977,.98),
    saturate(.37+.66*uniforms.sun.y+.34*direction*direction));
  vertexOutputs.position = uniforms.projection*view;
}
`,
  fragmentSource: /* wgsl */ `
${drop}
var washMapSampler: sampler;
var washMap: texture_2d<f32>;
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let mask = max(0.,1.-dot(input.at,input.at));
  var alpha = input.opacity*mask*mask;
  if (input.mist > .5 && alpha > 0.) {
    let gust = textureSampleLevel(washMap,washMapSampler,input.base+.0095*input.at,0.).ba;
    let rip = textureSampleLevel(washMap,washMapSampler,input.base+.0265*input.at+.006*gust,0.).b;
    alpha *= .318+.82*gust.x+.47*rip;
  }
  fragmentOutputs.color = vec4f(input.light,alpha);
}
`,
}
