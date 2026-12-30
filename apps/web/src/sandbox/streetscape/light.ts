import { streetInstance, yaw } from './instance.wgsl.ts'

const pose = /* wgsl */ `
${yaw}
fn stance(job: f32) -> mat3x3f {
  return yaw(select(select(select(0.,.773,job>1.5),-2.86,job>2.5),3.323,job>3.5));
}
fn stepUp(mark: vec4f) -> vec3f {
  return vec3f(mark.z,select(.171,.22,mark.y>2.5 && mark.y<3.5),mark.w);
}
`

const surface = /* wgsl */ `
varying eye: vec3f;
varying at: vec3f;
varying n: vec3f;
varying shadeLocal: vec3f;
varying localEye: vec3f;
varying localSun: vec3f;
varying coat: vec4f;
varying optical: vec2f;
#ifdef POSTER
varying lens: vec2f;
#else
varying phase: f32;
varying role: f32;
#endif
uniform sun: vec3f;
uniform seconds: f32;
`

export const vertex = /* wgsl */ `
${streetInstance}
${surface}
attribute normal: vec3f;
attribute color: vec4f;
attribute uv2: vec2f;
#ifdef POSTER
attribute uv: vec2f;
#else
${pose}
#endif
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  let world = streetWorld(input);
  let f = streetAxes(world);
  var at = input.position;
  var n = input.normal;
#ifdef POSTER
  vertexOutputs.lens = input.uv;
#else
  let phase = input.duty.x;
  let role = input.duty.y;
  vertexOutputs.phase = phase;
  vertexOutputs.role = role;
  if (role > .5) {
    let t = uniforms.seconds+phase*71.;
    let reading = role<1.5;
    let pivot = select(vec3f(0.,1.674,-.051),vec3f(0.,1.312,-.236),reading);
    let above = smoothstep(pivot.y-.163,pivot.y-.111,at.y);
    let sway = .011*sin(t*.84)+.006*sin(t*1.171);
    let glance = select(.287*sin(t*.64)+.139*sin(t*.383),.074*sin(t*.81),reading);
    let look = yaw(above*glance);
    at = pivot+look*(at-pivot);
    let breath = smoothstep(select(1.,.7,reading),pivot.y-.21,at.y);
    at += breath*vec3f(sway,.0031*sin(2.12*t),.006*cos(.72*t));
    let turn = stance(role);
    n = turn*(look*n);
    at = stepUp(input.duty)+turn*at;
  }
#endif
  let eye = (uniforms.cameraPosition-world[3].xyz)-f*at;
  vertexOutputs.eye = eye;
  vertexOutputs.at = at;
  vertexOutputs.position = streetClip(eye);
  vertexOutputs.localEye = eye*f;
  vertexOutputs.localSun = uniforms.sun*f;
  vertexOutputs.n = f*n;
  vertexOutputs.shadeLocal = n;
  vertexOutputs.coat = input.color;
  vertexOutputs.optical = input.uv2;
}
`

const finish = /* wgsl */ `
fn grain(a: vec2f) -> f32 {
  var p = fract(a.xyx*vec3f(.1031,.11369,.13787));
  p += dot(p,p.yzx+17.21);
  return fract((p.x+p.z)*p.y);
}
fn speckle(a: vec2f) -> f32 {
  let i = floor(a);
  let f = fract(a);
  let q = f*f*(3.-2.*f);
  return mix(mix(grain(i),grain(i+vec2f(1,0)),q.x),
             mix(grain(i+vec2f(0,1)),grain(i+vec2f(1,1)),q.x),q.y);
}
fn sunup() -> f32 { return smoothstep(-.13,.29,uniforms.sun.y); }
`

