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

// Repeated bilinear reprojection softens paint and vents on a tracked
// hull. Estimate the lost contrast using the current and previous samples
// against the same 3×3 mean. Stay inside the four accepted history taps.
const tracking = /* wgsl */ `
fn flightTracked(temporal: vec2f, depth: vec2f, velocity: vec2f) -> bool {
  // Keep the stock treatment at depth changes and above 2.5 output
  // pixels of travel per frame. After the near-field test the remaining
  // checks use register values and need no short-circuit branches.
  let squared = dot(velocity, velocity);
  return (temporal.x >= .82) & (abs(abs(temporal.y) - 1.) < .01) &
    (depth.x > 0.) & (abs(depth.x - depth.y) < .01 * depth.y) &
    (squared >= .0001) & (squared < 6.25);
}

fn flightDetail(prior: vec3f, centre: vec3f, mean: vec3f, exposure: f32,
                phase: vec2f, least: vec3f, most: vec3f) -> vec3f {
  let surround = hC(mean); // from the SDK's YCoCg back to scene-linear RGB
  let detail = (prior * exposure - surround) * .09 + (centre - surround) * .09;
  // A bilinear pair separated by one pixel has variance t * (1 - t).
  // Integer travel and slow drift need little or no compensation.
  let blur = saturate(3. * dot(phase, 1. - phase));
  return clamp(prior + detail / exposure * blur, least, most);
}
`

function temporalResolve(source: string) {
  // In the pinned physical resolve, nW is reconstruct(). At this point
  // aP, m and bq denote coherent motion, a moving contour and open sky.
  // The history lookup, disocclusion test and exposure correction have
  // already succeeded. Leave the native memory cap intact.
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

  const previous = 'var bU:vec3<f32> =dG(A/vec3<f32>(bg)*vec3<f32>(abs(b.bt.w)));'
  const native = 'var s:vec2<f32> =ac.xy;'
  const neighbour = 'var l:vec4<f32> =(textureLoad((ag),((e)).xy,((e)).z));'
  const edge = 'm=re(a,H,ac.w);'
  const pixel = 'var P:vec2<f32> =N*b.aa.xy-vec2<f32>(0.5f);'
  const weight = 'var ko:f32=aF*saturate(cG.w)/(1.0f+0.05000000074505806f*length(s*b.aa.xy))*bC;'
  const limited = 'hC(clamp(dG(ev.xyz/vec3<f32>(dB)*vec3<f32>(abs(b.bt.w))),max(bf.kl,bL-cl),min(bf.jS,bL+cl)))'
  const sites = [reconstruct, centre, colour, motion, alpha, fine, 't.lY=bk;t.lZ=cc;', previous, clip, trust,
    native, neighbour, edge, pixel, weight, limited]
  if (/flight(Coverage|Tracked|Detail)/.test(source) || sites.some(site =>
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

  // At reduced resolution only, narrow the spatial filter towards the
  // closest scene sample. Keep the SDK filter at scene texel boundaries.
  // gJ is RaySynapse's observed ridge weight from the preceding frame.
  // Let it bridge a missed lamp sample for one frame. Otherwise require
  // compatible luminance before relaxing color clipping and reactivity.
  // Mixed depth (bG) and invalid motion in the footprint (iy) stay stock.
  const reduced = paired.replace(previous, /* wgsl */ `
    let tracked = ac.w < 140. && b.aa.x < U.x && (
      aP & !m & !bq & !iy & !bG & (centreAlpha >= 1.) & (bg > .99999) & (bM < .09) &
      flightTracked(b.bt.xw, ac.zw, bn * U) & ((cc.x - bk.x > .01 * cc.x) | (gJ > .01)));
    if (tracked) {
      A = flightDetail(A / bg, ef, bL / 9., abs(b.bt.w), ib, aQ, dc) * bg;
      let radius = 4. * max(af.x * af.x, af.y * af.y);
      kx = mix(kx, ef, .82 * saturate(1. - radius * radius));
    }
  ` + previous).replace(clip, clip + /* wgsl */ `
    let stillCoverage = flightCoverage(b.aa.xy, U, b.bt.xw, ac.zw, aP && !m && !bq,
                                       bg, bM, bn, t.lY.x, cc.x);
    if (stillCoverage) { aC = mix(aC, bU, .95); }
    let observed = tracked & ((gJ > .01) | ((cc.x >= .6 * bU.x) & (bU.x >= .6 * t.lY.x)));
    if (observed) { aC = mix(aC, bU, .86); }
  `).replace(trust, /* wgsl */ `
    if (stillCoverage) { iD *= .05; }
    if (observed) { iD *= .14; }
  ` + trust)

  // At native size a narrow canopy or blade repeatedly exposes its background.
  // The edge resolver would select a different nearby surface at each
  // sample. Decode the signed previous depth from foliageMotion for both
  // the centre and any neighbours that see it. The SDK's own -2 marker
  // remains untouched. Only a frozen overlap can take the centre path.
  const resolved = reduced
    .replace(neighbour, neighbour + 'if (l.z < -2.) { l.z = -l.z; }')
    .replace(native, /* wgsl */ `
      let plant = ac.z < -2. && !im;
      if (plant) { ac.z = -ac.z; }
      let frozen = plant && all(ac.xy == vec2f(0.)) && cG.w > .995 &&
        b.bt.x >= .82 && abs(abs(b.bt.w) - 1.) < .01;
    ` + native)
    // re uses derivatives. Evaluate it even on a frozen pixel.
    .replace(edge, 'm=re(a,H,ac.w) && !frozen;')
    // A UV round trip can shift an exact centre just far enough into
    // a neighbouring depth to fail the four-tap disocclusion threshold.
    .replace(pixel, pixel + 'if (frozen) { P = vec2f(H); }')
    .replace(weight, weight + /* wgsl */ `
      let hold = frozen && bC > .99;
      if (hold) { ko = max(ko, .95); }
    `)
    .replace(limited, `mix(${limited}, ev.xyz / dB * abs(b.bt.w), select(0., .96, hold))`)
  return tracking + coverage + resolved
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
