import { chop, grain, skew, swell } from './poolFrame.ts'

// Flooded ground already stores the free-surface elevation. Only its
// material changes, preserving banks, stumps, shadows and the contact grid.
export const waterPeriod = 2048

export const inland = /* wgsl */ `
uniform prevailing: vec4f; // fine wave phase, clock and wind speed
uniform poolAxis: vec4f; // east/south bearing, chart-local origin
uniform poolPhase: vec4f; // swell and chop phase in turns
#ifdef POOL_WASH
uniform poolBlast: vec4f; // centre, radius and force of exhaust on this pool
uniform poolAtlas: vec3f; // centre on the chart, reciprocal width
var poolWake: texture_2d<f32>;
var poolWakeSampler: sampler;
#endif

fn flooded(p: vec2f, depth: f32, lake: f32, visible: f32, view: vec3f,
           dx: vec2f, dy: vec2f, mid: vec4f, fine: vec4f, s: ptr<function,Surface>) {
  // Small hummocks of peat soften the survey triangles. Keep the wet
  // edge within four centimetres of the surveyed waterline.
  let edge = clamp(.23*(mid.w-.5) + .18*(fine.w-.5),-.04,.04) * (1.-smoothstep(.015,.145,abs(depth)));
  let d = max(0.,depth+edge);
  let water = visible * min(lake*1.9,smoothstep(-.09,.08,depth+edge));
  let lid = 1. - smoothstep(272.,274.,fragmentInputs.biome.z);
  if (lid >= 1.) {
    (*s).tone = mix((*s).tone,vec3f(.318,.43,.5),water);
    (*s).roughness = mix((*s).roughness,.28,water);
    (*s).slope *= 1. - water;
    return;
  }
  let span = max(length(dx),length(dy));
  let wind = uniforms.prevailing;
  let cycle = wind.z / ${waterPeriod}.;
  let deep = smoothstep(.005,.47,d);
  let air = smoothstep(0.,11.,wind.w) + .2 * uniforms.climateAir.y;
  let band = (.6+.7*air) * (.61+.39*deep) * (1.-lid);
  // Fixed prevailing direction keeps passing gusts from rotating the
  // entire wave field. Three crossing bands reuse the tiled gradient map.
  // Each octave filters in its own coordinates before perturbing the normal.
  let a = uniforms.poolAxis.xy;
  let axis = mat2x2f(a,vec2f(-a.y,a.x));
  let x = (p-uniforms.poolAxis.zw) * axis;
  let ux = dx * axis;
  let uy = dy * axis;
  let swell = 1. / vec2f(${swell});
  let ripple = 1. / vec2f(${chop});
  let fineScale = 1. / vec2f(${grain});
  let skew = mat2x2f(${skew},-${skew[1]},${skew[0]});
  // Approximate gravity-wave dispersion by halving speed at a quarter
  // wavelength. Wrap the phase before adding it to map coordinates so
  // the texel footprint stays precise near the end of a long flight.
  let first = textureSampleGrad(skin,skinSampler,x*swell - fract(cycle*vec2f(14.,1.)-uniforms.poolPhase.xy),ux*swell,uy*swell);
  let chop = textureSampleGrad(skin,skinSampler,skew*x*ripple - fract(cycle*vec2f(31.,1.)-uniforms.poolPhase.zw),skew*ux*ripple,skew*uy*ripple);
  // The swell bends the ripples. Using chart-local soil here would
  // scramble the finest band even when its own phase is continuous.
  let grain = textureSampleGrad(skin,skinSampler,(x+2.*(first.wz-.5))*fineScale - fract(cycle*vec2f(72.,2.)-wind.xy),ux*fineScale,uy*fineScale);
  var slope = (first.xy-.502)*vec2f(.49,.24) + ((chop.xy-.502)*vec2f(.54,.3))*skew;
  slope = axis * (slope + (grain.xy-.502)*vec2f(.34,.21)) * band;
  var bubbles = 0.;
#ifdef POOL_WASH
  // Red carries recent momentum. Entrained bubbles in green persist
  // after power falls. Both belong only to liquid cells on this bank.
  let atlas = uniforms.poolAtlas;
  let cell = (p-atlas.xy)*atlas.z;
  if (atlas.z>0. && all(abs(cell)<vec2f(.48)) && d>0.) {
    let drift = 1.12*(grain.wz-.5) + .92*(mid.wz-.5);
    let wake = textureSampleLevel(poolWake,poolWakeSampler,.5+cell+atlas.z*drift,0.).rg;
    let source = uniforms.poolBlast;
    let radial = p - source.xy;
    let metres = length(radial);
    let fronts = source.w > .01 && metres < source.z+19. && span < 1.;
    // Only the deposited pressure and bubbles roll with the atlas. The
    // breakup pattern in the two spare channels stays on the chart.
    var fleck = vec2f(0.);
    if (fronts || wake.g+wake.r > 0.) {
      fleck = textureSampleLevel(poolWake,poolWakeSampler,.5+atlas.z*(p+drift),0.).ba;
    }
    let mask = (1.-smoothstep(.4,.48,max(abs(cell.x),abs(cell.y)))) * smoothstep(0.,.06,d) * (1.-lid);
    slope += wake.r * mask * (chop.xy + grain.xy - 1.) * .43;
    let foam = .75*wake.g + .22*wake.r;
    let strand = .85*(grain.w-.5) + .64*(fleck.x-.5) + .75*(fine.z-.5);
    bubbles = mask * .78 * smoothstep(.12,.80,foam*(.98 + 1.75*strand));

    // Outward pressure fronts break on wind waves and the same filtered
    // blue/alpha noise that drives the mist. Keep both bands in phase
    // at wrap by rounding sqrt(g*k)*waterPeriod/(2*pi) to full turns.
    if (fronts) {
      let point = radial / max(.1,metres);
      let bend = 3.25*(chop.w-.5) + .71*(mid.w-.5) + .49*(fleck.x-.5) + .73*(fine.w-.5) + .52*(grain.w-.5);
      let radius = metres + bend;
      let front = smoothstep(.68*source.z,1.45*source.z,radius) *
                  (1.-smoothstep(2.,15.,radius-source.z)) * (1.-smoothstep(.28,1.,span));
      let k = vec2f(2.95,5.82);
      let wave = k*radius - 6.2831853*fract(cycle*vec2f(1753.,2463.));
      let pressure = mask * front * source.w * smoothstep(.02,.37,d);
      let breaks = smoothstep(-.04,.25,strand+.41*(fleck.y-.5)+.26*(chop.w-.5));
      slope += point*pressure*(.57+.73*breaks)*dot(cos(wave),vec2f(.144,.107));
      bubbles = max(bubbles,pressure*breaks*.084*smoothstep(1.07,1.74,sin(wave.x)+.61*sin(wave.y)+strand));
    }
  }
#endif
  // Refract into silt through Snell's cone. The short optical path at
  // a shoal reveals peat while deeper water absorbs red first.
  let localEye = (vec4f(view,0.)*uniforms.world).xyz;
  let ray = refract(-localEye,normalize(vec3f(slope.x,1.,slope.y)),.7502);
  let lengthInWater = d/max(.6,-ray.y);
  let bed = textureSampleGrad(skin,skinSampler,(p+ray.xz*lengthInWater)/6.,dx/6.,dy/6.);
  let sediment = vec3f(.111,.102,.054)*(.43+.83*mid.w+.52*(bed.z-.5));
  let open = vec3f(.011,.047,.038)*(.67+.68*mid.z);
  let transmission = exp(-vec3f(4.95,2.75,3.4)*lengthInWater);
  let crest = smoothstep(.14,.28,length(slope));
  let wash = smoothstep(0.,.024,d) * (1.-smoothstep(.04,.2,d))*air;
  let white = max(bubbles,smoothstep(.52,.67,chop.w+.34*(fine.z-.5)) * (.13*wash+.17*crest));
  let colour = mix(mix(open,sediment,transmission),vec3f(.5,.54,.45),white);
  let rough = .15 + .04*air + .04*smoothstep(.2,2.,span) + .085*(1.-deep) + .32*white;
  (*s).tone = mix((*s).tone,mix(colour,vec3f(.318,.43,.5),lid),water);
  (*s).roughness = mix((*s).roughness,mix(rough,.28,lid),water);
  (*s).slope = mix((*s).slope,vec3f(slope.x,0.,slope.y),water);
  (*s).water = water*(1.-lid);
}
`
