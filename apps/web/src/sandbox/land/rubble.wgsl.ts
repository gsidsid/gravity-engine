import { blend, fading } from '../view/detail.ts'
import { forms } from '../view/forms.ts'
import { curveWGSL } from './curve.ts'
import { crownSpan } from './crownLight.ts'
import { terrainHeight } from './surface.wgsl.ts'
import { natural } from './foliage.wgsl.ts'
import { leafSurface, skylight } from './planting.wgsl.ts'

// Both forms and their shadows use the same world-space foot and sample
// the same screen-space grain. Newly arrived stones grow from that foot.
const near = forms.stone.forms[0].until
const shared = /* wgsl */ `
uniform sun: vec3f;
flat varying interval: vec2f;
fn rotate(q: vec4f, v: vec3f) -> vec3f {
  return v + 2.*cross(q.xyz,cross(q.xyz,v) + q.w*v);
}

`

const stone = /* wgsl */ `
${shared}
${skylight}
${curveWGSL}
#ifdef DRAWN_GROUND
${terrainHeight}
#endif
uniform world: mat4x4f;
uniform worldViewProjection: mat4x4f;
uniform cameraPosition: vec3f;
uniform climateAir: vec3f;
uniform origin: vec4f;
uniform aperture: vec4f;
uniform entering: vec2f;
uniform twoForms: f32;
uniform smallest: f32;
uniform detailGrain: f32;
var stones: texture_2d<f32>;
attribute position: vec4f;
attribute normal: vec4f;


struct Stone {
  row: i32, side: u32, point: vec3f, normal: vec3f, turn: vec4f,
  name: vec4f, air: vec4f, halfSize: vec3f, up: vec3f,
  foot: vec3f, sunk: vec3f, p: vec3f, growth: f32,
}

fn readStone() -> Stone {
  var s: Stone;
  // xyz are signed lanes in the worker's 16-byte vertex. Row and side
  // use the fourth lane, unsigned. The far form sets the high side bit.
  let xyzw = vec4i(round(vertexInputs.position*65535.));
  let normal = vec4i(round(vertexInputs.normal*255.));
  s.point = max(vec3f((xyzw.xyz << vec3u(16u)) >> vec3u(16u))/32767.,vec3f(-1.));
  s.normal = max(vec3f((normal.xyz << vec3u(24u)) >> vec3u(24u))/127.,vec3f(-1.));
  s.side = u32(normal.w);
  let origin = uniforms.origin;
  let k = i32(origin.w) + xyzw.w;
  s.row = k;
  var box = textureLoad(stones,vec2i(0,k),0);
  s.turn = textureLoad(stones,vec2i(1,k),0);
  s.name = textureLoad(stones,vec2i(2,k),0);
  let ground = textureLoad(stones,vec2i(3,k),0);
  s.air = textureLoad(stones,vec2i(4,k),0);
  s.halfSize = textureLoad(stones,vec2i(5,k),0).xyz;
  s.up = vec3f(ground.x,sqrt(max(0.,1. - dot(ground.xy,ground.xy))),ground.y);

  let at = origin.xz + box.xz;
  let bounds = uniforms.aperture;
  var down = 0.f;
  if (!all(at > bounds.xy) || !all(at < bounds.zw)) {
    down = ground.w;
#ifdef DRAWN_GROUND
    let rest = origin.y + ground.z;
    down = rest - drawnHeight(at,rest - down);
#endif
  }
  box.y -= down;
  s.foot = origin.xyz + vec3f(box.x,ground.z - down,box.z);
  s.sunk = vec3f(0.,fall((uniforms.world*vec4f(s.foot,1.)).xz),0.);
  let d = length(uniforms.cameraPosition - (uniforms.world*vec4f(s.foot - s.sunk,1.)).xyz);
  let px = s.name.w/max(1e-6,d*uniforms.detailGrain);
  var show = smoothstep(${fading.to}.,${fading.from}.,px);
  let cutoff = uniforms.smallest;
  if (cutoff > uniforms.detailGrain*${fading.to}.*1.001) {
    show = min(show,smoothstep(cutoff,1.4*cutoff,s.name.w/max(d,.01)));
  }
  let full = select(1.,smoothstep(${near}.,${near*blend}.,px),uniforms.twoForms > .5);
  let span = select(vec2f(0.,min(full,show)),vec2f(full,show),s.side > 127u);
  vertexOutputs.interval = span;
  s.growth = select(0.,max(step(uniforms.entering.x,s.name.w),smoothstep(0.,1.,uniforms.entering.y)),span.y > span.x);
  s.p = s.foot + (origin.xyz + box.xyz + rotate(s.turn,s.point*s.halfSize) - s.foot)*s.growth;
  return s;
}
`

