import { encodeNormal } from '../light/normal.wgsl.ts'
import { planting } from '../land/planting.wgsl.ts'
import { airflow } from '../particles/airflow.wgsl.ts'
import { fading } from '../view/detail.ts'
import { forms } from '../view/forms.ts'
import { species } from './kinds.ts'
import { full, litterReach, longest, ranges, span, steps, tallestTuft, thinning, widest } from './pasture.ts'

/** The plot table wraps in both directions. No two resident plots alias. */
export const wrap = 32
const last = forms.grass.forms[1].until
const real = (v: number) => v.toFixed(6)
const spread = ([lo, hi]: readonly [number, number]) => `${real(lo)} + ${real(hi-lo)} *`

const shared = /* wgsl */ `
uniform world: mat4x4f;
uniform climateAir: vec3f;
varying tint: vec3f;
varying normalAt: vec3f;
`

const ground = /* wgsl */ `
${shared}
${planting}
uniform worldViewProjection: mat4x4f;
uniform cameraPosition: vec3f;
uniform site: vec3f;
var table: texture_2d<f32>;

#ifdef AFAR
uniform ring: vec4f;
uniform ringNext: vec2f;
uniform detailGrain: f32;
uniform grid: vec4f;

// The two axes of the exposure map are sampled independently.
fn groundAt(p: vec2f, tile: vec2f) -> vec3f {
  let grid = uniforms.grid;
  let q = clamp((p - grid.xy)*grid.zw,vec2f(0.),vec2f(f32(textureDimensions(table).x) - 1.001));
  let i = vec2i(q);
  let east = mix(textureLoad(table,vec2i(i.x,0),0).x,textureLoad(table,vec2i(i.x+1,0),0).x,fract(q.x));
  let south = mix(textureLoad(table,vec2i(i.y,0),0).y,textureLoad(table,vec2i(i.y+1,0),0).y,fract(q.y));
  return vec3f(rooted(p,p + uniforms.site.xz,-2e4),east,south);
}
#else
uniform plotScale: f32;

// Near plots store a small grid of heights and exposure coordinates.
fn groundAt(p: vec2f, tile: vec2f) -> vec3f {
  let first = (vec2i(floor(tile / ${span}. + .5)) & vec2i(${wrap-1})) * ${steps+1};
  let q = clamp((p - tile) * ${steps}. / ${span}.,vec2f(0.),vec2f(${steps-.001}));
  let c = first + vec2i(q);
  let u = mix(textureLoad(table,c,0).xyz,textureLoad(table,c + vec2i(1,0),0).xyz,fract(q.x));
  let v = mix(textureLoad(table,c + vec2i(0,1),0).xyz,textureLoad(table,c + 1,0).xyz,fract(q.x));
  let g = mix(u,v,fract(q.y));
  return vec3f(rooted(p,p + uniforms.site.xz,g.x),g.yz);
}
#endif
`

const surface = /* wgsl */ `
${shared}
${encodeNormal}
uniform moisture: vec4f;

// The red byte of thin foliage carries its receiver until the weather pass.
fn leafSurface(n: vec3f, tone: vec3f, rough: f32, light: vec2f, thin: bool, exposed: f32) {
  let leaf = select(0.,uniforms.moisture.x * exposed,thin);
  let wet = uniforms.climateAir.y * (1. - leaf);
  let tag = floor(127. * leaf * uniforms.moisture.y + .5) / 255.;
  fragmentOutputs.fragData0 = vec4f(0.);
  fragmentOutputs.fragData1 = encodeNormal(normalize((uniforms.world * vec4f(n,0.)).xyz));
  fragmentOutputs.fragData2 = vec4f(sqrt(saturate(tone * (1. - .3*wet))),mix(rough,.62*rough,wet));
  fragmentOutputs.fragData3 = vec4f(tag,saturate(light.x),.25 + .75*saturate(light.y),select(1.,3.,thin)/255.);
}
`

