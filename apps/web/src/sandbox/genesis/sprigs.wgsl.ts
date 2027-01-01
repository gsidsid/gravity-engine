import { cell, cells, close, far, finer, layers, side } from './sprigs.ts'

// Trunk fibres and the common grain at a change of scale.
export const barkPattern = /* wgsl */ `
uniform tick: f32;

fn grainAt(pixel: vec2f) -> f32 {
  return fract(52.9829189*fract(dot(pixel + 5.588238*uniforms.tick,vec2f(.06711056,.00583715))));
}

fn fiberHash(p: vec3f) -> f32 {
  var q = fract(p*vec3f(.1078,.1133,.1041));
  q += dot(q,q.yxz + 17.43);
  return fract((q.x + q.z)*q.y);
}
fn tissue(p: vec3f) -> f32 {
  var i = floor(p);
  let t = fract(p);
  let f = t*t*(3. - 2.*t);
  let low = mix(mix(fiberHash(i),fiberHash(i + vec3f(1,0,0)),f.x),
    mix(fiberHash(i + vec3f(0,1,0)),fiberHash(i + vec3f(1,1,0)),f.x),f.y);
  i.z += 1.;
  let high = mix(mix(fiberHash(i),fiberHash(i + vec3f(1,0,0)),f.x),
    mix(fiberHash(i + vec3f(0,1,0)),fiberHash(i + vec3f(1,1,0)),f.x),f.y);
  return mix(low,high,f.z);
}

fn barkGrain(site: vec4f) -> vec3f {
  let grain = site.xyz*vec3f(9.8,2.87,11.3);
  let curl = tissue(grain);
  let ridge = tissue(grain*vec3f(3.76,1.37,3.19) + curl*.69);
  let speck = tissue(grain*vec3f(9.21,16.93,8.11) + ridge*.79);
  return vec3f(curl,ridge,speck);
}
`

// Pigment, silhouettes and normals used by full plants and distant branches.
export const leafCore = barkPattern + /* wgsl */ `
struct Leaf {
  normal: vec3f,
  hue: vec3f,
  fleck: vec2f,
  tone: f32,
  cover: f32,
  share: f32,
  gloss: f32,
}

fn writeLeaf(blade: Leaf, normal: vec3f, tone: vec3f, lightAt: vec2f, v: f32, pixel: f32, leafy: bool, thin: bool) {
  let light = vec4f(fragmentInputs.light);
  let snow = fragmentInputs.snow;
  let sky = lightAt.y*(.6 + .4*smoothstep(.02,.76,fragmentInputs.site.w));
  let rough = mix(.9,.55 - blade.gloss,blade.share);
  var plant = Plant(normalize(normal),tone,rough,vec2f(lightAt.x,sky),thin,1.);
#ifndef CLEAR_CROWNS
  if (uniforms.laden.x + uniforms.laden.y > .002) {
    let needles = vec4f(fragmentInputs.kind).z < .5;
    let y = select(.08,.22,needles) + .25*plant.normal.y + .62*snow.w;
    let up = select(blade.normal,vec3f(plant.normal.x*.3,clamp(y,-1.,1.),plant.normal.z*.3),leafy);
    let hold = select(.3,select(.6,.8,needles),leafy);
    plant = snowPlant(plant,snow.xyz,up,pixel,select(0.,.4 + .6*v,leafy),hold,.85*(1. - smoothstep(.06,.42,light.w)));
  }
#endif
  leafSurface(plant.normal,plant.tone,plant.roughness,plant.light,plant.thin,plant.exposed);
  // Woody tips alternate with sky just like the measured crown.
  // Distinguish them from solid ground in the stationary camera.
  fragmentOutputs.fragData0.a = .375;
}

fn fate(a: u32, b: u32) -> vec4f {
  var h = (a*0x9E3779B1u) ^ ((b + 0x7F4A7C15u)*0x85EBCA77u);
  h ^= h >> 15u; h *= 0x2C1B3C6Du; h ^= h >> 12u; h *= 0x297A2D39u; h ^= h >> 15u;
  var k = h*0x9E3779B1u;
  k ^= k >> 14u;
  return vec4f(vec4u(h & 65535u,h >> 16u,k & 65535u,k >> 16u))/65535.;
}

fn bark(site: vec4f, n: vec3f, kind: vec4f, stem: bool, pattern: vec3f) -> Leaf {
  let curl = pattern.x;
  let ridge = pattern.y;
  let speck = pattern.z;
  let plate = smoothstep(.231,.628,.36*curl + .42*ridge + .24*speck);
  var tone = .591 + .48*plate + .23*speck + .186*curl;
  if (abs(kind.x - 3.) < .48) {
    let pore = tissue(site.xyz*vec3f(10.17,62.53,7.17) + .69*curl);
    tone *= 1. - .63*smoothstep(.648,.873,pore + .081*(speck - .5));
  }
  if (stem) { tone = .76 + .26*plate + .18*speck; }
  let normal = normalize(n + vec3f(ridge - .5,speck - .5,curl - .5)*.25);
  let moss = (1. - smoothstep(.06,.68,site.w + .327*(curl - .41)))*plate;
  return Leaf(normal,mix(vec3f(1.),vec3f(.47,.67,.384),moss),vec2f(0.),tone*(1. - kind.w),1.,0.,0.);
}

`

