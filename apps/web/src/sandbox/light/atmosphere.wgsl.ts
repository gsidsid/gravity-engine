import { aerialDepth } from './camera.wgsl.ts'
import { whirlCount } from './dust.ts'
import { weatherNoise } from './noise.wgsl.ts'

/** Ground haze, patchy dust and carried fog share one optical distance
 * along the ray. Heights are in metres and the optical integral is in km. */
export const atmosphere = /* wgsl */ `
${weatherNoise}
${aerialDepth}
uniform fogTint: vec3f;
uniform fogDensity: f32;
uniform dust: vec4f;
uniform dustTone: vec4f;
uniform fogBank: vec2f;
uniform whirls: array<vec4f,${whirlCount}>;
uniform whirlTurn: array<vec4f,${whirlCount}>;

struct Path {
  ray: vec3f, distanceM: f32, height: f32, detail: f32, toward: f32, fog: vec3f,
}

fn across(p: vec3f, v: vec3f, d: f32, open: bool) -> Path {
  let air = uniforms.airMass;
  var fog = adopted(uniforms.fogTint)*.82*uniforms.shown;
  if (uniforms.skyMips>0. && air.z<=20.) {
    let sky = normalize(vec3f(v.x,.45*length(v.xz)+.001,v.z));
    let daylight = min(skyAt(sky,uniforms.skyMips-1.),vec3f(4.));
    fog = mix(daylight,fog,smoothstep(4.,20.,air.z));
  }
  let detail = select(detailThroughAir(v.y,d*.001),0.,open);
  return Path(v,d,p.y,detail,max(0.,dot(v,uniforms.sunward)),fog);
}

// Near-equal heights use the analytic limit of the exponential average.
fn airPath(path: Path, base: f32, thins: f32, open: bool) -> f32 {
  let top = max(0.,uniforms.observer[3].y-base)*thins;
  if (open) { return .001/max(thins,1e-8)*exp(-top)/max(.035,path.ray.y); }
  let foot = max(0.,path.height-base)*thins;
  let dh = foot-top;
  let km = path.distanceM*.001;
  if (abs(dh)<.01) { return km*exp(-.5*(top+foot)); }
  return km*(exp(-top)-exp(-foot))/dh;
}

fn throughAir(light: vec3f, path: Path) -> vec3f {
  let air = uniforms.airMass;
  let eye = uniforms.observer[3].y;
  let km = path.distanceM*.001;
  let low = airPath(path,air.w,.00074,false);
  let fair = smoothstep(4.,20.,air.z);
  let hazy = (km*.022+(.05+murk()+.09*air.y)*low)*mix(vec3f(1.),vec3f(.72,.96,1.38),fair);
  let up = max(0.,.5*(path.height+eye)-air.w);
  let clean = (.012+.35*murk()+.09*air.y)*low+km*exp(-up*.000125)*vec3f(.0073,.0169,.0414);
  let tint = uniforms.fogTint;
  let depth = mix(hazy,clean,fair*(1.-smoothstep(.05,.2,tint.r-tint.b)))*air.x;
  var left = exp(-depth);
  left = mix(left,max(left,vec3f(.72,.69,.65)),path.detail);
  let halo = .05*pow(path.toward,6.)+.07*pow(path.toward,40.);
  let glow = path.fog+uniforms.sunLight*(.012+(1.-.95*min(1.,2.*air.y))*halo);
  let over = smoothstep(1200.,7000.,eye-air.w)*smoothstep(.02,.4,-path.ray.y);
  return light*left+glow*(1.-.55*over)*(1.-left);
}

fn dustGlow(ray: vec3f) -> vec3f {
  let toward = max(0.,dot(ray,uniforms.sunward));
  var around = adopted(uniforms.fogTint);
  if (uniforms.skyMips>0.) {
    around = min(skyAt(vec3f(ray.x,.6,ray.z),uniforms.skyMips-1.),vec3f(4.));
  }
  let sun = uniforms.sunLight*(.1+.1*toward*toward+.32*pow(toward,9.));
  return uniforms.dustTone.rgb*(around*1.15+sun);
}

// A leaning column is evaluated only where the ray meets its footprint.
fn throughWhirls(inputLight: vec3f, path: Path) -> vec3f {
  var light = inputLight;
  let d = path.ray;
  let flat = max(.001,dot(d.xz,d.xz));
  for (var i=0; i<${whirlCount}; i++) {
    let turn = uniforms.whirlTurn[i];
    if (turn.z<=.003) { continue; }
    let w = uniforms.whirls[i];
    let radius = .05*w.w;
    let eye = uniforms.observer[3].xyz-vec3f(0.,w.y,0.);
    let nearest = dot(w.xz-eye.xz,d.xz)/flat;
    let height = eye.y+d.y*nearest;
    let u = saturate(height/w.w);
    let axis = w.xz+turn.xy*height+radius*.55*u*vec2f(sin(u*7.+turn.w*.31),cos(u*6.+turn.w*.27));
    let k = dot(axis-eye.xz,d.xz)/flat;
    let wide = radius*(.45+.35*u+1.9*u*u+1.9*exp(-u*13.));
    if (k<0. || k-wide>path.distanceM) { continue; }
    let q = eye+d*k;
    let up = q.y/w.w;
    if (up< -.02 || up>1.) { continue; }
    let side = ((q.x-axis.x)*d.z-(q.z-axis.y)*d.x)/(sqrt(flat)*wide);
    if (abs(side)>=1.) { continue; }
    let around = asin(side);
    let front = smoothed(vec2f(around*2.2+turn.w*2.1,q.y/radius*.5-around*1.1-turn.w*.7)+f32(i)*17.);
    let back = smoothed(vec2f(-around*2.6+turn.w*2.1,q.y/radius*.7+around*1.3-turn.w*.7)+f32(i)*29.);
    let rim = 1.-side*side;
    let hollow = mix(1.,.62,smoothstep(0.,1.,rim)*(1.-up));
    let thick = (.25+1.1*front*front+.6*back)*rim*sqrt(rim)*hollow*(1.-smoothstep(.45,1.,up))
                *(1.+.9*exp(-up*7.))*smoothstep(-.02,.05,up+.05*front);
    let lost = (1.-exp(-3.2*turn.z*thick))*saturate((path.distanceM-k+wide)/(2.*wide));
    let ahead = d.xz/sqrt(flat);
    let wall = vec2f(ahead.y,-ahead.x)*side-ahead*sqrt(max(0.,rim));
    let lit = .5+.5*dot(wall,uniforms.sunward.xz);
    let sun = uniforms.dustTone.rgb*uniforms.sunLight*.34*lit*lit*(.6+.8*front);
    light = mix(light,dustGlow(d)*(.62+.35*front)+sun,lost);
  }
  return light;
}

fn throughDust(inputLight: vec3f, path: Path, open: bool) -> vec3f {
  let fog = uniforms.fogBank;
  let dust = uniforms.dust;
  if (dust.x+fog.x<=0.) { return inputLight; }
  var light = inputLight;
  let at = uniforms.observer[3].xz-dust.zw;
  if (fog.x>0.) {
    let q = at+path.ray.xz*min(path.distanceM,900.)*.6;
    let banks = .45+1.1*(.6*smoothed(q*.0021+3.)+.4*smoothed(q*.0072));
    var left = exp(-fog.x*banks*airPath(path,uniforms.dustTone.w,fog.y,open));
    left = mix(left,max(left,.81),path.detail);
    let glow = path.fog+uniforms.sunLight*(.03+.05*path.toward*path.toward+.2*pow(path.toward,12.));
    light = light*left+glow*(1.-left);
  }
  if (dust.x>0.) {
    let q = at+path.ray.xz*min(path.distanceM,2600.)*.6;
    let patchy = .62+.76*(.6*smoothed(q*.0007)+.4*smoothed(q*.0023+7.));
    let km = airPath(path,uniforms.dustTone.w,dust.y,open);
    var left = exp(-dust.x*km*patchy*vec3f(.92,1.,1.12));
    left = mix(left,max(left,vec3f(.79,.73,.66)),path.detail);
    light = light*left+dustGlow(path.ray)*(1.-left);
  }
  return throughWhirls(light,path);
}
`