const retain = /* wgsl */ `
${shared}
fn retainStone() {
  let threshold = fract(52.982*fract(dot(floor(fragmentInputs.position.xy),vec2f(.06711056,.00583715))));
  if (threshold < fragmentInputs.interval.x || threshold >= fragmentInputs.interval.y) { discard; }
}
`

const surface = /* wgsl */ `
flat varying sheet: vec4f;
flat varying turnOf: vec4f;
flat varying kind: vec2f;
flat varying along: vec3f;
flat varying across: vec3f;
varying inBox: vec3f;
varying own: vec3f;
varying local: vec3f;
varying seenFrom: vec3f;
varying paintAt: vec4f;
varying sideAt: vec2f;
varying rest: vec4f;
varying lightAt: vec2f;
`

const vertexSource = stone + surface + /* wgsl */ `
attribute paint: vec4f;
uniform faced: f32;
@vertex fn main(input: VertexInputs) -> FragmentInputs {
  let s = readStone();
  let code = f32(s.side);
  let axis = (s.side & 127u) >> 1u;
  let u = (axis + 1u) % 3u;
  let v = (axis + 2u) % 3u;
  var a = vec3f(0.);
  var b = vec3f(0.);
  a[u] = 1.;
  b[v] = 1.;
  let p = s.p;
  let inside = s.point*s.halfSize;
  vertexOutputs.along = rotate(s.turn,a);
  vertexOutputs.across = rotate(s.turn,b);
  vertexOutputs.sideAt = select(vec2f(inside[u],inside[v]) + fract(s.name.xy*vec2f(.7548777,.5698403) + code*.381966)*7.,
    p.xz + p.y*vec2f(.49,-.37),s.side > 127u);
  vertexOutputs.sheet = vec4f(0.);
  if (uniforms.faced > .5 && s.side < 128u) { vertexOutputs.sheet = textureLoad(stones,vec2i(6,s.row),0); }
  vertexOutputs.kind = vec2f(code,s.name.z);
  vertexOutputs.turnOf = s.turn;
  vertexOutputs.inBox = s.point;
  vertexOutputs.own = s.normal;
  vertexOutputs.local = p;
  vertexOutputs.paintAt = vertexInputs.paint;
  // Height above the foot in widths, snow, width, moisture or glacier slope.
  vertexOutputs.rest = vec4f(dot(p - s.foot,s.up)/s.name.w,s.air.x,s.name.w,select(s.air.y,s.up.y,s.name.z > 3.5));
  vertexOutputs.seenFrom = uniforms.cameraPosition - (uniforms.world*vec4f(p - s.sunk,1.)).xyz;
  vertexOutputs.lightAt = skylight(s.air.zw);
  vertexOutputs.position = select(vec4f(2.,2.,2.,1.),uniforms.worldViewProjection*vec4f(p - s.sunk,1.),s.growth > 0.);
}
`

// Climate defines tint below the globe. Global charts derive the same five
// values from iron, pale mineral content and desert varnish.
const mineral = /* wgsl */ `
struct Mineral {
  low: vec3f, high: vec3f, earth: vec3f, soil: vec3f, kin: f32, coat: vec3f,
}
#ifdef GLOBE
uniform soil: vec4f;
uniform arid: f32;
#endif
fn mineral() -> Mineral {
#ifdef GLOBE
  let iron = pow(saturate(uniforms.soil.x),.6);
  let pale = uniforms.soil.y;
  let rock = mix(vec3f(1.02,1.,.95),vec3f(1.4,.92,.6),iron)*(.09 + .75*pale);
  let soil = mix(vec3f(1.07,1.,.84),vec3f(1.46,.88,.46),iron)*(.03 + 1.08*pale);
  return Mineral(rock*(.26 + .2*pale),rock,soil*mix(.55,.72,smoothstep(.3,.65,pale)),soil,
    mix(.65,.25,iron),mix(vec3f(1.),vec3f(.78,.71,.65),uniforms.arid));
#elif defined(BADLANDS)
  return Mineral(vec3f(.33,.165,.105),vec3f(.735,.5,.345),vec3f(.44,.235,.15),vec3f(.71,.51,.33),.25,vec3f(1.));
#elif defined(DESERT)
  return Mineral(vec3f(.34,.21,.135),vec3f(.7,.545,.385),vec3f(.66,.44,.25),vec3f(.87,.685,.44),.25,vec3f(.78,.71,.65));
#elif defined(GLACIAL)
  return Mineral(vec3f(.085,.094,.105),vec3f(.27,.285,.3),vec3f(.27,.29,.3),vec3f(.47,.49,.49),.65,vec3f(1.));
#else
  return Mineral(vec3f(.095,.091,.086),vec3f(.3,.288,.268),vec3f(.25,.2,.14),vec3f(.44,.375,.26),.65,vec3f(1.));
#endif
}

fn belong(tone: vec3f, bed: Mineral) -> vec3f {
  let light = dot(tone,vec3f(.3,.59,.11));
  let here = mix(bed.low,bed.high,.2 + .8*smoothstep(.08,.5,light));
  return mix(tone,here,bed.kin)*bed.coat;
}
`

