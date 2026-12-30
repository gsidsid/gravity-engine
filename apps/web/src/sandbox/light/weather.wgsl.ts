import { rainReceiverWGSL } from '../renderer/rainGround.ts'
import { fading } from '../view/detail.ts'
import { bedProfile } from './bed.wgsl.ts'
import { heatedFloorKind } from './glsl.ts'
import { encodeNormal, decodeNormal } from './normal.wgsl.ts'
import { roofCoverage } from './shelter.wgsl.ts'
import { condensation } from './condensation.wgsl.ts'
import { snowCover } from './cover.wgsl.ts'

export const weatherTile = 8

const receivers = /* wgsl */ `
uniform full: vec2f;
var surfaceMeta: texture_2d<f32>;
const heated = ${heatedFloorKind}i;

fn canReceive(kind: i32) -> bool {
  return (kind>0 && kind<=3) || kind==heated;
}
`

// On the open sea almost every pixel already carries its own weather. Skip
// only complete empty tiles. The trailing quads stop at the real image edges.
export const weatherVertex = /* wgsl */ `
${receivers}
uniform weatherTiles: f32;

fn wetTile(origin: vec2i, span: vec2i) -> bool {
  for (var y=0; y<span.y; y++) {
    for (var x=0; x<span.x; x++) {
      let kind = i32(textureLoad(surfaceMeta,origin+vec2i(x,y),0).a*255.+.5) & 7;
      if (canReceive(kind)) { return true; }
    }
  }
  return false;
}

@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  let i = input.vertexIndex;
  var uv = vec2f(select(0.,1.,i==0u || i==3u),select(0.,1.,i<2u));
  if (uniforms.weatherTiles>.5) {
    let side = ${weatherTile}i;
    let size = vec2i(uniforms.full);
    let tile = i32(input.instanceIndex);
    let wide = (size.x+side-1)/side;
    let origin = vec2i(tile%wide,tile/wide)*side;
    let span = min(vec2i(side),size-origin);
    uv = select(vec2f(2.),(vec2f(origin)+uv*vec2f(span))/uniforms.full,wetTile(origin,span));
  }
  vertexOutputs.position = vec4f(uv*2.-1.,0.,1.);
}
`

