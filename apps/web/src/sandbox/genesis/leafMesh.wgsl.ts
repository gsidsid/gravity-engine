import { box, corners, piece, wide } from './leafage.ts'
import { leafHalf } from './sway.ts'

// One program for both table sizes. The sheaf selects a tree, a 64-leaf
// piece, the range where each leaf is resolved and the original count.
export const leafMesh = /* wgsl */ `
var leafage: texture_2d<u32>;
attribute sheaf: vec4f;

fn part(word: u32, shift: u32, bits: u32, low: f32, high: f32) -> f32 {
  let mask = (1u << bits) - 1u;
  return low + (high - low)*f32((word >> shift) & mask)/f32(mask);
}

fn unfold(e: vec2f) -> vec3f {
  let z = 1. - abs(e.x) - abs(e.y);
  let t = vec2f(max(0.,-z));
  return normalize(vec3f(e + select(t,-t,e >= vec2f(0.)),z));
}

fn leafShake(key: f32, pressure: f32) -> f32 {
  let a = fract(key*.6180339);
  let t = uniforms.airWind.w;
  return (pressure/(pressure + ${leafHalf}.))*sin(t*(8. + 9.*a) + key)*(.7 + .3*sin(t*(1.3 + a) + 2.*key));
}

fn facing(way: vec3f, turn: f32) -> vec3f {
  let axis = select(vec3f(0.,1.,0.),vec3f(1.,0.,0.),abs(way.y) > .9);
  let first = normalize(cross(way,axis));
  let a = (turn - .5)*6.283185307;
  return cos(a)*first + sin(a)*cross(way,first);
}

fn build() {
  let sheaf = vertexInputs.sheaf;
  let root = standing(i32(sheaf.x + .5));
  let shown = visible(root);
  if (shown <= 0.) { return; }
  let height = root.height;
  let stood = uniforms.cameraPosition - root.foot - vec3f(0.,.55*height,0.);
  let away = length(stood);
  let d = max(1.,away);
  let room = i32(textureDimensions(leafage).y/textureDimensions(roots).x)*${wide};
  let blockSize = select(${corners(8192)},${corners(32768)},room > 10000)*${piece};
  let rank = i32(sheaf.y)*${piece} + i32(vertexInputs.vertexIndex >> 2u);
  let blockStart = f32(rank/blockSize*blockSize);
  let held = min(sheaf.w,f32(room));
  let near = sheaf.z/d;
  let keep = min(held,sheaf.w*near*near);
  if (f32(rank) >= held || blockStart >= keep) { return; }

  // Partial blocks grow in by a stable key. A thinning crown preserves its
  // coverage by widening the leaves already standing.
  let at = i32(sheaf.x)*room + rank;
  let w = textureLoad(leafage,vec2i(at & ${wide-1},at/${wide}),0);
  let key = f32(w.w & 16383u);
  let order = blockStart + key*f32(blockSize)/16384.;
  let open = select(saturate((keep - order)/(.15*keep)),1.,keep >= held);
  if (open <= 0.) { return; }
  let larger = sqrt(sheaf.w/max(1.,keep));
  var foot = vec3f(part(w.x,0u,16u,-${box.side},${box.side}),part(w.y,0u,16u,${box.low},${box.high}),
    part(w.x,16u,16u,-${box.side},${box.side}));
  var way = unfold(vec2f(part(w.z,0u,10u,-1.,1.),part(w.z,10u,10u,-1.,1.)));
  let turned = part(w.y,16u,7u,0.,1.);
  let span = exp2(part(w.y,23u,9u,-13.,0.));
  let light = vec4f(part(w.z,20u,6u,0.,1.),part(w.w,16u,6u,-1.,1.),
    part(w.z,26u,6u,-1.,1.),part(w.w,22u,6u,-1.,1.));
  let kind = root.species;
  let needle = PlantKinds.kindNeedle[kind];
  let field = PlantKinds.kindField[kind];
  let toEye = select(vec3f(0.,0.,1.),stood/away,away > 1e-5);
  let what = (w.w >> 14u) & 3u;
  let c = vertexInputs.vertexIndex & 3u;
  let side = select(-1.,1.,c == 1u || c == 2u);
  let t = select(0.,1.,c > 1u);
  let organ = vec3f(key/65535.,shown,0.);
  vertexOutputs.needle = needle;
  if (what == 1u) {
    let across = normalize(cross(way,toEye) + vec3f(1e-5,0.,0.));
    let r = max(exp2(turned*10. - 15.)*(1. - .35*t),.00028*d/height)*open;
    let twig = Shoot(foot + way*span*t + across*side*r,normalize(across*side*1.2 + toEye),
      vec4f(0.,.22,side*.25 + .5,t),organ,vec4f(-1.));
    grow(root,twig,vec2f(0.),true);
    return;
  }

  // Wide shoots without side branches would read as rods. Exchange
  // those first, leaving individual needles on the closest shoots.
  let shoot = what == 2u;
  var whole = select(1.06,2.6,shoot && needle.z > 8.) + .22*fract(key*.4142136);
  if (shoot && needle.z <= 8.) {
    let separate = length(toEye*d + vec3f(0.,.55*height,0.) - foot*height);
    whole -= .6*smoothstep(.16,.34,span*height)*max(smoothstep(1.,1.05,larger),smoothstep(7.,14.,separate));
  }
  let wind = uniforms.airWind.xz;
  let pressure = uniforms.treeDensity*dot(wind,wind);
  let give = root.habit.z;
  var pos: vec3f;
  var normal: vec3f;
  var across: vec3f;
  var uv: vec2f;
  var form: vec4f;
  var layer = PlantKinds.kindTraits[kind].z;
  if (larger > whole) {
    var face = facing(way,select(turned,.5,shoot));
    if (dot(face,toEye) < 0.) { face = -face; }
    let flatSide = normalize(mix(face,toEye,select(.45,.6,shoot)));
    let along = normalize(way - flatSide*dot(way,flatSide) + vec3f(1e-4,0.,0.));
    across = cross(flatSide,along);
    let full = max(1.,larger/select(9.,4.,shoot));
    let one = select(span,min(1.4*span,needle.x*10./height),shoot)*full;
    let radius = max(.75,mix(.41,.35,smoothstep(3.,8.,larger))*larger*select(span,sqrt(span*one),shoot)/one + .12);
    uv = vec2f(side,t*2. - 1.)*radius;
    pos = foot + way*span*.5 + (across*uv.x + along*uv.y)*one*open;
    form = vec4f(3.,radius,0.,0.);
    layer = field.x;
    normal = select(face,normalize(toEye + .6*face),shoot);
    normal = normalize(normal*.55 + light.yzw/max(.12,length(light.yzw)) + vec3f(0.,.25,0.)
      + .8*(across*side + along*(t*2. - 1.)));
  } else if (shoot) {
    let l = needle.x*larger/height*open;
    let lengthened = span*mix(1.,larger,.6);
    foot -= way*.5*(lengthened - span);
    across = normalize(cross(way,toEye) + vec3f(1e-5,0.,0.));
    let up = cross(toEye,across);
    let ca = dot(way,toEye);
    let sa = sqrt(max(0.,1. - ca*ca));
    let pad = l*1.1;
    let u = select(-pad,lengthened*sa + pad,t > .5);
    let v = side*pad;
    pos = foot + way*lengthened*.5 + up*(u - .5*lengthened*sa) + across*v;
    pos += across*t*lengthened*.16*give*leafShake(key,pressure);
    normal = toEye;
    uv = vec2f(u,v)/l;
    form = vec4f(select(1.5,2.,l*height > .045*d),lengthened/l,sa,ca);
    layer = field.y;
  } else {
    let l = span*larger*open*select(1.,1.14,layer > 0.);
    let halfWidth = select(1.22*PlantKinds.kindBlade[kind].x,.62,layer > 0.);
    let shake = give*leafShake(key,pressure);
    let lee = wind/max(.01,length(wind))*.55*give*(pressure/(pressure + 300.));
    way = normalize(way + vec3f(lee.x,-.1*length(lee),lee.y));
    let face = facing(way,turned);
    let edge = cross(way,face);
    let bend = (.15 + .5*fract(key*.6180339))*t;
    let twist = (fract(key*.7548777) - .5)*.9*(t - .4) + .5*shake;
    across = edge*cos(twist) + face*sin(twist);
    pos = foot + l*(way*t - face*(bend*.55 - .3*shake*t) + across*side*halfWidth);
    normal = normalize(face + way*bend*1.2 - edge*sin(twist));
    uv = vec2f(t,side*halfWidth);
    form = vec4f(1.,part(w.w,28u,4u,0.,1.),0.,0.);
  }
  let blade = Shoot(pos,normal,vec4f(255.,.6,side*.5 + .5,t),organ,light);
  grow(root,blade,uv,true);
  vertexOutputs.sheet = vec4f(across,form.y);
  vertexOutputs.edge = vec2f(key,layer);
  vertexOutputs.form = form;
}

@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  vertexOutputs.position = vec4f(2.,2.,2.,1.);
  build();
}
`
