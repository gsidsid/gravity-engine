import { sheets } from './ledger.ts'
import { windSize } from './rings.ts'
import { fading } from '../view/detail.ts'

export const snowResidency = /* wgsl */ `
// Six rows of six active pieces are packed into two exactly representable
// 18-bit words. Check the whole footprint before wrapping an address.
fn snowRow(tiles: vec4f, row: u32) -> u32 {
  return u32(select(tiles.w,tiles.z,row<3u)) >> ((row%3u)*6u);
}
fn holdsSnow(tiles: vec4f, p: vec2f, width: f32, radius: f32) -> bool {
  let lo = (p-radius)/width - tiles.xy;
  let hi = (p+radius)/width - tiles.xy;
  if (min(lo.x,lo.y)<0. || max(hi.x,hi.y)>=6. || radius>=width*.5) { return false; }
  if (tiles.z==262143. && tiles.w==262143.) { return true; }
  let columns = (1u<<u32(lo.x)) | (1u<<u32(hi.x));
  return (snowRow(tiles,u32(lo.y)) & snowRow(tiles,u32(hi.y)) & columns) == columns;
}
`

// The rolling address, coverage and pitch are shared by camera relief
// and displaced geometry. Neither may sample an unpublished page.
export const rollingBed = /* wgsl */ `
uniform detailGrain: f32;
uniform nearTiles: vec4f;
uniform wideTiles: vec4f;
uniform snowShare: vec2f;
uniform deposit: array<vec4f,4>;
var nearBed: texture_2d<f32>;
var nearBedSampler: sampler;
var wideBed: texture_2d<f32>;
var wideBedSampler: sampler;
const nearTexel = ${sheets.near.texel};
const wideTexel = ${sheets.wide.texel};
const nearSpan = nearTexel * ${sheets.near.size}.;
const wideSpan = wideTexel * ${sheets.wide.size}.;
const nearPiece = nearTexel * ${sheets.near.piece}.;
const widePiece = wideTexel * ${sheets.wide.piece}.;
${snowResidency}
fn stays(size: f32, d: f32) -> f32 {
  return smoothstep(${fading.to}.0,${fading.from}.0,size/max(1e-6,d*uniforms.detailGrain));
}
fn bedWeights(eye: vec3f, site: vec3f) -> vec2f {
  let d = length(eye-site);
  return uniforms.snowShare * vec2f(stays(${windSize.near.toFixed(2)},d),stays(${windSize.wide.toFixed(2)},d)) *
    (1. - smoothstep(vec2f(23.,105.),vec2f(35.,147.),vec2f(length(eye.xz-site.xz))));
}
`

export const snowGrainRead = /* wgsl */ `
var snowGrain: texture_2d<f32>;
var snowGrainSampler: sampler;
fn nextGrain(p: vec2f) -> vec2f { return vec2f(.819*p.x+.574*p.y,.819*p.y-.574*p.x); }
fn grainAt(p: vec2f, px: f32) -> vec4f {
  let one = textureSampleLevel(snowGrain,snowGrainSampler,p/.61,log2(max(1.,px*512./.61)));
  let two = textureSampleLevel(snowGrain,snowGrainSampler,nextGrain(p)/2.27+.37,log2(max(1.,px*512./2.27)));
  let g = two.rg*2.-1.;
  return vec4f((one.rg*2.-1.)*.62+vec2f(.819*g.x-.574*g.y,.574*g.x+.819*g.y),one.b*.45+two.b*.55,one.a);
}
fn clodAt(p: vec2f, px: f32) -> f32 {
  let one = textureSampleLevel(snowGrain,snowGrainSampler,p/3.81,max(2.6,log2(max(1.,px*134.))));
  let two = textureSampleLevel(snowGrain,snowGrainSampler,nextGrain(p)/14.2+.37,max(1.2,log2(max(1.,px*36.))));
  return one.b*.45+two.b*.55;
}
`

export const snowLimit = /* wgsl */ `
fn snowLimit(p: vec2f) -> f32 {
  let d = uniforms.deposit[2];
  return d.x+d.y*2.*(.34*smoothed(p*.09+9.)+.34*smoothed(p*.37+3.)+.32*smoothed(p*1.1)-.5);
}
`