export const leafDetail = leafCore + /* wgsl */ `
fn fan(uv: vec2f, key: u32, n: vec3f, foot: f32) -> Leaf {
  let count = max(1.,fragmentInputs.organ.y*1023.98);
  let cut = fragmentInputs.cut;
  let circular = cut.w > .5;
  let r = fate(key,1u);
  let p = vec2f(uv.x*2. - 1.,(uv.y - select(.34,.5,circular))*2.);
  let radius = length(p);
  let turn = atan2(p.x,p.y);
  let angle = select(2.25,3.14159,circular);
  if (abs(turn) > angle) { discard; }
  let s = turn/angle*.5*count;
  let i = floor(s + .5);
  let off = abs(s - i)*2.;
  let h = fate(key,u32(i32(i) + 90));
  let deep = cut.z;
  var edge = select(mix(.92,1.3,.5 + .5*cos(turn)),.94,circular)*(.93 + .07*h.x + .03*sin(turn*(5. + 4.*r.x) + 6.*r.y));
  edge *= 1. - deep*pow(off,mix(2.2,.8,deep))*.95;
  let gap = select(0.,smoothstep(.8,.97,off)*smoothstep(1. - deep,1.12 - deep,radius),deep > .6);
  let cover = (1. - smoothstep(edge - foot,edge + foot,radius))*(1. - gap*(1. - smoothstep(.3,1.,foot*count/max(.1,radius))));
  let vein = 1. - smoothstep(0.,.05 + foot*count*.4,abs(s - i)*radius);
  let lean = vec3f(cos(turn),0.,-sin(turn))*(s - i)*.8*min(1.,count/9.);
  return Leaf(n + .62*lean,vec3f(.94 + .12*h.y),vec2f(0.),.46 + .14*vein + .06*h.z + .05*(1. - radius),cover,1.,0.);
}

fn growsTo(px: vec3f, py: vec3f, n: vec3f, a: f32, b: f32) -> vec3f {
  let r = cross(py,n);
  return normalize(select(1.,-1.,dot(px,r) < 0.)*(r*a + cross(n,px)*b) + 1e-9);
}
fn frond(uv: vec2f, key: u32, n: vec3f, foot: f32, px: vec3f, py: vec3f, dx: vec2f, dy: vec2f, gloss: f32) -> Leaf {
  let count = max(3.,fragmentInputs.organ.y*1023.98);
  let width = fragmentInputs.organ.z*8.;
  let cut = fragmentInputs.cut;
  let side = select(1.,-1.,uv.x < .5);
  let x = abs(uv.x*2. - 1.);
  let v = uv.y;
  let across = x*width*.5;
  let back = dot(n,vec3f(fragmentInputs.eye)) < 0.;
  if (across < max(.0055*(1.1 - v),.4*foot)) {
    return Leaf(select(n,-n,back),vec3f(1.),vec2f(0.),.62,1.,.7,0.);
  }
  let start = v - across*mix(.3,.95,v);
  if (start < 0. || start > 1.) { discard; }
  let u = start*count;
  let i = floor(u);
  let h = fate(key,u32(i)*2u + select(64u,65u,side > 0.));
  let blur = smoothstep(.35,1.,foot*count);
  let level = (i + .5)/count;
  let reach = saturate(select(pow(max(0.,1.02 - level),.75)*1.17,.5 + 1.36*level,level < .3))*(.9 + .17*h.x);
  let t = x/max(.02,reach);
  if (t >= 1. || h.w < .025) { discard; }
  let c = u - i - .5 + (h.y - .5)*.14*t;
  var fold = 0.f;
  var w = .5*cut.x*pow(1. - t,.42)*min(1.,.45 + t*4.);
  var shine = 1. - smoothstep(0.,.16,abs(c)/max(.05,w));
  var cover = 1.f;
  if (cut.y > 1.5) {
    w = .6*pow(1. - t,.6)*min(1.,.45 + t*4.);
    let m = floor(9. + 5.*h.z);
    let inner = abs(c)/max(.02,w);
    let q = t*m - abs(c)*1.6 + select(0.,.5,c > 0.);
    let e = abs(fract(q) - .5);
    let fine = foot*m*2./max(.02,width*reach);
    let wide = .47*pow(max(0.,1. - inner*inner),.45);
    cover -= smoothstep(wide - fine*.5,wide + fine*.5 + .03,e)*smoothstep(.02,.05,abs(c))*mix(1.,.8,blur)*(1. - smoothstep(.5,1.4,fine)*.6);
    fold = (fract(q) - .5)*.7*(1. - smoothstep(.3,.9,fine));
    shine = max(shine*.6,1. - smoothstep(0.,.14 + fine,e));
  }
  let inside = 1. - smoothstep(w - foot*count*.6,w + foot*count*.6 + 1e-4,abs(c));
  cover *= mix(inside,smoothstep(.36,.6,2.*w),blur);
  let hue = vec3f(.8,1.,.62)*(.84 + .2*h.z);
  let roof = clamp(c/max(.05,w),-1.,1.);
  let ahead = growsTo(px,py,n,dx.y,dy.y);
  let aside = growsTo(px,py,n,dx.x,dy.x);
  let top = normalize(n + ahead*(.55*roof + .9*(h.y - .5))*(1. - .7*blur) + aside*side*(.12 + .5*t*t + .5*(h.z - .5) + fold));
  return Leaf(select(top,-top,back),hue,vec2f(0.),.47 + .12*shine*(1. - blur) + .08*h.z,cover,1.,gloss*(1. - blur));
}

fn greenStem(uv: vec2f, n: vec3f, foot: f32) -> Leaf {
  let ribs = fragmentInputs.organ.y*1023.98;
  var stem = Leaf(n,vec3f(1.),vec2f(0.),.56,1.,1.,0.);
  if (ribs > .5) {
    let side = normalize(cross(select(vec3f(0.,1.,0.),vec3f(1.,0.,0.),abs(n.y) > .95),n));
    let a = uv.x*ribs*6.28318;
    let show = 1. - smoothstep(.3,.8,foot);
    stem.normal = normalize(n - side*sin(a)*.75*show);
    stem.tone *= mix(.8,.66 + .42*(.5 + .5*cos(a)),show);
  }
  return stem;
}
`

