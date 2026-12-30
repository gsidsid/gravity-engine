import { ports } from '../simulation/home.ts'
import { seatOf } from '../simulation/stations.ts'
import { districtSize, districtExtent, districtCore } from './districtPlans.ts'

// One set of tangent axes per lease. Only the dedicated planet pass
// binds the district textures. The horizon already uses sixteen.
const vector = (v: readonly number[]) => 'vec3f(' + v.map(x => x.toFixed(11)).join(',') + ')'
const sites = ports.map(({ place }) => {
  const { east, north, up } = seatOf(place)
  return `Port(${vector(east)},${vector(north)},${vector(up)})`
})

export const settlements = /* wgsl */ `
uniform districtShare: vec3f;
var districts: texture_2d_array<f32>;
var districtsSampler: sampler;
var closeDistrict: texture_2d_array<f32>;
var closeDistrictSampler: sampler;

struct Port { east: vec3f, north: vec3f, up: vec3f }
const sites = array(${sites.join(',\n')});
const extent = ${(districtExtent / 1000).toFixed(3)};
const core = ${(districtCore / 1000).toFixed(3)};
const angle = ${Math.asinh(districtExtent / districtCore).toFixed(10)};
const pixels = ${districtSize}.;

fn siteAt(uv: vec2f, layer: i32, level: f32, fine: f32) -> vec2f {
  if (fine>=1.) { return textureSampleLevel(closeDistrict,closeDistrictSampler,uv,0,level).rg; }
  let overview = textureSampleLevel(districts,districtsSampler,uv,layer,max(0.,level-2.)).rg*uniforms.districtShare.x;
  if (fine<=0.) { return overview; }
  let detail = textureSampleLevel(closeDistrict,closeDistrictSampler,uv,0,level).rg;
  return mix(overview,detail,fine);
}
// Linear coverage, covered height, then fraction in shadow, all at the
// receiving footprint. Reproject shadows for the current solar azimuth.
fn urbanLight(local: vec2f, layer: i32, towards: vec2f, up: f32, widthKm: f32) -> vec3f {
  let uv = .5+sign(local)*asinh(abs(local/core))*(.5/angle);
  let pitch = sqrt(core*core+local*local)*(2.*angle/pixels);
  let scale = max(0.,log2(max(.0001,widthKm)/min(pitch.x,pitch.y)));
  let fine = select(0.,uniforms.districtShare.z,f32(layer)==uniforms.districtShare.y);
  let site = siteAt(uv,layer,scale,fine);
  var shade = 0.;
  let gap = max(max(pitch.x,pitch.y),widthKm);
  if (up>0. && gap<.32) {
    let stepKm = max(.018,gap)/max(.38,length(towards));
    let delta = towards*stepKm/(pixels*pitch);
    let a = siteAt(uv+delta,layer,scale,fine).g;
    let b = siteAt(uv+delta*2.6,layer,scale+.45,fine).g;
    let c = siteAt(uv+delta*5.4,layer,scale+1.,fine).g;
    let rise = stepKm*up/.28;
    let occlusion = max(max(a-.85*rise,.95*b-2.4*rise),.88*c-5.*rise)-site.g;
    shade=smoothstep(.012,.36,occlusion)*(1.-smoothstep(.12,.32,gap));
  }
  return vec3f(site,shade)*(1.-smoothstep(.96*extent,extent,max(abs(local.x),abs(local.y))));
}
fn streetsAt(g: vec3f, star: vec3f, widthKm: f32) -> vec3f {
  if (uniforms.districtShare.x<=0. && uniforms.districtShare.z<=0.) { return vec3f(0.); }
  for (var i=0; i<${sites.length}; i++) {
    let axes = sites[i];
    let chord = dot(g,axes.up);
    if (chord<=.98) { continue; }
    let local = vec2f(dot(g,axes.east),-dot(g,axes.north))*uniforms.planetKm/chord;
    if (max(abs(local.x),abs(local.y))>=extent) { continue; }
    let towards = vec2f(dot(star,axes.east),-dot(star,axes.north));
    return urbanLight(local,i,towards,dot(g,star),widthKm);
  }
  return vec3f(0.);
}
`