const bladeInputs = /* wgsl */ `
varying foldAt: vec3f;
varying lightAt: vec3f;
`

const bladeVertex = /* wgsl */ `
${ground}
${bladeInputs}
${airflow}
attribute position: vec3f;
attribute place: vec2f;
attribute turn: vec4f;
attribute form: vec4f;
attribute rest: vec4f;
uniform sown: f32;

fn profile(stalk: bool, t: f32) -> f32 {
  if (stalk) { return .5 + 1.9 * sin(saturate((t - .74)/.26) * 3.1416) * .65; }
  return .5 * (.62 + .38*smoothstep(0.,.3,t)) * sqrt(max(0.,1. - t*t*t)) * (1. - .35*t);
}

// Keep the rank and range predicates ahead of the terrain and wind reads.
fn blade() {
  let v = vertexInputs.position;
  let t = v.y;
  let turn = vertexInputs.turn;
  let form = vertexInputs.form;
  let rest = vertexInputs.rest;
  let rank = rest.x * uniforms.sown;
  let site = uniforms.site;
  let tile = (uniforms.world[3].xyz - site).xz;
#ifdef AFAR
  let ring = uniforms.ring;
  let next = uniforms.ringNext;
  let mate = floor(v.z);
  let need = (v.z - mate) / .9;
  let phase = 6.2831853 * fract(turn.z*37. + .382);
  let radius = mate * (.3 + .2*fract(turn.w*51. + .618)) * ring.x / 64.;
  let foot = vertexInputs.place * (ring.x + 1.) - .5 + radius*vec2f(cos(phase),sin(phase));
  let rows = 1.f;
#else
  let foot = vertexInputs.place * ${span+1}. - .5;
  let rows = v.z;
#endif
  let xz = tile + foot;
  let horizontal = uniforms.cameraPosition.xz - xz - site.xz;
  let d2 = dot(horizontal,horizontal);
#ifdef AFAR
  let grown = turn.x*turn.x * ${real(tallestTuft)};
  let pixel = uniforms.detailGrain;
  if (d2*rank > ring.y*ring.y*1.01 || d2 > next.y*next.y || d2*pixel*pixel*${real(last**2)} > grown*grown) { return; }
#else
  let horizontalSq = d2 * uniforms.plotScale * uniforms.plotScale;
  if (horizontalSq*rank > ${real(thinning.most * thinning.from ** 2 + .001)} || horizontalSq > ${real(thinning.reach ** 2 + 1)}) { return; }
#endif
  let lie = groundAt(xz,tile);
  let base = vec3f(xz.x,lie.x,xz.y);
  let rangeToEye = length(uniforms.cameraPosition - base - site);
#ifdef AFAR
  if (lie.x < -1e4) { return; }
  let ratio = ring.y / max(rangeToEye,.001);
  let share = min(1.,ratio*ratio);
  let keep = share * smoothstep(ring.y,ring.z,rangeToEye) * (1. - smoothstep(next.x,next.y,rangeToEye));
#else
  let range = rangeToEye - max(0.,rangeToEye - ${full}.) * (1. - uniforms.plotScale);
  let ratio = ${thinning.from} / max(range,.001);
  let share = ${thinning.most} * min(1.,ratio*ratio);
  let keep = share * (1. - smoothstep(${thinning.reach * .6},${thinning.reach}.,range));
#endif
  let here = saturate((keep - rank) / (.25*keep + 1e-6));
  if (here <= 0.) { return; }
#ifdef AFAR
  let grain = ring.w * rangeToEye;
  let height = grown * mix(.6,1.,here);
  let opacity = here * smoothstep(${real(last)},${real(fading.from)},height / (rangeToEye*pixel)) * mix(1.,need,mate);
  if (opacity <= 0.) { return; }
  let wide = max(turn.y*turn.y*${widest}*12.,1.6*grain)*opacity;
  let size = height * (1. - .13*mate);
  let way = 6.2831853 * fract(turn.z + mate*.31);
  let faint = clamp(turn.y*turn.y*${widest}*8. / (1.6*grain),.2,1.);
  let rise = 0.f;
#else
  let swell = min(12.,2.24*pow(${thinning.most}/share,.75));
  let size = turn.x*turn.x*${longest} * mix(.6,1.,here) * pow(swell,.16);
  let wide = turn.y*turn.y*${widest}*swell*here;
  let way = 6.2831853*turn.z;
  let faint = 1.f;
  let rise = groundAt(xz + vec2f(cos(way),sin(way))*size,tile).x - base.y;
#endif
  let under = buried(base,size);
  if (under > size) { return; }

  // Bound the entire folded blade under the current, possibly off-axis lens.
  let transform = uniforms.worldViewProjection;
  let origin = vec3f(tile.x,0.,tile.y);
  let clip = transform * vec4f(base - origin,1.);
  let planes = transpose(transform);
  let scale = vec2f(length(planes[0].xyz),length(planes[1].xyz)) + length(planes[3].xyz);
  if (any(abs(clip.xy) > clip.ww + (size + abs(rise) + 2.5*wide + .02)*scale)) { return; }

  // Two nibbles, a flag and RGB565 reflectance live in four bytes.
  let bytes = vec4u(round(vec4f(form.zw,rest.zw)*255.));
  let snap = f32(bytes.x >> 4u)/15.;
  let droop = f32(bytes.x & 15u)/15. * ${ranges.drop[1]};
  let stalk = bytes.y >= 128u;
  let own = f32(bytes.y & 127u) / 127.;
  let paint = bytes.z | (bytes.w << 8u);
  let rgb = vec3f(vec3u(paint >> 11u,(paint >> 5u) & 63u,paint & 31u)) / vec3f(31.,63.,31.);
  let ink = rgb*rgb;
  let lean = ${spread(ranges.lean)} turn.w;
  let bend = ${spread(ranges.bend)} form.x;
  let twist = ${spread(ranges.twist)} form.y;
  let veer = 1.6 * (fract(own*7.31) - .5);
  let fold = .25 + .5*fract(own*3.7);
  let push = airBend(airAt(base + site + vec3f(0.,.6*size,0.)),6. + 10.*saturate(size*2. - .2));
  let wind = vec3f(push.x,(push.y - .5*length(push.xz))*.6,push.z) * (1.5*clamp(size/.12,.12,1.2));
  let ahead = vec2f(cos(way),sin(way)) * size;
  let area = max(1e-6,size*size);

  // Equal-length steps match trail() in sward.ts. The two adjacent
  // directions give one continuous tangent where the strips join.
  var p = vec3f(0.,select(-.002,.005*own,lean > 1.3),0.);
  var d = vec3f(0.,1.,0.);
  var prev = d;
  let last = i32(t * rows + .5);
  for (var i = 0; i < i32(rows); i++) {
    let s = (f32(i) + .5) / rows;
    let down = lean + bend*s*s*(.4 + .75*s) + droop*.6*smoothstep(snap - .2,snap + .2,s);
    let w = way + veer*s;
    let axis = vec3f(cos(w)*sin(down),cos(down),sin(w)*sin(down));
    prev = d;
    d = normalize(axis + wind*(.15 + s));
    if (i == 0) { prev = d; }
    if (i == last) { break; }
    p += d * (size / rows);
    p.y = max(p.y,rise * dot(p.xz,ahead)/area + .0006 + .004*own*s);
  }
  let along = normalize(d + prev);
  let w = way + veer*t;
  let axis = vec3f(-sin(w),0.,cos(w));
  let side = normalize(axis - along*dot(axis,along));
  var n = cross(along,side);
  if (n.y < 0.) { n = -n; }
  let angle = twist * (.25 + t) * select(1.,.35,lean > 1.3);
  let across = side*cos(angle) + n*sin(angle);
  n = n*cos(angle) - side*sin(angle);
  let broad = max(.00004,wide*profile(stalk,t));
  p += across*v.x*broad + n*fold*.55*abs(v.x)*broad;

  let age = rest.y;
  var dead = saturate((t - (1.12 - 1.25*age))*5.)*saturate(age*6.);
  if (stalk) { dead = saturate(.45 + dead)*faint; }
  let straw = vec3f(.56,.44,.26)*(.72 + .5*fract(own*13.1));
  let green = mix(ink*(.82 + .3*t),vec3f(.24,.24,.12),.33*(1. - smoothstep(0.,.22,t)));
  let tint = select(mix(green,straw,dead),ink,age > .998);
  let above = p.y - rise*dot(p.xz,ahead)/area;
  let snowy = caught(base + p,above - under,abs(n.y));
  let local = base + p - vec3f(0.,under,0.);
  let open = smoothstep(-.02,.16,above);
  let light = illumination(local,lie.yz) * mix(vec2f(.5,.45),vec2f(1.),open);
  vertexOutputs.normalAt = n;
  vertexOutputs.foldAt = across * (.25 + .5*fold) * -v.x;
  vertexOutputs.tint = mix(tint,uniforms.ladenTone.rgb,snowy);
  vertexOutputs.lightAt = vec3f(light,snowy);
  vertexOutputs.position = transform * vec4f(local - origin,1.);
}

@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  vertexOutputs.position = vec4f(2.,2.,2.,1.);
  blade();
}
`

