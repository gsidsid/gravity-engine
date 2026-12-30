import rings from '../../../../../worlds/rings.json' with { type: 'json' }
import { starrySky } from '../sky/celestial.wgsl.ts'

export { skyVertex } from '../sky/celestial.wgsl.ts'

// The far sheet and the rotating pieces use the same radius and
// cutoff. At the handoff the sheet only covers unresolved sizes.
export const sight = 150
const largest = rings.look.largest_m
const light = /* wgsl */ `
uniform sun: vec3f;
const ice = vec3f(.8,.74,.66);
const stone = vec3f(.21,.18,.155);
fn film(l: vec3f) -> vec3f {
  let v = pow(1.-exp(-2.3*max(l,vec3f(0.))),vec3f(1./2.2));
  return mix(v,v*v*(3.-2.*v),.55);
}
`

export const skyFragment = /* wgsl */ `
varying sight: vec3f;
uniform eye: vec3f;
uniform axis: vec3f;
uniform prime: vec3f;
uniform cameraAxis: vec3f;
uniform sheet: vec4f;
uniform below: vec2f;
uniform along: vec3f;
var ringCover: texture_2d<f32>;
var ringCoverSampler: sampler;
var planetMap: texture_2d<f32>;
var planetMapSampler: sampler;
${starrySky}
${light}
const unit = ${(1 / rings.radius_m).toExponential(6)};

fn coverAt(r: f32) -> f32 {
  let t = (r-uniforms.sheet.x)/(uniforms.sheet.y-uniforms.sheet.x);
  if (t<=0. || t>=1.) { return 0.; }
  return textureSampleLevel(ringCover,ringCoverSampler,vec2f(t,.5),0.).r;
}
fn sunlit(p: vec3f) -> f32 {
  let far = dot(p,uniforms.sun);
  if (far>0.) { return 1.; }
  return smoothstep(.997,1.004,length(p-uniforms.sun*far));
}
struct Globe { light: vec4f, at: f32 }
fn globeLook(d: vec3f, pixel: f32) -> Globe {
  let clear = Globe(vec4f(0.),1e9);
  let eye = uniforms.eye;
  let b = dot(eye,d);
  if (b>=0.) { return clear; }
  let radius = dot(eye,eye);
  let miss = sqrt(max(0.,radius-b*b));
  let on = 1.-smoothstep(-1.,1.,(miss-1.)/(-pixel*b));
  if (on<=0.) { return clear; }
  let far = -b-sqrt(max(0.,b*b-(radius-1.)));
  let n = normalize(eye+d*far);
  let axis = uniforms.axis;
  let side = cross(axis,uniforms.prime);
  let q = vec3f(dot(n,uniforms.prime),dot(n,side),dot(n,axis));
  let uv = vec2f(atan2(q.y,q.x)/6.2831853+.5,asin(clamp(q.z,-1.,1.))/3.1415927+.5);
  let tone = textureSampleLevel(planetMap,planetMapSampler,uv,0.).rgb;
  let day = dot(n,uniforms.sun);
  let rim = max(0.,-dot(n,d));
  let up = dot(uniforms.sun,axis);
  var shade = 1.;
  if (abs(up)>1e-8) {
    let t = -dot(n,axis)/up;
    if (t>0.) { shade-=coverAt(length(n+uniforms.sun*t)); }
  }
  let lit = pow(smoothstep(-.06,1.,day),.8)*mix(.25,1.,shade);
  let glow = .012*(1.-smoothstep(-.2,.3,day))*(1.-.6*abs(q.z));
  return Globe(vec4f(tone*tone*(lit*(.35+.65*pow(rim,.35))+glow),1.)*on,far);
}

// One candidate per repeating cell. Compress the footprint along
// the direction of sight as the observer approaches the ring plane.
fn specks(q: vec2f, period: f32, fore: vec2f, low: f32, pixel: f32) -> f32 {
  let cell = floor(q);
  let local = q-cell;
  var most = 0.;
  for (var y=-1; y<=1; y++) {
    for (var x=-1; x<=1; x++) {
      let step = vec2f(vec2i(x,y));
      let id = fract((cell+step)/period)*period;
      let size = hash(id+7.7);
      let off = step+vec2f(hash(id+.5),hash(id+31.3))-local;
      let far = length(vec2f(dot(off,fore)*low,dot(off,vec2f(-fore.y,fore.x))));
      let wide = .05+.17*size*size*size;
      most=max(most,(.45+.55*hash(id+3.1))*(1.-smoothstep(wide-.5*pixel,wide+.5*pixel,far)));
    }
  }
  return most-.07;
}
fn grains(d: vec3f, pixel: f32, crossing: f32, deep: f32, dn: f32) -> f32 {
  let wide = deep/unit*pixel/3.5;
  let share = smoothstep(8.*unit,16.*unit,crossing)*smoothstep(.03,.12,abs(dn))*(1.-smoothstep(1.,2.,wide));
  if (share<=0.) { return 0.; }
  let outward = cross(uniforms.along,uniforms.axis);
  let flat = vec2f(dot(d,uniforms.along),dot(d,outward));
  let q = (uniforms.below+flat*deep/unit)/3.5;
  let level = clamp(log2(max(wide*9.,.06)),-4.,3.99);
  let scale = exp2(-floor(level));
  let fore = normalize(flat+1e-6);
  let low = max(.03,abs(dn));
  return share*mix(specks(q*scale,4096.*scale,fore,low,wide*scale),
    specks(q*scale*.5,2048.*scale,fore,low,wide*scale*.5),fract(level));
}

// The observer may be inside the slab. Derive strides from the whole
// slab first so the planet cannot project a seam through its edge.
fn sheetLook(d: vec3f, limit: f32, pixel: f32) -> vec4f {
  let axis = uniforms.axis;
  let eye = uniforms.eye;
  let sun = uniforms.sun;
  let dn = dot(d,axis);
  let depth = uniforms.sheet.z;
  let h = uniforms.sheet.w;
  let parallel = abs(dn)<1e-8;
  let slope = select(dn,1.,parallel);
  let crossing = -h/slope;
  let a = select((-depth-h)/slope,select(1e9,-1e9,abs(h)<depth),parallel);
  let b = select((depth-h)/slope,1e9,parallel);
  let origin = eye-axis*h;
  let way = d-axis*dn;
  let vv = max(1e-9,dot(way,way));
  let ov = dot(origin,way)/vv;
  let disc = ov*ov-(dot(origin,origin)-uniforms.sheet.y*uniforms.sheet.y)/vv;
  if (disc<=0.) { return vec4f(0.); }
  let first = max(8.*unit,max(min(a,b),-ov-sqrt(disc)));
  let last = min(max(a,b),-ov+sqrt(disc));
  let end = min(limit,last);
  if (end<=first) { return vec4f(0.); }
  let grain = grains(d,pixel,crossing,clamp(crossing,first,end),dn);
  let count = select(1,14,last/first>1.02);
  let grow = pow(last/first,1./f32(count));
  let side = sign(dot(sun,axis));
  let same = .5+.5*sign(h)*side*smoothstep(0.,1.,abs(h)/depth);
  let scatter = (.3+.35*pow(max(0.,dot(d,-sun)),8.)+.3*pow(max(0.,dot(d,sun)),6.))*max(0.,1.+2.4*grain);
  var cursor = first;
  var clear = 1.;
  var sum = vec3f(0.);
  for (var i=0; i<count && clear>=.004 && cursor<end; i++) {
    let to = min(cursor*grow,end);
    let t = sqrt(cursor*to);
    let p = eye+d*t;
    let r = length(p-axis*dot(p,axis));
    let cover = coverAt(r);
    if (cover>0.) {
      let left = saturate(1.-log2(${(sight * largest).toFixed(1)}*unit/t)/8.);
      let thick = -log(1.-min(.996,cover))*left*(to-cursor)/(2.*depth);
      let stops = 1.-exp(-thick);
      let up = (h+dn*t)/depth*side;
      let through = mix(.62*(1.-cover)+.08,1.,same)*mix(1.,mix(.2,1.,smoothstep(-.8,.9,up)),exp(-t/(60.*depth)));
      let lod = log2(max(1.,t*pixel*90.*256.));
      let noise = textureSampleLevel(noiseMap,noiseMapSampler,vec2f(r*90.,.37),lod).r;
      let tone = mix(ice*vec3f(.8,.66,.5),ice,smoothstep(.15,.95,cover))*(.75+.5*noise);
      sum+=clear*stops*tone*scatter*through*mix(.015,1.,sunlit(p));
      clear*=1.-stops;
    }
    cursor=to;
  }
  let edge = select(1.,smoothstep(-.6*pixel,.6*pixel,-dn*sign(h)-.6*pixel),abs(h)>depth);
  return vec4f(sum,1.-clear)*edge;
}

@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let d = normalize(fragmentInputs.sight);
  let pixel = max(.000001,length(dpdy(d)));
  let globe = globeLook(d,pixel);
  let ring = sheetLook(d,globe.at,pixel);
  let lit = ring.rgb+globe.light.rgb*pow(1.-ring.a,2.5);
  let open = (1.-ring.a)*(1.-globe.light.a);
  var color = film(lit);
  if (open>0.) {
    let sun = uniforms.sun;
    let angle = length(d-sun);
    let streak = abs(dot(d-sun,uniforms.cameraAxis));
    var fire = vec3f(1.,.93,.8)*(.05*exp(-angle*5.)+.25*exp(-angle*25.)+.95*exp(-angle*90.));
    fire+=vec3f(1.,.8,.6)*exp(-streak*550.)*exp(-angle*7.)*.2;
    fire+=vec3f(5.)*(1.-smoothstep(.0035-pixel,.0035+pixel,angle));
    color+=open*(cosmos(d,pixel)*.55+fire*(1.-.5*ring.a));
  }
  fragmentOutputs.color=vec4f(color+(hash(fragmentInputs.position.xy)-.5)*.006,1.);
}
`

