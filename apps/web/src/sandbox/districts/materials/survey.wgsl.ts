/** Every RGBA survey record stores two adjacent 2x2 blocks of 12-bit samples.
 * Bilinear filtering comes after the receiver-plane test on the four taps. */
export const survey = /* wgsl */ `
#ifdef STREETS
var guideways: texture_2d<f32>;

fn record(at: i32) -> vec4f {
  return textureLoad(guideways, vec2i(at % 256, at / 256), 0);
}

fn block12(at: i32, x: i32) -> vec4f {
  return vec4f((vec4u(record(at)) >> vec4u(u32(x & 2) * 6u)) & vec4u(4095));
}

fn surveyRow(start: i32, stride: i32, p: vec2i) -> vec4f {
  let at = start + (p.y >> 1u) * stride + (p.x >> 2u);
  let a = block12(at,p.x);
  if ((p.x & 1) == 0) { return a; }
  let b = block12(at + ((p.x & 2) >> 1u),p.x+1);
  return vec4f(a.y,b.x,a.w,b.z);
}

fn taps(start: f32, width: f32, at: vec2f) -> vec4f {
  let p = vec2i(at);
  let stride = i32(width) >> 2u;
  let row = surveyRow(i32(start),stride,p);
  if ((p.y & 1) == 0) { return row; }
  return vec4f(row.zw, surveyRow(i32(start),stride,p+vec2i(0,1)).xy);
}

fn bilinear(samples: vec4f, f: vec2f) -> f32 {
  return mix(mix(samples.x,samples.y,f.x),mix(samples.z,samples.w,f.x),f.y);
}

fn exposure(point: vec3f, n: vec3f) -> vec2f {
  let cell = vec2i(floor(point.xz/160.+128.));
  var light = vec2f(1.);
  if (any(cell < vec2i(0)) || any(cell >= vec2i(256))) { return light; }
  let head = vec2i(textureLoad(guideways,cell,0).ba);
  let day = smoothstep(.015,.12,uniforms.sun.y);
  for (var i = 0; i < head.y; i++) {
    let anchor = record(head.x+i);
    let tile = i32(anchor.w);
    let q = point-anchor.xyz;
    let config = record(tile+4);
    let scale = record(tile+5);
    let ground = q.xz*scale.xy+.5*(config.w-1.);
    if (all(ground >= vec2f(0.)) && all(ground < vec2f(config.w-1.))) {
      let column = taps(config.z,config.w,ground);
      let gap = 1.5*bilinear(floor(column/64.),fract(ground));
      let horizon = bilinear(column%64.,fract(ground))/63.;
      let low = 1.-smoothstep(-2.,.67*scale.z+12.,q.y);
      let toe = (1.-smoothstep(.1,13.,gap))*(1.-smoothstep(-2.,9.,q.y));
      light.y = min(light.y,1.-(1.-smoothstep(64.,94.,gap))*(.38*horizon*low+.28*toe));
    }
    if (day < .001) { continue; }
    let a = record(tile+1);
    let b = record(tile+2);
    let uv = vec2f(dot(q,a.xyz)+a.w,dot(q,b.xyz)+b.w);
    if (any(uv < vec2f(0.)) || any(uv >= vec2f(config.y-1.))) { continue; }
    let c = record(tile+3);
    let depth = dot(c.xyz,q)+c.w;
    if (depth >= 4095.) { continue; }
    let d2 = dot(c.xyz,c.xyz);
    let nd = max(dot(n,c.xyz),.075*sqrt(d2));
    let slope = -d2*vec2f(dot(n,a.xyz),dot(n,b.xyz))/(nd*vec2f(dot(a.xyz,a.xyz),dot(b.xyz,b.xyz)));
    let st = fract(uv);
    let bias = 1.27+.151*sqrt(d2)+.11*length(slope);
    let limit = depth+bias-dot(slope,st)+vec4f(0.,slope.x,slope.y,slope.x+slope.y);
    let depth4 = taps(config.x,config.y,uv);
    let lit = max(step(depth4,limit),1.-step(vec4f(.5),depth4));
    let reach = record(tile).w;
    let fade = 1.-smoothstep(reach*.82,reach,max(0.,-dot(q,uniforms.sun)));
    light.x = min(light.x,1.-.94*day*fade*(1.-bilinear(lit,st)));
  }
  return light;
}
fn roadGap(p: vec2f) -> f32 {
  let cell = vec2i(floor(p/80.+128.));
  if (any(cell < vec2i(0)) || any(cell >= vec2i(256))) { return 1e5; }
  let head = vec2i(textureLoad(guideways,cell,0).xy);
  var nearest = 1e5f;
  for (var i = 0; i < head.y; i++) {
    let line = record(head.x+2*i);
    let attr = record(head.x+2*i+1);
    let q = p-line.xy;
    let delta = line.zw-line.xy;
    let reach = length(delta);
    let axis = select(vec2f(0.,1.),delta/max(reach,.001),reach>.001);
    let along = dot(q,axis);
    if (attr.z < 0.) {
      let across = dot(q,vec2f(axis.y,-axis.x));
      let octagon = max(max(abs(across),abs(along)),.70710678*(abs(across)+abs(along)))-attr.x;
      nearest = min(nearest,octagon);
      if (reach>.001) {
        nearest = min(nearest,max(abs(across-5.71)-2.52,abs(along-attr.x-1.204)-1.997));
      }
      if (octagon>0. && reach>attr.x+3.) {
        nearest = min(nearest,length(q-axis*clamp(along,attr.x+2.78,reach))-2.78);
      }
      continue;
    }
    let travel = clamp(along,0.,reach);
    let width = mix(attr.x,attr.z,travel/max(reach,.001));
    var gap = length(q-axis*travel)-width;
    if (attr.w>0.) {
      let mask = u32(attr.w-1.);
      if ((mask & 12u)!=0u) { gap = max(gap,-along); }
      if (mask>=16u) { gap = max(gap,along-reach); }
    } else if (attr.w < -16.) {
      let ends = u32(-16.-attr.w);
      let first = ends & 3u;
      let second = ends >> 2u;
      let start = second==0u || (first>0u && along<reach*.5);
      let limit = select(min(8.6,width*.74),0.,select(second,first,start)==3u);
      gap = max(gap,select(along-reach,-along,start)-limit);
    } else if (attr.w <= -3.) {
      gap = max(gap,along-reach);
    }
    nearest = min(nearest,gap);
  }
  return nearest;
}

#endif
`
