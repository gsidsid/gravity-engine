// The same projected footprint controls coasts, ground normals, sea
// colour, seasonal snow and the city. Radiance stays linear to the film.
export const surfaceLight = /* wgsl */ `
fn seaLight(n: vec3f, ray: vec3f, depth: f32, beam: vec3f, sky: vec3f, wide: f32) -> vec3f {
  let g = onGlobe(n);
  let seen = wide*uniforms.planetKm;
  let sun = uniforms.sun;
  var deepKm = depth;
  if (deepKm<1.5) {
    let reef = around(g.zxy,190.,seen)+.5*around(g.yzx,37.,seen)+.25*around(g,8.,seen)-.86;
    deepKm*=mix(mix(.16,.022,smoothstep(-.26,.2,reef)),1.,smoothstep(.6,1.5,deepKm));
  }
  let through = exp(-deepKm*vec3f(420.,95.,62.));
  let bend = vec3f(around(g,210.,seen),around(g.yzx,210.,seen),around(g.zxy,210.,seen))-.49;
  let at = g+bend*(110./uniforms.planetKm);
  let eddy = around(at,120.,seen)+.5*around(at.yzx,31.,seen)-.735;
  var body = mix(vec3f(.0028,.0125,.031),vec3f(.0045,.026,.04),saturate(.5*exp(-deepKm*1.4)+.9*eddy+.08));
  body=mix(body,vec3f(.009,.06,.066),exp(-deepKm*16.)*saturate(.75+.8*eddy));
  let up = max(0.,dot(n,sun));
  let bed = vec3f(.42,.37,.25);
  let light = (beam*up+sky)*(body*(1.-through)+bed*through*.55)*.318;
  let eye = -ray;
  let halfWay = normalize(eye+sun);
  let c = max(.02,dot(n,halfWay));
  let slant = saturate(dot(n,eye));
  // Cox and Munk specular. Even the roughest sea gives an exponent
  // below -116 outside this cone, so skip the four wind samples.
  var shine = vec3f(0.);
  if (up>0. && c>.4) {
    let gust = .4*around(at,60.,seen)+.3*around(at.zxy,17.,seen)+.18*around(at,5.,seen)+.12*around(at.yzx,1.3,seen);
    let rough = .011+.034*smoothstep(.36,.64,gust);
    let c2 = c*c;
    let spread = exp((c2-1.)/(c2*rough))/(3.14159*rough*c2*c2);
    let bounce = .02+.98*pow(1.-saturate(dot(eye,halfWay)),5.);
    shine = beam*spread*bounce/(4.*max(.12,slant))*smoothstep(0.,.06,up);
  }
  return light+shine+sky*.32*(.02+.6*pow(1.-slant,5.));
}

fn coast(g: vec3f, wide: f32, grain: f32, land: f32) -> vec2f {
  let close = 1.-smoothstep(.35,1.4,wide/grain);
  var crumb = 0.;
  if (close>0.) {
    let km = grain*uniforms.planetKm;
    let seen = wide*uniforms.planetKm;
    crumb = close*(around(g,2.2*km,seen)*.6+around(g.yzx,.8*km,seen)*.4-.49);
  }
  let side = 2.*land-1.+crumb*.9*(1.-abs(2.*land-1.));
  let rim = clamp(.9*wide/grain,.02,1.);
  return vec2f(crumb,smoothstep(-rim,rim,side));
}
fn shore(g: vec3f, wide: f32, land: Surface) -> vec2f {
  let lie = land.lie;
  if (lie.y==0. && lie.x<=-.06 && land.colour.a<=.02 && all(land.lean==vec3f(0.))) { return vec2f(0.); }
  #ifdef REFINING_CHART
  let pair = land.coasts;
  if (pair.x>0.) {
    return mix(coast(g,wide,pair.x,pair.y),coast(g,wide,pair.z,pair.w),uniforms.chartMix);
  }
  #endif
  return coast(g,wide,land.grain,lie.y);
}

fn ridgeSun(n: vec3f, up: f32, h: f32, wide: f32, grain: f32, dry: f32, direct: f32) -> f32 {
  let lit = smoothstep(-.02,.05,up)*direct;
  if (up<=-.03 || up>=.75 || wide>=.0016 || dry<=0. || direct<=.02) { return lit; }
  var away = max(1.5*wide,1.2*grain);
  var open = 1.;
  let start = max(max(0.,h),landAt(n,wide));
  for (var i=0; i<4; i++) {
    let q = n+uniforms.sun*away;
    let ray = start+(length(q)-1.)*uniforms.planetKm;
    if (ray>tallest) { break; }
    let hill = landAt(normalize(q),max(wide,.4*away));
    open = min(open,1.-smoothstep(-.1,.42,(hill-ray)/(away*uniforms.planetKm)*2.2));
    away *= 2.4;
  }
  return lit*mix(1.,.08+.92*open,dry);
}

fn groundLight(d: vec3f, n: vec3f, t: f32, pixel: f32, hazing: f32, direct: f32, shaded: vec3f, localWeight: f32) -> vec3f {
  let slant = max(.08,-dot(d,n));
  let wide = t*pixel*inverseSqrt(slant);
  let seen = wide*uniforms.planetKm;
  var groundSite = landOf(n,wide);
  let g = onGlobe(n);
  var edge = shore(g,wide,groundSite);
  #ifdef REFINING_CHART
  if (localWeight>0.) {
    let dryCorrection = edge.y-groundSite.lie.y;
    groundSite = basinSurface(n,seen,localWeight,groundSite);
    // Preserve the existing coastline where the survey fades out.
    edge = vec2f(0.,groundSite.lie.y)+(1.-localWeight)*vec2f(edge.x,dryCorrection);
  }
  #endif
  let look = groundSite.colour;
  let lie = groundSite.lie;
  let km = groundSite.grain*uniforms.planetKm;
  let crumb = edge.x;
  let dry = edge.y;
  let h = lie.x+crumb*(length(groundSite.lean)*km*1.6+.004*(1.-smoothstep(0.,.06,abs(lie.x))));
  var albedo = look.rgb*(1.+.5*crumb);
  var lean = groundSite.lean*(1.15+.32*log2(max(1.,km/.12)));
  let steep = length(lean);
  lean /= 1.+.35*steep;
  let sun = uniforms.sun;
  var city = vec3f(0.);
  #ifdef REFINING_CHART
  if (dry>0.) {
    let snow = h-snowFrom(g);
    let share = smoothstep(0.,.77,snow);
    let white = smoothstep(0.,.25,share-(.125+.25*crumb)*(1.-share))*(1.-.76*smoothstep(.72,1.15,steep+.5*crumb));
    albedo=mix(albedo,vec3f(.72,.745,.78),white*uniforms.snowFade);
    city = streetsAt(g,onGlobe(sun),seen)*dry;
    if (city.x>0.) {
      let density = saturate(city.y/max(city.x,.001));
      let winter = uniforms.snowFade*smoothstep(0.,.54,snow);
      let roofs = smoothstep(.06,.88,density);
      let stone = mix(vec3f(.067,.058,.054),vec3f(.26,.217,.192),roofs);
      let yard = mix(mix(stone,albedo,.26),vec3f(.56,.59,.63),winter*(.78-.43*density));
      albedo=mix(albedo,yard,city.x*(1.+.42*(1.-city.x)));
      lean*=1.-.72*city.x;
    }
  }
  #endif
  let face = dot(normalize(n-lean*max(dry,0.)),sun);
  let up = dot(n,sun);
  let beam = sunAt(max(0.,h),up,hazing);
  let day = smoothstep(-.2,.3,up);
  let skylight = (vec3f(.05,.082,.135)*day+vec3f(.0006,.0009,.0016))*(1.-.25*saturate(dot(lean,lean)));
  let lit = ridgeSun(n,up,h,wide,groundSite.grain,dry,direct)*(1.-.89*city.z);
  let sky = skylight*(1.-.32*city.x-.33*city.z);
  let soft = max(0.,face)*(.82+.18*sqrt(slant));
  var land = albedo*(beam*soft*lit+sky*shaded)*.318;
  #ifdef REFINING_CHART
  if (up<.07 && city.x>0.) {
    // Occupancy and lamp warmth converge to the district mean once
    // individual windows occupy a fraction of a pixel.
    let district = around(g,.76,seen);
    let quarter = around(g.yzx,.175,seen);
    let windows = city.y*(.1+1.45*smoothstep(.09,.64,city.y));
    let streets = max(0.,city.x-1.42*city.y);
    let tint = mix(vec3f(.017,.029,.043),vec3f(.053,.037,.023),smoothstep(.37,.64,.65*district+.35*quarter));
    let lamps = vec3f(.003,.004,.005)*streets;
    land+=(tint*windows*(.21+1.21*smoothstep(.37,.64,quarter))+lamps)*(1.-smoothstep(-.14,.07,up));
  }
  #endif
  if (dry>=1.) { return land; }
  var ice = 0.;
  if (look.a>.02) {
    let cover = around(g,34.,seen)-.49;
    let floe = around(g.zxy,7.,seen)-.49;
    let lead = smoothstep(0.,.035+.004*seen,abs(cover+.35*floe));
    ice = (1.-dry)*smoothstep(.3,.7,look.a+.9*cover+.5*floe)*mix(1.,lead,.75*(1.-smoothstep(.75,1.,look.a))+.18);
  }
  var water = vec3f(0.);
  if (ice<1.) {
    let side = 2.*lie.y-1.+crumb*.9*(1.-abs(2.*lie.y-1.));
    water=seaLight(n,d,max(0.,max(-h,-.02*side))+.02*seen,beam*lit,sky,wide);
  }
  if (ice>0.) {
    let crust = vec3f(.62,.69,.74)*(.9+.35*crumb+.3*around(g.yzx,19.,seen));
    water=mix(water,crust*(beam*max(0.,up)*lit+sky*shaded)*.318,ice);
  }
  return mix(water,land,dry);
}
`
