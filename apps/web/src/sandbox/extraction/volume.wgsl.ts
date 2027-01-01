import { liftGain } from '../undercarriage/lift.wgsl.ts'
import { chamber } from '../optics/chamber.wgsl.ts'
import { count, radius, inner, pitch } from './layout.ts'
import { spindrift } from './opening.wgsl.ts'

/** Scattering and attenuation in metres in the lift's moving frame. */
export const liftVolume = /* wgsl */ `
var turbulence: texture_3d<f32>;
var turbulenceSampler: sampler;
uniform inside: f32;
uniform inverseProjection: mat4x4f;
uniform cameraToLift: mat4x4f;
uniform nozzles: vec2f;
uniform foreJets: vec4f;
uniform belly: vec4f;
uniform settling: f32;
uniform jets: vec4f;
uniform eye: vec3f;
uniform extent: vec3f;
uniform shutter: vec3f;
uniform thrust: vec4f;
uniform room: vec4f;
uniform ducts: vec4f;
uniform airflow: vec4f;
uniform advection: vec4f;
const angle = ${(2 * Math.PI) / count};
const radius = ${radius.toFixed(1)};
const inner = ${inner.toFixed(1)};
const pitch = ${pitch.toFixed(1)};

fn turbulenceAt(p: vec3f) -> vec4f { return textureSampleLevel(turbulence,turbulenceSampler,p,0.); }
fn nearest(d: vec2f, pair: vec2f) -> vec2f { return select(d+pair,d-pair,dot(d,pair)>0.); }
fn segment(p: vec3f, ray: vec3f, extent: vec3f) -> vec2f {
  let inv = (step(vec3f(0.),ray)*2.-1.)/max(vec3f(.00001),abs(ray));
  let a = -inv*p;
  let b = abs(inv)*extent;
  let lo = a-b;
  let hi = a+b;
  return vec2f(max(max(lo.x,lo.y),lo.z),min(min(hi.x,hi.y),hi.z));
}
${spindrift}
${chamber}
${liftGain}

// Backtrace to the intake. A short-haul deck drains by sector, a heavy
// deck by longitudinal rows. The fourth component softens the shear seam.
fn entrain(p: vec3f, pull: f32) -> vec4f {
  if (pull <= .0001) { return vec4f(p,1.); }
  let ducts = uniforms.ducts;
  let k = 1./(1.-.982*pull);
  var at: vec2f;
  var div: vec2f;
  if (ducts.x == 0.) {
    let a = angle*floor(atan2(p.x,select(p.z,.00001,abs(p.z)<.00001))/angle+.5);
    let dir = vec2f(sin(a),cos(a));
    let mouth = dir*radius;
    at = mouth+(p.xz-mouth)*k;
    div = vec2f(dot(vec2f(dir.y,-dir.x),at)/max(1.,dot(at,dir)*tan(.5*angle)),0.);
  } else {
    let mid = .5*(ducts.w+floor(inner+(ducts.y-1.)*ducts.x+.5));
    let collector = max(0.,floor((abs(p.x)-inner)/ducts.x+.5));
    let row = select(floor(inner+collector*ducts.x+.5),ducts.w,abs(p.x)>mid);
    let station = clamp(floor(p.z/pitch+.5),-ducts.z,ducts.z);
    let mouth = vec2f(select(-row,row,p.x>=0.),pitch*station);
    at = mouth+(p.xz-mouth)*k;
    div = 2.*(at-mouth)/vec2f(ducts.x,pitch);
    if (abs(station)==ducts.z && station*div.y>0.) { div.y *= .25; }
    if (row==ducts.w && mouth.x*div.x>0.) { div.x *= .59; }
  }
  let seam = 1.-smoothstep(0.,.27,pull)*smoothstep(.69,1.11,max(abs(div.x),abs(div.y)));
  return vec4f(at.x,p.y/(1.-.872*pull),at.y,seam);
}
fn dust(point: vec3f) -> vec2f {
  let clock = uniforms.thrust.x;
  let front = uniforms.thrust.z;
  let pull = uniforms.thrust.w;
  let sample = entrain(point,pull);
  let p = sample.xyz;
  let age = min(uniforms.settling,3.);
  let downwind = uniforms.airflow.xy*(.13+.36*age+.24*p.y);
  let outlet = p.xz-uniforms.nozzles-downwind;
  let fore = uniforms.foreJets.xy;
  let side = uniforms.jets.xy;
  let balance = vec3f(uniforms.foreJets.zw,uniforms.jets.w);
  // Advect the broad cloud from the projected centre of thrust. The
  // individual jets must still clear the floor at their actual exits.
  let d = outlet-(fore*balance.x+side*balance.y);
  let r = length(d);
  if (r > front*1.62+5. || sample.w <= 0. || p.y > 8.) { return vec2f(0.); }
  let dir = d/max(.1,r);
  let engine = nearest(outlet,side);
  let pair = nearest(engine,fore);
  let proximity = select(min(dot(engine,engine),1.74*r*r),dot(pair,pair),dot(fore,fore)>0.);
  // A slow floor jet widens into a crosswind and tears into wisps above it.
  let q = d-.21*uniforms.advection.xy;
  let flow = turbulenceAt(vec3f(q*.009,.016*r+.039*p.y-.031*clock));
  let drift = dot(dir,uniforms.airflow.xy);
  let edge = front*(.51+.58*flow.r+.13*flow.a)+.45*drift;
  let roll = r-edge;
  let height = exp(-roll*roll/(16.+.77*front));
  let swirl = (.063+.067*uniforms.advection.z)*dir+.125*flow.gb;
  let eddy = turbulenceAt(vec3f(swirl+q*.023,p.y*.129-.091*clock+.012*r+.14*flow.a));
  let layer = .49+height*(.78+.94*flow.b)+.69*eddy.r+.061*max(0.,drift);
  let v = (p.y+.37*(.5-eddy.a))/layer;
  let shell = 1.-smoothstep(-.19*front,.24*front+2.,roll+2.4*eddy.g);
  var jet = smoothstep(.31,5.17,proximity);
  var current = uniforms.jets.z;
  if (any(balance!=vec3f(0.))) {
    // A banked hull projects to a skew grid. Recover both signed
    // coordinates in that grid before blending the four local loads.
    let det = fore.x*side.y-fore.y*side.x;
    if (abs(det)>1e-5) {
      let axes = vec2f(outlet.x*side.y-outlet.y*side.x,fore.x*outlet.y-fore.y*outlet.x);
      let load = liftGain(axes/det,balance);
      jet = mix(1.,smoothstep(.31,5.17,proximity/max(.001,load)),min(1.,load));
      current *= sqrt(load);
    }
  }
  let froth = smoothstep(.16,.87,.448*flow.g+.37*eddy.r+.259*eddy.a);
  let profile = (.106+.612*froth)*exp(-v*v*1.23);
  let mass = jet*sample.w*shell*profile*(.38+.89*height)*(1.+pull*2.13)*uniforms.advection.w;
  return vec2f(mass,mass*current*exp(-.042*proximity-.341*p.y));
}

// Closest approach to a finite, widening light column along the visible ray.
fn column(p: vec3f, ray: vec3f, span: f32, origin: vec3f, axis: vec3f, reach: f32, width: f32) -> f32 {
  let v = p-origin;
  let cosT = dot(ray,axis);
  let s = clamp((cosT*dot(v,axis)-dot(v,ray))/max(.0001,1.-cosT*cosT),0.,span);
  let h = clamp(dot(v+s*ray,axis),0.,reach);
  let a = v-h*axis;
  let d = a+ray*clamp(-dot(a,ray),0.,span);
  let w = width+.089*h;
  let phase = 1.+pow(max(0.,-cosT),4.)*2.;
  let taper = (1.-smoothstep(.26,1.,h/reach))*min(1.,span/w);
  return phase*taper*exp(-1.2*dot(d,d)/(w*w));
}
fn shafts(p: vec3f, ray: vec3f, span: f32) -> vec3f {
  let sun = uniforms.sun;
  let extent = uniforms.extent;
  let shutter = uniforms.shutter;
  let room = uniforms.room;
  var light = vec3f(0.);
  for (var i = -1; i <= 1; i++) {
    for (var j = 0; j < 2; j++) {
      let side = f32(j)*2.-1.;
      if (uniforms.ducts.x > 0.) {
        // The shutter's leading rails move independently of the table.
        let z = (f32(i)+.5)*shutter.z;
        let pos = vec3f(side*shutter.x,shutter.y,z);
        light += vec3f(.023,.035,.048)*column(p,ray,span,pos,vec3f(0.,-1.,0.),278.,6.);
      } else {
        let pos = vec3f(42.*f32(i),41.68-room.x,60.47*side);
        light += vec3f(.048,.036,.023)*column(p,ray,span,pos,vec3f(0.,-.8,-.6*side),43.,1.51);
      }
    }
  }
  if (sun.y > .04 && room.z > .002) {
    let toRoof = vec3f(sun.x,0.,sun.z)/sun.y;
    let q = p+(extent.y-p.y)*toRoof-vec3f(0.,extent.y*.5,0.);
    let hit = segment(q,ray-ray.y*toRoof,extent*vec3f(room.z,.5,1.));
    let len = max(0.,min(span,hit.y)-max(0.,hit.x));
    let forward = pow(max(0.,dot(sun,ray)),5.);
    light += vec3f(.031,.029,.026)*(1.-exp(-len*.017))*(.54+1.21*forward);
  }
  return light;
}

fn result(source: vec4f, coefficients: vec4f) -> vec4f {
  return vec4f(source.rgb*coefficients.a+coefficients.rgb,source.a);
}
fn ventilate(source: vec4f, uv: vec2f, depth: f32, pixel: vec2f) -> vec4f {
  let at = (uniforms.inverseProjection*vec4f(2.*uv-1.,0.,1.)).xyz;
  let ray = normalize((uniforms.cameraToLift*vec4f(at,0.)).xyz);
  let stopM = depth*length(at)/max(.001,abs(at.z));
  let jitter = fract(52.982*fract(dot(pixel,vec2f(.06711,.00584))));
  if (uniforms.drift.z > 0.) { return result(source,outside(ray,stopM,jitter)); }
  let eye = uniforms.eye;
  let room = uniforms.room;
  let roomHalf = uniforms.extent*vec3f(1.,.5,1.);
  let hit = segment(eye-vec3f(0.,roomHalf.y,0.),ray,roomHalf);
  var start = max(hit.x,0.);
  var end = min(hit.y,stopM);
  if (end <= start) { return source; }
  let light = shafts(eye+start*ray,ray,end-start);
  let surface = chamberLight(eye+ray*stopM,ray);
  var flow = vec4f(surface.rgb+light*room.y,surface.a);
  if (uniforms.thrust.y > 0.) {
    let width = select(uniforms.thrust.z*1.48+5.,106.,uniforms.thrust.w>0.);
    let nearBed = segment(eye-vec3f(uniforms.nozzles.x,4.07,uniforms.nozzles.y),ray,vec3f(width,4.,width));
    start = max(start,nearBed.x);
    end = min(end,nearBed.y);
    if (end > start) {
      let dt = (end-start)/15.;
      var mass = vec2f(0.);
      for (var i=0; i<15; i++) {
        mass += dust(eye+ray*(start+(f32(i)+jitter)*dt));
      }
      let opacity = 1.-exp(-mass.x*dt*.066*uniforms.thrust.y*room.y);
      let mineral = mix(vec3f(.562,.434,.337),vec3f(.453,.557,.621),room.w);
      let forward = pow(max(dot(ray,uniforms.sun),0.),4.);
      let glow = light*.88+mineral*(.64+.29*room.z+.48*forward)
        +vec3f(.03,.24,.88)*mass.y/max(.017,mass.x);
      flow = mix(flow,vec4f(glow,0.),opacity);
    }
  }
  return result(source,flow);
}
`
