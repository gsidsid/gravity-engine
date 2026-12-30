import { stroke } from '../media/figures.wgsl.ts'

const plate = /* wgsl */ `
varying paper: vec2f;
varying print: vec4f;
varying ray: vec3f;
varying toward: vec3f;
varying gain: f32;
`

export const lightsVertex = plate + /* wgsl */ `
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  let up = vec3f(0.,1.,0.);
  let axis = input.axis;
  let spec = input.spec;
  let right = vec3f(axis.z,0.,-axis.x);
  var p = input.position;
  let f = vec2f(input.uv.x-.5,.5-input.uv.y);
  var ray = vec3f(0.);
  var toward = axis;
  if (spec.y>2.5) {
    // Keep the globe fixed in its cradle while the sampling plane turns.
    p += axis*1.956*spec.x;
    let view = uniforms.eye-p;
    toward = view/max(.01,length(view));
    var along = cross(up,toward);
    if (dot(along,along)<.0001) { along = right; }
    along = normalize(along);
    ray = 2.*(along*f.x+cross(toward,along)*f.y);
    p += ray*1.747*spec.x;
  } else {
    var offset = vec3f(4.*f.x,.354*f.y-2.403,3.817);
    if (spec.y<.5) {
      offset = vec3f(3.20*f.x,9.6*f.y,.574);
    } else if (spec.y<1.5) {
      offset = vec3f(10.*f.x,.886*f.y,.158);
    }
    p += (right*offset.x+up*offset.y+axis*offset.z)*spec.x;
  }
  let sight = uniforms.eye-input.position;
  let facing = dot(sight,axis);
  vertexOutputs.gain = smoothstep(.06,.31,facing)*uniforms.air.w*visibilityAt(p)*
    (1.-smoothstep(308.,395.,length(sight)));
  vertexOutputs.print = spec;
  vertexOutputs.paper = input.uv.xy;
  vertexOutputs.ray = ray;
  vertexOutputs.toward = toward;
  vertexOutputs.position = uniforms.projection*uniforms.worldView*vec4f(p,1.);
}
`

export const orreryFragment = plate + stroke + /* wgsl */ `
// An inclined armillary sphere. The half of each ring behind the globe
// is dimmer, so the orbital plane reads from either end of the street.
fn observatory(t: f32, ray: vec3f, toward: vec3f) -> vec3f {
  let cold = vec3f(.091,.74,1.);
  let hot = vec3f(1.,.32,.118);
  let px = max(.0001,length(fwidth(ray))*.62);
  let radius = length(ray);
  let pole = normalize(vec3f(.52*cos(t*.22),.84,.52*sin(t*.22)));
  let s = dot(pole,toward);
  let hit = ray-toward*(dot(ray,pole)*sign(s)/max(.064,abs(s)));
  let r = length(hit);
  let bank = dot(hit,toward);
  let dr = max(px,fwidth(r));
  let front = 1.-smoothstep(.59-px,.59+px,radius);
  var orbit = .83*line(r-.787,.008,dr)+.26*line(r-.838,.032,dr);
  orbit += line(r-.886,.006,dr)+.64*line(r-.735,.003,dr);
  orbit *= mix(1.,mix(.16,.75,smoothstep(-.04,.04,bank)),front);
  var ring = (cold*.63+hot*.8)*orbit;
  let lat = normalize(cross(pole,vec3f(1.,0.,0.)));
  let lon = cross(lat,pole);
  let moon = .787*(lat*sin(t)+lon*cos(t));
  let bead = length(ray+dot(moon,toward)*toward-moon);
  ring += hot*(.51+.49*step(0.,dot(moon,toward)))*
    (1.26*(1.-smoothstep(.039-px,.039+px,bead))+.82*exp(-bead*17.));
  let z = sqrt(max(0.,.59*.59-dot(ray,ray)));
  let normal = (ray+toward*z)/.59;
  let u = dot(normal,lat)*cos(t*.46)+dot(normal,lon)*sin(t*.46);
  let v = dot(normal,pole);
  let curl = sin(7.3*v+3.17*u+2.*sin(4.*u-v*8.7));
  let stripe = v+.037*curl+.043*u;
  let color = .5+.5*sin(21.*stripe+sin(3.*u));
  let band = sin(stripe*46.);
  let layers = .32*line(band,.084,max(.01,fwidth(band)))+.18*color;
  let sun = .5+.5*dot(normal,normalize(vec3f(-.83,.58,.21)));
  var world = mix(cold,hot,smoothstep(.51,.72,stripe)*.84);
  world *= front*(.16+.57*sun+layers);
  world += cold*(line(radius-.59,.012,px)+.49*exp(-abs(radius-.59)*15.));
  world += vec3f(.26,.34,.49)*exp(-3.*radius);
  let scan = 1.-smoothstep(.005,.027,px);
  let falloff = 1.-smoothstep(.9,.995,radius);
  return (ring+world)*falloff*(1.-.125*scan*(1.+cos(ray.y*215.-t*4.)));
}
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let t = (uniforms.air.x+input.print.w*47.)*.49;
  fragmentOutputs.color = vec4f(observatory(t,input.ray,input.toward)*input.gain,1.);
}
`

export const lightsFragment = plate + stroke + /* wgsl */ `
var ink: texture_2d<f32>;
var inkSampler: sampler;
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let t = uniforms.air.x+input.print.w*47.;
  var p = input.paper;
  let pix = max(fwidth(p),vec2f(.000001));
  let id = floor(input.print.z+.5);
  let upright = input.print.y<.5;
  var texel: vec2f;
  var bezel: f32;
  if (upright) {
    // The emblems bob slightly. Keep type pinned to the glass.
    let low = abs(id-1.)<.25 || abs(id-4.)<.25;
    let center = vec2f(.5,select(.192,.792,low));
    let q = (p-center)*vec2f(1.,3.);
    let k = 1.-smoothstep(.31,.516,length(q));
    let wave = sin(t*.94+q.x*3.);
    p += (center-p)*(.045*k*sin(t*.73));
    p.y += .014*k*wave;
    texel = vec2f(16.+624.*p.y,224.-208.*p.x);
    let room = min(p,1.-p)*vec2f(1.,3.);
    bezel = min(min(room.x,room.y),room.x+room.y-.025);
  } else {
    texel = vec2f(16.,236.)+p*vec2f(972.,86.);
    let room = min(p,1.-p)*vec2f(11.29,1.);
    bezel = min(min(room.x,room.y),room.x+room.y-.044);
  }
  let color = textureSample(ink,inkSampler,(texel+vec2f(0.,336.*id))/vec2f(1024.,2048.)).rgb;
  var rgb = color*color;
  let px = max(.0001,fwidth(bezel));
  let dots = 1.-smoothstep(.002,.014,max(pix.x,pix.y));
  let grid = p*select(vec2f(324.,29.),vec2f(104.,312.),upright);
  rgb *= 1.+.088*dots*(cos(6.283*grid.y)+cos(6.283*grid.x));
  let sweep = fract(t*.105)*2.23-1.43+select(p.x+.056*p.y,p.y-.061*p.x,upright);
  rgb *= 1.+.36*exp(-abs(sweep)*17.);
  rgb = rgb*smoothstep(-px,px,bezel)+vec3f(.067,.092,.122)*line(bezel-.011,.002,px);
  fragmentOutputs.color = vec4f(rgb*input.gain,1.);
}
`
