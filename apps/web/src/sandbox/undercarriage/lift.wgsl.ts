// Coordinates are signed fractions of the fore and right half-spans.
// Match the physical load at the outlets and blend across the centre of
// a shared footprint without a hard seam between neighbouring plumes.
export const liftGain = /* wgsl */ `
fn liftGain(at: vec2f, balance: vec3f) -> f32 {
  let side = 2.*smoothstep(vec2f(-1.),vec2f(1.),at)-1.;
  return max(0.,1.+dot(side,balance.xy)+side.x*side.y*balance.z);
}
`

// Flood optics and gas share an additive pass and the real nacelle depth.
// Negative reach identifies lens or halo. Positive reach bounds a motor.
const lift = /* wgsl */ `
uniform world: mat4x4f;
uniform cameraPosition: vec3f;
uniform power: f32;
uniform vanes: vec2f;
uniform balance: vec3f;
varying level: f32;
varying sampleAt: vec3f;
varying ray: vec3f;
varying phase: f32;
varying face: f32;
varying reach: f32;

fn deflect(p: vec3f) -> vec3f {
  return p+p.y*vec3f(uniforms.vanes.x,0.,uniforms.vanes.y);
}
`

export const outflowShader = {
  vertexSource: /* wgsl */ `
${lift}
${liftGain}
attribute position: vec3f;
attribute normal: vec3f;
attribute color: vec4f;
attribute uv: vec2f;
uniform worldView: mat4x4f;
uniform projection: mat4x4f;
uniform worldViewProjection: mat4x4f;
uniform lights: f32;

@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  vertexOutputs.position = vec4f(2.,2.,2.,1.);
  if (input.color.w > 0.) {
    let p = (uniforms.worldView*vec4f(input.position,1.)).xyz;
    let axis = normalize((uniforms.worldView*vec4f(input.normal,0.)).xyz);
    let face = dot(normalize(-p),axis);
    if (uniforms.lights <= 0. || face <= 0.) { return vertexOutputs; }
    vertexOutputs.face = face;
    vertexOutputs.phase = step(.15,abs(input.color.x));
    if (input.color.x < 0.) {
      vertexOutputs.sampleAt = vec3f(input.uv,0.);
      vertexOutputs.reach = -2.;
      vertexOutputs.position = uniforms.projection*vec4f(p,1.);
    } else {
      let ratio = max(1.,abs(p.z)*.002/input.color.w);
      vertexOutputs.sampleAt = vec3f(input.uv*6.,ratio);
      vertexOutputs.reach = -1.;
      let offset = input.uv*6.*input.color.w*min(2.,ratio);
      vertexOutputs.position = uniforms.projection*vec4f(p.xy+offset,p.z+.12,1.);
    }
  } else if (uniforms.power > 0.) {
    let exitAt = input.color.xyz;
    let power = uniforms.power*liftGain(sign(exitAt.xz),uniforms.balance);
    if (power<=0.) { return vertexOutputs; }
    vertexOutputs.level = power;
    let reach = .82+5.04*sqrt(power);
    var delta = input.position-exitAt;
    if (delta.y < 0.) { delta.y = -reach; }
    let world = uniforms.world;
    let linear = mat3x3f(world[0].xyz,world[1].xyz,world[2].xyz);
    let eye = (uniforms.cameraPosition-(world*vec4f(exitAt,1.)).xyz)*linear;
    // Integrate the unsheared bell. Deflect only the projected column
    // and the receiving-plane intersection.
    let ray = delta-(eye-eye.y*vec3f(uniforms.vanes.x,0.,uniforms.vanes.y));
    vertexOutputs.reach = reach;
    vertexOutputs.sampleAt = delta;
    vertexOutputs.ray = ray;
    vertexOutputs.face = dot(ray,input.normal);
    vertexOutputs.phase = exitAt.x+exitAt.z*1.71;
    vertexOutputs.position = uniforms.worldViewProjection*vec4f(exitAt+deflect(delta),1.);
  }
}
`,
  fragmentSource: /* wgsl */ `
${lift}
uniform time: f32;
uniform ground: f32;
uniform hullReveal: f32;

fn floodLens(sampleAt: vec3f, phase: f32, reach: f32, face: f32) -> vec3f {
  let r = dot(sampleAt.xy,sampleAt.xy);
  let tint = mix(vec3f(1.,.854,.613),vec3f(.825,.936,1.),phase);
  if (reach < -1.5) {
    let lens = 1.-smoothstep(.779,.944,r);
    let ring = .862+.091*cos(sqrt(r)*83.);
    let source = exp(-9.9*r);
    return tint*lens*(ring+.783*source)*uniforms.hullReveal;
  }
  let beam = smoothstep(.024,.76,face);
  let glow = .071*exp(-.129*r)+.222*exp(-.625*r);
  return tint*glow*beam*uniforms.hullReveal/sampleAt.z;
}

fn ventral(sampleAt: vec3f, ray: vec3f, phase: f32, reach: f32, face: f32, power: f32) -> vec3f {
  let d = ray/max(1e-6,length(ray));
  let eye = sampleAt-ray;
  let lo = vec3f(-1.16,-reach,-1.16);
  let hi = vec3f(1.16,.234,1.16);
  let inv = select(vec3f(-1.),vec3f(1.),d >= vec3f(0.))/max(abs(d),vec3f(1e-6));
  let a = (lo-eye)*inv;
  let b = (hi-eye)*inv;
  let nearHit = min(a,b);
  let farHit = max(a,b);
  var start = max(nearHit.x,max(nearHit.y,nearHit.z));
  var end = min(farHit.x,min(farHit.y,farHit.z));
  if ((face > 0.) != (start < 0.)) { discard; }
  start = max(0.,start);

  // Clip to the actual apron before marching the ray.
  let slope = (uniforms.world*vec4f(deflect(d),0.)).y;
  let altitude = uniforms.ground+uniforms.cameraPosition.y-uniforms.world[3].y;
  if (slope < -.00001) { end = min(end,-altitude/slope); }
  if (slope > .00001) { start = max(start,-altitude/slope); }
  if (end <= start) { discard; }
  let stepSize = (end-start)/14.;
  var p = eye+d*(start+.5*stepSize);
  var light = vec3f(0.);
  let t = uniforms.time+phase;
  for (var i=0; i<14; i++) {
    let x = max(0.,-p.y);
    let u = x/reach;
    let w = 1.-u;
    let offset = p.xz+u*.057*vec2f(sin(t*12.+x*2.8),sin(t*15.-x*3.));
    let r = dot(offset,offset);
    let train = sin(10.*x-t*27.+phase);
    let cell = cos(7.3*x-.16*x*x);
    let wave = sin(dot(offset,vec2f(11.,17.))+5.6*x-t*17.)*cos(13.*p.x+t*21.-7.2*x);
    let width = .255+.161*exp(-x*3.5)+.05*cell*w+.024*wave+.109*u*u;
    let z = r/(width*width);
    let core = exp(-3.1*z)*w*w*(1.46+.17*train+.146*wave);
    let annular = exp(-5.2*abs(z-.649))*w*w*(.34+.09*cell);
    let steam = exp(-.592*z)*w*(.372+.092*wave+.061*train);
    let ring = exp(-39.*abs(r-.157)-x*6.);
    light += vec3f(.747,.91,1.)*core+vec3f(.113,.46,.86)*(steam+annular)+vec3f(.176,.586,1.)*ring;
    p += d*stepSize;
  }
  light *= stepSize*(.801+1.62*power)*smoothstep(0.,.082,power)/(1.+.92*d.y*d.y);
  return light*uniforms.hullReveal/(1.+.33*light);
}

@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  var light: vec3f;
  if (input.reach < 0.) {
    light = floodLens(input.sampleAt,input.phase,input.reach,input.face);
  } else {
    light = ventral(input.sampleAt,input.ray,input.phase,input.reach,input.face,input.level);
  }
  fragmentOutputs.color = vec4f(light,1.);
}
`,
}

