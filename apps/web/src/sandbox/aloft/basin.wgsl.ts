import { terrainHeight, surveyCoordinates } from '../land/surface.wgsl.ts'
import { cell, quads } from '../land/tile.ts'
import { below } from '../land/footing.ts'
import { layers } from './tiles.ts'

// Only the half-resolution planet pass can borrow the current terrain.
// The depth prepass and distant horizon keep their existing global charts.
export const localSurvey = /* wgsl */ `
${terrainHeight}
${surveyCoordinates}
uniform basinAxes: array<vec3f,3>;
uniform basinLevel: vec2f;
uniform basinTint: vec4f;
var basinLight: texture_2d<f32>;
var basinLightSampler: sampler;

// Reverse directionOn in the chart's frame. The render camera can already
// be scaled down when a true orbital ray is still over the surveyed ground.
fn basinPoint(n: vec3f) -> vec2f {
  let g = onGlobe(n);
  let up = dot(g,uniforms.basinAxes[1]);
  if (up<=.5) { return vec2f(1e8); }
  let p = vec2f(dot(g,uniforms.basinAxes[0]),dot(g,uniforms.basinAxes[2]));
  return p*(uniforms.planetKm*1000./up);
}

// Correct the global hit once along a steep ray. At grazing angles the
// orbital marcher alone owns mountain silhouettes and cloud occlusion.
fn basinHit(d: vec3f, t: f32, pixel: f32) -> vec2f {
  let skip = vec2f(t,0.);
  let r = uniforms.planetKm*1000.;
  let hit = t*d-uniforms.center;
  let n = normalize(hit);
  let cosine = -dot(d,n);
  if (cosine<=.4) { return skip; }
  let p = basinPoint(n);
  let extent = f32(i32(textureDimensions(terrain).y)-${below})*${cell*quads/2}.;
  let rim = max(abs(p.x),abs(p.y))/extent;
  if (rim>=1.) { return skip; }
  var weight = uniforms.basinLevel.y*smoothstep(.4,.7,cosine)*(1.-smoothstep(.7,1.,rim));
  // Follow landOf's finest-first blend. Inserting a new, empty level
  // must leave a resident lower layer's contribution unchanged.
  let q = faceAt(n);
  let wide = t*pixel*inverseSqrt(cosine);
  var open = 1.;
  var fine = 0.;
  for (var i=0; i<${layers}; i++) {
    let level = uniforms.charts[i];
    let metres = level.x*r;
    if (metres<=0. || metres>=64. || open<.01) { break; }
    let used = open*shareOf(q,level,wide);
    fine+=used*(1.-smoothstep(24.,64.,metres));
    open-=used;
  }
  weight*=1.-fine;
  if (weight<=0.) { return skip; }
  let h = drawnHeight(p,-1e6);
  if (h<=-1e6) { return skip; }
  let targetHeight = max(0.,h-uniforms.basinLevel.x);
  let delta = (length(hit)-1.-targetHeight/r)/cosine;
  return vec2f(t+delta*weight,weight);
}

// Sample the displayed triangles and their broad slope once per shaded
// ray. Keep the global seasonal, city, lighting and atmospheric response.
fn basinSurface(n: vec3f, seen: f32, weight: f32, raw: Surface) -> Surface {
  let p = basinPoint(n);
  let h = drawnHeight(p,-1e6);
  if (h<=-1e6) { return raw; }
  let sea = uniforms.basinLevel.x;
  let span = max(32.,seen*1000.);
  let east = drawnHeight(p+vec2f(span,0.),h);
  let south = drawnHeight(p+vec2f(0.,span),h);
  let slope = (vec2f(east,south)-h)/span;
  let width = max(.6,span*(.025+length(slope)));
  let dry = smoothstep(-width,width,h-sea);
  let g = slope.x*uniforms.basinAxes[0]+slope.y*uniforms.basinAxes[2];
  let v = mat3x3f(uniforms.globeAxes[0],uniforms.globeAxes[1],uniforms.globeAxes[2])*g;
  let at = p-uniforms.surveyGrid.xy;
  let edge = abs(at/(uniforms.surveyGrid.z*${cell}.)-.5);
  let within = 1.-smoothstep(.4,.5,max(edge.x,edge.y));
  var woods = 0.;
  if (within>0.) {
    let uv = vec2f(coordinate(at.x),coordinate(at.y));
    woods = within*textureSampleLevel(basinLight,basinLightSampler,uv,0.).b;
  }
  var s = raw;
  let body = mix(vec3f(.14,.12,.06),raw.colour.rgb,smoothstep(.02,.3,raw.lie.y));
  let tone = mix(body,uniforms.basinTint.rgb,woods*uniforms.basinTint.a);
  s.colour = vec4f(mix(raw.colour.rgb,tone,weight*dry),raw.colour.a);
  s.lie = mix(raw.lie,vec2f((h-sea)*.001,dry),weight);
  s.lean = mix(raw.lean,v-n*dot(v,n),weight);
  s.grain = mix(raw.grain,span/(1000.*uniforms.planetKm),weight);
  return s;
}
`
