import { gustScale, jetLimit, wakeLimit } from './airflow.ts'

// The same moving air acts on every stem. A wake advects along its axis,
// and overlapping jets add momentum before conversion back to velocity.
const airUniforms = /* wgsl */ `
uniform airWind: vec4f;
uniform airPlace: vec4f;
uniform airJets: array<vec4f,${jetLimit * 3}>;
uniform airWake: array<vec4f,${wakeLimit}>;
uniform airWakeFlow: array<vec4f,${wakeLimit}>;
`

export const airField = /* wgsl */ `
fn jetNormal(g: vec4f) -> vec3f {
  return vec3f(g.x,sqrt(max(.01,1. - g.x * g.x - g.w * g.w)),g.w);
}

fn jet(p: vec3f, e: vec4f, d: vec4f, g: vec4f) -> vec3f {
  let q = p - e.xyz;
  let x = dot(q,d.xyz);
  let h = g.y;
  var v = vec3f(0.);
  if (x > 0.) {
    let core = min(d.w,7.41 * e.w / max(x,.01));
    let width = max(.0848 * x,.62 * g.z);
    let offset = q - x * d.xyz;
    let f = 1. + dot(offset,offset) / (width * width) * .4142;
    v = d.xyz * (core / (f * f) * (1. - smoothstep(.72 * h,1.02 * h,x)));
  }
  if (h < 1e5) {
    // Strike position and wall jet in the local tangent plane.
    let n = jetNormal(g);
    let at = p - (e.xyz + d.xyz * h);
    let over = dot(at,n);
    let s = at - n * over;
    let r = max(length(s),.001);
    let k = max(r / h,.3);
    let peak = 1.32 * e.w / h * pow(k,-1.1) * smoothstep(0.,.3,r / h);
    let thickness = .098 * h * pow(k,.9);
    let z = max(0.,over);
    let speed = min(d.w,peak * max(.15,1. + 1.3 * dot(s / r,d.xyz)));
    v += s / r * speed * exp(-.693 * z * z / (thickness * thickness));
  }
  return v;
}

fn airGust(p: vec3f) -> vec3f {
  let gust = uniforms.airPlace;
  let q = (p + gust.xyz) * .021;
  let a = sin(q.zxy * vec3f(1.,1.7,1.3) + vec3f(0.,2.1,4.2) + 1.9 * sin(q.yzx * .61));
  let b = sin(q.yzx * vec3f(3.1,2.7,3.7) + a * 1.3 + vec3f(1.3,0.,2.6));
  return gust.w * ((a * .8 + b * .45) * vec3f(${gustScale},${gustScale * .45},${gustScale}));
}

// Velocity and the share of the flow driven by the engines.
fn currentAt(p: vec3f) -> vec4f {
  var v = uniforms.airWind.xyz;
  if (uniforms.airPlace.w > .01) { v += airGust(p); }
  for (var i = 0; i < ${wakeLimit}; i++) {
    let w = uniforms.airWake[i];
    if (w.w <= 0.) { break; }
    let flow = uniforms.airWakeFlow[i];
    let q = p - w.xyz;
    let along = dot(q,flow.xyz / max(.001,length(flow.xyz)));
    let width = max(w.w,flow.w);
    let side = dot(q,q) - along * along;
    v += flow.xyz * exp(-side / (w.w * w.w) - along * along / (width * width));
  }
  var push = vec3f(0.);
  for (var i = 0; i < ${jetLimit * 3}; i += 3) {
    let e = uniforms.airJets[i];
    if (e.w <= 0.) { break; }
    let velocity = jet(p,e,uniforms.airJets[i+1],uniforms.airJets[i+2]);
    push += velocity * length(velocity);
  }
  let speed = sqrt(length(push));
  if (speed < .01) { return vec4f(v,0.); }
  return vec4f(mix(v,push / speed,speed / (speed + length(v) + .001)),speed/(speed+14.));
}

fn airAt(p: vec3f) -> vec3f { return currentAt(p).xyz; }

fn airBend(v: vec3f, stiffness: f32) -> vec3f {
  let s = dot(v,v);
  return v / max(.001,sqrt(s)) * (s / (s + stiffness * stiffness));
}
`

export const airflow = airUniforms + airField

// Keep this optional so vegetation does not carry the flake displacement
// path. A falling drop moves around the gas and then the wall jet.
export const airAside = /* wgsl */ `
fn airAside(point: vec3f) -> vec3f {
  var p = point;
  for (var i = 0; i < ${jetLimit * 3}; i += 3) {
    let e = uniforms.airJets[i];
    if (e.w <= 0.) { break; }
    let d = uniforms.airJets[i+1];
    let g = uniforms.airJets[i+2];
    let q = p-e.xyz;
    let x = dot(q,d.xyz);
    let reach = min(g.y,.5*e.w);
    let radius = (1.15*g.z+.19*max(0.,x))*smoothstep(-2.*g.z,0.,x)*(1.-smoothstep(.7*reach,reach*1.05,x));
    let s = q-x*d.xyz;
    let r = max(length(s),.001);
    p += s/r*(sqrt(r*r+radius*radius)-r);
    if (g.y < 1e5) {
      let n = jetNormal(g);
      let c = p-(e.xyz+d.xyz*g.y);
      let over = dot(c,n);
      let radial = c-n*over;
      let rr = max(length(radial),.001);
      let z = max(0.,over);
      let t = .25*g.y*pow(max(rr/g.y,.3),.9);
      let width = g.y*pow(max(0.,1.32*e.w/(12.*g.y)),.909)*exp(-z*z/(t*t));
      p += radial/rr*(sqrt(rr*rr+width*width)-rr);
    }
  }
  return p;
}
`
