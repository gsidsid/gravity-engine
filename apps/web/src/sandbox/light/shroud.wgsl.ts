import { cameraLens } from './camera.wgsl.ts'
import { sceneResponse } from './response.wgsl.ts'

/** Only march the ray segment inside the swept hull and ahead of opaque
 * surfaces. Heat and condensation share that segment and the hull samples. */
export const shroudShader = /* wgsl */ `
varying vUV: vec2f;
var depthMap: texture_depth_2d;
var hull: texture_3d<f32>;
var hullSampler: sampler;
uniform low: vec3f;
uniform extent: vec3f;
uniform ahead: vec3f;
uniform sunLight: vec3f;
uniform skyLight: vec3f;
uniform toShip: mat4x4f;
uniform air: vec4f; // mach, shock, vapour, seconds
uniform heat: f32;
uniform frame: f32;
${cameraLens}
${sceneResponse}

fn apart(p: vec3f) -> f32 {
  let q = (p-uniforms.low)/uniforms.extent;
  let c = clamp(q,vec3f(.004),vec3f(.996));
  return textureSampleLevel(hull,hullSampler,c,0.).r*7.97+length((q-c)*uniforms.extent);
}
fn hash3(p: vec3f) -> f32 {
  var a = fract(p*.1031);
  a += dot(a,a.zyx+31.32);
  return fract((a.x+a.y)*a.z);
}
fn cloud(p: vec3f) -> f32 {
  let i = floor(p);
  let u = fract(p);
  let f = u*u*(3.-2.*u);
  let e = vec2f(0.,1.);
  return mix(mix(mix(hash3(i),hash3(i+e.yxx),f.x),mix(hash3(i+e.xyx),hash3(i+e.yyx),f.x),f.y),
    mix(mix(hash3(i+e.xxy),hash3(i+e.yxy),f.x),mix(hash3(i+e.xyy),hash3(i+e.yyy),f.x),f.y),f.z);
}
fn bell(x: f32) -> f32 { return exp(-x*x); }

// Compressed air radiates at the bow. The wake integrates four samples
// along the path of the hull with a widening, exponentially cooling trail.
fn emission(p: vec3f, q: vec3f, r: f32, lead: f32, stand: f32, trail: f32) -> vec3f {
  let air = uniforms.air;
  let body = exp(-r/(stand*.55))*smoothstep(-.25,.95,lead);
  let bow = bell((r-stand)/(.16+.05*r))*smoothstep(.1,.9,lead);
  const lag = vec4f(.05,.16,.38,.72);
  var wake = 0.;
  for (var k = 0; k < 4; k++) {
    let back = trail*lag[k];
    let width = .34+.045*back;
    wake += bell(apart(p+uniforms.ahead*back)/width)*exp(-lag[k]/.33);
  }
  wake *= 1.-smoothstep(-.35,.35,lead);
  let run = q.x+air.w*72.;
  let curls = cloud(vec3f(run*.16,q.yz*2.7))*.6+cloud(vec3f(run*.37,q.yz*6.3))*.4;
  let flicker = .86+.28*cloud(vec3f(run*.09,q.yz*.5));
  let white = vec3f(1.,.72,.44);
  let orange = vec3f(1.,.31,.075);
  let rose = vec3f(.93,.2,.26);
  let light = mix(orange,white,air.y*body)*body*2.3 + mix(rose,orange,.45)*bow*.5
    + mix(rose*.75,orange,exp(-r*.8))*wake*(.1+smoothstep(.34,.78,curls))*.27;
  return light*air.y*air.y*flicker;
}
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let trail = mix(5.,34.,uniforms.heat);
  let depth = metres(textureLoad(depthMap,vec2i(input.position.xy),0));
  let o = (uniforms.toShip*vec4f(uniforms.observer[3].xyz,1.)).xyz;
  let d = (uniforms.toShip*vec4f(eyeRay(input.vUV,1.),0.)).xyz;
  let ahead = uniforms.ahead;
  let a = uniforms.low+min(vec3f(0.),-ahead*trail);
  let b = uniforms.low+uniforms.extent+max(vec3f(0.),-ahead*trail);
  let inv = 1./select(d,select(vec3f(1e-6),vec3f(-1e-6),d<vec3f(0.)),abs(d)<vec3f(1e-6));
  let s = (a-o)*inv;
  let l = (b-o)*inv;
  let n = min(s,l);
  let m = max(s,l);
  var t = max(0.,max(n.x,max(n.y,n.z)));
  let end = min(depth,min(m.x,min(m.y,m.z)));
  if (end <= t) { discard; }
  let jitter = fract(52.9829189*fract(dot(input.position.xy+5.588238*(uniforms.frame%64.),vec2f(.06711056,.00583715))));
  let unit = length(d);
  // Avoid a degenerate wake frame in a steep, banked entry.
  let across = cross(ahead,vec3f(.13,.98,.11));
  let side = normalize(select(across,cross(ahead,vec3f(0.,0.,1.)),dot(across,across)<1e-6));
  let over = cross(side,ahead);
  let air = uniforms.air;
  let stand = mix(.9,.34,smoothstep(1.,12.,air.x));
  var sum = vec3f(0.);
  var clear = 1.;
  // Short steps close to the hull, where the glow is thin.
  for (var i = 0; i < 44 && t < end && clear > .02; i++) {
    let span = max(.13,apart(o+d*t)*.42);
    let p = o+d*min(t+jitter*span/unit,end);
    let r = apart(p);
    let stepLength = min(span,(end-t)*unit);
    let lead = (apart(p+ahead*.7)-r)/.7;
    let q = vec3f(dot(p,ahead),dot(p,side),dot(p,over));
    var light = vec3f(0.);
    if (air.y > .002) { light = emission(p,q,r,lead,stand,trail); }
    var fade = 1.;
    if (air.z > .002) {
      // Air expanding past the widest section cools below its dew point.
      let ring = bell((lead+.22)/.16)*exp(-r*.95)*smoothstep(.02,.25,r);
      let puff = smoothstep(.25,.75,cloud(vec3f(q.x*.55+air.w*31.,q.yz*.9))*.65+
        cloud(vec3f(q.x*1.7+air.w*47.,q.yz*2.6))*.35);
      fade = exp(-ring*puff*air.z*.8*stepLength);
    }
    sum += clear*(light*stepLength+(uniforms.sunLight*.12+uniforms.skyLight)*(1.-fade));
    clear *= fade;
    t += span/unit;
  }
  if (clear > .9995 && luminance(sum) < .0004) { discard; }
  fragmentOutputs.color = vec4f(sum,clear);
}
`

export const minglesShader = /* wgsl */ `
varying vUV: vec2f;
var lit: texture_2d<f32>;
var air: texture_2d<f32>;
${sceneResponse}
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let p = vec2i(input.position.xy);
  let a = textureLoad(air,p,0);
  let c = textureLoad(lit,p,0);
  fragmentOutputs.color = vec4f(encode(decode(c.rgb)*a.a+a.rgb),c.a);
}
`