const bladeFragment = /* wgsl */ `
${surface}
${bladeInputs}

@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let axis = fragmentInputs.normalAt;
  let fold = fragmentInputs.foldAt;
  let light = fragmentInputs.lightAt;
  var tone = fragmentInputs.tint;
  var n = normalize(normalize(axis) + fold);
  n.y = abs(n.y);
  let exposed = 1. - smoothstep(0.,.12,light.z);
  let moisture = uniforms.moisture;
  if (moisture.x > 0.) {
    // When a wet fold is subpixel its two sides share one highlight.
    let spread = length(fwidth(fold)) + .32*length(fwidth(axis));
    let unresolved = smoothstep(.105,.71,spread)*moisture.x*moisture.y*moisture.z*exposed;
    if (unresolved > 0.) {
      var centre = normalize(axis);
      centre.y = abs(centre.y);
      let tuft = normalize(.46*centre + vec3f(0.,.54,0.));
      n = normalize(mix(n,tuft,.86*unresolved));
      tone *= 1. - .30*unresolved*smoothstep(.14,.55,max(tone.r,tone.g));
    }
  }
  leafSurface(n,tone,mix(.5,.82,light.z),light.xy,light.z <= .6,exposed);
}
`

const litterInputs = /* wgsl */ `
flat varying leafCut: vec4f;
varying leafAt: vec3f;
varying state: vec4f;
`