// The site has two rolling beds. A parked craft and the flying hull carry
// finite beds in their own coordinates.
export const bedProfile = /* wgsl */ `
${rollingBed}
${snowGrainRead}
${snowLimit}
uniform shipSheet: vec4f;
uniform coatSheet: vec4f;
uniform most: f32;
uniform snowWind: vec2f;
var nearHeights: texture_2d<f32>;
var wideHeights: texture_2d<f32>;
var shipBed: texture_2d<f32>;
var shipBedSampler: sampler;
var shipHeights: texture_2d<f32>;
var coatBed: texture_2d<f32>;
var coatBedSampler: sampler;
var coatHeights: texture_2d<f32>;
var frostFern: texture_2d<f32>;
var frostFernSampler: sampler;
struct Snow {
  cover: f32, deep: f32, crust: f32, n: vec3f,
  sun: f32, ao: f32, at: vec2f,
}

fn mergeSnow(a: Snow, b: Snow, w: f32) -> Snow {
  return Snow(mix(a.cover,b.cover,w),mix(a.deep,b.deep,w),mix(a.crust,b.crust,w),
    normalize(mix(a.n,b.n,w)),mix(a.sun,b.sun,w),mix(a.ao,b.ao,w),mix(a.at,b.at,w));
}
fn rollingHeight(map: texture_2d<f32>, at: vec2f, texel: f32) -> f32 {
  let index = vec2i(floor(at/texel));
  return textureLoad(map,index & (vec2i(textureDimensions(map))-1),0).r;
}

// The higher the roof, the further it can snow underneath it.
fn beside(map: texture_2d<f32>, t: vec2f, y: f32, texel: f32, wraps: bool, turn: f32, above: f32) -> f32 {
  let width = clamp(above*.6,1.,6.);
  let last = vec2i(textureDimensions(map))-1;
  var under = 0.;
  for (var i=0; i<9; i++) {
    let a = turn+2.4*f32(i);
    let r = (.3+2.5*f32(i)/9.)*width/texel;
    let cell = vec2i(floor(t+r*vec2f(cos(a),sin(a))));
    let k = select(clamp(cell,vec2i(0),last),cell&last,wraps);
    under += select(0.,1.,textureLoad(map,k,0).r > y+.6);
  }
  return 1.-under/9.;
}
const cardinal = array(vec2i(1,0),vec2i(-1,0),vec2i(0,1),vec2i(0,-1));

// At a rim the nearest texel can belong to what lies below the object.
fn fitting(map: texture_2d<f32>, uv: vec2f, y: f32) -> f32 {
  let size = vec2i(textureDimensions(map));
  let k = vec2i(floor(uv*vec2f(size)));
  var best = textureLoad(map,clamp(k,vec2i(0),size-1),0).r;
  for (var i=0; i<4; i++) {
    let h = textureLoad(map,clamp(k+cardinal[i],vec2i(0),size-1),0).r;
    if (abs(h-y)<abs(best-y)) { best=h; }
  }
  return best;
}

// A hull stores its slope in BA. Tight bends let clods tear away while
// undisturbed plates carry a single even thickness across mesh facets.
fn hullSlope(bed: texture_2d<f32>, linear: sampler, uv: vec2f, e: f32, slope: vec2f) -> vec2f {
  let a = textureSampleLevel(bed,linear,uv+vec2f(e,0.),0.).ba;
  let b = textureSampleLevel(bed,linear,uv-vec2f(e,0.),0.).ba;
  let c = textureSampleLevel(bed,linear,uv+vec2f(0.,e),0.).ba;
  let d = textureSampleLevel(bed,linear,uv-vec2f(0.,e),0.).ba;
  let mean = .25*(a+b+c+d);
  let same = 1.-smoothstep(.25,.6,length(mean-slope));
  return vec2f(clamp(.25+1.1*max(length(a-b),length(c-d)),.3,1.5),length(mix(slope,mean,same)));
}

// For terrain, use the height change over five metres unless a jump
// suggests a wall or eave. Fall back to the current slope on that side.
fn siteSlope(map: texture_2d<f32>, at: vec2f, texel: f32, slope: vec2f) -> vec2f {
  if (dot(slope,slope)<.02) { return vec2f(.3,length(slope)); }
  let r = i32(5./texel+.5);
  let t = vec2i(floor(at/texel));
  let m = vec2i(textureDimensions(map))-1;
  let c = textureLoad(map,t&m,0).r;
  let run = f32(r)*texel;
  let up = (vec2f(textureLoad(map,(t+vec2i(r,0))&m,0).r,textureLoad(map,(t+vec2i(0,r))&m,0).r)-c)/run;
  let down = (c-vec2f(textureLoad(map,(t-vec2i(r,0))&m,0).r,textureLoad(map,(t-vec2i(0,r))&m,0).r))/run;
  let rise = mix(up,slope,smoothstep(vec2f(.4),vec2f(.8),abs(up-slope)));
  let fall = mix(down,slope,smoothstep(vec2f(.4),vec2f(.8),abs(down-slope)));
  return vec2f(.3,length(.5*(rise+fall)));
}

struct Profile {
  origin: vec2f, span: f32, stray: vec2f, pick: vec4f, share: f32, slope: vec2f,
  px: f32, detail: f32, clod: f32,
}
fn lip(clod: f32, slope: vec2f) -> f32 {
  let u = saturate((slope.x+slope.y*(clod-.5))/.13+.25);
  return sqrt(u*(2.-u))*max(.2,1.+1.5*(clod-.5));
}
fn bedAt(bed: texture_2d<f32>, linear: sampler, f: Profile, q: vec2f) -> f32 {
  let b = textureSampleLevel(bed,linear,(q+f.stray-f.origin)/f.span,0.);
  return f.share*dot(b,f.pick);
}
fn bedClod(f: Profile, q: vec2f) -> f32 {
  if (f.detail<=0.) { return f.clod; }
  return mix(f.clod,clodAt(q,f.px),f.detail);
}
fn thickness(bed: texture_2d<f32>, linear: sampler, f: Profile, q: vec2f) -> f32 {
  return bedAt(bed,linear,f,q)*lip(bedClod(f,q),f.slope);
}

// The broad shape comes from the stored bed. March only where the height
// of the layer is visible, and resolve the torn lip only at close range.
fn layer(bed: texture_2d<f32>, linear: sampler, pick: vec4f, hang: vec2f, share: f32, origin: vec2f,
    span: f32, p: vec3f, g: vec3f, v: vec3f, l: vec3f, px: f32, most: f32, empty: Snow) -> Snow {
  let slope = g.xz/max(g.y,.25);
  let spare = snowLimit(p.xz)-hang.y;
  if (spare < -.52*hang.x-.04) { return empty; }
  let stepM = span/f32(textureDimensions(bed).x);
  let stray = grainAt(p.xz*.23,px*.23).rg*stepM*1.6;
  let f = Profile(origin,span,stray,pick,share,vec2f(spare,hang.x),px,
    1.-smoothstep(.014,.03,px),clodAt(p.xz,px));
  let show = 1.-smoothstep(.25*most,1.2*most,px);
  var q = p.xz;
  var up = 0.;
  if (show>0.) {
    let rise = max(.06,v.y+dot(slope,v.xz));
    let end = min(most/rise,2.4);
    var before = end;
    var hit = -1.;
    for (var i=1; i<=9; i++) {
      let u = 1.-f32(i)/9.;
      let t = end*u*(.4+.6*u);
      if (thickness(bed,linear,f,p.xz+v.xz*t)>rise*t+.0015) { hit=t; break; }
      before = t;
    }
    if (hit>=0.) {
      for (var i=0; i<4; i++) {
        let mid = .5*(hit+before);
        if (thickness(bed,linear,f,p.xz+v.xz*mid)>rise*mid+.0015) { hit=mid; }
        else { before=mid; }
      }
      q += v.xz*hit;
      up = rise*hit;
    }
  }

  // The same centre sample supplies the cover, normal and occlusion.
  let here = bedClod(f,q);
  let deep = bedAt(bed,linear,f,q);
  let k = lip(here,f.slope);
  let s = max(up,deep*k);
  let e = max(stepM*.75,px*.6);
  let sx = bedAt(bed,linear,f,q+vec2f(e,0.));
  let sX = bedAt(bed,linear,f,q-vec2f(e,0.));
  let sz = bedAt(bed,linear,f,q+vec2f(0.,e));
  let sZ = bedAt(bed,linear,f,q-vec2f(0.,e));
  let dip = vec2f(sx-sX,sz-sZ)/(2.*e)*k;
  let dent = saturate((.25*(sx+sX+sz+sZ)-deep)/(e*1.2))*show;
  let lumps = 1.-smoothstep(.03,.25,px);
  var lump = vec2f(0.);
  var foot = 0.;
  if (lumps>0.) {
    let d = max(.012,px*1.2);
    let kx = lip(clodAt(q+vec2f(d,0.),px),f.slope);
    let kX = lip(clodAt(q-vec2f(d,0.),px),f.slope);
    let kz = lip(clodAt(q+vec2f(0.,d),px),f.slope);
    let kZ = lip(clodAt(q-vec2f(0.,d),px),f.slope);
    lump = vec2f(kx-kX,kz-kZ)/(2.*d)*deep*lumps;
    lump /= max(1.,length(lump)/1.8);
    foot = saturate((.25*(kx+kX+kz+kZ)-k)*deep/(d*1.1))*lumps;
  }
  let grit = grainAt(q,px);
  let crust = textureSampleLevel(bed,linear,(q-origin)/span,0.).g;
  let thin = s-.009*(1.-grit.b)-.0015;
  let soft = .0016+.10*min(px,.25)+.006*crust;
  let cover = smoothstep(-soft,soft,thin);
  let rough = (1.-smoothstep(.012,.09,px))*uniforms.deposit[2].z;
  let normal = normalize(vec3f(slope-dip*(.35+.65*show)-lump-grit.rg*rough,1.).xzy);
  let ao = (1.-.55*dent)*(1.-.5*foot)*mix(1.,clamp(.55+.9*here,.6,1.),lumps*cover);
  var sun = 1.;
  if (show>0. && l.y>.02) {
    let rise = max(.03,l.y+dot(slope,l.xz));
    let end = min((most-up)/rise,1.6);
    var dark = 0.;
    for (var i=1; i<=6; i++) {
      let t = end*f32(i*i)/36.;
      dark = max(dark,(thickness(bed,linear,f,q+l.xz*t)-up-rise*t-.002)/(.012+.05*t));
      if (dark>=1.) { break; }
    }
    sun -= saturate(dark)*show*max(cover,1.-smoothstep(.065,.08,stepM));
  }
  return Snow(cover,s,crust,normal,sun,ao,q);
}
`
