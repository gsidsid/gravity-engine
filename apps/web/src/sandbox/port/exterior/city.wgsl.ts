import { posterHeight, posterWidth } from '../../citykit/companies/campaigns.ts'
import { transmission } from '../../citykit/companies/transmission.ts'
import { counterPrint } from '../../citykit/letterpress/reader.ts'
import { serviceTasks } from '../../citykit/streetside/servicesGlow.ts'
import { kerbFinish } from '../../citykit/roadlights/kerbFinish.ts'
import { nightWindows } from '../../citykit/nightfall/scatter.ts'

/** One set of roof, elevation and visibility reads serves the detailed
 * streets as well as their distant surveyed forms. Keep the survey in site
 * metres, independent of camera position, zoom and the curvature applied
 * to the actual clip-space point. */
export const city = /* wgsl */ `
uniform cityFrame: vec4f;
uniform cityGain: f32;
uniform cityPixel: f32;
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
const stockSize = vec2f(${posterWidth}.,${posterHeight}.);
${transmission}
${counterPrint}
${serviceTasks}
${kerbFinish}
#endif

fn toCity(d: vec3f) -> vec3f {
  return vec3f(dot(d.xz,uniforms.cityFrame.xy),d.y,dot(d.xz,uniforms.cityFrame.zw));
}

${nightWindows}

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
  var distant = 1.;
#ifndef CITY_SHAPES
  if (!survey) {
    // Only the exposed deck converges on the plan. An interior landing,
    // canopy underside or small plant room retains its own material.
    distant = valid*smoothstep(.16,.54,uniforms.cityPixel/max(.000001,fragmentInputs.position.w));
  }
#endif
  if (!survey && tier<.5) {
    base = mix(base,top.rgb,valid*(.53+.32*form.a));
    s.rough = mix(s.rough,.245,valid*form.a);
    s.metal = mix(s.metal,.61,valid*form.a);
  }
  base = mix(base,top.rgb,distant);
  s.rough = mix(s.rough,mix(.68,.245,form.a),distant);
  s.metal = mix(s.metal,mix(.08,.61,form.a),distant);
  s.sky = mix(s.sky,1.,distant);
  s.light *= 1.-distant;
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
    let glass = smoothstep(.65,.99,form.a)*select(distant,1.,tier<.5);
    let link = .19*s.base+.013+.103*glass;
    s.light += windowLight(at.xz)*link*beam*select(.74+.26*distant,1.,tier<.5);
  }
  return s;
}

// Both geometry levels converge on the same prefiltered glass, masonry
// and room lighting. No per-mesh tint or local illumination can leak into
// the far endpoint of the blend.
fn surveyedWall(st: vec2f, dx: vec2f, dy: vec2f, broad: f32,
                at: vec3f, n: vec3f, eye: vec3f) -> Finish {
  var s = surface(vec3f(0.),n);
  let elevation = textureSampleGrad(cityRoofs,cityRoofsSampler,st,dx,dy);
  let pane = elevation.a;
  let dusk = 1.-smoothstep(-.11,.24,uniforms.sun.y);
  let street = noise(at.xz*.0057);
  let circuit = vec2f(dot(at.xz,vec2f(.047,.054)),at.y*.139);
  let load = noise(circuit+street*.53);
  let live = mix(smoothstep(.242,.708,load),.557,smoothstep(7.,23.,broad));
  let dayHue = mix(vec3f(1.,.67,.36),vec3f(.68,.86,1.),smoothstep(.16,.86,street));
  let rim = 1.-saturate(abs(dot(n,eye)));
  let hue = mix(dayHue,districtLamp(street),dusk);
  var area = vec3f(pane);
  if (dusk>.01 && pane<1.) {
    // Mip two stays inside each elevation's duplicated two-texel gutter.
    let adjacent = textureSampleLevel(cityRoofs,cityRoofsSampler,st,2.).a;
    area += elevation.rgb*elevation.rgb*(.65*dusk*adjacent*(1.-pane));
  }
  s.light = hue*(.25+.68*live+.24*street)*(.016+.096*dusk)*(1.-rim*rim*rim*rim*.81)*area;
  let c = elevation.rgb*(.9+.16*street);
  s.base = c*c;
  s.rough = mix(.68,.104,pane);
  s.metal = mix(.086,.89,pane);
  s.sky = .88+.12*pane;
  return s;
}

#if defined(PORT_FACE) && !defined(CITY_SHAPES) && !defined(MOTOR_TRACTION)
// Compare the camera's metre footprint to the elevation texel in metres.
// Taking the ratio of the two projected areas cancels foreshortening and
// render scale. Preserve the full room shader for large, resolved panes.
fn wallShare(dx: vec3f, dy: vec3f, tx: vec2f, ty: vec2f) -> f32 {
  let texels = abs(tx.x*ty.y-tx.y*ty.x);
  let area = max(.000001,length(cross(dx,dy)));
  let metres = uniforms.cityPixel/max(.000001,fragmentInputs.position.w);
  return smoothstep(.20,.68,metres*sqrt(min(1.,texels/area)));
}

fn wallFinish(full: Finish, n: vec3f, eye: vec3f, dx: vec2f, dy: vec2f, broad: f32, amount: f32) -> Finish {
  let keep = min(1.,5.8/max(.01,broad));
  var s = surveyedWall(fragmentInputs.elevationUV,dx*keep,dy*keep,broad,fragmentInputs.site,n,eye);
  if (amount<1.) {
    let c = mix(sqrt(saturate(full.base)),sqrt(s.base),amount);
    s.base = c*c;
    s.light = mix(full.light,s.light,amount);
    s.normal = normalize(mix(full.normal,n,amount));
    s.rough = mix(full.rough,s.rough,amount);
    s.metal = mix(full.metal,s.metal,amount);
    s.sky = mix(full.sky,s.sky,amount);
    s.sun = mix(full.sun,s.sun,amount);
    s.kind = select(full.kind,s.kind,amount>.1);
  }
  return s;
}
#endif

fn cityTop(paint: Finish, eye: vec3f, n: vec3f, panel: vec4f, level: f32,
           ux: vec2f, uy: vec2f, deckX: vec2f, deckY: vec2f, pixel: vec2f, sx: vec3f, sy: vec3f) -> Finish {
  var s = paint;
  let at = fragmentInputs.site;
  let uv = fragmentInputs.uv;
#ifndef CITY_SHAPES
  if (uv.x<-.5 && uv.y< -48. && uv.y> -50.) {
    s.light += serviceTask(s,uv,abs(dot(eye,n)));
    return s;
  }
  if (uv.x<-.5 && uv.y< -47. && uv.y> -48.) {
    let normal = normalize(fragmentInputs.normalWS);
    let face = abs(dot(eye,normal));
    let aperture = vec2f(-uv.x-2.,-uv.y-47.5)*vec2f(128.,64.);
    // Follow the joists in the actual surveyed plane, including turned roofs.
    let east = sx*uy.x-sy*ux.x;
    let span = cross(normal,east);
    let hand = sign(dot(cross(sx,sy),normal));
    let tilt = dot(eye,span)*inverseSqrt(max(1.e-16,dot(span,span)));
    let rafter = aperture.x-.46*hand*tilt/max(face,.28);
    let foot = max(.038,max(abs(ux.x),abs(uy.x))*128.);
    let offset = abs(fract(rafter/2.84+.5)-.5)*2.84;
    let beam = mix(smoothstep(.076-foot*.5,.143+foot*.5,offset),.914,smoothstep(.43,1.51,foot));
    let well = noise(vec2f(rafter*.152,aperture.y*.327));
    s.light += windowLight(at.xz)*(.048+.062*well+.024*beam)*(.38+.62*beam)*(1.-pow(1.-saturate(face),3.));
    s.rough = mix(.157,.249,well);
    return s;
  }
  if (uv.x<-.5 && uv.y< -51. && uv.y> -52.) {
    // The two strip lights above a commissioned article form a long
    // reflection. The assembly survey has already baked its exposure.
    let bank = (-51.-uv.y)*3.;
    let key = fract(bank);
    let tint = select(select(vec3f(1.,.838,.631),vec3f(.972,.915,1.),bank<2.),vec3f(.803,1.,.964),bank<1.);
    let metal = saturate(s.metal);
    let rough = clamp(s.rough,.046,.991);
    let width = .08+.27*rough;
    let image = 1.-smoothstep(width*.24,width,abs(reflect(-eye,n).y-.772));
    let grazing = 1.-saturate(dot(eye,n));
    let polish = (1.-rough)*(1.-rough);
    let fresnel = mix(vec3f(.036),s.base,metal);
    let diffuse = s.base*(1.-.686*metal)*(.016+key*(.132+.308*key));
    let spec = fresnel*polish*key*(.096+.216*grazing*grazing+image*.731);
    s.light += tint*(diffuse+spec)*saturate(s.sky)*uniforms.cityGain;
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
    let span = max(length(ux*scale*stockSize),length(uy*scale*stockSize));
    let grad = scale*min(1.,5./max(.001,span));
    let plate = textureSampleGrad(cityPosters,cityPostersSampler,art,ux*grad,uy*grad);
    let row = floor(art.y*stockSize.y/256.);
    let printAt = art*stockSize-vec2f(0.,row*256.);
    let night = 1.-smoothstep(-.12,.18,uniforms.sun.y);
    let ground = toCity(normalize(fragmentInputs.normalWS)).xz;
    let phase = fract(dot(ground,at.xz)*.0114+.179*row+.257*uniforms.portClimate);
    var led: vec3f;
    if (printAt.x>1536. && printAt.y>208.) {
      led = counterPrint(printAt,plate,row,phase,uniforms.portTime,span,night);
    } else if (printAt.x>1536.) {
      let sub = step(104.,printAt.y);
      let p = (printAt-vec2f(1544.,8.+104.*sub))/vec2f(496.,88.);
      led = neonType(plate,p,row,sub,phase,uniforms.portTime,span,night);
    } else {
      let tall = printAt.x>576.;
      let p = select((printAt-8.)/vec2f(560.,240.),vec2f((248.-printAt.y)/240.,(printAt.x-584.)/944.),tall);
      led = ledReel(plate,p,row,tall,phase,uniforms.portTime,span,night);
    }
    let rim = 1.-saturate(abs(dot(n,eye)));
    s.light += led*mix(.47,.84,night)*(1.-.76*rim*rim*rim*rim);
    let pigment = .037+.18*sqrt(max(vec3f(0.),led));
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
    return surveyedWall(st-vec2f(0.,2.),ux*shrink,uy*shrink,broad,at,n,eye);
  } else if (uv.y< -31.99 && uv.y> -33.01 && uv.x<-.5) {
    return roofFinish(s,at,st,ux*shrink,uy*shrink,broad,level,0.,true);
  }
  return s;
}

fn cityLevels(pos: vec2f, page: vec4f, row: f32) -> vec2f {
  let delta = (pos-page.xy)*page.z;
  if (max(abs(delta.x),abs(delta.y))>.498) { return vec2f(-512.); }
  let h = textureSampleLevel(citySurvey,citySurveySampler,vec2f(delta.x+.5,(delta.y+.5+row)*.25),0.);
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
fn cityLight(base: Finish, at: vec3f, n: vec3f, eye: vec3f) -> Finish {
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
  let sun = toCity(uniforms.sun);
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
  if (row==0. && sun.y<.102 && edge<.425) {
    s.light += borrowedLight(base,at,n,eye,cap,edge);
  }
  s.sun *= 1.-weight*.94*shade;
  s.sky *= 1.-weight*.59*saturate(well*.225+roof*.55);
  return s;
}
`