const litterVertex = /* wgsl */ `
${ground}
${litterInputs}
${species.wgsl}
attribute place: vec3f;
attribute facing: vec4f;
attribute ink: vec4f;
attribute trim: vec2f;

@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  let tile = (uniforms.world[3].xyz - uniforms.site).xz;
  let xz = tile + (vertexInputs.place.xy * ${span+1}. - .5);
  let lie = groundAt(xz,tile);
  var p = vec3f(xz.x,lie.x,xz.y);
  let up = vertexInputs.place.z*.5 - .05;
  let under = buried(p,.2);
  p.y += up - under;
  let facing = vertexInputs.facing;
  let ink = vertexInputs.ink;
  let snow = caught(p,up - under,abs(facing.y));
  let which = i32(facing.w * 127. + .5);
  var cut = vec4f(0.);
  if (which > 0) { cut = PlantKinds.kindBlade[which - 1]; }
  let spot = floor(vertexInputs.trim.x * 255. + .5);
  let row = floor(spot*.25);
  let open = smoothstep(-.02,.1,up);
  let light = illumination(p,lie.yz) * mix(vec2f(.75,.55),vec2f(1.),open);
  vertexOutputs.normalAt = facing.xyz;
  vertexOutputs.tint = mix(ink.rgb * ink.rgb,uniforms.ladenTone.rgb,snow);
  vertexOutputs.leafCut = cut;
  vertexOutputs.leafAt = vec3f(row/60.,(spot - 4.*row - 1.)*1.2*cut.x,vertexInputs.trim.y);
  vertexOutputs.state = vec4f(light,ink.a*(1. - snow),uniforms.plotScale*length(uniforms.cameraPosition - p - uniforms.site));
  vertexOutputs.position = uniforms.worldViewProjection * vec4f(p - vec3f(tile.x,0.,tile.y),1.);
}
`

