/** One set of roof, elevation and visibility reads serves the detailed
 * streets as well as their distant surveyed forms. Keep the survey in site
 * metres, independent of camera position, zoom and the curvature applied
 * to the actual clip-space point. */
export const city = /* wgsl */ `
uniform canopyNear: vec4f;
uniform canopyMid: vec4f;
uniform canopyFar: vec4f;
uniform terminalOrigin: vec4f;
uniform projectionA: vec4f;
uniform projectionB: vec4f;
uniform projectionC: vec4f;
var cityRoofs: texture_2d<f32>;
var cityRoofsSampler: sampler;
var citySurvey: texture_2d<f32>;
var citySurveySampler: sampler;
#ifndef CITY_SHAPES
var cityPosters: texture_2d<f32>;
var cityPostersSampler: sampler;
#endif

fn windowLight(at: vec2f) -> vec3f {
  let district = noise(at*.0046);
  let power = (.4+.6*smoothstep(.21,.69,district))*(1.-.953*smoothstep(-.106,.176,uniforms.sun.y));
  let cool = select(.07,.28,uniforms.portClimate==2.);
  return power*mix(vec3f(1.,.632,.346),vec3f(.481,.838,1.),cool+.66*smoothstep(.41,.86,district));
}

fn roofFinish(paint: Finish, at: vec3f, st: vec2f, dx: vec2f, dy: vec2f, pixels: f32,
              height: f32, tier: f32, survey: bool) -> Finish {
  let top = textureSampleGrad(cityRoofs,cityRoofsSampler,st,dx,dy);
  let form = textureSampleGrad(cityRoofs,cityRoofsSampler,st+vec2f(0.,.75),dx,dy);
  let delta = dot(form.xy,vec2f(6528.,25.5))-height;
  let exposed = (1.-smoothstep(1.5,5.8,abs(delta)))*smoothstep(.35,1.4,height);
  let valid = select(exposed,1.,survey);
  let edge = saturate(valid*min(1.,2.*form.b)*1.32+.28*max(0.,delta)*exposed);
  var s = paint;
  // The RGB roof and elevation pages are in the same square-root encoding
  // as the base attachment. Keep all colour mixing in that original space.
  var base = sqrt(saturate(s.base));
  if (survey) {
    base = top.rgb;
    s.rough = mix(.68,.245,form.a);
    s.metal = mix(.08,.61,form.a);
  } else if (tier<.5) {
    base = mix(base,top.rgb,valid*(.53+.32*form.a));
    s.rough = mix(s.rough,.245,valid*form.a);
    s.metal = mix(s.metal,.61,valid*form.a);
  }
  let slope = 1.-smoothstep(.6,2.9,pixels);
  var patina = 0.;
  if (slope>0.) {
    let grit = noise(at.xz*.137+at.y*.032);
    let weather = noise(at.xz*vec2f(.034,.066)+grit*.26);
    let residue = smoothstep(.38,.83,.47*grit+.39*weather+.27*edge);
    let ice = uniforms.portClimate==1.;
    let sand = uniforms.portClimate==2.;
    let dirt = select(vec3f(.259,.276,.248),vec3f(.63,.454,.315),sand);
    let deposit = select(dirt,vec3f(.709,.794,.827),ice);
    let fade = valid*slope*select(select(.094,.264,sand),.224,ice);
    base = mix(base,deposit,fade*residue*(1.-form.a));
    s.rough = clamp(s.rough+fade*(residue-.48)*.49,.055,.98);
    patina = slope*(.114*(weather-.53)+.077*(grit-.5));
  }
  base *= 1.+patina-.095*edge;
  s.base = base*base;
  s.sky *= 1.-.49*edge;
  let beam = top.a*valid;
  if (beam>=.003) {
    let glass = select(0.,smoothstep(.65,.99,form.a),tier<.5);
    let link = .19*s.base+.013+.103*glass;
    s.light += windowLight(at.xz)*link*beam*select(.74,1.,tier<.5);
  }
  return s;
}

fn cityTop(paint: Finish, eye: vec3f, n: vec3f, panel: vec4f, level: f32,
           ux: vec2f, uy: vec2f, deckX: vec2f, deckY: vec2f, pixel: vec2f) -> Finish {
  var s = paint;
  let at = fragmentInputs.site;
  let uv = fragmentInputs.uv;
#ifndef CITY_SHAPES
  if (uv.x<-.5 && uv.y< -47. && uv.y> -48.) {
    let normal = normalize(fragmentInputs.normalWS);
    let face = abs(dot(eye,normal));
    let aperture = vec2f(-uv.x-2.,-uv.y-47.5)*vec2f(128.,64.);
    let rafter = aperture.x-.46*dot(eye,normalize(vec3f(normal.z,1e-6,-normal.x)))/max(face,.28);
    let foot = max(.038,max(abs(ux.x),abs(uy.x))*128.);
    let beam = 1.-line((fract(rafter/2.84+.5)-.5)*2.84,.118,foot);
    let well = noise(vec2f(rafter*.152,aperture.y*.327));
    s.light += windowLight(at.xz)*(.048+.062*well+.024*beam)*(.38+.62*beam)*(1.-pow(1.-saturate(face),3.));
    s.rough = mix(.157,.249,well);
    return s;
  }
  if (uv.x<-.5 && uv.y< -43. && uv.y> -46.) {
    let bank = floor(-uv.y)-43.;
    let key = fract(-uv.y);
    let fill = select(select(vec3f(1.,.874,.67),vec3f(.94,.916,1.),bank<1.5),vec3f(.79,1.,.95),bank<.5);
    let rim = 1.-saturate(abs(dot(n,eye)));
    s.light += fill*(s.base*(.091+.77*key)+(.008+.094*rim*rim*(1.-s.rough)*s.metal)*key);
    return s;
  }
  let art = vec2f((-uv.x-1.06)*2.5,-uv.y-40.);
  if (uv.x<-.5 && art.y>=0. && art.y<=1.) {
    let scale = vec2f(-2.5,-1.);
    let c = textureSampleGrad(cityPosters,cityPostersSampler,art,ux*scale,uy*scale).rgb;
    let rim = 1.-saturate(abs(dot(n,eye)));
    s.light += c*c*mix(.78,.47,smoothstep(-.12,.18,uniforms.sun.y))*(1.-.76*rim*rim*rim*rim);
    let pigment = .037+.18*c;
    s.base = pigment*pigment;
    s.rough = .143;
    s.metal = .684;
    return s;
  }
#endif
  let atlas = vec2f(textureDimensions(cityRoofs));
  if (atlas.x <= 1.) { return s; }
#ifndef CITY_SHAPES
#ifdef PORT_FACE
  if (panel.y< -1.9 && panel.y> -4.26 && panel.z>=64.) {
    let deck = vec2f(panel.x,fract(-panel.y));
    let span = max(length(deckX*atlas),length(deckY*atlas));
    let keep = min(1.,4.1/max(.01,span));
    return roofFinish(s,at,deck,deckX*keep,deckY*keep,span,level,floor(-panel.y)-2.,false);
  }
#endif
  if (abs(uv.y+36.)<.1 && uv.x<-.5) {
    let width = max(vec2f(.25),pixel)*.68;
    let lane = 1.-smoothstep(-width,width,abs(fragmentInputs.local.xz)-vec2f(7.7,10.));
    let shelter = noise(at.xz*.00112);
    var road = select(vec3f(.311,.336,.341),vec3f(.359,.288,.254),uniforms.portClimate==2.);
    if (uniforms.portClimate==1.) { road=mix(road,vec3f(.624,.675,.703),.36+.42*shelter); }
    let c = mix(road,vec3f(.202,.219,.227),max(lane.x,lane.y));
    s.base = c*c;
    s.sky *= .8;
    return s;
  }
#endif
  let st = vec2f((uv.x+1.46)/.43,-uv.y-32.);
  let scale = vec2f(1./.43,-1.);
  let broad = max(length(ux*scale*atlas),length(uy*scale*atlas));
  let shrink = scale*min(1.,5.8/max(.01,broad));
  if (uv.y< -33.99 && uv.y> -35.01 && uv.x<-.5) {
    let elevation = textureSampleGrad(cityRoofs,cityRoofsSampler,st-vec2f(0.,2.),ux*shrink,uy*shrink);
    let pane = elevation.a;
    let dusk = 1.-smoothstep(-.11,.24,uniforms.sun.y);
    let street = noise(at.xz*.0057);
    let circuit = vec2f(dot(at.xz,vec2f(.047,.054)),at.y*.139);
    let load = noise(circuit+street*.53);
    let live = mix(smoothstep(.242,.708,load),.557,smoothstep(7.,23.,broad));
    let hue = mix(vec3f(1.,.67,.36),vec3f(.68,.86,1.),smoothstep(.16,.86,street));
    let rim = 1.-saturate(abs(dot(n,eye)));
    s.light += hue*(.25+.68*live+.24*street)*(.016+.073*dusk)*(1.-rim*rim*rim*rim*.81)*pane;
    let c = mix(elevation.rgb,sqrt(saturate(s.base)),.095)*(.9+.16*street);
    s.base = c*c;
    s.rough = mix(.68,.104,pane);
    s.metal = mix(.086,.89,pane);
    s.sky *= .88+.12*pane;
  } else if (uv.y< -31.99 && uv.y> -33.01 && uv.x<-.5) {
    return roofFinish(s,at,st,ux*shrink,uy*shrink,broad,level,0.,true);
  }
  return s;
}

fn cityLevels(pos: vec2f, page: vec4f, row: f32) -> vec2f {
  let delta = (pos-page.xy)*page.z;
  if (max(abs(delta.x),abs(delta.y))>.498) { return vec2f(-512.); }
  let h = textureSampleLevel(citySurvey,citySurveySampler,vec2f(delta.x+.5,(delta.y+.5+row)/3.),0.);
  let scale = vec2f(6528.,25.5);
  return vec2f(dot(h.rg,scale),dot(h.ba,scale))-512.;
}
fn cityWell(offset: vec2f, p: vec3f, page: vec4f, row: f32) -> f32 {
  let h = cityLevels(p.xz+offset,page,row);
  let q = clamp(h-p.y,vec2f(0.),vec2f(1.e4));
  let angle = q*inverseSqrt(q*q+dot(offset,offset));
  return angle.x-angle.y;
}
fn cityEdge(page: vec4f, xz: vec2f) -> f32 {
  let uv = abs(xz-page.xy)*page.z;
  return select(1.,max(uv.x,uv.y),page.z>0.);
}
fn cityLight(base: Finish, at: vec3f, n: vec3f) -> Finish {
  var page = uniforms.canopyNear;
  var row = 0.;
  var edge = cityEdge(page,at.xz);
  if (edge>.43) { page=uniforms.canopyMid; row=1.; edge=cityEdge(page,at.xz); }
  if (edge>.43) { page=uniforms.canopyFar; row=2.; edge=cityEdge(page,at.xz); }
  if (edge>.49) { return base; }
  let pitch = page.w;
  let p = at+n*(pitch*.78+1.45);
  let axis = vec2f(.933,.36)*(pitch*1.21+23.);
  let side = vec2f(-axis.y,axis.x);
  let well = cityWell(axis,p,page,row)+cityWell(-axis,p,page,row)+
             cityWell(side,p,page,row)+cityWell(-side,p,page,row);
  let cap = cityLevels(p.xz,page,row);
  let roof = smoothstep(p.y,p.y+6.,cap.y)*smoothstep(p.y+5.,p.y+12.,cap.x);
  var shade = 0.;
  let sun = uniforms.sun;
  if (sun.y>.008 && dot(sun,n)>-.05) {
    var reach = 3.5+pitch*1.07;
    for (var i=0; i<12; i++) {
      let sampleAt = p+sun*reach;
      let levels = cityLevels(sampleAt.xz,page,row);
      let softness = pitch*.49+reach*.036+1.;
      let cover = smoothstep(vec2f(-softness),vec2f(softness),vec2f(levels.x-sampleAt.y,sampleAt.y-levels.y));
      shade = max(shade,cover.x*cover.y*(1.-smoothstep(390.,1480.,reach)));
      if (shade>.985 || reach>1370.) { break; }
      reach = reach*1.47+pitch*.94+2.1;
    }
  }
  let weight = (1.-smoothstep(.39,.49,edge))*mix(1.,.48,smoothstep(10.,80.,pitch));
  var s = base;
  s.sun *= 1.-weight*.94*shade;
  s.sky *= 1.-weight*.59*saturate(well*.225+roof*.55);
  return s;
}
`
