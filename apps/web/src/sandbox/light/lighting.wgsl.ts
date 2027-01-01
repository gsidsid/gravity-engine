import { beams } from './beams.wgsl.ts'
import { leafLight } from './leaf.wgsl.ts'
import { COARSE } from './haze.wgsl.ts'
import { hotSkin } from './heat.wgsl.ts'

/** The same response to sunlight and airborne sources for both
 * full-resolution environment lighting and traced path lighting. */
export const lighting = /* wgsl */ `
${hotSkin}
${beams}
uniform pooled: f32;
var pools: texture_2d<f32>;
var poolWays: texture_2d<f32>;

fn fifth(x: f32) -> f32 { let square = x*x; return square*square*x; }

${leafLight}

// The same GGX distribution and masking term for the sun and engine lamps.
fn distribution(nh: f32, nv: f32, nl: f32, a2: f32) -> f32 {
  let dd = nh*nh*(a2-1.)+1.;
  let g = .5/max(.0001,nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2));
  return a2/(3.14159*dd*dd)*g;
}
fn direct(s: Surface, edge: f32) -> vec3f {
  if (s.kind==3) { return leafSun(s.n,s.v,uniforms.sunward,s.body,s.rough); }
  let nl = saturate(dot(s.n,uniforms.sunward));
  if (nl<=0.) { return vec3f(0.); }
  let sum = s.v+uniforms.sunward;
  let h = sum/max(1e-5,length(sum));
  let nh = saturate(dot(s.n,h));
  let vh = saturate(dot(s.v,h));
  let a = s.rough*s.rough;
  let shine = distribution(nh,s.nv,nl,max(.000022,a*a));
  let f = s.f0+max(vec3f(0.),edge-s.f0)*fifth(1.-vh);
  return nl*(s.body*(1.-f)*.3183+min(shine,60.)*f);
}

uniform lampBounds: vec2f;
fn lampsAt(s: Surface) -> vec3f {
  let bounds = uniforms.lampBounds;
  let distance2 = dot(s.p,s.p);
  if (bounds.x>0. && distance2>bounds.x) { return vec3f(0.); }
  let count = select(i32(uniforms.lamps),1,bounds.y>0. && distance2>bounds.y);
  var sum = vec3f(0.);
  let nv = clamp(dot(s.n,s.v),.02,1.);
  let a = s.rough*s.rough;
  let r = reflect(-s.v,s.n);
  let leaf = s.kind==3;
  for (var i=0; i<count; i++) {
    let lampStart = uniforms.lampFrom[i];
    let lampEnd = uniforms.lampTo[i];
    let start = lampStart.xyz-s.p;
    let d = lampEnd.xyz-lampStart.xyz;
    let reach = abs(lampStart.w);
    let radius = abs(lampEnd.w);
    let l2 = max(1e-6,dot(d,d));
    // Diffuse light comes from the nearest part of a long source.
    let t = saturate(-dot(start,d)/l2);
    let point = start+d*t;
    let distanceM = length(point);
    if (distanceM>reach) { continue; }
    let l = point/max(distanceM,.0001);
    let window = 1.-pow(distanceM/reach,4.);
    let fall = window*window/max(1e-8,distanceM*distanceM+radius*radius+.5*distanceM*sqrt(l2));
    let facing = dot(s.n,l);
    let wrap = min(.4,radius/max(.0001,max(distanceM,radius)));
    let nl = saturate((facing+wrap)/(1.+wrap));
    var gain = 1.;
    if (lampEnd.w<0.) { gain = hoodResponse(point,start,d,lampStart.w<0.); }
    let pair = uniforms.lampPair[i];
    if (pair.w!=0.) { gain = beamResponse(start,d,pair); }
    if (gain<=0.) { continue; }
    let light = uniforms.lampColor[i]*(gain*fall);
    sum += light*s.body*.3183*(nl+select(0.,.3*max(0.,-facing),leaf));
    // The highlight comes from the point nearest the mirror ray.
    let rd = dot(r,d);
    let k = saturate((dot(r,start)*rd-dot(start,d))/max(1e-6,l2-rd*rd));
    let pointSpec = start+d*k;
    let offset = dot(pointSpec,r)*r-pointSpec;
    let spec = pointSpec+offset*saturate(radius/max(length(offset),.0001));
    let sd = max(length(spec),.001);
    let dir = spec/sd;
    let halfway = dir+s.v;
    let h = halfway/max(1e-5,length(halfway));
    let nh = max(0.,dot(s.n,h));
    let vh = saturate(dot(s.v,h));
    let sl = max(0.,dot(s.n,dir));
    let spread = a/max(a,saturate(a+radius/(2.*sd)));
    let shine = distribution(nh,nv,sl,max(1e-5,a*a))*spread;
    sum += select(1.,.08,leaf)*light*sl*min(shine,40.)*(s.f0+(1.-s.f0)*fifth(1.-vh));
  }
  return sum;
}

// Joint upsampling of light from fixed lamps. Depth rejection prevents
// broad shafts from reaching a surface behind the receiving wall.
fn poolLight(q: vec2i, s: Surface) -> vec3f {
  let size = vec2i(textureDimensions(pools));
  let at = (vec2f(q)+.5)/${COARSE}.-.5;
  let f = fract(at);
  var sum = vec3f(0.);
  var ways = vec4f(0.);
  var weight = 1e-5;
  for (var i=0; i<4; i++) {
    let corner = vec2i(i&1,i>>1);
    let p = clamp(vec2i(floor(at))+corner,vec2i(0),size-1);
    let tap = min(p*${COARSE}+${COARSE / 2},vec2i(uniforms.full)-1);
    let there = metres(textureLoad(depthMap,tap,0));
    let k = select(1.-f,f,corner==vec2i(1));
    let w = (k.x*k.y+.01)*exp(-24.*abs(there-s.depth)/s.depth);
    sum += textureLoad(pools,p,0).rgb*w;
    ways += textureLoad(poolWays,p,0)*w;
    weight += w;
  }
  let way = ways.xyz/max(ways.w,1e-6);
  let facing = max(0.,(dot(s.n,way)+.1)/1.1)+.12*max(0.,1.-length(way));
  let tint = mix(vec3f(luminance(sum)),sum,.3);
  return tint/weight*facing*s.body*.3183;
}

fn hotHull(s: Surface, ao: f32) -> vec3f {
  if (!heated()) { return vec3f(0.); }
  let lp = (uniforms.toShip*vec4f(s.p,1.)).xyz;
  let ln = normalize((uniforms.toShip*vec4f(s.n,0.)).xyz);
  let seed = dot(floor(lp*vec3f(2.6,3.1,3.1)),vec3f(12.99,78.23,37.72));
  let heat = skinHeat(lp,ln,fract(sin(seed)*43758.5))*(1.+.05*(1.-ao));
  return embers(heat)*select(1.-.3*s.metal,.35,s.kind==2);
}

fn reflection(s: Surface, edge: f32, ao: f32) -> vec3f {
  var mirrored: vec3f;
  if (s.kind==5) {
    // Waves facing the eye preserve more reflection at a glancing angle.
    let slope = .7071*s.rough*s.rough;
    mirrored = s.f0+(1.-s.f0)*pow(1.-s.nv,5.*exp(-2.69*slope))/(1.+22.7*pow(slope,1.5));
  } else {
    // Karis split-sum approximation of the environment lobe.
    let r = s.rough*vec4f(-1.,-.0275,-.572,.022)+vec4f(1.,.0425,1.04,-.04);
    let a = min(r.x*r.x,exp2(-9.28*s.nv))*r.x+r.y;
    let k = vec2f(-1.04,1.04)*a+r.zw;
    mirrored = min(s.f0*k.x+k.y,max(s.f0,vec3f(edge)));
  }
  let occluded = saturate(pow(s.nv+ao,exp2(-16.*s.rough-1.))-1.+ao);
  return mirrored*mix(1.,occluded,select(.8,.2,s.kind==5))*select(1.,.45*ao,s.kind==3);
}
`