const particle = /* wgsl */ `
uniform axis: vec3f;
varying vNormal: vec3f;
varying vAt: vec3f;
varying vOwn: vec3f;
varying vOwnNormal: vec3f;
varying vKind: vec4f;
varying vOpen: f32;
`

export const pieceVertex = /* wgsl */ `
${particle}
attribute position: vec3f;
attribute normal: vec3f;
attribute place: vec4f;
attribute motion: vec4f;
attribute turning: vec4f;
attribute kind: vec4f;
uniform viewProjection: mat4x4f;
uniform east: vec3f;
uniform north: vec3f;
uniform shift: vec3f;
uniform since: f32;
uniform deep: f32;
fn turned(v: vec3f, k: vec3f, c: f32, s: f32) -> vec3f {
  return v*c+cross(k,v)*s+k*dot(k,v)*(1.-c);
}
fn shown(v: vec3f) -> vec3f { return uniforms.east*v.x+uniforms.north*v.y+uniforms.axis*v.z; }

@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  let kind = vertexInputs.kind;
  let turning = vertexInputs.turning;
  let place = vertexInputs.place;
  let motion = vertexInputs.motion;
  let a = kind.x+turning.w*uniforms.since;
  let c = cos(a);
  let s = sin(a);
  let middle = shown(place.xyz+motion.xyz*uniforms.since)+uniforms.shift;
  let size = ${largest.toFixed(3)}*exp2(ceil(log2(place.w/${largest.toFixed(3)})-.001));
  let grown = select(1.-smoothstep(.8,.98,length(middle)/(${sight.toFixed(1)}*size)),1.,kind.w>1.5);
  let at = middle+shown(turned(vertexInputs.position,turning.xyz,c,s))*place.w*grown;
  vertexOutputs.vNormal=shown(turned(vertexInputs.normal,turning.xyz,c,s));
  vertexOutputs.vAt=at;
  vertexOutputs.vOwn=vertexInputs.position*place.w;
  vertexOutputs.vOwnNormal=vertexInputs.normal;
  vertexOutputs.vOpen=mix(.3,1.,smoothstep(-14.,12.,dot(at,uniforms.axis)+uniforms.deep));
  vertexOutputs.vKind=vec4f(kind.y,motion.w,select(kind.w,kind.w-2.,kind.w>1.5),place.w);
  vertexOutputs.position=uniforms.viewProjection*vec4f(at,1.);
}
`

