import { curveWGSL } from './curve.ts'
import { header } from '../renderer/contactWater.ts'
import { across, axisColumn, axisWidth, below, insetColumn, insetStride } from './footing.ts'
import { cell, finest, quads, spacing } from './tile.ts'
import { rimWidth } from './morph.ts'

// One triangle rule for the shared height atlas, sub-tile insets and
// wet footprints. The diagonal runs between east and south on every grid.
const side = quads + 1
const localSize = spacing(finest) * quads
const atlas = /* wgsl */ `
var terrain: texture_2d<f32>;

fn sampleTriangle(map: texture_2d<f32>, at: vec2i, uv: vec2f) -> f32 {
  let east = textureLoad(map, at + vec2i(1, 0), 0).r;
  let south = textureLoad(map, at + vec2i(0, 1), 0).r;
  let t = 1. - uv.x - uv.y;
  if (t >= 0.) { return dot(vec3f(textureLoad(map, at, 0).r, east, south), vec3f(t, uv)); }
  return dot(vec3f(textureLoad(map, at + vec2i(1), 0).r, east, south), vec3f(-t, 1. - uv.yx));
}
`

const heights = /* wgsl */ `
fn drawnHeight(p: vec2f, fallback: f32) -> f32 {
  let span = i32(textureDimensions(terrain).y) - ${below};
  var place = vec2i(floor(p / ${cell * quads}.));
  let spot = place + span / 2;
  if (any(spot < vec2i(0)) || any(spot >= vec2i(span))) { return fallback; }
  var entry = i32(textureLoad(terrain, spot + vec2i(0, ${below}), 0).r);
  var step = ${cell}.0f;
  if (entry < 0) {
    let page = -1 - entry;
    place = vec2i(floor(p / ${localSize}.));
    let i = 16 * (page % ${insetStride}) + (place.x & 3) + 4 * (place.y & 3);
    entry = i32(textureLoad(terrain, vec2i(${insetColumn} + i, ${below} + page / ${insetStride}), 0).r);
    step = ${spacing(finest)}.;
  }
  if (entry == 0) { return fallback; }
  let level = u32(entry - 1) >> 10u;
  let slot = (entry - 1) & 1023;
  let grid = p / (step * f32(1u << level)) - vec2f((place >> vec2u(level)) * ${quads});
  let a = clamp(vec2i(floor(grid)), vec2i(0), vec2i(${quads - 1}));
  return sampleTriangle(terrain, vec2i(slot % ${across}, slot / ${across}) * ${side} + a, grid - vec2f(a));
}
`

export const terrainHeight = atlas + heights

export const surveyCoordinates = /* wgsl */ `
uniform surveyGrid: vec3f;
fn knot(i: i32) -> f32 {
  let x = ${axisColumn} + (i & ${axisWidth - 1});
  return textureLoad(terrain, vec2i(x, ${below} + i / ${axisWidth}), 0).r;
}
fn coordinate(d: f32) -> f32 {
  let u = clamp(d / ${cell}., 0., uniforms.surveyGrid.z);
  let i = i32(u);
  if (u == f32(i)) { return knot(i); }
  return mix(knot(i), knot(i + 1), fract(u));
}
`

export const pool = /* wgsl */ `
#ifdef CONTACT_GROUND
${atlas}
uniform contactBounds: vec4f;

fn waterDepth(p: vec2f) -> f32 {
  let bounds = uniforms.contactBounds;
  let at = clamp(p, bounds.xy, bounds.zw - .03125);
  let tile = vec2i(floor(at / ${localSize}.) - floor(bounds.xy / ${localSize}.));
  let slot = clamp(tile.x + 3 * tile.y, 0, 8);
  let step = textureLoad(terrain, vec2i(${insetColumn} + slot, ${header}), 0).r;
  if (step <= 0.) { return -.5; }
  let grid = p / step - floor(at / (step * ${quads}.)) * ${quads}.;
  let a = clamp(vec2i(floor(grid)), vec2i(0), vec2i(${quads - 1}));
  let base = vec2i(${insetColumn} + slot * ${side}, ${header + 1});
  return sampleTriangle(terrain, base + a, saturate(grid - vec2f(a)));
}
#endif
`

export const terrainInputs = /* wgsl */ `
uniform world: mat4x4f;
uniform cameraPosition: vec3f;
uniform climateAir: vec3f;
uniform glimpse: vec4f;
uniform shoreLevel: f32;
uniform aperture: vec4f;

varying site: vec4f;
varying sight: vec3f;
varying side: vec4f;
varying biome: vec4f;
varying green: vec4f;
varying dry: vec4f;
varying soil: vec4f;
// Only state.yw and burnt.xw reach a surface calculation. Carry these
// four values together at their original precision, including the
// fractional thresholds used for snow, burnt ground and visibility.
varying history: vec4f;
varying illumination: vec2f;
`