// Branch tables contain four kinds of green surfaces beside bark. Large
// fronds and ribbed stems carry a profile, small leaves a bunch or a sheet.
export const bunchDetail = /* wgsl */ `
var sprigs: texture_2d_array<f32>;
var sprigsSampler: sampler;

// Sample one area of the repeating sheet. At high magnification, use
// the detailed shoot layers directly, avoiding the lower resolution pair.
fn bunch(n: vec3f, key: u32, dx: vec2f, dy: vec2f) -> Leaf {
  let p = fragmentInputs.card.zw;
  let sheet = fragmentInputs.sheet;
  let shoot = 1. - vec4f(fragmentInputs.kind).z;
  let layer = i32(vec2f(fragmentInputs.edge).y + .5);
  let foot = .5*(length(dx) + length(dy));
  var edge = sheet.w - .45;
  let r = fate(key,2u);
  let z = fate(key,4u);
  let scale = min(exp2(max(0.,floor(log2(max(foot,1e-4)*4.) + r.w))),max(1.,exp2(floor(log2(edge + .45)))));
  let a = shoot*.5*(z.x - .5) + (1. - shoot)*6.283185*z.x;
  let turn = mat2x2f(cos(a),sin(a),-sin(a),cos(a));
  let span = ${(cells*cell).toFixed(2)}f;
  let start = z.yz*span;
  let f = (turn*p/scale + start)/span;
  var texels = foot/scale*${(side/(cells*cell)).toFixed(2)};
  var s: vec4f;
  var o: vec4f;
  if (shoot > .5 && texels < .9) {
    let g = fract(f)*${side*finer}.;
    let q = g - floor(g/${side}.)*${side}.;
    let tile = min(vec2i(g/${side}.),vec2i(${finer-1}));
    let layers = array<i32,${close.length}>(${close.join(',')});
    var base = 0;
    for (var i = 0; i < ${close.length-1}; i++) { if (layer > layers[i]) { base++; } }
    let id = ${layers.length} + base*${finer*finer} + tile.y*${finer} + tile.x;
    s = textureSampleLevel(sprigs,sprigsSampler,clamp(q,vec2f(.5),vec2f(${side-.5}))/${side}.,id,0.);
    o = textureLoad(sprigs,vec2i(q),id,0);
    texels *= ${finer}.;
  } else {
    s = textureSampleGrad(sprigs,sprigsSampler,f,layer,turn*dx/scale/span,turn*dy/scale/span);
    o = textureLoad(sprigs,vec2i(fract(f)*${side}.),layer,0);
  }
  if (s.r < .02) { discard; }

  // The nearest texel identifies the whole leaf. Evaluate the edge at
  // its centre so silhouettes never clip against a square card.
  let off = (o.zw - .5)*${(2*far.leaf).toFixed(2)};
  let at = transpose(turn)*off*scale + p;
  let id = vec2i(floor((turn*at/scale + start)/${cell}));
  let h = fate(key,u32(id.x*127 + id.y*3301 + 70000));
  let angle = atan2(at.y,at.x);
  var rim = edge*(1. + .28*sin(angle*2. + 6.28*r.x) + .2*sin(angle*5. + 6.28*r.z));
  if (shoot > .5) { rim = min(rim,edge + .05); }
  else {
    edge = max(.3,sheet.w - .45*scale);
    rim = min(edge,rim*.95 + edge*.55*(h.w - .5)) - .12;
  }
  if (length(at) > rim + .12) { discard; }
  let alpha = saturate((s.r - .4)/clamp(texels,.25,1.) + .4);
  let cover = min(1.,alpha*(1. + 1.2*smoothstep(.04,.3,foot/scale)));
  let tone = select(s.g + .05 + .16*(h.z - .5),s.g - .1 + .12*(h.w - .5),shoot > .5);
  let across = normalize(sheet.xyz);
  let along = normalize(cross(across,n));
  let lean = normalize(n + (1.5 - .5*shoot)*((h.x - .5)*across + (h.y - .5)*along) - shoot*across*off.x*1.2);
  let fleck = vec2f(fract(h.y*7.7),(.85 - .4*shoot)*(1. - smoothstep(.12,.45,foot/scale)));
  let normal = select(select(lean,-lean,dot(lean,normalize(vec3f(fragmentInputs.eye))) < 0.),normalize(lean + vec3f(0.,.25,0.)),shoot > .5);
  let hue = (.9 + .2*r.y)*mix(vec3f(.8,.86,.92),vec3f(1.2,1.12,.88),mix(h.w,.5,.6*shoot))
    *mix(vec3f(1.),vec3f(1.15,1.05,.8),smoothstep(.7,1.,r.z)*.6*(1. - shoot));
  return Leaf(normal,hue,fleck,tone,cover,1.,0.);
}

`

