import { cloudWater } from './water.wgsl.ts'

// Distances in km. Keep optical depth and apparent coverage separate.
// Air between the camera and a cloud dims the bank but never reveals
// the solar disc behind it.
export const lowerDeck = /* wgsl */ `
${cloudWater}

struct Column { light: vec4f, away: f32, front: f32, gap: f32 }
struct SkyLight {
  beam: vec3f, sky: vec3f, floor: vec3f, sun: vec3f,
  rain: f32, sight: f32, orbital: bool,
}
const clearAir = vec4f(0.,0.,0.,1.);
fn emptyColumn(limit: f32) -> Column { return Column(clearAir,limit,1e3,1.); }
fn lobeOf(c: f32, g: f32) -> f32 { return (1.-g*g)*pow(1.+g*g-2.*g*c,-1.5); }

// Intersections on the ascending and descending halves of a curved planet.
fn rising(rise: f32, e: f32, a: f32) -> f32 {
  let s = sqrt(max(0.,e*e+4.*a*rise));
  return select(2.*rise/max(1e-5,e+s),(s-e)/max(2.*a,1e-9),e<0.);
}
fn crossing(y: f32, e: f32, height: f32, a: f32) -> f32 {
  let rise = height-y;
  if (rise>0.) { return rising(rise,e,a); }
  if (rise==0.) { return 0.; }
  let s = e*e+4.*a*rise;
  if (e<0. && s>=0.) { return -2.*rise/max(1e-5,sqrt(s)-e); }
  return -1.;
}
fn intervals(y: f32, e: f32, a: f32, bottom: f32, top: f32, limit: f32) -> vec4f {
  let blocked = e<0. && e*e>=4.*a*y;
  if (y<=bottom && blocked) { return vec4f(limit); }
  var start = 0.;
  if (y<=bottom) { start=rising(bottom-y,e,a); }
  else if (y>top) { start=crossing(y,e,top,a); }
  if (start<0. || start>=limit) { return vec4f(limit); }
  let end = min(limit,rising(top-y,e,a));
  if (y>bottom && e<0.) {
    let down = crossing(y,e,bottom,a);
    if (down>=0. && down<end) {
      let back = select(-e/max(a,1e-9)-down,end,blocked);
      return vec4f(start,down,min(back,end),end);
    }
  }
  return vec4f(start,end,end,end);
}
fn separation(layer: vec4f) -> f32 {
  return select(0.,1.-smoothstep(0.,.7,layer.y/max(.001,layer.z)),layer.z<layer.w);
}
fn settled(light: vec3f, sky: vec3f) -> vec3f {
  let value = light/(1.+.26*dot(light,vec3f(.3333)));
  let peak = max(value.r,max(value.g,value.b));
  return value*mix(1.,.97*(1.-exp(-pow(peak/.95,1.45)))/max(peak,1e-4),smoothstep(.02,.2,sky.g));
}

// Trace the low deck toward the sun, doubling the stride after each
// sample. A shelf of ice or continuous cloud needs fewer probes inside it.
fn sunWater(q: vec3f, g: vec3f, h: f32, lod: f32, trans: f32, spread: bool, front: Front,
    sun: vec3f, fold: f32) -> vec2f {
  let body = uniforms.cloudBody;
  var rays = select(select(3,4,trans>.25),5,trans>.6);
  if (body.w>.6) { rays=3; }
  if (spread) { rays=2; }
  let near = select(2,3,g.z>0.);
  let grow = array(4.f,5.29f,3.04f,2.3f)[rays-2];
  var far = select(.07,.32,spread);
  var before = 0.;
  var wet = 0.;
  var crease = fold;
  for (var j=0; j<rays; j++) {
    let s = q+sun*(before+far)*.5;
    let hs = (s.y-body.x)/(body.y-body.x);
    if (hs>1.) { break; }
    let point = s-vec3f(uniforms.cloudLean*(hs-h),0.).xzy;
    var profile = g;
    if (j>=near) { profile=ground(point.xz,front); }
    let water = bodyAt(point,hs,profile,lod+.5+.4*f32(j),crease);
    wet += saturate(water.density*2.6)*(far-before);
    crease = water.crease;
    before=far;
    far*=grow;
  }
  return vec2f(wet*uniforms.cloudStyle.w*mix(.3,1.1,uniforms.cloudLook.w),crease);
}

fn cloudLight(origin: vec3f, d: vec3f, limit: f32, shift: f32, air: SkyLight) -> Column {
  let body = uniforms.cloudBody;
  let style = uniforms.cloudStyle;
  let look = uniforms.cloudLook;
  let anvil = uniforms.cloudKind.y;
  let most = i32(uniforms.cloudSteps);
  if (body.z<=.01 || most<1) { return emptyColumn(limit); }
  let deep = body.y-body.x;
  let y = origin.y;
  let e = d.y;
  let a = (1.-e*e)*uniforms.cloudBend;
  let layer = intervals(y,e,a,body.x,body.y,min(limit,select(95.,180.,air.orbital)));
  var start = layer.x;
  var separated = separation(layer);
  let finish = min(select(layer.y,layer.w,layer.z<layer.w),start+55.+(layer.z-layer.y)*separated);
  if (finish<=start) { return emptyColumn(limit); }

  let front = frontOf(style,body.z);
  let beam = mix(air.beam,vec3f(dot(air.beam,vec3f(.3,.5,.2))),mix(.5,1.,body.w*body.z));
  let c = dot(d,air.sun);
  let lobes = vec3f(min(2.6,.62*lobeOf(c,.72)+.38*lobeOf(c,-.22)),min(1.8,.75*lobeOf(c,.42)+.3),1.)*vec3f(.36,.34,.36);
  let lofty = smoothstep(4.,11.,y);
  let fade = select(mix(.018+.42/air.sight,.004,lofty),0.,air.orbital);

  // Integrate the first few metres from the lens. Above the layer,
  // preserve optical depth by growing the stride from entry rather than
  // from the viewer. Clip only completely dry space above the tallest head.
  var distantStart = smoothstep(0.,.24,start);
  var airAbove = smoothstep(.54,.8,-e)*max(0.,start-9.);
  var t = start+(.05+.014*(start-airAbove))*shift*1.6*distantStart;
  let overhead = smoothstep(.28,.68,-e)*smoothstep(.9,3.5,y);
  let survey = overhead*smoothstep(8.,24.,start)*smoothstep(2.,4.,deep)*smoothstep(.6,.9,body.z)*(1.-smoothstep(0.,.01,anvil));
  let span = deep/max(.25,-e);
  let pitch = max(.125,.025*span);
  if (survey>0.) {
    let peak = mix(1.-exp(-1.15*style.x),.9,smoothstep(.4,1.,body.w*(1.-anvil)));
    t = max(t,start+survey*span*max(0.,1.-1.2*max(.05,peak)));
  }
  let stride = (1.+.6*smoothstep(3.,8.,deep))*mix(1.,.86,overhead);
  let closeStorm = select(smoothstep(.8,2.,deep)*smoothstep(12.,40.,style.w)*smoothstep(.12,.36,-e),0.,air.orbital);
  var sum = vec3f(0.);
  var trans = 1.;
  var mean = 0.;
  var first = 1e3;
  var slow = 0;
  var crease = .5;

  for (var i=0; i<most; i++) {
    if (t>=finish || trans<.02) { break; }
    if (separated>0. && t>=layer.y) {
      let jump = layer.z;
      let farStart = smoothstep(0.,.24,jump);
      start = mix(start,jump,separated);
      distantStart = mix(distantStart,farStart,separated);
      t = mix(t,jump+(.05+.014*jump)*shift*1.6*farStart,separated);
      slow=0;
      separated=0.;
      airAbove=0.;
      if (t>=finish) { break; }
    }
    let stepSize = (.036+.0135*(t-airAbove))*stride*mix(1.,.43,closeStorm*(1.-smoothstep(.35,.75,t)));
    var walk = stepSize;
    if (slow>0) { walk*=mix(1.,.5,smoothstep(.25,.8,trans)); }
    let distant = smoothstep(.08,.2,t);
    let small = min(walk,(.01+.08*t)/max(.6,abs(e)));
    walk = mix(min(finish-t,mix(small,walk,distant)),walk,distantStart);
    let at = t+walk*mix(.5,shift,smoothstep(.12,.26,t))*(1.-distantStart);
    let height = y+e*at+a*at*at;
    let h = (height-body.x)/deep;
    let q = vec3f(origin.xz+d.xz*at-uniforms.cloudLean*h,height).xzy;
    let g = ground(q.xz,front);
    let spread = g.z>0. && h>.62;
    let foot = survey*(1.-smoothstep(.27,.56,h))*smoothstep(.18,.32,g.x);
    walk *= mix(1.,min(1.,1.5*pitch/stepSize),foot);
    let back = walk*1.5;
    if (spread && trans<.75) { walk*=1.+distantStart; }
    let lod = clamp(log2(walk*9.)-.6,0.,4.);
    let kept = select(1.-lofty*smoothstep(40.,60.,t),1.,air.orbital);
    var rho = 0.;
    if (kept>0. && h>0. && (g.x>0. || g.z>0.)) {
      let wet = densityAt(q,h,g,lod,t,crease);
      rho = kept*wet.density;
      crease = wet.crease;
    }
    if (rho<=0.) {
      // Cross empty space while reserving enough steps to reach the end.
      if (slow>0) { t+=walk; }
      else {
        let gap = anvil>.5 && h>1.3*g.y && h<.4 && g.z<.2;
        let open = g.x<=0. && (g.z<=0. || (h<.42 && g.z<.2));
        let stretch = max(stepSize,walk)*select(select(1.6,3.2,open),4.5,gap);
        let cost = (t+2.7)*log((finish+2.7)/(t+2.7))/f32(most-i);
        t += max(mix(stretch,min(stretch,pitch),foot),cost);
      }
      slow--;
      continue;
    }
    if (slow<=0 && i>0) {
      t=max(start,t-back);
      slow=4;
      continue;
    }
    slow=4;
    let folds = mix(mix(.8,.38,look.x),mix(1.15,1.4,look.x),smoothstep(.22,.66,crease));
    let shadow = sunWater(q,g,h,lod,trans,spread,front,air.sun,crease);
    let wet = shadow.x;
    crease = shadow.y;
    let sigma = rho*style.w*mix(.55,1.,rho);
    let direct = dot(lobes,vec3f(exp(-wet),exp(-wet*.22),1./(1.+.3*wet)));
    let over = saturate(1.-h/max(.1,g.y))*g.x;
    let icy = smoothstep(0.,.5,g.z)*smoothstep(.36,.6,h);
    let dome = mix(air.sky,vec3f(1.35*dot(air.sky,vec3f(.3,.5,.2))),icy);
    let light = 3.1*look.z*folds*beam*direct*(1.-.7*air.rain)
      +mix(2.6,.8,look.w)*folds*dome*(.42+.58*h)/(1.+1.5*look.w*over*mix(1.,1.8,air.rain))
      +1.5*folds*air.floor*(1.-.8*h);
    let shaped = (.74+.4*smoothstep(.25,.7,crease))*mix(.74,1.,smoothstep(0.,.5,h));
    let lit = settled(light,air.sky)*mix(1.,min(1.,shaped),smoothstep(.02,.2,air.sky.g)*(1.-.6*g.z));
    let through = exp(-sigma*walk);
    let share = trans*(1.-through);
    sum += share*exp(-at*fade)*lit;
    mean += share*at;
    trans *= through;
    if (trans<.97) { first=min(first,at); }
    t += walk*(1.+1.4*distant*(1.-smoothstep(.05,.35,rho*style.w*walk*6.)));
  }
  let solid = 1.-trans;
  if (solid<.002) { return emptyColumn(limit); }
  let away = mean/solid;
  let gap = saturate((trans-.035)/.965);
  let coverage = (1.-gap)*exp(-away*fade);
  // Near the underside of a closed deck the sky probe sees only deep
  // shadow. Light scattered back up by the haze fills the last optical
  // depths, especially over snow. Account for it once per column without
  // changing distance, coverage, the solar gap or the far side of the sky.
  let foot = (1.-smoothstep(.06,.28,y-body.x))*(1.-smoothstep(.16,.42,away));
  let filled = .8*foot*smoothstep(.65,.98,body.z)*smoothstep(.04,.38,-e);
  let diffuse = 5.*air.floor+.48*air.sky;
  sum += filled*max(vec3f(0.),coverage*diffuse-sum);
  return Column(vec4f(sum,1.-coverage),away,first,gap);
}
`