export const fragment = /* wgsl */ `
${surface}
${finish}
uniform mist: vec3f;
uniform density: f32;
#ifdef PROBE
var probe: texture_cube<f32>;
var probeSampler: sampler;
uniform probeMip: f32;
#endif
#ifdef POSTER
var art: texture_2d<f32>;
var artSampler: sampler;
#else
uniform campaignTint: vec3f;
#endif

fn returnLight(at: vec3f, r: vec3f, rough: f32, noon: f32) -> vec3f {
  let sky = mix(vec3f(.084,.126,.171),uniforms.mist,1.-smoothstep(-.24,.83,r.y));
  let field = mix(vec3f(.058,.062,.059),sky,smoothstep(-.32,.12,r.y));
  // The canopy blocks the high sky. Brush marks soften its strip lights.
  let q = at.xz+r.xz*(4.107-at.y)/max(.001,r.y);
  let shade = step(0.,r.y)*(1.-smoothstep(3.86,4.33,abs(q.y)))*(1.-smoothstep(6.81,7.26,abs(q.x)));
  let delta = vec2f(max(0.,min(abs(q.x),abs(abs(q.x)-4.53))-1.46),q.y+1.231);
  let lamp = vec3f(1.71,1.547,1.223)*(1.-smoothstep(.104,.177+rough*1.4,length(delta)));
  return field*field*(.12+.76*noon)*(1.-.871*shade)+lamp*shade;
}

@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let at = input.at;
  let sun = uniforms.sun;
  let d = length(input.eye);
  let V = input.eye/max(.001,d);
  let N = normalize(input.n);
  let F = normalize(input.shadeLocal);
  let r = reflect(-normalize(input.localEye),F);
  let tag = i32(input.optical.y+.5);
  let day = sunup();
  let nl = saturate(dot(sun,N));
  let fres = pow(1.-saturate(dot(N,V)),5.);
  let axis = abs(F);
  let p = select(vec2f(select(at.z,at.x,axis.z>axis.x),at.y),at.xz,axis.y>max(axis.x,axis.z));
  let footprint = max(.0001,max(length(dpdx(p)),length(dpdy(p))));
  let stain = speckle(p*vec2f(159.,21.))-.5;
  let fine = (speckle(p*613.)-.5)*(1.-smoothstep(.001,.0045,footprint));
  let rough = clamp(input.optical.x+.061*stain+.041*fine,.06,.95);
  let occlusion = .19+.81*input.coat.a;
  // Low sun through the open entrance and warm strips overhead.
  var direct = smoothstep(-.18,.68,-input.localSun.z)*smoothstep(-.04,.158,sun.y);
  direct *= 1.-smoothstep(-4.6,-3.92,at.z+(4.14-at.y)*input.localSun.z/max(.04,sun.y));
  var ambient = vec3f(.217,.276,.358)*(.68+.31*N.y)*(.105+.885*day);
  var strip = vec3f(1.,.834,.61)*(.243+.174*F.y)*exp(-.058*(at.z+1.23)*(at.z+1.23));
#ifdef POSTER
  let uv = (input.lens*vec2f(1.,8.)-vec2f(.005,.01))/vec2f(.99,.98);
  let dx = dpdx(uv);
  let dy = dpdy(uv);
#else
  let role = input.role;
  if (input.phase>=1.) {
    direct = smoothstep(-.03,.149,sun.y);
    strip = vec3f(.017,.01,.004);
    ambient *= 1.573;
  }
  // The ticket counter and print light nearby suits after dark.
  if (role>.5) {
    var delta = vec3f(4.53*floor(at.x/4.53+.5),4.108,-1.231)-at;
    if (role>2.5 && role<3.5) { delta = vec3f(at.x,4.58,-1.97)-at; }
    delta.x -= clamp(delta.x,-1.457,1.457);
    let reach = 1./(.63+dot(delta,delta));
    let gain = max(0.,dot(F,normalize(delta)));
    strip = vec3f(1.,.834,.61)*reach*(.39+2.763*gain);
    if (role<1.5) {
      let panel = vec3f(-4.621,2.651,1.507)-at;
      strip += uniforms.campaignTint*.56*(.061+max(0.,dot(F,normalize(panel))))/(.24+dot(panel,panel));
      let pad = vec3f(-4.621,1.074,-.157)-at;
      strip += vec3f(.103,.19,.23)/(.81+25.*dot(pad,pad));
    } else if (role<2.5) {
      let ticket = vec3f(4.5195,2.368,-.796)-at;
      strip += vec3f(.078,.421,.493)*(.07+max(0.,dot(F,normalize(ticket))))/(.64+dot(ticket,ticket));
    }
  }
#endif
  let sunPower = vec3f(1.34,1.125,.82)*direct;
  var base = max(vec3f(0.),input.coat.rgb*(1.+.125*stain+.231*fine));
  if (tag==2) { base *= 1.+.102*(1.-smoothstep(.0008,.003,footprint))*sin(dot(p,vec2f(2480.,886.))); }
  var lit = base*base*((ambient+strip)*occlusion+sunPower*nl);
  let nh = max(0.,dot(normalize(V+sun),N));
  let spec = rough*rough;
  let ggx = spec*spec/max(.00001,3.14159*pow(1.+nh*nh*(spec*spec-1.),2.));
  var env = returnLight(at,r,rough,day);
#ifdef PROBE
  if (rough<.61) {
    let ray = reflect(-V,N)*vec3f(1.,-1.,-1.);
    let colour = textureSampleLevel(probe,probeSampler,ray,uniforms.probeMip*(.018+.71*rough*rough)).rgb;
    let horizon = 1.-smoothstep(.082,.693,r.y);
    env = mix(env,colour*colour*1.462,horizon*(1.-rough));
  }
#endif
  let f0 = select(vec3f(.033),mix(vec3f(.37),base*base,.67),tag==1);
  let fraction = f0+(max(f0,vec3f(1.-rough))-f0)*fres;
  let highlight = sunPower*min(3.5,ggx*.21)*nl;
  lit = lit*(1.-fraction)+fraction*(env*occlusion+highlight);
  if (tag==3) {
    lit = 3.45*input.coat.rgb*input.coat.rgb;
#ifdef POSTER
  } else if (tag==4) {
    // Polarised cover glass over subpixel emitters.
    let radiance = textureSampleGrad(art,artSampler,uv,dx,dy).rgb;
    let pixels = 1.-smoothstep(.00058,.0016,footprint);
    let lens = fract(uv*vec2f(1920.,800.))-.5;
    let diode = 1.+pixels*(.108-.711*dot(lens,lens));
    let light = radiance*radiance*diode*(1.414+.104*day);
    lit = mix(light,env+highlight,.025+.522*fres)+.011*day;
#else
    if (input.phase>=1.) {
      let f = fract(.794*uniforms.seconds+input.phase);
      let flash = 1.-smoothstep(.048,.119,abs(f-.268));
      lit *= .096+1.415*flash;
    }
  } else if (tag==5) {
    let plane = (4.098-at.y)/max(.001,r.y);
    let canopy = at.xz+r.xz*plane;
    let delta = vec2f(max(0.,min(abs(canopy.x),abs(abs(canopy.x)-4.53))-1.46),canopy.y+1.231);
    let lamp = (1.-smoothstep(.108,.196,length(delta)))*step(.001,r.y);
    let arch = step(0.,r.z)*smoothstep(.15,.9,r.z);
    let horizon = smoothstep(-.213,-.081,r.y)*(1.-smoothstep(-.059,.153,r.y));
    // The sill, sky and aperture resolve at different distances in a visor.
    let bevel = smoothstep(.521,.802,abs(r.x))*step(r.z,0.);
    let cut = abs(r.y+.197)-.005;
    let shadow = smoothstep(.034,.17,r.y)*(1.-smoothstep(.16,.46,r.y));
    let skyBand = 1.-smoothstep(.018,.109,abs(r.y-.118));
    var trim = vec3f(.066,.109,.144)*skyBand+vec3f(.011,.022,.035)*shadow;
    trim += vec3f(.231,.172,.129)*(1.-smoothstep(0.,.018,cut))*(.31+.69*bevel);
    trim *= .19+.81*day;
    let buildings = mix(vec3f(.193,.15,.129),vec3f(.079,.112,.134),abs(sin(3.86*r.x)));
    var reflected = env*vec3f(.64,.849,1.18)+highlight;
    reflected += horizon*buildings*(.48+.52*day);
    reflected += vec3f(.096,.29,.34)*arch+vec3f(.97,.732,.425)*lamp;
    let pad = vec3f(4.519,2.34,-.796)-at;
    let halo = vec3f(.292,.712,.893)*exp(-139.*(1.-saturate(dot(normalize(pad),r))))*step(1.5,role);
    lit = (trim+halo+reflected)*(.39+.563*fres)*(.62+.38*occlusion)+.32*lit;
    lit += vec3f(.048,.033,.061)*fres;
#endif
  }
  var value = sqrt(max(lit,vec3f(0.)));
  if (tag!=3 && tag!=4) {
    let high = max(vec3f(0.),value-.731);
    value += high/(1.+high*3.16)-high;
  }
  let path = exp(-d*min(.0012,uniforms.density+.000065));
  fragmentOutputs.color = vec4f(mix(uniforms.mist,value,path),1.);
}
`

