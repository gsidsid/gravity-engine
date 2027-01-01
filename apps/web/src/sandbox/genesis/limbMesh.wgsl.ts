import { held, loose } from './far.ts'
import { bunched, kept, sprays, twigEnd } from './farview.ts'

// Each packed row starts with four trunk strips. Closed trees distribute
// sprays along packed branches. Open plants instead store their own fronds,
// stems and bunches. An empty Part rejects an unused quad before shading.
export const geometry = /* wgsl */ `
var limbs: texture_2d<u32>;
struct Part {
  position: vec3f,
  normal: vec3f,
  profile: vec4f,  // shape code, pigment, strip uv
  organ: vec3f,  // seed, size or leaf count, aspect
  sheet: vec4f,  // axis and breadth in leaves
  uv: vec2f,
  light: vec4f,
}

fn part(w: u32, at: u32, bits: u32, low: f32, high: f32) -> f32 {
  let mask = (1u << bits) - 1u;
  return low + (high - low)*f32((w >> at) & mask)/f32(mask);
}
fn offset(w: u32, at: u32) -> f32 {
  return part(w,at,9,-${held.off.toFixed(2)},${held.off.toFixed(2)});
}
fn extentOf(w: u32, bits: u32, span: f32) -> vec3f {
  return vec3f(part(w,0,bits,-span,span),part(w,bits,bits,-span,span),part(w,bits*2u,bits,-span,span));
}
fn sideways(way: vec3f) -> vec3f {
  return normalize(cross(way,select(vec3f(0.,1.,0.),vec3f(1.,0.,0.),abs(way.y) > .95)));
}

fn wood(p: vec3f, axis: vec3f, eye: vec3f, r: f32, tone: f32, t: f32, green: bool, ribs: f32) -> Part {
  let side = normalize(axis + vec3f(1e-5,0.,0.));
  let edge = vertexInputs.corner.w;
  var stem: Part;
  stem.position = p + side*edge*r;
  stem.normal = normalize(side*edge*1.4 + eye);
  stem.profile = vec4f(select(0.,4.,green),tone,edge*.25 + .5,t);
  if (green) { stem.organ.y = ribs; }
  return stem;
}

fn trunk(first: vec4u, eye: vec3f, measured: bool, give: f32, green: bool, ribs: f32) -> Part {
  let corner = vertexInputs.corner;
  let t = (corner.x + corner.z)*.25;
  var r = part(first.z,0,select(14u,16u,measured),0.,${loose.radius.toFixed(3)});
  var at: vec2f;
  var h: f32;
  if (measured) {
    let mid = vec2f(part(first.x,0,10,-.25,.25),part(first.x,10,10,-.25,.25));
    let top = vec2f(part(first.y,0,10,-.25,.25),part(first.y,10,10,-.25,.25));
    h = part(first.y,20,10,.5,1.2);
    at = 2.*t*(1. - t)*(2.*mid - .5*top) + t*t*top;
    r *= mix(1.,select(.55,.8,give < .5),t)*select(1.,1. + .5*max(0.,1. - t*11.),give >= .5);
  } else {
    let line = array<vec2f,5>(vec2f(0.),vec2f(offset(first.x,0),offset(first.x,9)),
      vec2f(offset(first.x,18),offset(first.y,0)),vec2f(offset(first.y,9),offset(first.y,18)),
      vec2f(offset(first.z,14),offset(first.z,23)));
    at = line[i32(corner.x + corner.z)];
    h = .5 + .7*f32((first.x >> 27u) | ((first.y >> 27u) << 5u))/1023.;
    r *= pow(1. - t*.97,.85)*select(1.,1. + .5*max(0.,1. - t*11.),give >= .5);
  }
  return wood(vec3f(at,h*t).xzy,vec3f(eye.z,0.,-eye.x),eye,r,.5,t,green,ribs);
}

fn piece(row: i32, first: vec4u, c: i32, eye: vec3f, d: f32, height: f32, leaf: f32,
         give: f32, far: vec4f, green: bool, ribs: f32) -> Part {
  let corner = vertexInputs.corner;
  let count = i32(first.w & 65535u);
  let stems = i32(first.w >> 16u);
  let bends = i32(corner.y) & 3;
  let per = i32(corner.y) >> 2;
  let i = 1 + c/per;
  let sub = c%per;
  let other = sub >= bends;
  if (i >= count || (i <= stems && other)) { return Part(); }
  let w = textureLoad(limbs,vec2i(i,row),0);
  let shape = w.w >> 30u;
  if (other && shape == 1u && far.x > 1.5) { return Part(); }
  var open = 1.f;
  var spread = 1.f;
  if (shape == 0u) {
    // Individual stems and large fronds always retain their shape. Only
    // small leaves thin out, widening their remaining bunches in return.
    let total = f32(count - 1 - stems);
    let some = total*select(min(1.,pow(${bunched.from}./d,${bunched.power})),
      1. - smoothstep(${bunched.second[0]}.,${bunched.second[1]}.,d),other);
    open = saturate(some - f32(i - stems - 1));
    if (open <= 0.) { return Part(); }
    spread = min(1.5,sqrt(total/max(1.,some)));
  }
  let t = select((f32(sub) + corner.z)/f32(bends),corner.z,other);
  let f = ${loose.foot.toFixed(3)}f;
  let foot = vec3f(part(w.x,0,8,-f,f),part(w.x,16,11,0.,${loose.high.toFixed(1)}),part(w.x,8,8,-f,f));
  let span = extentOf(w.y,10,1.)*${loose.span.toFixed(3)};
  let bow = extentOf(w.z,7,1.)*${loose.bow.toFixed(3)};
  let p = foot + span*t + bow*4.*t*(1. - t);
  let tone = part(w.z,21,6,.3,1.3);
  if (shape == 2u) {
    let r = part(w.w,16,12,0.,${loose.radius.toFixed(3)})*select(mix(1.,.5,t),mix(1.,.75,t*t*t),give < .5);
    return wood(p,cross(normalize(span),eye),eye,r,tone/1.604,t,green,ribs);
  }

  let width = part(w.w,16,12,0.,${loose.wide.toFixed(3)})*select(1.,.55,other && shape == 1u);
  let roll = select(part(w.x,27,5,-${loose.roll.toFixed(2)},${loose.roll.toFixed(2)}),part(w.z,27,5,.45,2.25),other);
  let l = length(span);
  let way = span/max(l,1e-5);
  let side = sideways(way);
  var across = cos(roll)*side + sin(roll)*cross(way,side);
  if (shape != 1u) {
    var facing = cross(way,eye);
    let sine = length(facing);
    facing *= select(1.,-1.,dot(facing,across) < 0.)/max(sine,1e-4);
    across = normalize(mix(across,facing,.62*smoothstep(48.,125.,d)*sine));
  }
  var blade: Part;
  blade.position = p + across*corner.w*.5*width*l*open*spread;
  blade.normal = cross(across,way);
  if (blade.normal.y < 0.) { blade.normal = -blade.normal; }
  let code = select(8.,far.x + 32.*f32((w.w >> 28u) & 3u),shape == 1u);
  blade.profile = vec4f(code,tone*(.84 + .28*t)/1.604,corner.w*.5 + .5,t);
  blade.organ = vec3f(f32(w.w & 65535u)/65535.,select(min(1.,leaf/(l*height)),leaf/1023.98,shape == 1u),width/8.);
  return blade;
}

fn spray(row: i32, first: vec4u, c: i32, eye: vec3f, d: f32, height: f32, leaf: f32,
         width: f32, broad: bool, bare: f32, droop: f32) -> Part {
  let count = i32(first.w & 65535u) - 1;
  if (count <= 0) { return Part(); }
  let sticks = select(0,min(40,count),d < ${twigEnd}. && (broad || bare > .3));
  let nth = c - sticks;
  let available = max(${kept.least}.,${kept.most}.*min(1.,pow(${kept.from}./d,${kept.power})));
  let merge = smoothstep(${sprays.fine},${sprays.coarse},d*uniforms.detailGrain);
  let many = max(${kept.least}.,available*mix(1.,${sprays.share},merge));
  let open = select(saturate((many - f32(nth))/(.15*many)),1. - smoothstep(70. + 30.*bare,100. + 30.*bare,d),nth < 0);
  if (open <= 0.) { return Part(); }
  var w = textureLoad(limbs,vec2i(1 + select(nth%count,c,nth < 0),row),0);
  var span = extentOf(w.y,10,1.);
  if (nth >= count) {
    // Once every branch has foliage, the longer of two gets the next spray.
    var o = (u32(nth)*0x9E3779B1u) ^ (w.w*0x85EBCA77u);
    o ^= o >> 15u;
    let v = textureLoad(limbs,vec2i(1 + i32(o%u32(count)),row),0);
    let second = extentOf(v.y,10,1.);
    if (dot(second,second) > dot(span,span)) { w = v; span = second; }
  }
  let f = ${held.off.toFixed(2)}f;
  let foot = vec3f(part(w.x,0,10,-f,f),part(w.x,20,12,0.,1.1),part(w.x,10,10,-f,f));
  let bow = extentOf(w.z,8,${held.bow.toFixed(2)});
  let l = length(span);
  let way = span/max(l,1e-5);
  let corner = vertexInputs.corner;
  if (nth < 0) {
    let t = corner.z*.8;
    let r = .4*part(first.z,0,14,0.,${loose.radius.toFixed(3)})*min(1.,2.2*l)*(1. - .9*t)*open;
    return wood(foot + span*t + bow*4.*t*(1. - t),cross(way,eye),eye,r,.4,t,false,0.);
  }

  let key = (w.w & 65535u) + u32(nth)*7919u;
  var h = key*0x9E3779B1u;
  h ^= h >> 15u; h *= 0x2C1B3C6Du; h ^= h >> 12u; h *= 0x297A2D39u; h ^= h >> 15u;
  let e = vec4f(vec4u(h & 255u,(h >> 8u) & 255u,(h >> 16u) & 255u,h >> 24u))/255.;
  let s = select(.16 + .84*pow(e.x,.75),.2 + .85*pow(e.x,.8),broad);
  let turn = e.y*6.283185;
  let reach = select(.36,.52*mix(.35,1.,smoothstep(0.,.45,s)),broad)*l*pow(max(0.,1. - .82*s),.85);
  let side = sideways(way);
  var high = cross(side,way);
  if (high.y < 0.) { high = -high; }
  let out = select(select(1.,-1.,e.y < .5)*side - .25*high*e.w,cos(turn)*side + .5*sin(turn)*high,broad);
  let share = sqrt(e.z);
  let branch = foot + span*s + bow*4.*s*(1. - s);
  if (fract(e.x*61. + e.w*17.) < bare) {
    // A bare twig takes the place of its own fallen leaves.
    let t = corner.z;
    let twig = (out*.8 + way*.6)*reach*(.7 + .6*share);
    let r = max(.0005,.0003*d/height)*(1. - .5*t)*open;
    return wood(branch + twig*t + vec3f(0.,.12,0.)*reach*t*t,cross(twig,eye),eye,r,.4,t,false,0.);
  }
  var mid = branch + (out*.8 + way*.6)*reach*share;
  if (broad) { mid.y -= min(.3,.45*droop)*l*share*s; }
  // Larger sprays overlap less. Correct the extra silhouette measured
  // on conifers and broadleaf trees, leaving fully resolved ones alone.
  let overlap = 1. - select(.18,.1,broad)*(1. - many/available);
  let radius = overlap*select(3.1,2.2,broad)*width/sqrt(many)*clamp(l/(select(.6,.8,broad)*width),.4,select(1.6,.95,broad));
  let one = max(select(droop,1.1*leaf,broad),.0013*d)/height;
  let breadth = max(.75,radius/one);
  let size = breadth*one*open*(1. - .6*bare)*mix(1.,select(.72,.82,broad) - .26*abs(eye.y),smoothstep(84.,194.,d));
  let face = normalize(mix(select(high,vec3f(e.w - .5,.45,fract(e.x*37.) - .5),broad),eye,select(.8,.6,broad)));
  let dir = select(out + .5*way,way + out,broad);
  let along = normalize(dir - face*dot(dir,face) + vec3f(1e-4,0.,0.));
  let across = cross(face,along);
  let uv = vec2f(corner.w,corner.z*2. - 1.);
  let offset = across*uv.x + along*uv.y;
  var shift = offset*size;
  if (broad) { shift.y *= .78; }
  let rel = vec3f(mid.x/width,select(.5*(mid.y - .4),(mid.y - .6)/.45,broad),mid.z/width)
    /select(max(.2,1.1 - mid.y),1.,broad);
  let rim = min(1.,length(rel));
  let normal = select(normalize(face + .4*eye),face,broad);
  var fan: Part;
  fan.position = mid + shift;
  fan.normal = normalize(normal*.55 + rel/max(.3,length(rel)) + vec3f(0.,.25,0.) + .8*offset);
  fan.profile = vec4f(255.,.6*mix(.85,1.,share),corner.w*.5 + .5,corner.z);
  fan.organ.x = f32(h & 16383u)/65535.;
  fan.sheet = vec4f(across,breadth);
  fan.uv = uv*breadth;
  let light = vec4f(select(.14 + .3*rim*rim,.26 + .24*rim*rim,broad),select(.4*rim,.36,broad)*rel*min(1.,1.2/max(.01,length(rel))));
  let shaded = light*select(.45 + .9*share*share*(.6 + .4*e.w),.76 + .34*share,broad);
  fan.light = mix(shaded,vec4f(1.,0.,0.,0.),.75*bare);
  return fan;
}

fn limb(row: i32, eye: vec3f, d: f32, height: f32, leaf: f32, width: f32, broad: bool,
        bare: f32, habit: vec4f, far: vec4f) -> Part {
  let first = textureLoad(limbs,vec2i(0,row),0);
  let c = i32(vertexInputs.corner.x) - 4;
  let measured = habit.y < -.5;
  let green = measured && far.y > .5;
  let ribs = select(0.,leaf/1023.98,habit.z < .5);
  if (c < 0) { return trunk(first,eye,measured,habit.z,green,ribs); }
  if (measured) { return piece(row,first,c,eye,d,height,leaf,habit.z,far,green,ribs); }
  return spray(row,first,c,eye,d,height,leaf,width,broad,bare,far.w);
}
`
