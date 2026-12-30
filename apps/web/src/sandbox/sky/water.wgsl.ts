// Coverage, relative cloud height and storm core in an advected tangent
// chart. Camera, shaft and solar samples need one consistent water field.
export const cloudGround = /* wgsl */ `
uniform cloudBody: vec4f;
uniform cloudStyle: vec4f;
uniform cloudKind: vec4f;
var cloudMap: texture_2d<f32>;
var cloudMapSampler: sampler;
const lee = vec2f(.83,.5578);
const rotateCloud = mat2x2f(.8,.6,-.6,.8);

fn chart(q: vec2f, lod: f32) -> vec4f {
  return textureSampleLevel(cloudMap,cloudMapSampler,q,lod);
}

fn coverLevel(cover: f32) -> f32 {
  let gap = clamp(1.-cover,.004,.996);
  return pow(gap,.14)-pow(1.-gap,.14);
}

// These coefficients stay fixed over the march and every secondary probe.
struct Front {
  unit: f32, blend: f32, strength: f32, small: f32, cutoff: f32,
}
fn frontOf(style: vec4f, cover: f32) -> Front {
  let octave = log2(max(1e-5,style.y)/.85);
  let whole = floor(octave+.001);
  return Front(.85*exp2(whole),smoothstep(.15,.85,octave-whole),
    mix(.16,.62,smoothstep(.2,.7,style.y)),1.-smoothstep(.3,.85,style.y),.4+.37*coverLevel(cover));
}
fn field(a: vec4f, b: vec4f, strength: f32) -> f32 {
  return .5*a.r+.3*b.r+.16*b.a+strength*(a.g-.5);
}
fn ground(place: vec2f, front: Front) -> vec3f {
  let body = uniforms.cloudBody;
  let style = uniforms.cloudStyle;
  let kind = uniforms.cloudKind;
  let q = place/front.unit;
  var a = chart(q*.0141,2.);
  var b = chart(rotateCloud*q*.0337+.31,2.5);
  var amount = field(a,b,front.strength);
  let t = front.blend;
  if (t>.004) {
    let halfScale = q*.5;
    let c = chart(halfScale*.0141,2.);
    let e = chart(rotateCloud*halfScale*.0337+.31,2.5);
    amount = .4+(mix(amount,field(c,e,front.strength),t)-.4)*inverseSqrt(t*t+(1.-t)*(1.-t));
    a = mix(a,c,t);
    b = mix(b,e,t);
  }
  if (kind.x>0.) {
    let street = vec2f(dot(place,lee),dot(place,vec2f(-lee.y,lee.x)));
    let bend = .24*(vec2f(a.g,b.g)-.5)+.11*(vec2f(b.r,a.r)-.47);
    let along = rotateCloud*(street*vec2f(.023,.069));
    let head = chart(along+bend,2.).rg;
    let roll = .78*(head.r-.47)+.22*(head.g-.5);
    amount = mix(amount,.4+roll+.45*(amount-.4),kind.x*.85);
  }
  var c = saturate((amount-front.cutoff+.012*front.small)*mix(4.6,3.4,body.z)*(1.-.2*front.small));
  var tall = clamp((.3+.75*smoothstep(.3,.8,a.b)+.3*(b.b-.4))*smoothstep(0.,.62,c),.1,1.);
  var spread = 0.;
  if (kind.y>.01) {
    let storm = chart(place*.0066+.11,1.).b+.35*(a.r-.5);
    let core = smoothstep(.62,.82,storm)*kind.y;
    c = max(c*(1.-.5*kind.y*(1.-core)),core);
    tall = mix(tall*(1.-.55*kind.y),.55,core);
    spread = saturate((storm-.36)/.55)*kind.y;
  }
  let even = body.w*(1.-kind.y);
  let high = 1.-exp(-1.15*mix(tall,1.,even)*style.x);
  return vec3f(c,mix(high,.9,smoothstep(.4,1.,even)),spread);
}

fn cloudShade(p: vec3f, sun: vec3f) -> f32 {
  let body = uniforms.cloudBody;
  if (body.z<=.01 || sun.y<=.02 || p.y>=body.y) { return 1.; }
  let depth = body.y-body.x;
  let into = max(0.,p.y-body.x);
  let rise = select(body.x+.12*depth-p.y,.12*(body.y-p.y),into>0.);
  let g = ground(p.xz+sun.xz*rise/max(.1,sun.y),frontOf(uniforms.cloudStyle,body.z));
  let crown = mix(g.y,1.,smoothstep(.2,.65,g.z));
  let left = 1.-smoothstep(0.,max(.001,depth*crown),into);
  return 1.-.78*smoothstep(.12,.62,g.x)*smoothstep(.02,.1,sun.y)*left;
}
`

