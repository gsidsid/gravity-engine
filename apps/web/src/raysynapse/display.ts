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

// output.slang (OutputFrame.view.yz is size, .frame.x is frame index).
// The generated names are part of the pinned SDK. Check the call site
// as well as the JS port so an incompatible shader upgrade fails loudly.
export function flightShader(name: string, source: string) {
  if (name !== 'output-ps.wgsl') return source
  const grade = 'qR(F,bo.rD)'
  // A flight inspection channel already contains display values. Only
  // these views turn off the finish, sharpening and adaptation together.
  const raw = 'qQ(F)'
  if ([grade, raw].some(site => !source.includes(site) || source.indexOf(site) !== source.lastIndexOf(site)))
    throw Error('Review the RaySynapse SDR output shader')
  return display + source.replace(grade, 'flightDisplay(F,a,bo.jv.yz,bo.b.x)').replace(raw, 'F')
}