const spill = /* wgsl */ `
varying at: vec3f;
varying local: vec3f;
`

export const spreadVertex = /* wgsl */ `
${streetInstance}
${spill}
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  let world = streetWorld(input);
  let f = streetAxes(world);
  let eye = (uniforms.cameraPosition-world[3].xyz)-f*input.position;
  vertexOutputs.at = input.position;
  vertexOutputs.local = eye*f;
  vertexOutputs.position = streetClip(eye);
}
`

export const spreadFragment = /* wgsl */ `
${spill}
uniform sun: vec3f;
uniform campaignTint: vec3f;
var art: texture_2d<f32>;
var artSampler: sampler;
${finish}
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let p = input.at.xz-vec2f(-4.621,1.498);
  let v = normalize(input.local);
  let abrasion = speckle(p*vec2f(9.,381.));
  let q = abs(p);
  let pool = smoothstep(0.,1.,q.y)*exp(-.327*q.y-.636*q.x*q.x);
  var light = uniforms.campaignTint*pool*(.32-.171*sunup());
  let surface = reflect(-v,vec3f(0.,1.,0.));
  let distance = -p.y/max(.001,surface.z);
  let bias = .031*(.42+distance)*(abrasion-.5);
  let ray = input.at.xy+distance*surface.xy+vec2f(0.,bias);
  let uv = .5-(ray-vec2f(-4.621,2.651))/vec2f(3.84,1.6);
  let edge = max(abs(uv.x-.5),abs(uv.y-.5));
  let footprint = 1.-smoothstep(.391,.611,edge);
  let fresnel = .041+.61*pow(max(0.,1.-v.y),5.);
  let tint = textureSampleLevel(art,artSampler,uv,5.66+abrasion).rgb;
  light += tint*footprint*(fresnel+.032);
  var cover = 1.-smoothstep(1.813,2.29,q.x);
  cover *= smoothstep(-3.328,-2.971,input.at.z)*(1.-smoothstep(.213,.727,input.at.z));
  fragmentOutputs.color = vec4f(light*(.714+.375*abrasion)*cover,1.);
}
`