export const pieceFragment = /* wgsl */ `
${particle}
${light}
uniform eyeAt: vec3f;
uniform planetWay: vec3f;
uniform day: f32;
uniform planetLight: f32;
var noiseMap: texture_2d<f32>;
var noiseMapSampler: sampler;
fn grain(p: vec2f) -> f32 { return textureSample(noiseMap,noiseMapSampler,p*(1./256.)).r; }
fn skin(p: vec3f, w: vec3f) -> f32 { return w.x*grain(p.yz)+w.y*grain(p.zx+37.)+w.z*grain(p.xy+71.); }

@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let at = fragmentInputs.vAt;
  let kind = fragmentInputs.vKind;
  let d = normalize(at-uniforms.eyeAt);
  let facing = normalize(fragmentInputs.vNormal);
  let n = select(facing,-facing,dot(facing,d)>0.);
  let axis = abs(fragmentInputs.vOwnNormal);
  let w = axis/(axis.x+axis.y+axis.z);
  let p = fragmentInputs.vOwn+kind.z*100.;
  let wide = length(at-uniforms.eyeAt)*.0012;
  let coarse = skin(p*2.6/max(.3,kind.w)*3.,w);
  let mid = skin(p*9.,w);
  let fine = skin(p*47.,w);
  let seen1 = 1.-smoothstep(.02,.12,wide);
  let seen2 = 1.-smoothstep(.004,.02,wide);
  let rough = coarse+.6*(mid-.5)*seen1+.45*(fine-.5)*seen2;
  let px = dpdx(at);
  let py = dpdy(at);
  let high = .05*kind.w*coarse+.035*mid*seen1+.007*fine*seen2;
  let r1 = cross(py,n);
  let r2 = cross(n,px);
  let det = dot(px,r1);
  let lean = sign(det)*(dpdx(high)*r1+dpdy(high)*r2);
  let normal = normalize(max(1e-12,abs(det))*n-lean*step(1e-12,abs(det)));
  let dirt = smoothstep(.35,.85,coarse+.35*(kind.y-.5));
  let own = mix(ice*vec3f(1.05,.98,.88),ice*vec3f(1.,1.04,1.1),smoothstep(.72,.95,kind.z));
  let tone = mix(stone*(.6+.8*kind.y),mix(own,ice*vec3f(.72,.58,.43),dirt*.8),kind.x)*(.62+.6*rough);
  let day = uniforms.day*fragmentInputs.vOpen;
  let sun = uniforms.sun;
  let lit = max(0.,dot(normal,sun))*day;
  let soft = .12*kind.x*max(0.,.5+.5*dot(normal,sun))*day;
  let glint = kind.x*(1.-dirt)*.35*pow(max(0.,dot(reflect(d,normal),sun)),28.)*day;
  let around = .05*(1.-abs(dot(normal,uniforms.axis)))*day+.004;
  let back = vec3f(1.,.86,.62)*uniforms.planetLight*max(0.,.25+.75*dot(normal,uniforms.planetWay));
  fragmentOutputs.color=vec4f(film(tone*(lit*1.15+soft+around+back)+glint),1.);
}
`