const landing = /* wgsl */ `
uniform vehicle: mat4x4f;
varying at: vec3f;
varying offset: vec2f;
`

export const deckShader = {
  vertexSource: /* wgsl */ `
${landing}
attribute position: vec3f;
uniform worldViewProjection: mat4x4f;
uniform world: mat4x4f;
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  let p = vec4f(input.position,1.);
  vertexOutputs.at = (uniforms.vehicle*uniforms.world*p).xyz;
  vertexOutputs.offset = input.position.xz;
  vertexOutputs.position = uniforms.worldViewProjection*p;
}
`,
  fragmentSource: /* wgsl */ `
${landing}
${liftGain}
uniform balance: vec3f;
uniform searchOrigin: vec3f;
uniform searchAxis: vec3f;
uniform workOrigin: vec3f;
uniform workAxis: vec3f;
uniform motor: vec3f;
uniform fore: vec3f;
uniform aft: vec3f;
uniform power: f32;
uniform lights: f32;
uniform feet: f32;
uniform hullReveal: f32;
uniform vanes: vec2f;
uniform bogie: vec4f;

fn flood(at: vec3f, origin: vec3f, axis: vec3f, spread: f32, reach: f32) -> f32 {
  let ray = at-origin;
  let d2 = max(.001,dot(ray,ray));
  let d = dot(ray,axis);
  let radius = .22+max(d,0.)*spread;
  let radial = max(0.,d2-d*d)/(radius*radius);
  let edge = 1.-smoothstep(.49,1.33,radial);
  let pool = .45*edge+.33*exp(-1.42*radial)+.22*exp(-.32*radial);
  let diffuse = saturate(-dot(uniforms.vehicle[1].xyz,ray)*inverseSqrt(d2));
  return pool*diffuse*smoothstep(0.,.4,d)/(1.+d2/reach);
}

// Resolve the individual contact patches as the gear settles. The
// broader bogie shadow remains between the tires.
fn shade(at: vec3f, foot: vec3f) -> f32 {
  let delta = vec3f(at.xy,abs(at.z))-foot;
  let h = max(0.,-delta.y);
  let bogie = uniforms.bogie;
  let d = abs(delta.xz);
  let outer = abs(d.x-bogie.x);
  let wheel = vec2f(mix(outer,min(d.x,outer),bogie.w),abs(d.y-bogie.y));
  let edge = max(wheel-vec2f(.044,.067)*bogie.z,vec2f(0.));
  let w = .074*bogie.z+.61*h;
  let body = max(d-vec2f(bogie.x,.142),vec2f(0.));
  let shadow = .67*exp(-dot(edge,edge)/(w*w))+.33*exp(-dot(body,body)/(.065+.58*h));
  return shadow*(1.-smoothstep(.015,1.32,h));
}

@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let at = input.at;
  var color = vec3f(0.);
  if (uniforms.lights > 0.) {
    let mirror = vec3f(1.,1.,-1.);
    let beam = flood(at,uniforms.searchOrigin,uniforms.searchAxis,.318,218.)
      +flood(at,mirror*uniforms.searchOrigin,mirror*uniforms.searchAxis,.318,218.);
    let work = flood(at,uniforms.workOrigin,uniforms.workAxis,.592,23.)
      +flood(at,mirror*uniforms.workOrigin,mirror*uniforms.workAxis,.592,23.);
    color += uniforms.lights*(vec3f(.667,.698,.729)*beam+vec3f(.328,.284,.219)*work);
  }
  if (uniforms.power > 0.) {
    let spot = at.xz-(at.y-uniforms.motor.y)*uniforms.vanes;
    let jet = vec3f(abs(spot.x),at.y,abs(spot.y))-uniforms.motor;
    let w = .623+.38*max(-jet.y,0.);
    var power = uniforms.power;
    if (any(uniforms.balance!=vec3f(0.))) {
      power *= liftGain(spot/min(uniforms.motor.xz,vec2f(w)),uniforms.balance);
    }
    let r = dot(jet.xz,jet.xz)/(w*w);
    let falloff = 1.-smoothstep(1.,4.2+3.7*power,-jet.y);
    let hot = exp(-1.9*r)+.211*exp(-.41*r);
    color += vec3f(.216,.398,.558)*hot*falloff*power*smoothstep(-.19,.6,-jet.y);
  }
  var shadow = 0.;
  if (uniforms.feet > 0.) {
    shadow = .49*uniforms.feet*(shade(at,uniforms.fore)+shade(at,uniforms.aft));
  }
  let fade = (1.-smoothstep(36.,49.,length(input.offset)))*uniforms.hullReveal;
  fragmentOutputs.color = vec4f(color/(1.+.65*color),shadow)*fade;
}
`,
}
