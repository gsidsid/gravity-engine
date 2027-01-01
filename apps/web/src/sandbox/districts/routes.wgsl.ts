/** Surveyed roads are continuous across the apron and the terrain beyond it.
 * RGB is linear paint. W is metres from the nearest edge, negative inside. */
export const routes = /* wgsl */ `
var guideways: texture_2d<f32>;

fn route(index: i32) -> vec4f {
  return textureLoad(guideways,vec2i(index % 256,index / 256),0);
}

fn surveyedRoad(p: vec2f, width: f32, wear: f32) -> vec4f {
  let cell = vec2i(floor(p / 80. + 128.));
  if (any(cell < vec2i(0)) || any(cell >= vec2i(256))) { return vec4f(0.,0.,0.,1e6); }
  let head = vec2i(textureLoad(guideways,cell,0).xy);
  if (head.y == 0) { return vec4f(0.,0.,0.,1e6); }
  var nearest = 1e6f;
  var lane = 0.f;
  var phase = 0.f;
  var pad = false;
  for (var i = 0; i < head.y; i++) {
    let line = route(head.x + i * 2);
    let attr = route(head.x + i * 2 + 1);
    let q = p - line.xy;
    let delta = line.zw - line.xy;
    let reach = max(.001,length(delta));
    let axis = delta / reach;
    let along = clamp(dot(q,axis),0.,reach);
    let offset = length(q - along * axis);
    let gap = select(offset - mix(attr.x,attr.z,along / reach),length(q) - attr.x,attr.z < 0.);
    if (gap < nearest) {
      nearest = gap;
      lane = offset;
      phase = along;
      pad = attr.z < 0.;
    }
  }
  if (nearest>=.18+width) { return vec4f(0.,0.,0.,nearest); }
  let thin = (1. - smoothstep(.08,.6,width)) * (1. - smoothstep(.026,.074 + width,abs(nearest + .39)));
  let paint = select(.4, 1., fract(phase / 8.) < .52 && !pad);
  let centre = select(1. - smoothstep(.025,.06 + width,lane),0.,pad);
  let stripes = max(thin,centre * paint * (1. - smoothstep(.12,.45,width)));
  let paving = mix(vec3f(.066,.061,.053),vec3f(.139,.124,.101),wear);
  return vec4f(mix(paving,vec3f(.61,.47,.26),stripes),nearest);
}

fn roadCoverage(distance: f32, width: f32) -> f32 {
  return 1. - smoothstep(-width,.18 + width,distance);
}
`
