import { bedSize, bedSpan } from './duff.ts'
import { bedMetres, bedTexels } from './gravel.ts'
import { crownSpan } from './crownLight.ts'

// Near fields use the same measured beds as the rocks, trees and ground
// cover. The lens controls where their relief is useful. Texture filtering
// follows the actual shading footprint, including very oblique views.
export const relief = /* wgsl */ `
uniform pebbledFrame: vec4f;
uniform strewnFrame: vec4f;
uniform focus: vec4f;
uniform smallest: f32;
uniform mantle: vec4f;
var gravel: texture_2d<f32>;
var gravelSampler: sampler;
var pebbled: texture_2d<f32>;
var pebbledSampler: sampler;
var strewn: texture_2d<f32>;
var strewnSampler: sampler;
var shadows: texture_2d<f32>;
var shadowsSampler: sampler;
var crags: texture_2d_array<f32>;
var cragsSampler: sampler;
#ifdef FOREST_FLOOR
var litter: texture_2d<f32>;
var litterSampler: sampler;
var loam: texture_2d<f32>;
var loamSampler: sampler;
#endif
#ifdef WOODLAND
uniform crownFrame: vec4f;
var crownLight: texture_2d<f32>;
var crownLightSampler: sampler;
#endif
#ifdef GRADED_SITE
uniform apronBounds: vec4f;
uniform apronCorner: f32;
#endif

fn edge(q: vec2f) -> f32 {
  return 1. - smoothstep(.394,.495,max(abs(q.x),abs(q.y)));
}

fn receiver(p: vec2f, broad: vec2f) -> vec2f {
#ifdef WOODLAND
  let frame = uniforms.crownFrame;
  let weight = length(frame.zw);
  if (weight > .001) {
    let axis = frame.zw / weight;
    let q = (vec2f(dot(p,vec2f(axis.y,-axis.x)),dot(p,axis)) - frame.xy) / ${crownSpan}.;
    let blend = weight * edge(q);
    if (blend > 0.) {
      let close = textureSampleLevel(crownLight,crownLightSampler,q + .5,0.).rg;
      return mix(broad,max(close,broad * vec2f(.31,.39)),blend);
    }
  }
#endif
  return broad;
}

// Snow settles from this normal, so copying one face every 23 metres
// repeats the same bright ledges across a mountainside. Each grid corner
// picks a shift and a turn. Rotate the slope back into the face's axes.
fn slab(uv: vec2f, at: vec2f, lod: f32) -> vec4f {
  let cell = vec2u(vec2i(at));
  var h = (cell.x * 0x9E3779B1u) ^ ((cell.y + 0x7F4A7C15u) * 0x85EBCA77u);
  h = (h ^ (h >> 16u)) * 0x85EBCA6Bu;
  h = (h ^ (h >> 13u)) * 0xC2B2AE35u;
  h ^= h >> 16u;
  let offset = vec3f(vec3u(h & 1023u,(h >> 10u) & 1023u,h >> 20u)) / vec3f(1024.,1024.,4096.);
  let axis = normalize(vec2f(1.,(offset.z - .5) * 2.5));
  let axes = mat2x2f(axis,vec2f(-axis.y,axis.x));
  let block = textureSampleLevel(crags,cragsSampler,axes * uv + offset.xy,0,lod);
  return vec4f((block.rg - .5) * axes + .5,block.ba);
}

fn brokenStone(q: vec2f, lod: f32) -> vec4f {
  let uv = q / 23.;
  // The two sides of each triangle edge share both surviving samples.
  // Skew the coordinates to make the triangles equilateral.
  let tile = vec2f(q.x - .57735027 * q.y,1.15470054 * q.y) / 15.;
  let f = fract(tile);
  let upper = f.x + f.y > 1.;
  let origin = floor(tile) + select(0.,1.,upper);
  let stepCell = select(1.,-1.,upper);
  let t = select(f,1. - f,upper);
  let a = slab(uv,origin,lod);
  let b = slab(uv,origin + vec2f(stepCell,0.),lod);
  let c = slab(uv,origin + vec2f(0.,stepCell),lod);
  // Let high facets meet first and keep the joints sharp at the seams.
  let weight = vec3f(1. - t.x - t.y,t) * (.6 + vec3f(a.b,b.b,c.b));
  let pair = weight * weight;
  let w = pair * pair;
  return (a * w.x + b * w.y + c * w.z) / (w.x + w.y + w.z);
}

// The rock field stores the normal, height and cavity tone of fractured
// slabs. Sample a fixed set of octaves so zooming never slides the joints.
fn cliff(p: vec3f, n: vec3f, span: f32, strength: f32, surface: ptr<function, Surface>) {
  let tangent = select(vec3f(0.,0.,1.),vec3f(1.,0.,0.),abs(n.x) < abs(n.z));
  let rise = cross(n,tangent);
  let q = vec2f(dot(p,tangent),p.y);
  let lod = log2(max(.0001,span) * f32(textureDimensions(crags).x) / 23.);
  let coarse = brokenStone(q,lod);
  let layer = textureSampleLevel(crags,cragsSampler,vec2f(p.y / 11. + .052 * coarse.b,.5),1,lod + 1.);
  var slope = coarse.xy - .5;
  var tint = .47 * (coarse.a - .5) + .35 * (layer.a - .5) + .28 * (coarse.b - .5);
  if (lod < 4.8) {
    let fine = textureSampleLevel(crags,cragsSampler,q / 3.8,0,lod + 2.6);
    let blend = 1. - smoothstep(3.,4.8,lod);
    slope += (fine.xy - .5) * (.67 * blend);
    tint += (fine.a - .5) * (.28 * blend);
  }
  (*surface).slope += (slope.x * tangent + (slope.y + .22 * (layer.r - .5)) * rise) * strength;
  (*surface).tone *= 1. + tint * strength;
  (*surface).sky *= 1. - .28 * strength * saturate(.93 - coarse.a);
}

fn floorDetail(p: vec3f, n: vec3f, range: f32, pixel: f32, span: f32, grain: vec4f, surface: ptr<function, Surface>) {
  let pack = uniforms.mantle;
  let snow = max(pack.x,pack.y * smoothstep(0.,1.,p.y - pack.z - pack.w * range * range));
  if (snow > .998 && n.y > .92) { return; }
  let rock = smoothstep(.13,.32,1. - n.y);
  if (rock > 0.) { cliff(p,n,span,rock,surface); }
#ifdef GRADED_SITE
#ifndef YARD_EDGE
  let apron = abs(p.xz - uniforms.apronBounds.xy) - uniforms.apronBounds.zw;
  let corner = uniforms.apronCorner;
#ifdef ROUNDED_APRON
  let arc = apron + corner;
  let rim = length(max(arc,vec2f(0.))) + min(max(arc.x,arc.y),0.) - corner;
#else
  let rim = max(max(apron.x,apron.y),.7071 * (apron.x + apron.y + corner));
#endif
  let grit = (1. - smoothstep(-18.,52.,rim + (grain.z - .5) * 43.)) * (.38 + .48 * grain.w);
  (*surface).tone = mix((*surface).tone,vec3f(.22,.176,.132) * (.61 + .81 * grain.z),grit);
#endif
#endif
  if (pixel > 1. || rock > .985) { return; }
  let frame = uniforms.focus;
  let local = (p.xz - frame.xy) / max(1.,frame.z);
  let contact = frame.w * edge(local) * (1. - smoothstep(.08,.32,pixel));
  if (contact > 0.) {
    let level = log2(max(1.,span * f32(textureDimensions(shadows).x) / frame.z));
    let roots = textureSampleLevel(shadows,shadowsSampler,local + .5,level).rg;
    (*surface).sun *= 1. - .91 * roots.r * contact;
    (*surface).sky *= 1. - .86 * roots.g * contact;
  }
#ifdef FOREST_FLOOR
  let floor = fragmentInputs.biome.w * (1. - rock) * (1. - smoothstep(.08,.39,pixel));
  if (floor > .015) {
    let bed = p.xz / ${bedSpan} + .08 * (grain.zw - .5);
    let lod = log2(max(.001,span) * ${(bedSize / bedSpan).toFixed(3)});
    let leaves = textureSampleLevel(litter,litterSampler,bed,lod);
    let soil = textureSampleLevel(loam,loamSampler,bed,lod);
    (*surface).tone = mix((*surface).tone,leaves.rgb * leaves.rgb * 1.3,floor * .64);
    (*surface).slope += vec3f(soil.x - .5,0.,soil.y - .5) * floor;
    (*surface).sky *= 1. - floor * (1. - soil.z);
  }
#endif
  let map = uniforms.pebbledFrame;
  let q = (p.xz - map.xy) / max(1.,map.z);
  let nearby = map.w * edge(q) * (1. - rock) * (1. - smoothstep(.32,.96,pixel));
  if (nearby <= .005) { return; }
  let pebbles = textureSampleLevel(pebbled,pebbledSampler,q + .5,0.);
  let bed = uniforms.strewnFrame;
  let pos = (p.xz - bed.xy) / max(1.,bed.z);
  let chips = textureSampleLevel(strewn,strewnSampler,pos + .5,0.).rg * edge(pos) * bed.w;
  let stone = nearby * saturate(pebbles.a + .7 * chips.r);
  (*surface).sky *= 1. - .54 * nearby * chips.g;
  if (stone <= .004) { return; }
  let tint = pebbles.rgb * pebbles.rgb;
  (*surface).tone = mix((*surface).tone,tint,stone * .45);
  let fine = 1. - smoothstep(.022,.108,pixel);
  if (fine > 0.) {
    let field = textureSampleLevel(gravel,gravelSampler,p.xz / ${bedMetres},log2(span * ${(bedTexels / bedMetres).toFixed(3)}));
    let share = fine * smoothstep(.91 - stone,1.08 - stone,field.b);
    let relief = smoothstep(.04,.33,uniforms.smallest * range);
    (*surface).slope += vec3f(field.x - .5,0.,field.y - .5) * (1.2 * share);
    (*surface).tone *= 1. + (.46 + .35 * relief) * share * (field.a - .5);
  }
}
`