// Read a published face from the shared stone atlas. Average along the
// longer footprint axis and soften unresolved gradients on grazing faces.
const patches = /* wgsl */ `
var rock_tone: texture_2d<f32>;
var rock_toneSampler: sampler;
var rock_form: texture_2d<f32>;
var rock_formSampler: sampler;
struct Patch { tint: vec4f, normal: vec3f, height: f32, pit: f32 }

fn rockPatch(side: u32, address: vec4f, n: vec3f, pixel: vec2f, footprint: vec2f) -> Patch {
  let a = side >> 1u;
  let b = (a + 1u) % 3u;
  let c = (a + 2u) % 3u;
  let s = address.z;
  let cell = address.xy + vec2f(f32(a),f32(side & 1u))*s + 1.;
  let size = vec2f(textureDimensions(rock_tone));
  let texels = length(footprint);
  let taps = select(1,4,texels > 1.4);
  var tint = vec4f(0.);
  var form = vec4f(0.);
  var g = vec2f(0.);
  for (var i = 0; i < taps; i++) {
    let p = pixel + footprint*((f32(i) + .5)/f32(taps) - .5);
    let uv = (cell + clamp(p,vec2f(0.),vec2f(s - 2.)))/size;
    let q = textureSampleLevel(rock_form,rock_formSampler,uv,0.);
    let slope = q.xy*2. - 1.;
    tint += textureSampleLevel(rock_tone,rock_toneSampler,uv,0.);
    form += q;
    g += 2.*slope*abs(slope);
  }
  form /= f32(taps);
  g *= min(1.,5./max(texels,1e-3))/f32(taps);
  var d = vec3f(0.);
  d[b] = g.x;
  d[c] = g.y;
  d -= n*dot(n,d);
  return Patch(tint/f32(taps),normalize(n - d),(form.b - .5)*.064,form.a);
}
`

const glacial = /* wgsl */ `
// The height and inward slope of a field of melt hollows.
fn cups(p: vec2f) -> vec3f {
  let i = floor(p);
  let f = fract(p);
  var way = vec2f(0.);
  var a = 9.f;
  var b = 9.f;
  for (var k = 0; k < 9; k++) {
    let o = vec2f(vec2i(k%3 - 1,k/3 - 1));
    let c = i + o;
    let r = fract(sin(vec2f(dot(c,vec2f(127.1,311.7)),dot(c,vec2f(269.5,183.3))))*43758.5453);
    let d = o + .15 + .7*r - f;
    let l = dot(d,d);
    if (l < a) { b = a; a = l; way = d; } else { b = min(b,l); }
  }
  return vec3f(way*smoothstep(0.,.25,sqrt(b) - sqrt(a) + .1)*1.6,sqrt(a));
}
`

