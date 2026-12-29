import { ports } from '../simulation/home.ts'
import { seatOf } from '../simulation/stations.ts'
import { districtSize, districtExtent, districtCore } from './districtPlans.ts'

/** Same tangent chart as offsetOn. Compile the three bases into the stand-alone
 * planet pass, where texture units are available. The sky already uses sixteen. */
const vector = (v: readonly number[]) => 'vec3(' + v.map(x => x.toFixed(11)).join(',') + ')'
export const settlementShader = `
#define ORBITAL_SETTLEMENTS
uniform highp sampler2DArray districts;
uniform highp sampler2DArray closeDistrict;
uniform vec3 districtShare;
vec2 siteAt(vec2 uv, float layer, float level, float fine) {
  // The overview starts exactly two mips down. A fractional first
  // image progressively restores the high-frequency difference only.
  if (fine>=1.) return textureLod(closeDistrict,vec3(uv,0.),level).rg;
  vec2 coarse=textureLod(districts,vec3(uv,layer),max(0.,level-2.)).rg*districtShare.x;
  if (fine<=0.) return coarse;
  return mix(coarse,textureLod(closeDistrict,vec3(uv,0.),level).rg,fine);
}
// RG are linear coverage and the height moment. B is the fraction of
// sunlight reaching this receiver, evaluated against the current sun.
vec3 urbanLight(vec2 local, float layer, vec2 towards, float up, float widthKm) {
  const float extent = ${(districtExtent/1000).toFixed(3)};
  const float core = ${(districtCore/1000).toFixed(3)};
  const float angle = ${Math.asinh(districtExtent/districtCore).toFixed(10)};
  const float size = ${districtSize}.0;
  // The chart uses a signed inverse hyperbolic sine. Take the logarithm
  // on the positive half to avoid cancellation far from the district.
  vec2 x = abs(local/core);
  vec2 uv = .5+sign(local)*log(x+sqrt(x*x+1.))*(.5/angle);
  vec2 pitch = sqrt(core*core + local*local)*(2.*angle/size);
  float scale = max(0.,log2(max(.0001,widthKm)/min(pitch.x,pitch.y)));
  float fine = layer==districtShare.y ? districtShare.z : 0.;
  vec2 site = siteAt(uv,layer,scale,fine);
  float shade = 0.;
  if (up>0. && widthKm < .32) {
    // Recover contact and long shadows from the same chart rather than
    // baking a line of identical brightness into every neighbourhood.
    float gap = max(max(pitch.x,pitch.y),widthKm);
    float stepKm = max(.018,gap)/max(.38,length(towards));
    vec2 delta = towards*stepKm/(size*pitch);
    // Height-difference shadows follow the actual solar azimuth.
    float a = siteAt(uv+delta,layer,scale,fine).g;
    float b = siteAt(uv+delta*2.6,layer,scale+.45,fine).g;
    float c = siteAt(uv+delta*5.4,layer,scale+1.,fine).g;
    float rise = stepKm*up/.28;
    float occlusion = max(max(a-.85*rise,.95*b-2.4*rise),.88*c-5.*rise)-site.g;
    shade = smoothstep(.012,.36,occlusion)*(1.-smoothstep(.12,.32,gap));
  }
  return vec3(site,shade)*((1.-smoothstep(.96*extent,extent,max(abs(local.x),abs(local.y)))));
}
vec3 streetsAt(vec3 g, vec3 star, float widthKm) {
  if (districtShare.x <= 0. && districtShare.z <= 0.) return vec3(0.);
  const float extent = ${(districtExtent/1000).toFixed(3)};
  ${ports.map(({place},i) => {
    const {east,north,up} = seatOf(place)
    return `{
    float chord = dot(g,${vector(up)});
    if (chord > .98) {
      vec2 local = vec2(dot(g,${vector(east)}),-dot(g,${vector(north)}))*planetKm/chord;
      float edge = max(abs(local.x),abs(local.y));
      if (edge < extent) {
        vec2 towards = vec2(dot(star,${vector(east)}),-dot(star,${vector(north)}));
        return urbanLight(local,${i}.,towards,dot(g,star),widthKm);
      }
    }
  }`
  }).join('')}
  return vec3(0.);
}
`