// Reconstruct in world space from the four opaque attachments. All material
// derivatives are explicit so the dense and tiled passes agree at every edge.
export const soakShader = /* wgsl */ `
${receivers}
uniform lens: vec4f;
uniform clip: vec2f;
uniform observer: mat4x4f;
uniform toSite: mat4x4f;
uniform toShip: mat4x4f;
uniform toCoat: mat4x4f;
uniform plan: vec4f;
uniform portShare: f32;
uniform detailGrain: f32;
uniform yard: f32;
uniform sunward: vec3f;
uniform fall: vec4f;   // wetness, rain mm/h, snow depth, time
uniform pile: vec4f;   // ground and mountain snow fractions, start and end height
uniform chill: vec4f;  // hoar, ship snow, ship wetness, apron datum
uniform tide: vec3f;   // sea level, range of the wash, planetary curvature
uniform ice: f32;
uniform stream: vec4f;
uniform liquid: vec4f;
var depthMap: texture_2d<f32>;
var surfaceNormal: texture_2d<f32>;
var surfaceBase: texture_2d<f32>;
var roof: texture_2d<f32>;

${roofCoverage}
${encodeNormal}
${decodeNormal}
${rainReceiverWGSL}

struct Surface {
  n: vec3f, albedo: vec3f, rough: f32, metal: f32, kind: i32,
}
struct Pixel {
  normal: vec4f, base: vec4f, material: vec4f,
}

fn stays(size: f32, d: f32) -> f32 {
  return smoothstep(${fading.to}.0,${fading.from}.0,size/max(1e-6,d*uniforms.detailGrain));
}

fn hash(p: vec2f) -> f32 {
  var a = fract(p.xyx*.1031);
  a += vec3f(dot(a,a.yzx+33.33));
  return fract((a.x+a.y)*a.z);
}
fn fade(f: vec2f) -> vec2f { return f*f*f*(f*(f*6.-15.)+10.); }
fn value(p: vec2f) -> f32 {
  let i = floor(p);
  let f = fade(fract(p));
  return mix(mix(hash(i),hash(i+vec2f(1.,0.)),f.x),mix(hash(i+vec2f(0.,1.)),hash(i+1.),f.x),f.y);
}
fn tilt(i: vec2f) -> vec2f {
  let a = 6.2831853*hash(i);
  return vec2f(cos(a),sin(a));
}
fn smoothed(p: vec2f) -> f32 {
  let i = floor(p);
  let f = p-i;
  let u = fade(f);
  let a = dot(tilt(i),f);
  let b = dot(tilt(i+vec2f(1.,0.)),f-vec2f(1.,0.));
  let c = dot(tilt(i+vec2f(0.,1.)),f-vec2f(0.,1.));
  let d = dot(tilt(i+1.),f-1.);
  return .5+.78*mix(mix(a,b,u.x),mix(c,d,u.x),u.y);
}

fn rotation(m: mat4x4f) -> mat3x3f { return mat3x3f(m[0].xyz,m[1].xyz,m[2].xyz); }
fn metres(p: vec2i) -> f32 {
  let z = textureLoad(depthMap,p,0).r;
  let clip = uniforms.clip;
  return clip.x/(max(0.,1.-z)+z*(clip.x/clip.y));
}
fn worldAt(p: vec2i, depth: f32) -> vec3f {
  let uv = (vec2f(p)+.5)/uniforms.full;
  let ray = vec3f((uv*2.-1.+uniforms.lens.zw)*uniforms.lens.xy,-1.);
  return (uniforms.observer*vec4f(ray*depth,1.)).xyz;
}
fn spot(p: vec2i) -> vec3f { return worldAt(p,metres(p)); }

${bedProfile}

// Derive the unpainted face from the shorter valid depth differences. As
// the depth steps grow, return to the authored slope before stairs appear.
fn face(p: vec2i, point: vec3f, n: vec3f, v: vec3f, distanceM: f32) -> vec3f {
  let steps = distanceM*6e-8/uniforms.clip.x*uniforms.full.y/(2.*uniforms.lens.y);
  if (steps>=.08) { return n; }
  let top = vec2i(uniforms.full)-1;
  let a = spot(min(p+vec2i(1,0),top))-point;
  let b = point-spot(max(p-vec2i(1,0),vec2i(0)));
  let c = spot(min(p+vec2i(0,1),top))-point;
  let d = point-spot(max(p-vec2i(0,1),vec2i(0)));
  let x = select(b,a,dot(a,a)<dot(b,b));
  let y = select(d,c,dot(c,c)<dot(d,d));
  var g = cross(x,y);
  let k = dot(g,g);
  if (k<1e-16) { return n; }
  g *= inverseSqrt(k);
  if (dot(g,v)<0.) { g = -g; }
  return normalize(mix(n,g,smoothstep(.6,.7,dot(g,n))*(1.-smoothstep(.02,.08,steps))));
}

fn broad(p: vec2i, n: vec3f, px: f32) -> vec3f {
  let r = i32(clamp(.09/px,1.,9.));
  let top = vec2i(uniforms.full)-1;
  var sum = n;
  for (var i=0; i<8; i++) {
    var d = vec2i((i&1)*2-1,((i>>1u)&1)*2-1);
    if (i>=4) { d = cardinal[i-4]; }
    let m = normalOf(textureLoad(surfaceNormal,clamp(p+d*r,vec2i(0),top),0));
    sum += m*smoothstep(.75,.93,dot(m,n));
  }
  return normalize(sum);
}

${condensation}
${snowCover}

// When the receiver and even the largest bank are too small to resolve,
// keep its exposed snow fraction, colour and roughness. The port uses the
// detailed treatment throughout its chart, including from orbit.
fn distantCover(raw: Pixel, g: vec3f, share: f32, code: i32) -> Pixel {
  let lies = highCover(g,share,uniforms.deposit[2].x);
  if (lies<=0.) { return raw; }
  let base = raw.base.rgb*raw.base.rgb;
  let fresh = uniforms.deposit[0];
  let tone = mix(fresh.rgb*mix(vec3f(1.),sqrt(base+.02),.55),fresh.rgb,smoothstep(0.,.014,uniforms.fall.z*share*lies));
  let material = raw.material;
  let kind = select(code & 7,4,lies>.6)+code/8*8;
  return Pixel(raw.normal,
    vec4f(sqrt(saturate(mix(base,tone,lies))),mix(raw.base.a,fresh.a,lies)),
    vec4f(material.r*(1.-lies),mix(material.gb,vec2f(1.),smoothstep(.2,.95,lies)),f32(kind)/255.));
}

fn weatherAt(p: vec2i) -> Pixel {
  var raw = Pixel(textureLoad(surfaceNormal,p,0),textureLoad(surfaceBase,p,0),textureLoad(surfaceMeta,p,0));
  // Restore kind and physical metal before any exit, including distant
  // foliage. Static soil is already stained and carries only its pool.
  let receiver = rainReceiver(&raw.material);
  let code = i32(raw.material.a*255.+.5);
  let kind = code & 7;
  if (!canReceive(kind)) { return raw; }
  let body = code/8;
  let ship = body==1;
  let rides = body>1;
  let fall = uniforms.fall;
  let pile = uniforms.pile;
  let chill = uniforms.chill;
  let tide = uniforms.tide;
  let dry = !ship && fall.x<=.01 && chill.x<=0. && tide.y<=0.;
  if (dry && fall.z<=0.) { return raw; }
  let depth = metres(p);
  let far = depth>9000. && stays(42.,depth)<=0.;
  if (far && (kind==3 || fall.z<=0. || kind==heated)) { return raw; }
  let point = worldAt(p,depth);
  let height = point.y+dot(point.xz,point.xz)*tide.z;
  if (dry && pile.x<=0. && height<=pile.z) { return raw; }
  let site = (uniforms.toSite*vec4f(point,1.)).xyz;
  let authored = normalOf(raw.normal);
  let n = rotation(uniforms.toSite)*authored;
  let yard = uniforms.yard;
  var share = pile.x;
  if (pile.y>0.) { share=max(share,pile.y*smoothstep(pile.z,pile.w,height)); }
  if (far) {
    let plan = uniforms.plan;
    let onChart = yard > -.5 && all(abs(site.xz-plan.xy-.5*plan.zw)<.5*plan.zw);
    if (!onChart) { return distantCover(raw,n,share,code); }
  }
  let px = depth*uniforms.lens.y*2./uniforms.full.y;
  let toEye = uniforms.observer[3].xyz-point;
  let distanceM = length(toEye);
  let view = normalize(toEye);
  let surveyed = portAt(vec2f(p),uniforms.portShare);
  let wild = yard < -.5 && body==0;
  var s = Surface(authored,raw.base.rgb*raw.base.rgb,raw.base.a,raw.material.r,kind);

  // Heated inlays and their coarse approach meshes share one footprint.
  var deiced = kind==heated;
  var heat = select(0.,1.,deiced);
  if (yard>.5 && body==0 && n.y>.88 && abs(site.y-chill.w-deckY)<.24+min(.55,px*.1)) {
    let pad = apronHeat(site.xz,px);
    if (pad>=0.) {
      heat=pad;
      if (deiced && heat<1.) { s.kind=1; }
      deiced = heat>=1.;
      let stain = .64*smoothed(site.xz*.101+3.)+.36*value(site.xz*.48);
      let moist = heat*smoothstep(0.,.05,fall.z)*smoothstep(.21,.75,stain);
      s.albedo *= 1.-moist*.20;
      s.rough = mix(s.rough,max(.24,s.rough*.64),moist);
    }
  }
  let settled = fall.z>0. && s.kind!=3 && !deiced;
  let frosty = !deiced && (chill.x>0. || uniforms.ice>0.);
  let above = height-tide.x;
  let washed = !ship && tide.y>0. && above<1.4*tide.y;
  let openGround = wild && !washed && !settled && !frosty;
  if (receiver==63 && openGround) { return raw; }

  let bed = locate(point,site,px,ship,surveyed,settled || frosty);
  var under = authored;
  if ((settled || frosty) && !wild) { under = face(p,point,authored,view,distanceM); }
  let g = bed.axes*under;
  let wet = select(fall.x,chill.z,ship);
  if (wet>.01 || washed) {
    var reach = smoothstep(-.7,-.05,n.y);
    if (ship) { reach = smoothstep(-.7,.05,n.y); }
    else if (surveyed && reach>0.) { reach *= rained(site,n); }
    if (reach>0.) {
      s = wetSurface(s,bed.at,site,bed.axes,n,g,ship,deiced,reach,wet,receiver,washed,above,px,distanceM);
      if (receiver == -127 && openGround) {
        raw.base = vec4f(sqrt(max(s.albedo,vec3f(0.))),s.rough);
        return raw;
      }
    }
  }

  var o = Snow(0.,0.,0.,g,1.,1.,bed.at.xz);
  var beyondLip = false;
  if (settled) {
    let c = contact(bed,p,authored,g,px,body,wild);
    beyondLip = bed.sheet==fineBed && c.gap>c.slack;
    if (ship) { share=chill.y/max(fall.z,.001); }
    share *= c.shade;
    if (share>.02) {
      // The local bed and the exposed fallback see the same static roof.
      let sheltered = !wild && body==0 && bed.sheet!=parked;
      var sky = 1.;
      if (surveyed && (sheltered || c.blind)) { sky=exposure(site+n*.3,uniforms.plan); }
      o = settledCover(bed,c,g,view,px,depth,share,wild,rides,sky,o);
      if (o.cover>0. && sheltered) {
        let exposed = (1.-heat)*smoothstep(.1,.8,sky);
        o.cover *= exposed;
        o.deep *= exposed;
        o.ao = mix(1.,o.ao,exposed);
        o.sun = mix(1.,o.sun,exposed);
      }
    }
  } else if (frosty && bed.sheet==fineBed && bed.skyline > -150.) {
    beyondLip = bed.at.y-bed.skyline>.14+.12*length(g.xz)/max(g.y,.3);
  }

  if (o.cover>0.) {
    var drift = 0.;
    let relief = select(select(0.,1.-bed.weights.y,bed.sheet>=fineBed),1.,bed.sheet==0);
    if ((yard>.5 || wild) && body==0 && relief>0. && g.y>.7 && uniforms.deposit[2].w>0.) {
      let amount = uniforms.deposit[2].w*relief*smoothstep(.02,.16,o.deep)*smoothstep(.7,.95,g.y);
      let bank = windRelief(site.xz,distanceM)*amount;
      o.n = normalize(o.n-vec3f(bank.x,0.,bank.y));
      o.ao *= 1.+min(0.,.31*bank.z);
      drift = bank.z;
    }
    s = snowSurface(s,o,bed.axes,px,distanceM,drift);
  }
  let rim = 1.-raw.material.b;
  if (!ship && frosty && chill.x>0. && s.kind!=3 && bed.sheet!=broadBed && !beyondLip) {
    s = hoarFrost(s,bed.at,bed.axes,g,px,rim,heat,o.cover);
  }
  if (ship && uniforms.ice>0. && raw.material.g>0.) {
    s = glazeHull(s,bed.at,bed.axes,g,px,rim);
  }
  let light = mix(raw.material.gb,vec2f(1.),smoothstep(.2,.95,o.cover))*vec2f(o.sun,o.ao);
  return Pixel(encodeNormal(s.n),vec4f(sqrt(saturate(s.albedo)),clamp(s.rough,.02,1.)),
    vec4f(s.metal,light,f32(s.kind+body*8)/255.));
}

@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let result = weatherAt(vec2i(fragmentInputs.position.xy));
  fragmentOutputs.fragData0 = result.normal;
  fragmentOutputs.fragData1 = result.base;
  fragmentOutputs.fragData2 = result.material;
}
`