export const vertexSource = /* wgsl */ `
${terrainInputs}
${curveWGSL}
uniform worldViewProjection: mat4x4f;
attribute position: vec3f;
attribute climate: vec4f;
attribute pasture: vec4f;
attribute arid: vec4f;
attribute earth: vec4f;
attribute state: vec4f;
attribute burnt: vec4f;
var exposure: texture_2d<f32>;
var exposureSampler: sampler;
#ifndef SURVEY_AXIS
attribute uv: vec2f;
#endif

#ifdef TILED
${atlas}
attribute normal: vec4f;
attribute shape: vec4f;
attribute farNormal: vec4f;
attribute farPasture: vec4f;
attribute farArid: vec4f;
attribute farState: vec4f;
uniform tileAt: vec3f;
uniform surfaceAt: vec2f;
uniform eased: vec4f;
#ifdef TILE_STREAM
var<storage, read> visibleGrids: array<vec4f>;
#endif
#ifdef SURVEY_AXIS
${surveyCoordinates}
#endif
#else
attribute normal: vec3f;
#ifdef CONTACT_GROUND
uniform contactBounds: vec4f;
uniform contactShare: f32;
${terrainHeight}
#endif
#endif

@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  var vertex = vertexInputs.position;
  var normal = vec4f(vertexInputs.normal.xyz, 0.);
  var biome = vertexInputs.climate;
  var grass = vertexInputs.pasture;
  var dry = vertexInputs.arid;
  var state = vertexInputs.state;
  var pool = -.5f;
  var inset = 0.f;
#ifdef TILED
  var tile = uniforms.tileAt;
  var address = uniforms.surfaceAt;
  var eased = uniforms.eased;
#ifdef TILE_STREAM
  if (input.instanceIndex != 0u) {
    let record = input.instanceIndex * 3u;
    tile = visibleGrids[record].xyz;
    address = visibleGrids[record + 1u].xy;
    eased = visibleGrids[record + 2u];
  }
#endif
  let step = tile.z / ${quads}.;
  if (address.x >= 0.) {
    let xz = tile.xy + vertex.xz * step;
    let y = textureLoad(terrain, vec2i(address + vertex.xz), 0).r;
    vertex = vec3f(xz.x, y + vertex.y * step, xz.y);
  }
  // Parent weights are synchronized on tile corners. Never fade a
  // retreating tile by camera range independently of its neighbours.
  let uv = saturate((vertex.xz - tile.xy) / tile.z);
  let edge = mix(eased.xy, eased.zw, uv.y);
  let parent = mix(edge.x, edge.y, uv.x);
  normal = mix(vertexInputs.normal, vertexInputs.farNormal, parent);
  grass = mix(grass, vertexInputs.farPasture, parent);
  dry = mix(dry, vertexInputs.farArid, parent);
  biome.x = mix(biome.x, vertexInputs.farState.x, parent);
  biome.z = 200. + 127.5 * biome.z;
  state.y = mix(state.y, vertexInputs.farState.y, parent);
  pool = 2. * vertexInputs.shape.w - .5;
  let interior = min(vertex.xz - uniforms.aperture.xy, uniforms.aperture.zw - vertex.xz);
  inset = clamp(2. * (min(interior.x, interior.y) - step), 0., 40.);
#else
#ifdef CONTACT_GROUND
  let bounds = uniforms.contactBounds;
  let xz = clamp(vertex.xz, bounds.xy, bounds.zw);
  let rim = min(xz - bounds.xy, bounds.zw - xz) / max(vec2f(.01), bounds.zw - bounds.xy);
  let fraction = uniforms.contactShare * smoothstep(0., ${rimWidth}, min(rim.x, rim.y));
  vertex = vec3f(xz.x, vertex.y, xz.y);
  if (fraction < 1.) { vertex.y = mix(drawnHeight(xz, vertex.y), vertex.y, fraction); }
#endif
#endif
#ifdef SURVEY_AXIS
  let local = vertex.xz - uniforms.surveyGrid.xy;
  let grid = vec2f(coordinate(local.x), coordinate(local.y));
#else
  let grid = vertexInputs.uv;
#endif
  let light = textureSampleLevel(exposure, exposureSampler, grid, 0.).rg;
  let weather = uniforms.climateAir;
  vertexOutputs.illumination = vec2f(light.r * (1. - .55 * weather.x * weather.x - .42 * weather.y), light.g);

  var sunk = vertex;
  let world = (uniforms.world * vec4f(vertex, 1.)).xz;
  sunk.y -= fall(world) + inset;
  let sight = (uniforms.world * vec4f(sunk, 1.)).xyz - uniforms.cameraPosition;
  // Push submerged ground away along the same ray to preserve the
  // distant ocean where the depth buffer cannot separate the surfaces.
#ifdef SHORE
  sunk += sight * smoothstep(0., 1.5, uniforms.shoreLevel - vertex.y) * max(0., length(sight) - 1500.) * .000006;
#endif
  vertexOutputs.position = uniforms.worldViewProjection * vec4f(sunk, 1.);
  vertexOutputs.site = vec4f(vertex, pool);
  vertexOutputs.sight = sight;
  vertexOutputs.side = normal;
  vertexOutputs.biome = biome;
  vertexOutputs.green = grass;
  vertexOutputs.dry = dry;
  vertexOutputs.soil = vertexInputs.earth;
  vertexOutputs.history = vec4f(state.yw, vertexInputs.burnt.xw);
}
`