export const cloudWater = /* wgsl */ `
${cloudGround}
uniform cloudLook: vec4f;
uniform cloudLean: vec2f;
uniform cloudBend: f32;
uniform cloudCell: f32;
uniform cloudMiddle: vec4f;
uniform tick: f32;
uniform cloudSteps: f32;
var cloudBase: texture_3d<f32>;
var cloudBaseSampler: sampler;
var cloudFine: texture_3d<f32>;
var cloudFineSampler: sampler;

fn billow(q: vec3f, lod: f32) -> vec4f {
  return textureSampleLevel(cloudBase,cloudBaseSampler,q,lod);
}
fn wisp(q: vec3f, lod: f32) -> vec4f {
  return textureSampleLevel(cloudFine,cloudFineSampler,q,lod);
}
fn drawn(q: vec3f, h: f32, much: f32) -> vec3f {
  let along = dot(q.xz,lee);
  let s = uniforms.cloudLook.y;
  let offset = lee*(along/(1.+much*s)-along-.55*s*h*(uniforms.cloudBody.y-uniforms.cloudBody.x));
  return q+vec3f(offset,0.).xzy;
}

// A cloud tower can extend a shelf of ice below its lid. Preserve the
// current crease through clear samples along a sunlight probe.
struct Water { density: f32, crease: f32, ice: bool }
fn bodyAt(point: vec3f, h: f32, g: vec3f, lod: f32, previous: f32) -> Water {
  let body = uniforms.cloudBody;
  let k = h/max(.05,g.y);
  let wide = smoothstep(0.,.65,g.z);
  let even = smoothstep(.4,1.,body.w*(1.-uniforms.cloudKind.y));
  var profile = 1.28*smoothstep(0.,.8,g.x)-mix(k*sqrt(max(k,0.)),k*k*k*k*k,even)
      -1.3*smoothstep(mix(.62,.84,even),1.,h)*(1.-smoothstep(.6,1.,wide));
  if (k>=1.2) { profile=0.; }
  if (g.z>.2 && h>0. && h<.85) {
    let side = g.z-.44-.14*smoothstep(.05,.45,h)+.14*smoothstep(.4,.72,h);
    if (side>.26) { profile=1.7; }
    else if (side > -.26) {
      profile = max(profile,.5+4.5*side+1.35*(billow(point*vec3f(.05,.065,.05)+.2,lod).g-.5));
    }
  }
  var ice = 0.;
  if (g.z>0. && h>.42 && h<1. && profile<1.25) {
    let under = .9-.28*wide*wide-.2*smoothstep(.4,.75,g.z);
    let plate = smoothstep(under,under+.1,h)*(1.-smoothstep(.92,1.,h));
    let most = 1.25*sqrt(wide)*plate;
    if (most>.12) {
      let f = billow(point*vec3f(.045,.1,.045),lod);
      let e = billow(point*vec3f(.17,.2,.17)+.4,lod);
      ice = smoothstep(0.,.75,most-.62*(1.-f.g)-.38*(1.-e.r));
      if (ice>.8*max(0.,profile)) { return Water(.5*ice,.25+.3*f.g+.3*e.r,true); }
    }
  }
  if (profile<=0. || h<=0.) { return Water(.5*ice,previous,true); }
  let heavy = smoothstep(.35,.7,uniforms.cloudStyle.y);
  let low = max(0.,.3-k);
  let drop = low*low*mix(1.7,.5,heavy)*g.y*(body.y-body.x);
  var q = drawn(point+vec3f(0.,drop,0.),h,1.3);
  let swell = abs(fract(mat2x2f(.044,.021,-.027,.046)*q.xz)-.5);
  q += vec3f(2.4*(smoothstep(vec2f(0.),vec2f(.5),swell)-.5),0.).xzy;
  var n = billow(q*vec3f(.137,.173,.137),lod);
  let small = 1.-smoothstep(.3,.85,uniforms.cloudStyle.y);
  if (small>.05) { n=mix(n,billow(q*vec3f(.31,.36,.31)+.6,lod+1.),.7*small); }
  let shape = 1.35*(.44*n.r+.33*n.g+.23*n.b)-.16;
  let crease = .55*n.g+.45*n.b;
  let sag = mix(.05,.2,heavy)*(1.-n.g);
  let foot = smoothstep(sag,sag+.03+.08*n.b,h);
  let d = shape-(1.-min(1.,profile*foot));
  return Water(max(.5*ice,d),crease,.5*ice>d);
}
fn densityAt(point: vec3f, h: f32, g: vec3f, lod: f32, t: f32, previous: f32) -> Water {
  var b = bodyAt(point,h,g,lod,previous);
  if (b.density<=0.) { return b; }
  if (b.ice) { b.density *= .2; return b; }
  if (b.density<.75) {
    let f = max(0.,lod-1.);
    let q = drawn(point,h,4.)*.913;
    let n = wisp(q*1.55+vec3f(.13,.4,.7),f);
    var carve = mix(n.g,1.-n.r,smoothstep(.04,.24,h));
    if (t<20.) { carve=mix(carve,mix(1.-wisp(q*5.3,f+1.).r,carve,.62),1.-smoothstep(8.,20.,t)); }
    b.crease -= .5*(1.-.6*g.z)*(carve-.5)*(1.-smoothstep(6.,24.,t));
    b.density -= uniforms.cloudStyle.z*(1.-.5*g.z)*(1.-smoothstep(0.,.75,b.density))*carve*mix(.9,2.1,1.-smoothstep(5.,24.,t));
  }
  b.density = saturate(b.density*mix(5.5,3.2,smoothstep(1.,12.,t))*mix(.2,1.5,uniforms.cloudLook.x));
  return b;
}
`
