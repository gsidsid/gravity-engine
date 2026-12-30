/** Work instructions and passenger signage share one outline evaluator.
 * A filtered plate replaces the vector records as strokes become subpixel. */
export const lettering = /* wgsl */ `
uniform inkGrid: vec4f;
uniform inkPlace: vec4f;
uniform inkScale: vec2f;
var inkMap: texture_2d<f32>;
var inkFar: texture_2d<f32>;
var inkFarSampler: sampler;
#ifdef PORT_FACE
uniform legendGrid: vec4f;
uniform legendPlace: vec4f;
var legendMap: texture_2d<f32>;
var legendFar: texture_2d<f32>;
var legendFarSampler: sampler;
#endif
fn record(data: texture_2d<f32>, i: i32) -> vec4f {
  return textureLoad(data,vec2i(i%1024,i/1024),0);
}
fn band(x: f32, h: f32, width: f32) -> f32 {
  let w = max(width,.0001);
  return saturate((clamp(x+.5*w,-h,h)-clamp(x-.5*w,-h,h))/w);
}
fn outline(data: texture_2d<f32>, grid: vec4f, place: vec4f, p: vec2f, dx: vec2f, dy: vec2f) -> vec4f {
  let cell = floor((p-grid.xy)/place.z);
  var ink = vec4f(0.);
  if (any(cell < vec2f(0.)) || any(cell >= grid.zw)) { return ink; }
  let i = i32(cell.y*grid.z+cell.x);
  let head = i32(record(data,i/4)[i%4]);
  let start = i32(place.x)+head/32;
  var ids = vec4f(0.);
  for (var k=0; k<head%32; k++) {
    if (k%4==0) { ids = record(data,start+k/4); }
    let at = i32(place.y)+i32(ids[k%4])*3;
    let a = record(data,at);
    let b = record(data,at+1);
    let q = p-a.xy;
    let flags = i32(b.w+.5);
    let kind = flags%4;
    var cover: f32;
    if (kind==1) {
      let radius = length(q);
      let arc = record(data,at+2).x;
      let axis = q/max(radius,.0001);
      cover = band(radius-b.x,b.y,length(vec2f(dot(dx,axis),dot(dy,axis))));
      if (arc < 3.1415) {
        let t = vec2f(-axis.y,axis.x);
        let angle = atan2(a.z*q.y-a.w*q.x,dot(a.zw,q)+1e-12);
        cover *= band(angle*b.x,arc*b.x,length(vec2f(dot(dx,t),dot(dy,t))));
      }
    } else {
      let t = vec2f(-a.w,a.z);
      let v = dot(q,t);
      let sy = vec2f(dot(dx,t),dot(dy,t));
      var u = dot(q,a.zw);
      var sx = vec2f(dot(dx,a.zw),dot(dy,a.zw));
      if (kind==2) {
        let lean = record(data,at+2).x;
        u -= lean*v;
        sx -= lean*sy;
      }
      cover = band(u,b.x,length(sx))*band(v,b.y,length(sy));
    }
    cover *= f32(flags/4)/255.;
    ink *= 1.-cover;
    if (b.z >= 0.) {
      let c = u32(b.z);
      let rgb = vec3f(vec3u(c >> 16u,(c >> 8u)&255u,c&255u))/255.;
      ink += cover*vec4f(pow(rgb,vec3f(2.2)),1.);
    }
  }
  return ink;
}
// Outlines have their own address space. A runway can span several
// regions of the paint atlas while its markings stay in site metres.
fn readMarks(data: texture_2d<f32>, page: texture_2d<f32>, reader: sampler, grid: vec4f, place: vec4f,
             p: vec2f, dx: vec2f, dy: vec2f, uv: vec2f, ux: vec2f, uy: vec2f) -> vec4f {
  let lx = length(dx);
  let ly = length(dy);
  let wide = max(lx,ly);
  let thin = abs(dx.x*dy.y-dx.y*dy.x)/max(.00001,wide);
  let away = max(smoothstep(.7,1.4,thin),smoothstep(24.,32.,wide));
  var distant = vec4f(0.);
  if (away>0.) {
    let s = textureSampleGrad(page,reader,uv,ux,uy);
    distant = vec4f(s.a*pow(s.rgb/max(.004,s.a),vec3f(2.2)),s.a);
  }
  if (away>=1.) { return distant; }
  let count = clamp(ceil(wide/(2.*place.w)),1.,8.);
  let along = select(dy,dx,lx>ly);
  let sx = select(dx,dx/count,lx>ly);
  let sy = select(dy/count,dy,lx>ly);
  var near = vec4f(0.);
  for (var i=0.; i<count; i+=1.) {
    near += outline(data,grid,place,p+along*((i+.5)/count-.5),sx,sy);
  }
  return mix(near/count,distant,away);
}
fn readPrint(data: texture_2d<f32>, page: texture_2d<f32>, reader: sampler, grid: vec4f, place: vec4f,
             span: vec2f, uv: vec2f, ux: vec2f, uy: vec2f) -> vec4f {
  return readMarks(data,page,reader,grid,place,uv*span,ux*span,uy*span,uv,ux,uy);
}
`