export const sprigs = leafDetail + bunchDetail + /* wgsl */ `
// Thirteen narrow leaves along a twig, each with its own orientation.
fn twig(uv: vec2f, key: u32, foot: f32) -> Leaf {
  let organ = fragmentInputs.organ;
  let p = vec2f((uv.x - .5)*organ.z*8.,uv.y);
  let soft = .5*foot + 1e-4;
  var tone = .5f;
  var sum = 0.f;
  var best = 0.f;
  for (var i = 0; i < 13; i++) {
    let h = fate(key,u32(i) + 400u);
    let y = (f32(i) + h.x)/13.*max(.08,1. - .8*organ.y);
    let a = select(-1.,1.,i%2 == 0)*(.15 + 1.25*h.y)*(1. - .6*y);
    let l = organ.y*(.7 + .45*h.z);
    let o = p - vec2f(0.,y);
    let d = vec2f(sin(a),cos(a));
    let t = dot(o,d)/l;
    if (t < -.05 || t > 1.05) { continue; }
    let w = organ.w*l*.5*min(1.,.35 + 3.*t)*sqrt(max(0.,1.04 - t));
    let share = saturate((w + soft - abs(o.x*d.y - o.y*d.x))/(2.*soft))*min(1.,2.*w/(w + soft));
    sum += share;
    if (share > best) { best = share; tone = .15 + .13*h.w; }
  }
  let stem = (1. - smoothstep(0.,.5*foot + .006,abs(p.x)))*step(p.y,1. - .6*organ.y)*.8;
  return Leaf(vec3f(0.,1.,0.),vec3f(1.),vec2f(0.),tone,min(1.,max(sum,stem)),1.,0.);
}
`