const litterFragment = /* wgsl */ `
${surface}
${litterInputs}
uniform prevailing: vec4f;

fn bladeHalf(u: f32, side: f32, cut: vec4f, r: vec4f) -> f32 {
  if (u <= 0. || u >= 1.) { return .012; }
  let x = select((1. - u)/(1. - cut.w),u/cut.w,u < cut.w);
  var h = pow(1. - (1. - x)*(1. - x),select(.6 + .35*r.y,.5 + .25*r.x,u < cut.w));
  h *= 1. + .05*sin(u*(34. + 14.*r.z) + 6.*r.w) + .07*sin(u*9. + side*3.14);
  if (cut.y > 1.) {
    let p = u*cut.y + .25*(r.z - .5) + .08*side*(r.w - .5);
    h *= 1. - cut.z*pow(.5 + .5*cos(6.283185*p),1.4)*smoothstep(0.,.12,u)*(1. - smoothstep(.86,1.,u));
  }
  return max(.012,cut.x*(.9 + .2*r.y)*h);
}

@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let state = fragmentInputs.state;
  let cut = fragmentInputs.leafCut;
  let at = fragmentInputs.leafAt;
  let fine = max(fwidth(at.y),1e-4);
  let tick = uniforms.prevailing.z * 61.;
  let sampleAt = fragmentInputs.position.xy + 5.588238*floor(tick - 64.*floor(tick/64.));
  let grain = fract(52.9829189 * fract(dot(sampleAt,vec2f(.06711056,.00583715))));
  if (grain < smoothstep(${litterReach*.75},${litterReach}.,state.w)) { discard; }
  var tint = fragmentInputs.tint;
  if (cut.x > 0.) {
    let r = fract(at.z * vec4f(255.,97.3,43.7,161.9) * .618);
    let w = abs(at.y);
    let u = (at.x - .13) / .87;
    let width = bladeHalf(u,select(-1.,1.,at.y > 0.),cut,r);
    var coverage = saturate(.5 + (width - w)/fine);
    if (r.w > .72) {
      let hole = vec2f(u - .2 - .6*r.y,at.y - cut.x*(r.z - .5));
      coverage = min(coverage,saturate(.5 + (length(hole) - .03 - .07*r.x)/fine));
    }
    if (coverage <= .04 + .92*fract(grain + .37)) { discard; }
    let rib = 1. - smoothstep(.008,.03,w);
    let vein = .5 + .5*cos((u - w*.75)*44.);
    tint *= 1. + (1. - smoothstep(.02,.12,fine))*(.35*rib + .16*(vein - .5) - .3*smoothstep(.55,1.,w/width)*r.x);
  }
  leafSurface(normalize(fragmentInputs.normalAt),tint,mix(.92,.62,state.z),state.xy,state.z > .5,1.);
}
`

export const blades = { vertexSource: bladeVertex, fragmentSource: bladeFragment }
export const tufts = { vertexSource: '#define AFAR\n' + bladeVertex, fragmentSource: bladeFragment }
export const debris = { vertexSource: litterVertex, fragmentSource: litterFragment }
