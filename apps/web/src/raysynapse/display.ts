import { cellHash } from '../sandbox/light/noise.wgsl.ts'
import { sceneResponse } from '../sandbox/light/response.wgsl.ts'

// The artists author many colours in display space. Materials invert
// this response with adopted(). Use its exact forward transform at the
// SDR outlet, after native histogram adaptation, sharpening and bloom.
// Leave the HDR path and the native inspection layers alone.
const display = /* wgsl */ `
${sceneResponse}
${cellHash}
fn flightDisplay(input: vec3f, pixel: vec2f, size: vec2u, frame: u32) -> vec3f {
  let uv = pixel / vec2f(size) - .5;
  var light = min(input, vec3f(65000.)) * (1. - .34 * dot(uv, uv));
  light *= 1. + .4 * exp(-luminance(light) * 24.);
  let colour = encode(toneCurve(light));
  // A little over one output code prevents banding in dark atmosphere.
  let grain = hash(pixel + f32(frame % 61u) * 17.13) - .5;
  let y = luminance(colour);
  return colour + grain * (.006 + .012 * (1. - y) * sqrt(y));
}
`

// A thin terminal light or bevel can fall between all nine scene samples
// on one jitter phase. Clipping display-resolution history to that phase
// erases the feature, then the next phase has to reconstruct it again.
// Extend temporal.slang's fixed-step treatment to opaque detail with
// a fully supported, still footprint. Keep some colour rejection even
// there, since a light can switch independently of its mounting surface.
const coverage = /* wgsl */ `
fn flightCoverage(scene: vec2f, display: vec2f, temporal: vec2f, depth: vec2f,
                  opaque: bool, support: f32, spread: f32, travel: vec2f,
                  low: f32, high: f32) -> bool {
  // temporal carries frame.temporal.xw, the remaining memory after cuts
  // and lighting changes, and the signed exposure ratio. Depth keys
  // above 32 km are compressed and cannot establish this correspondence.
  return scene.x < display.x && temporal.x >= .82 && abs(abs(temporal.y) - 1.) < .01 &&
    opaque && support > .999 && depth.x > 0. && depth.y < 32000. &&
    abs(depth.x - depth.y) < .001 * depth.y && max(spread, length(travel * display)) < .01 &&
    high - low > .01 * high;
}
`

function temporalResolve(source: string) {
  // In the pinned physical resolve, nW is reconstruct(). At this point
  // aP, m and bq denote coherent motion, a moving contour and open sky.
  // The history lookup, disocclusion test and exposure correction have
  // already succeeded. Leave the spatial kernel and memory cap intact.
  const clip = 'var aC:vec3<f32>;if(aH){aC=bU;}else{aC=bk;}'
  const trust = 'var gC:f32=b.bt.x*min(1.0f,2.0f*bg)*(1.0f-iD);'
  const reconstruct = 'fn nW(nX:vec2<f32>,gf:vec2<i32>,ef:vec3<f32>,ac:vec4<f32>)'
  const centre = 'nW(a,H,aB,ac)'
  const colour = 'if(aA==i32(4)){aQ=ef;}else{aQ=ei(n);}'
  const motion = 'var l:vec4<f32> =jf(n);'
  const alpha = 'rf(n)'
  // Both prepare() and selectFlightView() request TemporalHistory.output.
  // That profile never allocates the finer grid read by supersample().
  const fine = 'if(((b.ak.w)>=12.0f)){var aN:vec3<f32> =og(ez,a);aB=aN;}else{aB=ez.bu;}'
  const sites = [reconstruct, centre, colour, motion, alpha, fine, 't.lY=bk;t.lZ=cc;', clip, trust]
  if (source.includes('flightCoverage') || sites.some(site =>
    !source.includes(site) || source.indexOf(site) !== source.lastIndexOf(site)))
    throw Error('Review the RaySynapse physical temporal resolve shader')

  // psResolve already loaded centre colour, opacity and motion. For the
  // other eight taps, share the two loads across colour, clear coverage
  // and depth tests. A zero depth can carry a translucent navigation light.
  const paired = source
    .replace(reconstruct, reconstruct.slice(0, -1) + ',centreAlpha:f32)')
    .replace(centre, 'nW(a,H,aB,ac,j.w)')
    .replace(motion, '')
    .replace(alpha, 'tapAlpha')
    .replace(fine, 'aB=ez.bu;')
    .replace(colour, /* wgsl */ `
      var l: vec4f;
      var tapAlpha: f32;
      if (aA == 4) {
        aQ = ef;
        l = ac;
        tapAlpha = centreAlpha;
      } else {
        let rgba = textureLoad(eN, n, 0);
        l = jf(n);
        tapAlpha = rgba.w;
        aQ = gM(rgba.xyz);
        if (tapAlpha < 1. && l.w == 0.) { aQ += b.fg.xyz * (1. - tapAlpha); }
      }
    `)
  return coverage + paired.replace(clip, clip + /* wgsl */ `
    let stillCoverage = flightCoverage(b.aa.xy, U, b.bt.xw, ac.zw, aP && !m && !bq,
                                       bg, bM, bn, t.lY.x, cc.x);
    if (stillCoverage) { aC = mix(aC, bU, .95); }
  `).replace(trust, 'if (stillCoverage) { iD *= .05; }' + trust)
}

// output.slang (OutputFrame.view.yz is size, .frame.x is frame index).
// The generated names are part of the pinned SDK. Check the call site
// as well as the JS port so an incompatible shader upgrade fails loudly.
export function flightShader(name: string, source: string) {
  if (name === 'physical-temporal-linear-resolve-ps.wgsl') return temporalResolve(source)
  if (name !== 'output-ps.wgsl') return source
  const grade = 'qR(F,bo.rD)'
  // A flight inspection channel already contains display values. Only
  // these views turn off the finish, sharpening and adaptation together.
  const raw = 'qQ(F)'
  if ([grade, raw].some(site => !source.includes(site) || source.indexOf(site) !== source.lastIndexOf(site)))
    throw Error('Review the RaySynapse SDR output shader')
  return display + source.replace(grade, 'flightDisplay(F,a,bo.jv.yz,bo.b.x)').replace(raw, 'F')
}