const fragmentSource = surface + retain + natural + leafSurface + mineral + patches + glacial + /* wgsl */ `
uniform world: mat4x4f;
uniform climateAir: vec3f;
uniform extent: vec3f;
var grit: texture_2d<f32>;
var gritSampler: sampler;
var cover: texture_2d<f32>;
var coverSampler: sampler;
#ifdef WOODLAND
uniform crownFrame: vec4f;
var crownLight: texture_2d<f32>;
var crownLightSampler: sampler;
#endif

fn treesAt(p: vec2f, uv: vec2f, distance: f32) -> vec2f {
  let broad = textureSampleLevel(cover,coverSampler,uv,log2(1. + distance*.0011)).rg;
#ifdef WOODLAND
  let frame = uniforms.crownFrame;
  let strength = length(frame.zw);
  let axis = frame.zw / max(.0001,strength);
  let q = (vec2f(dot(p,vec2f(axis.y,-axis.x)),dot(p,axis)) - frame.xy)/${crownSpan}.;
  let blend = (1. - smoothstep(.318,.491,max(abs(q.x),abs(q.y))))*strength;
  let closeup = textureSampleLevel(crownLight,crownLightSampler,q + .5,0.).rg;
  return mix(broad,max(closeup,broad*vec2f(.31,.39)),blend);
#else
  return broad;
#endif
}

fn grain(p: vec2f, slope: mat2x2f) -> vec4f {
  return textureSampleGrad(grit,gritSampler,p,slope[0],slope[1]);
}
fn coarse(p: vec2f, slope: mat2x2f) -> f32 {
  return .6*grain(p*.047 + .2,slope*.047).b + .4*grain(p*.17 + .6,slope*.17).b;
}

@fragment fn main(input: FragmentInputs) -> FragmentOutputs {
  let side = fragmentInputs.sideAt;
  let local = fragmentInputs.local;
  let along = fragmentInputs.along;
  let across = fragmentInputs.across;
  let sheet = fragmentInputs.sheet;
  let own = fragmentInputs.own;
  let rest = fragmentInputs.rest;
  let paint = fragmentInputs.paintAt;
  let turn = fragmentInputs.turnOf;
  let kind = fragmentInputs.kind;
  let face = u32(kind.x);
  let frozen = step(3.5,kind.y);
  let lava = step(2.5,kind.y) - frozen;
  let d = length(fragmentInputs.seenFrom);
  let raw = normalize(rotate(turn,own));
  let grad = mat2x2f(dpdx(side),dpdy(side));
  let flip = mat2x2f(grad[0].yx,grad[1].yx);
  let plane = mat2x2f(dpdx(local.xz),dpdy(local.xz));
  let floorGrad = mat2x2f(plane[0].yx,plane[1].yx);
  let a = face >> 1u;
  let pos = fragmentInputs.inBox;
  let pixel = (vec2f(pos[(a + 1u)%3u],pos[(a + 2u)%3u])*.5 + .5)*(sheet.z - 2.);
  let dx = dpdx(pixel);
  let dy = dpdy(pixel);
  var annual = 0.f;
  if (frozen > .5) {
    let wave = grain(local.xz*.0021,plane*.0021).b + .25*grain(local.zx*.011,floorGrad*.011).b;
    annual = (rest.x*rest.z + 4.*wave)/1.9;
  }
  let slope = vec2f(dpdx(annual),dpdy(annual));
  retainStone();

  var n = raw;
  var tone: vec3f;
  var rough: f32;
  var relief: f32;
  var hollow = 0.f;
  if (face > 127u) {
    relief = grain(side*.21 + .37,grad*.21).b;
    tone = paint.rgb*(.68 + .64*relief);
    rough = paint.a;
  } else if (sheet.z > 0. && ((u32(sheet.w) >> face) & 1u) != 0u) {
    let footprint = select(dy,dx,dot(dx,dx) > dot(dy,dy));
    let sampled = rockPatch(face,sheet,normalize(own),pixel,footprint);
    tone = .86*pow(max(sampled.tint.rgb,vec3f(0.)),vec3f(.75));
    rough = sampled.tint.a;
    hollow = sampled.pit;
    relief = saturate(.5 + 12.*sampled.height);
    n = normalize(rotate(turn,sampled.normal));
  } else {
    let fine = grain(side*.83,grad*.83);
    let coarseGrit = grain(side.yx*.21 + .37,flip*.21);
    let lean = (fine.rg - .5)*.9 + (coarseGrit.rg - .5)*1.1;
    n = normalize(n + along*lean.x + across*lean.y);
    relief = .55*fine.b + .45*coarseGrit.b;
    tone = paint.rgb*(.62 + .76*relief);
    rough = paint.a;
  }

  let wide = select(smoothstep(.35,1.6,rest.z),0.,face > 127u);
  if (wide > 0.) {
    let ledge = grain(side.yx*.17 + .6,flip*.17);
    let stain = grain(side*.047 + .2,grad*.047);
    n = normalize(n + wide*(along*((ledge.r - .5)*1.1 + (stain.r - .5)*1.2) + across*((ledge.g - .5)*1.1 + (stain.g - .5)*1.2)));
    tone *= 1. + wide*(.9*(ledge.b - .5) + 1.1*(stain.b - .5));
    tone *= 1. - .42*wide*smoothstep(.54,.66,.6*stain.b + .4*ledge.b);
    let speck = grain(side*1.3,grad*1.3);
    let chip = grain(side.yx*.47 + .13,flip*.47);
    n = normalize(n + wide*(along*((speck.r - .5)*1.1 + (chip.r - .5)*1.3) + across*((speck.g - .5)*1.1 + (chip.g - .5)*1.3)));
    tone *= 1. + wide*(.75*(speck.b - .5) + .8*(chip.b - .5));
    relief = mix(relief,ledge.b,.35*wide);
  }
  let bed = mineral();
  if (frozen > .5) {
    // Summer dust lies on the annual layers of the ice.
    let year = floor(annual);
    let fraction = annual - year;
    let much = fract(sin(year*12.9898)*43758.5453);
    let steep = 1. - smoothstep(.45,.8,n.y);
    let band = .02 + .09*much*much;
    let thin = abs(slope.x) + abs(slope.y);
    let width = max(band,1.2*thin);
    let line = (1. - smoothstep(width*.3,width,fraction))*min(1.,band/width);
    let layer = grain(vec2f(annual*.37,.31 + .01*side.x),
      mat2x2f(vec2f(slope.x*.37,.01*grad[0].x),vec2f(slope.y*.37,.01*grad[1].x))).b;
    let strata = (layer - .5)*(1. - smoothstep(.05,.2,thin));
    let deep = 1. - smoothstep(0.,.5,rest.x + .2*(relief - .5));
    let fresh = smoothstep(.5,.62,coarse(side*.7 + 3.,grad*.7));
    let blue = saturate(.75*deep*(1. - .5*max(n.y,0.)) + steep*(.32*fresh + .8*strata));
    tone = mix(vec3f(.69,.72,.735),mix(vec3f(.56,.65,.69),vec3f(.25,.42,.49),blue),blue);
    tone *= .74 + .4*relief;
    tone = mix(tone,vec3f(.30,.29,.27),steep*line*(.12 + .6*much*much)*(.5 + relief));
    n = normalize(n + vec3f(0.,1.4*steep*strata,0.));
    rough = mix(.75,.35,max(deep,.7*fresh*steep));
    let close = (1. - smoothstep(12.,55.,d))*smoothstep(.48,.6,coarse(side.yx*.6 + .4,flip*.6));
    if (close > 0.) {
      let cup = cups(side/.17 + 1.3*vec2f(relief,-relief));
      n = normalize(n + close*.45*(along*cup.x + across*cup.y));
      tone *= 1. + close*.16*(cup.z - .5);
    }
  } else {
    tone = select(belong(tone,bed),tone*.8,lava > .5);
  }
  // Bleaching and moss, then dust and banked snow at the foot.
  let damp = smoothstep(.45,.85,rest.w)*(1. - frozen);
  tone = mix(tone,dot(tone,vec3f(.3,.59,.11))*vec3f(.98,1.,.86),.7*damp);
  tone = mix(tone,vec3f(.13,.17,.07)*(.6 + .7*relief),.75*damp*smoothstep(.35,.9,n.y + .5*(relief - .5)));
  let dry = saturate(1.3 - 1.6*rest.w)*(1. - .8*lava);
  var earth = mix(mix(bed.earth,bed.soil,saturate(.8 - .6*rest.w)),vec3f(.22,.21,.2),lava)*(.68 + .24*relief);
  let snow = vec3f(.86,.89,.92);
  let drift = max(frozen,smoothstep(.15,.5,rest.y));
  earth = mix(earth,snow,drift);
  let high = (1. - frozen)*min(.16 + .3*drift,.02 + (.2 + .14*drift)*rest.z)*(.35 + 1.1*relief);
  let dust = (1. - drift)*(.5*dry*smoothstep(.25,.95,n.y)*(1.3 - relief) + .2*dry);
  tone = mix(tone,earth,saturate(max(dust,(1. - frozen)*(1. - smoothstep(0.,high + .001,rest.x*rest.z)))));
  let open = smoothstep(-.02,mix(.5,.75,frozen),rest.x);
  var hold = smoothstep(.55,.85,n.y + .5*(relief - .5))*drift*smoothstep(.02,.2,rest.x);
  tone = mix(tone*(1. - .22*uniforms.climateAir.y),snow,hold);
  if (frozen > .5) {
    let fill = (1. - smoothstep(.2,1.5,rest.x*rest.z + 1.2*(coarse(local.xz*.6,plane*.6) - .5)))
      * smoothstep(-.35,-.05,rest.x*rest.z)*smoothstep(.955,.99,rest.w);
    let lies = max(smoothstep(.52,.74,raw.y + .22*(relief - .5)),fill);
    tone = mix(tone,snow,lies);
    n = normalize(mix(n,raw,.75*lies));
    rough = mix(rough,.8,lies);
    hold = 1.;
  }

  let uv = (local.xz - uniforms.extent.xy)/uniforms.extent.z + .5;
  let trees = treesAt(local.xz,uv,d);
  let shade = step(max(abs(uv.x - .5),abs(uv.y - .5)),.5)*saturate(trees.g*.72 + trees.r)*(1. - smoothstep(2370.,5390.,d));
  let beam = fragmentInputs.lightAt.x*(1. - .91*shade);
  let sky = fragmentInputs.lightAt.y*(1. - .5*shade)*mix(.4,1.,open)*(.7 + .6*relief)*(1. - .6*hollow);
  let base = natural(tone);
  let g = max(dot(base,vec3f(.25,.6,.15)),1e-3);
  let weathered = base*max(1.,(2.*g + .025)/((1. + 1.6*g)*g));
  let bounce = 1. + .2*(1. - max(n.y,0.))*(1. - .6*beam*step(0.,dot(n,uniforms.sun)));
  let pigment = mix(mix(base,weathered,.45),base,hold)*bounce;
  leafSurface(n,pigment,clamp(rough,.35,.97),vec2f(beam,sky),false,0.);
}
`