const tread = /* wgsl */ `
varying sole: vec2f;
varying role: f32;
`

export const contactVertex = /* wgsl */ `
${streetInstance}
${tread}
${pose}
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  let world = streetWorld(input);
  let offset = streetAxes(world)*(stepUp(input.duty)+stance(input.duty.y)*input.position);
  vertexOutputs.sole = input.position.xz;
  vertexOutputs.role = input.duty.y;
  vertexOutputs.position = streetClip((uniforms.cameraPosition-world[3].xyz)-offset);
}
`

export const contactFragment = /* wgsl */ `
${tread}
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  var shade = 0.;
  let seated = input.role<1.5;
  for (var j=-1; j<=1; j+=2) {
    let s = f32(j);
    let boot = select(vec2f(s*.159,.093*s),vec2f(s*.125,-.473+.026*s),seated);
    let delta = input.sole-boot+vec2f(0.,.054);
    let q = max(abs(delta)-vec2f(.047,.111),vec2f(0.));
    shade += .746*exp(-39.*length(q))+.316*exp(-8.*length(delta));
  }
  let body = input.sole+vec2f(.024,select(.042,.298,seated));
  shade += .316*exp(-4.3*length(body));
  fragmentOutputs.color = vec4f(0.,0.,0.,min(.81,shade));
}
`
