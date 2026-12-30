import { gustScale, jetLimit, wakeLimit } from './airflow.ts'

// The same moving air acts on every stem. A wake advects along its axis,
// and overlapping jets add momentum before conversion back to velocity.
export const airflow = /* wgsl */ `
uniform airWind: vec4f;
uniform airPlace: vec4f;
uniform airJets: array<vec4f,${jetLimit * 3}>;
uniform airWake: array<vec4f,${wakeLimit}>;
uniform airWakeFlow: array<vec4f,${wakeLimit}>;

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
    let n = vec3f(g.x,sqrt(max(.01,1. - g.x * g.x - g.w * g.w)),g.w);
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

fn airAt(p: vec3f) -> vec3f {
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
  if (speed < .01) { return v; }
  return mix(v,push / speed,speed / (speed + length(v) + .001));
}

fn airBend(v: vec3f, stiffness: f32) -> vec3f {
  let s = dot(v,v);
  return v / max(.001,sqrt(s)) * (s / (s + stiffness * stiffness));
}
`