// Project the same footprint along the sun. Only the direct component
// darkens, fading with optical thickness through the valley.
const shadow = stone + /* wgsl */ `
uniform prevailing: vec4f;
uniform viewDistance: f32;
varying depth: f32;

fn transmission(p: vec3f) -> f32 {
  let sight = (uniforms.world*vec4f(p,1.)).xyz - uniforms.cameraPosition;
  let d = max(.01,length(sight));
  let km = d*.001;
  let h = sight.y*.00074;
  let hi = exp(-max(0.,(p.y - sight.y)*.00074));
  let lo = exp(-max(0.,p.y*.00074));
  var thickness = .5*(hi + lo);
  if (abs(h) >= .01) { thickness = (hi - lo)/h; }
  let wet = uniforms.climateAir.y;
  var fog = km*(.039 + .077*thickness + 2.03/max(.35,uniforms.climateAir.z) + .076*wet);
  let pool = smoothstep(.03,.47,km)*exp(-max(0.,p.y - 260.)*.0025);
  let drift = (p.x + .69*p.z - uniforms.prevailing.x)*.0027;
  fog += pool*(.032 + .112*wet + .018*sin(drift))*(1. + .29*sin(p.z*.008 + 1.34*sin(drift)));
  fog *= .67 + .41*smoothstep(.6,7.85,km);
  return exp(-fog)*(1. - smoothstep(.55,1.,d/uniforms.viewDistance));
}

@vertex fn main(input: VertexInputs) -> FragmentInputs {
  let s = readStone();
  let sun = uniforms.sun;
  let low = dot(sun,s.up);
  let h = dot(s.p - s.foot,s.up);
  let p = s.p + (s.up*(.012 + .02*s.name.w) - sun*(max(h,0.)/max(low,.08)));
  let d = length(uniforms.cameraPosition - (uniforms.world*vec4f(p - s.sunk,1.)).xyz);
  let width = uniforms.smallest;
  let depth = skylight(s.air.zw).x*smoothstep(.05,.2,low)*transmission(p)*smoothstep(1.6*width,2.6*width,s.name.w/max(d,.01));
  vertexOutputs.depth = depth;
  vertexOutputs.position = select(vec4f(2.,2.,2.,1.),uniforms.worldViewProjection*vec4f(p - s.sunk,1.),s.growth > 0. && depth > .01);
}
`

export const rubbleShader = { vertexSource, fragmentSource }
export const shadeShader = {
  vertexSource: shadow,
  fragmentSource: retain + /* wgsl */ `
varying depth: f32;
@fragment fn main(input: FragmentInputs) -> FragmentOutputs {
  retainStone();
  let beam = 1.36*max(uniforms.sun.y,0.);
  let alpha = 1. - pow(1. - .92*beam/(beam + .25)*fragmentInputs.depth,1./2.2);
  fragmentOutputs.color = vec4f(0.,0.,0.,alpha);
}
`,
}
